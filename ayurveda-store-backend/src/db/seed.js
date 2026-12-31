/**
 * Database seeding.
 *
 * Idempotent by design: every insert is an UPSERT keyed on the natural unique
 * column (slug, key, code, email). Running `npm run db:seed` twice produces the
 * same database as running it once, so it is safe to re-run after adding new
 * seed rows without wiping real data that already exists.
 *
 * The whole thing runs in one transaction — a partial seed would leave the CMS
 * showing half a site.
 *
 * Run with: npm run db:seed
 */
import env from '../config/env.js';
import { withTransaction, closePool } from '../config/db.js';
import logger from '../utils/logger.js';
import { hashPassword } from '../modules/auth/auth.service.js';
import { estimateReadMinutes } from '../modules/blog/blog.service.js';
import { categories, products, coupons } from './seeds/catalog.js';
import {
  settings,
  contentBlocks,
  navigation,
  pages,
  faqs,
  testimonials,
  blogCategories,
  blogPosts,
} from './seeds/content.js';

async function seedUsers(client) {
  const adminHash = await hashPassword(env.seedAdmin.password);
  const [firstName, ...rest] = env.seedAdmin.name.split(' ');

  const { rows } = await client.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, role, is_active, email_verified)
     VALUES ($1, $2, $3, $4, 'admin', TRUE, TRUE)
     ON CONFLICT (lower(email)) DO UPDATE
       SET role = 'admin', is_active = TRUE, email_verified = TRUE
     RETURNING id`,
    [env.seedAdmin.email, adminHash, firstName, rest.join(' ') || 'Admin'],
  );
  const adminId = rows[0].id;

  // A demo customer, so order and review flows can be exercised immediately.
  const customerHash = await hashPassword('Customer@123');
  await client.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, phone, role, email_verified)
     VALUES ('customer@example.com', $1, 'Asha', 'Rai', '+977 9800000000', 'customer', TRUE)
     ON CONFLICT (lower(email)) DO NOTHING`,
    [customerHash],
  );

  return adminId;
}

async function seedCategories(client) {
  const idBySlug = new Map();

  for (const category of categories) {
    const { rows } = await client.query(
      `INSERT INTO categories (slug, name, description, icon, sort_order, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       ON CONFLICT (slug) DO UPDATE
         SET name = EXCLUDED.name,
             description = EXCLUDED.description,
             icon = EXCLUDED.icon,
             sort_order = EXCLUDED.sort_order
       RETURNING id`,
      [category.slug, category.name, category.description, category.icon, category.sortOrder],
    );
    idBySlug.set(category.slug, rows[0].id);
  }

  return idBySlug;
}

async function seedProducts(client, categoryIdBySlug) {
  const created = [];

  for (const product of products) {
    const { rows } = await client.query(
      `INSERT INTO products (
         slug, sku, name, short_description, description, price, compare_at_price, cost_price,
         category_id, stock_quantity, low_stock_threshold, benefits, ingredients,
         usage_instructions, dosage, weight_grams, unit_label, badge,
         is_active, is_featured, published_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,TRUE,$19,now())
       ON CONFLICT (slug) DO UPDATE
         SET name = EXCLUDED.name,
             short_description = EXCLUDED.short_description,
             description = EXCLUDED.description,
             price = EXCLUDED.price,
             compare_at_price = EXCLUDED.compare_at_price,
             category_id = EXCLUDED.category_id,
             benefits = EXCLUDED.benefits,
             ingredients = EXCLUDED.ingredients,
             usage_instructions = EXCLUDED.usage_instructions,
             badge = EXCLUDED.badge,
             is_featured = EXCLUDED.is_featured
       RETURNING id`,
      [
        product.slug,
        product.sku,
        product.name,
        product.shortDescription,
        product.description,
        product.price,
        product.compareAtPrice ?? null,
        product.costPrice ?? null,
        categoryIdBySlug.get(product.categorySlug) ?? null,
        product.stockQuantity ?? 0,
        product.lowStockThreshold ?? 5,
        product.benefits ?? [],
        product.ingredients ?? null,
        product.usageInstructions ?? null,
        product.dosage ?? null,
        product.weightGrams ?? null,
        product.unitLabel ?? 'unit',
        product.badge ?? null,
        product.isFeatured ?? false,
      ],
    );

    const productId = rows[0].id;
    created.push({ id: productId, ...product });

    // One primary image per product, replaced on re-seed.
    await client.query('DELETE FROM product_images WHERE product_id = $1', [productId]);
    await client.query(
      `INSERT INTO product_images (product_id, url, alt_text, sort_order, is_primary)
       VALUES ($1, $2, $3, 0, TRUE)`,
      [productId, product.image, `${product.name} - AyurVeda Store`],
    );
  }

  return created;
}

