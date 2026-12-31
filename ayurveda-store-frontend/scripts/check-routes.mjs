/**
 * Storefront route check.
 *
 * Walks every public route and asserts not just a 200 but that the page
 * actually contains data from the API — a 200 with fallback copy would pass a
 * status-only check while telling the visitor nothing true.
 *
 * Usage:  npm run dev   (and the backend running)
 *         node scripts/check-routes.mjs
 */
const BASE = process.env.SITE_URL ?? 'http://localhost:3000';
const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

let passed = 0;
const failures = [];

/**
 * @param {string} path
 * @param {{ expect?: string[], status?: number, reject?: string[] }} options
 *   expect — substrings that must be present (proves live data reached the page)
 *   reject — substrings that must be absent (proves nothing leaked or broke)
 */
async function check(path, { expect = [], status = 200, reject = [] } = {}) {
  const label = path || '/';
  try {
    const response = await fetch(`${BASE}${path}`, { redirect: 'manual' });

    if (response.status !== status) {
      failures.push(`${label} — expected ${status}, got ${response.status}`);
      console.log(`  ✗ ${label}  (${response.status})`);
      return;
    }

    const html = await response.text();

    const missing = expect.filter((needle) => !html.includes(needle));
    const leaked = reject.filter((needle) => html.includes(needle));

    if (missing.length || leaked.length) {
      const parts = [];
      if (missing.length) parts.push(`missing ${JSON.stringify(missing)}`);
      if (leaked.length) parts.push(`leaked ${JSON.stringify(leaked)}`);
      failures.push(`${label} — ${parts.join('; ')}`);
      console.log(`  ✗ ${label}  ${parts.join('; ')}`);
      return;
    }

    passed += 1;
    console.log(`  ✓ ${label}`);
  } catch (error) {
    failures.push(`${label} — ${error.message}`);
    console.log(`  ✗ ${label}  ${error.message}`);
  }
}

async function main() {
  console.log(`\nChecking ${BASE} against ${API}\n`);

  // Pull ground truth from the API so assertions follow the database rather
  // than hard-coded strings that would rot when the catalogue changes.
  const [products, settings, posts] = await Promise.all([
    fetch(`${API}/api/v1/products?limit=3`).then((r) => r.json()),
    fetch(`${API}/api/v1/content/settings`).then((r) => r.json()),
    fetch(`${API}/api/v1/blog?limit=1`).then((r) => r.json()),
  ]);

  const firstProduct = products.data[0];
  const firstPost = posts.data[0];
  const storeName = settings.data.storeName;

  console.log('Core pages');
  await check('/', {
    expect: [storeName, firstProduct.name, 'Ancient Wisdom for'],
  });
  await check('/products', { expect: [firstProduct.name, 'Showing'] });
  await check('/about', { expect: ['Our Story', 'Purity First'] });
  await check('/contact', { expect: ['Send us a message', settings.data.contactEmail] });

  console.log('\nCatalogue');
  await check(`/products/${firstProduct.slug}`, {
    expect: [firstProduct.name, 'Customer reviews', 'Add to Cart'],
    // The internal tsvector must never reach the client.
    reject: ['searchDocument', 'search_document'],
  });
  await check('/products?search=ashwaganda', { expect: ['Ashwagandha'] });
  await check('/products?category=skin-care', { expect: ['Aloe Vera Gel'] });
  await check('/products?maxPrice=250', { expect: ['Showing'] });
  await check('/products?search=zzzznothing', { expect: ['Nothing matched'] });
  await check('/products/not-a-real-product', { status: 404 });

  console.log('\nBlog');
  await check('/blog', { expect: [firstPost.title] });
  await check(`/blog/${firstPost.slug}`, { expect: [firstPost.title, 'Back to journal'] });
  await check('/blog/oil-pulling-and-tongue-scraping', { status: 404 }); // a draft

  console.log('\nCMS pages');
  for (const slug of ['privacy', 'shipping', 'returns', 'faq']) {
    await check(`/${slug}`, { expect: ['Last updated'] });
  }
  await check('/definitely-not-a-page', { status: 404 });

  console.log('\nCommerce and account');
  await check('/cart', { expect: ['Your cart'] });
  // The checkout shell renders skeletons until the cart loads on the client,
  // so assert the route resolves rather than on text that appears post-hydration.
  await check('/checkout');
  await check('/track', { expect: ['Track your order'] });
  await check('/orders/confirmation');
  await check('/login', { expect: ['Welcome back'] });
  await check('/register', { expect: ['Create your account'] });

  console.log(`\n${'─'.repeat(52)}`);
  console.log(`  ${passed} passed, ${failures.length} failed`);
  console.log('─'.repeat(52));

  if (failures.length) {
    console.log('\nFailures:');
    for (const failure of failures) console.log(`  • ${failure}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('\nCheck could not run:', error.message);
  console.error('Are both servers running?');
  process.exitCode = 1;
});
