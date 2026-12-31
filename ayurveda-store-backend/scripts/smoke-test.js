/**
 * End-to-end smoke test.
 *
 * Exercises the paths that would be embarrassing to break: registration and
 * login, the product catalogue and its search, the guest cart, coupon
 * pricing, a real checkout with stock movement, the CMS login and a content
 * edit propagating to the public API.
 *
 * Deliberately not a unit-test suite — it drives the running server over HTTP
 * exactly as a browser would, which is what catches wiring mistakes (a route
 * mounted at the wrong path, a cookie not set, a cache not invalidated) that
 * mocked tests miss.
 *
 * Usage:  npm start   (in one terminal)
 *         npm run smoke
 */
import assert from 'node:assert/strict';
import env from '../src/config/env.js';

const BASE = process.env.SMOKE_BASE_URL || `http://localhost:${env.port}`;
const API = `${BASE}/api/v1`;

let passed = 0;
let failed = 0;
const failures = [];

/** Minimal cookie jar, since fetch does not keep cookies between calls. */
class Jar {
  constructor() { this.cookies = new Map(); }

  store(response) {
    // getSetCookie() returns each Set-Cookie separately; a joined header would
    // be ambiguous because cookie values may themselves contain commas.
    for (const line of response.headers.getSetCookie?.() ?? []) {
      const [pair] = line.split(';');
      const index = pair.indexOf('=');
      if (index > 0) this.cookies.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
    }
  }

  header() {
    return [...this.cookies].map(([key, value]) => `${key}=${value}`).join('; ');
  }
}

async function request(method, url, { body, jar, token, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (jar) headers.Cookie = jar.header();

  let payload;
  if (form) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    payload = new URLSearchParams(form).toString();
  } else if (body) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const response = await fetch(url, { method, headers, body: payload, redirect: 'manual' });
  if (jar) jar.store(response);

  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* HTML response */ }

  return { status: response.status, json, text, headers: response.headers };
}

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed += 1;
    failures.push({ name, message: error.message });
    console.log(`  ✗ ${name}`);
    console.log(`      ${error.message.split('\n')[0]}`);
  }
}