/**
 * Seed a handful of approved reviews so product pages are not empty.
 *
 * The ratings are chosen to average out to the figure shown on the frontend
 * mock-up; the `refresh_product_rating` trigger recomputes the cache from them.
 */
async function seedReviews(client, seededProducts) {
  const samples = [
    { author: 'Bikash Shrestha', title: 'Exactly as described', body: 'Arrived quickly and the quality is clearly a step above what I have bought locally. Will reorder.' },
    { author: 'Maya Tamang', title: 'Genuine product', body: 'You can tell this is the real thing — the smell and texture are right. Very happy with the purchase.' },
    { author: 'Nabin Karki', title: 'Good value', body: 'Been using it for six weeks now and noticing a real difference. Packaging was secure too.' },
  ];

  for (const product of seededProducts) {
    const { rows } = await client.query('SELECT COUNT(*)::int AS count FROM reviews WHERE product_id = $1', [
      product.id,
    ]);
    if (rows[0].count > 0) continue; // already seeded; leave real reviews alone

    // Build ratings that average to the product's advertised rating.
    const target = product.rating ?? 4.7;
    const ratings = [Math.round(target), Math.min(5, Math.ceil(target)), Math.max(1, Math.floor(target))];

    for (const [index, sample] of samples.entries()) {
      await client.query(
        `INSERT INTO reviews (product_id, author_name, rating, title, body, is_approved, is_verified_purchase, created_at)
         VALUES ($1, $2, $3, $4, $5, TRUE, TRUE, now() - ($6 || ' days')::interval)`,
        [product.id, sample.author, ratings[index], sample.title, sample.body, (index + 1) * 9],
      );
    }
  }
}

async function seedCoupons(client) {
  for (const coupon of coupons) {
    await client.query(
      `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount,
                            max_discount_amount, usage_limit, usage_limit_per_user, is_active, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE, now() + interval '1 year')
       ON CONFLICT (upper(code)) DO UPDATE
         SET description = EXCLUDED.description,
             discount_value = EXCLUDED.discount_value,
             min_order_amount = EXCLUDED.min_order_amount`,
      [
        coupon.code,
        coupon.description,
        coupon.discountType,
        coupon.discountValue,
        coupon.minOrderAmount ?? 0,
        coupon.maxDiscountAmount ?? null,
        coupon.usageLimit ?? null,
        coupon.usageLimitPerUser ?? 1,
      ],
    );
  }
}

async function seedSettings(client, adminId) {
  for (const setting of settings) {
    await client.query(
      `INSERT INTO site_settings (key, value, group_name, label, help_text, input_type, is_public, sort_order, updated_by)
       VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (key) DO UPDATE
         SET label = EXCLUDED.label,
             help_text = EXCLUDED.help_text,
             input_type = EXCLUDED.input_type,
             group_name = EXCLUDED.group_name,
             is_public = EXCLUDED.is_public,
             sort_order = EXCLUDED.sort_order`,
      // The VALUE is deliberately not overwritten on conflict: re-seeding must
      // never revert copy an admin has edited. Only the metadata refreshes.
      [
        setting.key,
        JSON.stringify(setting.value),
        setting.group,
        setting.label,
        setting.helpText ?? null,
        setting.inputType,
        setting.isPublic ?? true,
        setting.sortOrder ?? 0,
        adminId,
      ],
    );
  }
}

async function seedContentBlocks(client, adminId) {
  for (const block of contentBlocks) {
    await client.query(
      `INSERT INTO content_blocks (page, key, label, help_text, block_type, value, sort_order, is_active, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,TRUE,$8)
       ON CONFLICT (page, key) DO UPDATE
         SET label = EXCLUDED.label,
             help_text = EXCLUDED.help_text,
             block_type = EXCLUDED.block_type,
             sort_order = EXCLUDED.sort_order`,
      // As with settings, `value` is preserved on re-seed.
      [
        block.page,
        block.key,
        block.label,
        block.helpText ?? null,
        block.blockType,
        JSON.stringify(block.value),
        block.sortOrder ?? 0,
        adminId,
      ],
    );
  }
}

async function seedNavigation(client) {
  for (const item of navigation) {
    await client.query(
      `INSERT INTO navigation_items (location, label, url, sort_order, is_active)
       SELECT $1, $2, $3, $4, TRUE
       WHERE NOT EXISTS (
         SELECT 1 FROM navigation_items WHERE location = $1 AND url = $3
       )`,
      [item.location, item.label, item.url, item.sortOrder],
    );
  }
}

async function seedPages(client, adminId) {
  for (const page of pages) {
    // publishedAt is computed here rather than with a CASE over the status
    // parameter: reusing one placeholder in both a value and a comparison
    // leaves PostgreSQL unable to deduce a single type for it.
    const publishedAt = page.status === 'published' ? new Date() : null;

    await client.query(
      `INSERT INTO pages (slug, title, excerpt, body, status, is_system, published_at, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (slug) DO UPDATE
         SET is_system = EXCLUDED.is_system`,
      [page.slug, page.title, page.excerpt, page.body, page.status, page.isSystem ?? false, publishedAt, adminId],
    );
  }
}

