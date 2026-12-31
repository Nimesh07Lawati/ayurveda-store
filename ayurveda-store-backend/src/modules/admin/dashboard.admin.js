/**
 * CMS dashboard.
 *
 * Deliberately one page of numbers an owner actually acts on: today's and this
 * month's revenue, what needs attention (pending orders, unmoderated reviews,
 * unread messages), what is running out, and what is selling. The reporting
 * views created in migration 005 do the aggregation work.
 */
import { queryOne, queryMany } from '../../config/db.js';
import asyncHandler from '../../utils/async-handler.js';
import { renderPage } from './admin.helpers.js';

export const showDashboard = asyncHandler(async (_req, res) => {
  const [revenue, orderStats, catalogue, lowStock, recentOrders, topProducts, salesTrend, recentActivity] =
    await Promise.all([
      // Revenue windows in one pass. FILTER avoids three separate scans.
      queryOne(`
        SELECT COALESCE(SUM(total_amount) FILTER (WHERE placed_at >= date_trunc('day', now())), 0)   AS today,
               COALESCE(SUM(total_amount) FILTER (WHERE placed_at >= date_trunc('week', now())), 0)  AS this_week,
               COALESCE(SUM(total_amount) FILTER (WHERE placed_at >= date_trunc('month', now())), 0) AS this_month,
               COALESCE(SUM(total_amount), 0)                                                       AS all_time,
               COALESCE(SUM(total_amount) FILTER (
                 WHERE placed_at >= date_trunc('month', now() - interval '1 month')
                   AND placed_at <  date_trunc('month', now())
               ), 0)                                                                                AS last_month
          FROM orders
         WHERE status NOT IN ('cancelled', 'refunded')
      `),

      queryOne(`
        SELECT COUNT(*)::int                                            AS total,
               COUNT(*) FILTER (WHERE status = 'pending')::int          AS pending,
               COUNT(*) FILTER (WHERE status = 'processing')::int       AS processing,
               COUNT(*) FILTER (WHERE status = 'shipped')::int          AS shipped,
               COUNT(*) FILTER (WHERE status = 'delivered')::int        AS delivered,
               COUNT(*) FILTER (WHERE placed_at >= date_trunc('day', now()))::int AS today,
               COALESCE(ROUND(AVG(total_amount) FILTER (
                 WHERE status NOT IN ('cancelled', 'refunded')
               ), 2), 0)                                               AS average_value
          FROM orders
      `),

      queryOne(`
        SELECT (SELECT COUNT(*)::int FROM products WHERE is_active)             AS active_products,
               (SELECT COUNT(*)::int FROM products WHERE NOT is_active)         AS inactive_products,
               (SELECT COUNT(*)::int FROM categories WHERE is_active)           AS categories,
               (SELECT COUNT(*)::int FROM users WHERE role = 'customer')        AS customers,
               (SELECT COUNT(*)::int FROM blog_posts WHERE status = 'published') AS published_posts,
               (SELECT COUNT(*)::int FROM blog_posts WHERE status = 'draft')     AS draft_posts,
               (SELECT COUNT(*)::int FROM newsletter_subscribers WHERE is_subscribed) AS subscribers
      `),

      queryMany('SELECT * FROM low_stock_products LIMIT 8'),

      queryMany(`
        SELECT o.id, o.order_number, o.customer_name, o.status, o.payment_status,
               o.total_amount, o.placed_at,
               (SELECT COUNT(*)::int FROM order_items WHERE order_id = o.id) AS item_count
          FROM orders o
         ORDER BY o.placed_at DESC
         LIMIT 8
      `),

      queryMany(`
        SELECT name, slug, units_sold, revenue, stock_quantity
          FROM product_sales_summary
         WHERE units_sold > 0
         ORDER BY units_sold DESC
         LIMIT 6
      `),

      // Last 14 days of revenue, zero-filled so the sparkline has no gaps.
      queryMany(`
        SELECT d::date                                   AS day,
               COALESCE(SUM(o.total_amount), 0)          AS revenue,
               COUNT(o.id)::int                          AS orders
          FROM generate_series(now() - interval '13 days', now(), interval '1 day') AS d
          LEFT JOIN orders o
                 ON date_trunc('day', o.placed_at) = date_trunc('day', d)
                AND o.status NOT IN ('cancelled', 'refunded')
         GROUP BY d
         ORDER BY d
      `),

      queryMany(`
        SELECT action, entity_type, entity_label, user_email, created_at
          FROM audit_logs
         ORDER BY created_at DESC
         LIMIT 8
      `),
    ]);

  // Month-over-month change, guarding against a zero baseline.
  const lastMonth = Number(revenue.last_month);
  const thisMonth = Number(revenue.this_month);
  const monthChange = lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : null;

  const peakRevenue = Math.max(...salesTrend.map((d) => Number(d.revenue)), 1);

  return renderPage(res, 'pages/dashboard', {
    title: 'Dashboard',
    subtitle: 'Your store at a glance',
    revenue,
    orderStats,
    catalogue,
    lowStock,
    recentOrders,
    topProducts,
    salesTrend,
    peakRevenue,
    recentActivity,
    monthChange,
  });
});

export default { showDashboard };