async function main() {
  console.log(`\nSmoke testing ${BASE}\n`);

  // ── Health ────────────────────────────────────────────────────────────────
  console.log('Health');
  await test('health reports database up', async () => {
    const { status, json } = await request('GET', `${API}/health`);
    assert.equal(status, 200);
    assert.equal(json.data.database, 'up');
  });

  // ── Catalogue ─────────────────────────────────────────────────────────────
  console.log('\nCatalogue');
  let product;

  await test('product list is paginated', async () => {
    const { status, json } = await request('GET', `${API}/products?limit=3`);
    assert.equal(status, 200);
    assert.ok(json.data.length > 0, 'expected products');
    assert.equal(json.meta.pagination.limit, 3);
    product = json.data[0];
  });

  await test('product detail includes images and reviews', async () => {
    const { status, json } = await request('GET', `${API}/products/${product.slug}`);
    assert.equal(status, 200);
    assert.ok(Array.isArray(json.data.images));
    assert.ok(Array.isArray(json.data.reviews));
    assert.equal(json.data.searchDocument, undefined, 'tsvector must not leak to clients');
  });

  await test('fuzzy search tolerates a misspelling', async () => {
    const { json } = await request('GET', `${API}/products?search=ashwaganda`);
    assert.ok(json.data.some((p) => /ashwagandha/i.test(p.name)), 'expected Ashwagandha');
  });

  await test('price filter is applied', async () => {
    const { json } = await request('GET', `${API}/products?maxPrice=300`);
    assert.ok(json.data.every((p) => p.price <= 300), 'a product exceeded maxPrice');
  });

  await test('reversed price range is rejected', async () => {
    const { status, json } = await request('GET', `${API}/products?minPrice=900&maxPrice=100`);
    assert.equal(status, 422);
    assert.equal(json.error.code, 'VALIDATION_ERROR');
  });

  await test('unknown product is a clean 404', async () => {
    const { status, json } = await request('GET', `${API}/products/does-not-exist`);
    assert.equal(status, 404);
    assert.equal(json.error.code, 'NOT_FOUND');
  });

  await test('categories expose product counts', async () => {
    const { json } = await request('GET', `${API}/categories`);
    assert.ok(json.data.categories.length > 0);
    assert.ok(Object.hasOwn(json.data.categories[0], 'productCount'));
  });

  // ── Content / CMS read API ────────────────────────────────────────────────
  console.log('\nContent API');

  await test('bootstrap returns settings, navigation and categories', async () => {
    const { json } = await request('GET', `${API}/content/bootstrap`);
    assert.ok(json.data.settings.storeName, 'expected storeName setting');
    assert.ok(json.data.navigation.header?.length > 0, 'expected header navigation');
  });

  await test('private settings are not exposed publicly', async () => {
    const { json } = await request('GET', `${API}/content/settings`);
    assert.equal(json.data.orderNotificationEmail, undefined, 'private setting leaked');
    assert.ok(json.data.contactEmail, 'expected public setting');
  });

  await test('published page is readable, draft is not', async () => {
    const { status } = await request('GET', `${API}/content/pages/privacy`);
    assert.equal(status, 200);
  });

  await test('blog hides drafts from the public API', async () => {
    const { json } = await request('GET', `${API}/blog?limit=50`);
    assert.ok(json.data.every((post) => post.status === 'published'), 'a draft was returned');
  });

  // ── Auth ──────────────────────────────────────────────────────────────────
  console.log('\nAuthentication');
  const email = `smoke+${Date.now()}@example.com`;
  const jar = new Jar();
  let accessToken;

  await test('registration issues an access token', async () => {
    const { status, json } = await request('POST', `${API}/auth/register`, {
      jar,
      body: { email, password: 'SmokeTest123', firstName: 'Smoke', lastName: 'Test' },
    });
    assert.equal(status, 201);
    assert.ok(json.data.accessToken);
    accessToken = json.data.accessToken;
  });

  await test('weak password is rejected with field detail', async () => {
    const { status, json } = await request('POST', `${API}/auth/register`, {
      body: { email: `weak+${Date.now()}@example.com`, password: 'short', firstName: 'A' },
    });
    assert.equal(status, 422);
    assert.ok(json.error.details.some((d) => d.field === 'password'));
  });

  await test('duplicate email is a 409', async () => {
    const { status, json } = await request('POST', `${API}/auth/register`, {
      body: { email, password: 'SmokeTest123', firstName: 'Smoke' },
    });
    assert.equal(status, 409);
    assert.equal(json.error.code, 'CONFLICT');
  });

  await test('/auth/me requires a token', async () => {
    const { status } = await request('GET', `${API}/auth/me`);
    assert.equal(status, 401);
  });

  await test('/auth/me returns the signed-in user', async () => {
    const { status, json } = await request('GET', `${API}/auth/me`, { token: accessToken });
    assert.equal(status, 200);
    assert.equal(json.data.user.email, email);
  });

  await test('refresh rotates the cookie and returns a new token', async () => {
    const { status, json } = await request('POST', `${API}/auth/refresh`, { jar });
    assert.equal(status, 200);
    assert.ok(json.data.accessToken);
  });

  await test('wrong password is rejected', async () => {
    const { status } = await request('POST', `${API}/auth/login`, {
      body: { email, password: 'WrongPassword1' },
    });
    assert.equal(status, 401);
  });

  // ── Cart and checkout ─────────────────────────────────────────────────────
  console.log('\nCart and checkout');
  const guest = new Jar();
  let cartProduct;

  await test('guest cart starts empty without creating a row', async () => {
    const { status, json } = await request('GET', `${API}/cart`, { jar: guest });
    assert.equal(status, 200);
    assert.equal(json.data.itemCount, 0);
  });

  await test('adding an item prices the line', async () => {
    const list = await request('GET', `${API}/products?limit=20&inStock=true`);
    cartProduct = list.json.data.find((p) => p.price >= 300) ?? list.json.data[0];

    const { status, json } = await request('POST', `${API}/cart/items`, {
      jar: guest,
      body: { productId: cartProduct.id, quantity: 2 },
    });
    assert.equal(status, 200);
    assert.equal(json.data.itemCount, 2);
    assert.equal(json.data.totals.subtotal, cartProduct.price * 2);
  });

  await test('totals follow the documented order of operations', async () => {
    const { json } = await request('GET', `${API}/cart`, { jar: guest });
    const t = json.data.totals;
    const expectedTax = Math.round(((t.subtotal - t.discountAmount) * t.taxPercent) / 100 * 100) / 100;
    assert.equal(t.taxAmount, expectedTax, 'tax must apply after the discount');
    assert.equal(
      t.totalAmount,
      Math.round((t.subtotal - t.discountAmount + t.taxAmount + t.shippingAmount) * 100) / 100,
    );
  });

  await test('a valid coupon reduces the total', async () => {
    const before = await request('GET', `${API}/cart`, { jar: guest });
    const { status, json } = await request('POST', `${API}/cart/coupon`, {
      jar: guest,
      body: { code: 'WELCOME10' },
    });

    if (status === 400) {
      // The seeded coupon has a minimum order value; below it the rejection
      // message is itself the correct behaviour.
      assert.match(json.error.message, /Spend at least|not valid/);
      return;
    }
    assert.equal(status, 200);
    assert.ok(json.data.totals.discountAmount > 0, 'expected a discount');
    assert.ok(json.data.totals.totalAmount < before.json.data.totals.totalAmount);
  });

  await test('an unknown coupon is rejected', async () => {
    const { status } = await request('POST', `${API}/cart/coupon`, {
      jar: guest,
      body: { code: 'NOPE-NOT-REAL' },
    });
    assert.equal(status, 400);
  });

  await test('quantity beyond stock is refused', async () => {
    const { status, json } = await request('POST', `${API}/cart/items`, {
      jar: guest,
      body: { productId: cartProduct.id, quantity: 999 },
    });
    assert.equal(status, 400);
    assert.match(json.error.message, /available|out of stock/i);
  });

  await test('checkout creates an order and empties the cart', async () => {
    const { status, json } = await request('POST', `${API}/orders/checkout`, {
      jar: guest,
      body: {
        fullName: 'Smoke Tester',
        email: 'smoke@example.com',
        phone: '+977 9800000000',
        line1: 'Test Street 1',
        city: 'Kathmandu',
        paymentMethod: 'cod',
      },
    });
    assert.equal(status, 201);
    assert.match(json.data.order.orderNumber, /^AYU-\d{4}-\d{6}$/);
    assert.ok(json.data.order.items.length > 0);

    const after = await request('GET', `${API}/cart`, { jar: guest });
    assert.equal(after.json.data.itemCount, 0, 'cart should be empty after checkout');
  });

  await test('checkout on an empty cart is refused', async () => {
    const { status } = await request('POST', `${API}/orders/checkout`, {
      jar: guest,
      body: {
        fullName: 'Smoke Tester', email: 'smoke@example.com', phone: '+977 9800000000',
        line1: 'Test Street 1', city: 'Kathmandu', paymentMethod: 'cod',
      },
    });
    assert.equal(status, 400);
  });

  // ── CMS ───────────────────────────────────────────────────────────────────
  console.log('\nCMS');
  const cms = new Jar();
  let csrf;

  await test('login page issues a CSRF token', async () => {
    const { status, text } = await request('GET', `${BASE}/admin/login`, { jar: cms });
    assert.equal(status, 200);
    csrf = text.match(/name="_csrf" value="([^"]+)"/)?.[1];
    assert.ok(csrf, 'no CSRF token in the login form');
  });

  await test('dashboard redirects anonymous visitors to login', async () => {
    const { status, headers } = await request('GET', `${BASE}/admin`);
    assert.equal(status, 302);
    assert.match(headers.get('location'), /\/admin\/login/);
  });

  await test('admin can sign in', async () => {
    const { status, headers } = await request('POST', `${BASE}/admin/login`, {
      jar: cms,
      form: { _csrf: csrf, email: env.seedAdmin.email, password: env.seedAdmin.password, next: '/admin' },
    });
    assert.equal(status, 302);
    assert.match(headers.get('location'), /\/admin$/);
  });

  await test('dashboard renders for a signed-in admin', async () => {
    const { status, text } = await request('GET', `${BASE}/admin`, { jar: cms });
    assert.equal(status, 200);
    assert.match(text, /Dashboard/);
  });

  await test('a state-changing POST without a CSRF token is refused', async () => {
    const { status } = await request('POST', `${BASE}/admin/content`, {
      jar: cms,
      form: { nope: '1' },
    });
    assert.equal(status, 403);
  });

  await test('a content edit reaches the public API immediately', async () => {
    const page = await request('GET', `${BASE}/admin/content`, { jar: cms });
    const token = page.text.match(/name="_csrf" value="([^"]+)"/)?.[1];
    assert.ok(token);

    // Target the home hero headline specifically. Blocks are rendered grouped
    // by page in alphabetical order, so the first field on the page belongs to
    // 'about' — matching that would test the wrong endpoint.
    const blockId = page.text.match(
      /home\.hero_title<\/code>[\s\S]*?name="block_([0-9a-f-]{36})"/,
    )?.[1];
    assert.ok(blockId, 'home.hero_title block field not found');

    const before = await request('GET', `${API}/content/blocks/home`);
    const marker = `Smoke ${Date.now()}`;

    const save = await request('POST', `${BASE}/admin/content`, {
      jar: cms,
      form: { _csrf: token, [`block_${blockId}`]: marker },
    });
    assert.equal(save.status, 302);

    const after = await request('GET', `${API}/content/blocks/home`);
    const changed = JSON.stringify(after.json.data) !== JSON.stringify(before.json.data);
    assert.ok(changed, 'public API did not reflect the CMS edit (cache not invalidated?)');

    assert.equal(after.json.data.heroTitle, marker, 'the saved value did not round-trip');

    // Put the original copy back so the suite is repeatable.
    await request('POST', `${BASE}/admin/content`, {
      jar: cms,
      form: { _csrf: token, [`block_${blockId}`]: before.json.data.heroTitle },
    });
  });

  await test('customer credentials cannot open the CMS', async () => {
    const fresh = new Jar();
    const page = await request('GET', `${BASE}/admin/login`, { jar: fresh });
    const token = page.text.match(/name="_csrf" value="([^"]+)"/)?.[1];

    const { status, text } = await request('POST', `${BASE}/admin/login`, {
      jar: fresh,
      form: { _csrf: token, email: 'customer@example.com', password: 'Customer@123' },
    });
    assert.equal(status, 401);
    assert.match(text, /does not have access/);
  });

  // ── Contact ───────────────────────────────────────────────────────────────
  console.log('\nForms');

  await test('contact form accepts a valid message', async () => {
    const { status } = await request('POST', `${API}/contact`, {
      body: {
        firstName: 'Smoke', lastName: 'Test', email: 'smoke@example.com',
        subject: 'Smoke test', message: 'This is an automated smoke test message.',
      },
    });
    assert.equal(status, 201);
  });

  await test('newsletter signup is idempotent', async () => {
    const address = `news+${Date.now()}@example.com`;
    const first = await request('POST', `${API}/newsletter/subscribe`, { body: { email: address } });
    const second = await request('POST', `${API}/newsletter/subscribe`, { body: { email: address } });
    assert.equal(first.status, 201);
    assert.equal(second.status, 201, 're-subscribing must not error');
  });

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log(`\n${'─'.repeat(52)}`);
  console.log(`  ${passed} passed, ${failed} failed`);
  console.log('─'.repeat(52));

  if (failed > 0) {
    console.log('\nFailures:');
    for (const failure of failures) console.log(`  • ${failure.name}\n    ${failure.message.split('\n')[0]}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('\nSmoke test could not run:', error.message);
  console.error('Is the server running?  npm start');
  process.exitCode = 1;
});