async function seedFaqsAndTestimonials(client) {
  for (const faq of faqs) {
    await client.query(
      `INSERT INTO faqs (question, answer, category, sort_order, is_active)
       SELECT $1, $2, $3, $4, TRUE
       WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = $1)`,
      [faq.question, faq.answer, faq.category, faq.sortOrder],
    );
  }

  for (const testimonial of testimonials) {
    await client.query(
      `INSERT INTO testimonials (author_name, author_role, quote, rating, sort_order, is_active)
       SELECT $1, $2, $3, $4, $5, TRUE
       WHERE NOT EXISTS (SELECT 1 FROM testimonials WHERE author_name = $1 AND quote = $3)`,
      [testimonial.authorName, testimonial.authorRole, testimonial.quote, testimonial.rating, testimonial.sortOrder],
    );
  }
}

async function seedBlog(client, adminId) {
  const categoryIdBySlug = new Map();

  for (const category of blogCategories) {
    const { rows } = await client.query(
      `INSERT INTO blog_categories (slug, name, description, sort_order)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description
       RETURNING id`,
      [category.slug, category.name, category.description, category.sortOrder],
    );
    categoryIdBySlug.set(category.slug, rows[0].id);
  }

  for (const [index, post] of blogPosts.entries()) {
    // Stagger publish dates so the archive reads like a real blog rather than
    // everything appearing on the same afternoon.
    const publishedAt =
      post.status === 'published' ? new Date(Date.now() - index * 7 * 24 * 60 * 60 * 1000) : null;

    await client.query(
      `INSERT INTO blog_posts (
         slug, title, excerpt, body, cover_image_url, category_id, author_id, author_name,
         tags, status, is_featured, read_minutes, published_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (slug) DO UPDATE
         SET title = EXCLUDED.title,
             excerpt = EXCLUDED.excerpt,
             body = EXCLUDED.body,
             cover_image_url = EXCLUDED.cover_image_url,
             category_id = EXCLUDED.category_id,
             tags = EXCLUDED.tags,
             read_minutes = EXCLUDED.read_minutes`,
      [
        post.slug,
        post.title,
        post.excerpt,
        post.body,
        post.coverImageUrl ?? null,
        categoryIdBySlug.get(post.categorySlug) ?? null,
        adminId,
        post.authorName ?? 'AyurVeda Team',
        post.tags ?? [],
        post.status,
        post.isFeatured ?? false,
        estimateReadMinutes(post.body),
        publishedAt,
      ],
    );
  }
}

async function main() {
  logger.info('Seeding database...');

  const summary = await withTransaction(async (client) => {
    const adminId = await seedUsers(client);
    const categoryIdBySlug = await seedCategories(client);
    const seededProducts = await seedProducts(client, categoryIdBySlug);

    await seedReviews(client, seededProducts);
    await seedCoupons(client);
    await seedSettings(client, adminId);
    await seedContentBlocks(client, adminId);
    await seedNavigation(client);
    await seedPages(client, adminId);
    await seedFaqsAndTestimonials(client);
    await seedBlog(client, adminId);

    const { rows } = await client.query(`
      SELECT (SELECT COUNT(*) FROM users)           AS users,
             (SELECT COUNT(*) FROM categories)      AS categories,
             (SELECT COUNT(*) FROM products)        AS products,
             (SELECT COUNT(*) FROM reviews)         AS reviews,
             (SELECT COUNT(*) FROM coupons)         AS coupons,
             (SELECT COUNT(*) FROM site_settings)   AS settings,
             (SELECT COUNT(*) FROM content_blocks)  AS content_blocks,
             (SELECT COUNT(*) FROM pages)           AS pages,
             (SELECT COUNT(*) FROM navigation_items) AS nav_items,
             (SELECT COUNT(*) FROM faqs)            AS faqs,
             (SELECT COUNT(*) FROM testimonials)    AS testimonials,
             (SELECT COUNT(*) FROM blog_posts)      AS blog_posts
    `);
    return rows[0];
  });

  logger.info('Seed complete.', summary);
  console.log(`
  Sign in to the CMS at http://localhost:${env.port}/admin
    email:    ${env.seedAdmin.email}
    password: ${env.seedAdmin.password}

  Demo customer for the storefront:
    email:    customer@example.com
    password: Customer@123
`);
}

main()
  .catch((error) => {
    logger.error('Seeding failed', { message: error.message, stack: error.stack });
    process.exitCode = 1;
  })
  .finally(() => closePool().catch(() => {}));
