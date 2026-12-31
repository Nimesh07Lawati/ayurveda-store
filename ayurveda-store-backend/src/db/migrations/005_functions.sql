-- ============================================================================
-- 005_functions.sql — derived data maintained by the database
-- ============================================================================
--
-- These rules are enforced in PostgreSQL rather than in Node for two reasons:
-- they must hold regardless of which code path performed the write, and they
-- need to be atomic with the write itself (a rating cache that drifts from
-- the reviews table is worse than no cache).

-- ───────────────────── Human-readable order numbers ─────────────────────────
-- Format: AYU-<year>-<6-digit sequence>, e.g. AYU-2026-000042.
-- A sequence (not count(*) + 1) guarantees two concurrent checkouts can never
-- be handed the same number.

CREATE SEQUENCE order_number_seq START 1;

CREATE OR REPLACE FUNCTION assign_order_number()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
    NEW.order_number := 'AYU-'
      || to_char(now(), 'YYYY') || '-'
      || lpad(nextval('order_number_seq')::TEXT, 6, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER orders_assign_number
  BEFORE INSERT ON orders
  FOR EACH ROW EXECUTE FUNCTION assign_order_number();

-- ─────────────────── Product rating / review-count cache ────────────────────
-- Recomputes products.rating_average and products.review_count from the
-- approved reviews whenever a review is inserted, updated or deleted.
-- Only approved reviews count, so moderating a review immediately moves the
-- public score.

CREATE OR REPLACE FUNCTION refresh_product_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  target_product UUID := COALESCE(NEW.product_id, OLD.product_id);
BEGIN
  UPDATE products p
     SET rating_average = COALESCE(stats.avg_rating, 0),
         review_count   = COALESCE(stats.total, 0)
    FROM (
      SELECT ROUND(AVG(rating)::NUMERIC, 2) AS avg_rating,
             COUNT(*)                       AS total
        FROM reviews
       WHERE product_id = target_product
         AND is_approved
    ) AS stats
   WHERE p.id = target_product;

  RETURN NULL; -- AFTER trigger: return value is ignored.
END;
$$;

CREATE TRIGGER reviews_refresh_product_rating
  AFTER INSERT OR UPDATE OF rating, is_approved OR DELETE ON reviews
  FOR EACH ROW EXECUTE FUNCTION refresh_product_rating();

-- ──────────────────── Order status history + timestamps ─────────────────────
-- Writes an audit row for every status change and stamps the matching
-- lifecycle timestamp, so the application never has to remember to do both.

CREATE OR REPLACE FUNCTION record_order_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO order_status_history (order_id, from_status, to_status)
    VALUES (NEW.id, OLD.status, NEW.status);

    CASE NEW.status
      WHEN 'confirmed' THEN NEW.confirmed_at := COALESCE(NEW.confirmed_at, now());
      WHEN 'shipped'   THEN NEW.shipped_at   := COALESCE(NEW.shipped_at, now());
      WHEN 'delivered' THEN NEW.delivered_at := COALESCE(NEW.delivered_at, now());
      WHEN 'cancelled' THEN NEW.cancelled_at := COALESCE(NEW.cancelled_at, now());
      ELSE NULL;
    END CASE;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER orders_record_status_change
  BEFORE UPDATE OF status ON orders
  FOR EACH ROW EXECUTE FUNCTION record_order_status_change();

-- ───────────────── Single default address per user, per type ────────────────
-- Setting a new default clears the previous one instead of rejecting the
-- write, which is what the UI expects ("make this my default").

CREATE OR REPLACE FUNCTION clear_other_default_addresses()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_default THEN
    UPDATE addresses
       SET is_default = FALSE
     WHERE user_id = NEW.user_id
       AND type = NEW.type
       AND id <> NEW.id
       AND is_default;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER addresses_clear_other_defaults
  AFTER INSERT OR UPDATE OF is_default ON addresses
  FOR EACH ROW EXECUTE FUNCTION clear_other_default_addresses();

-- ─────────────── Single primary image per product (same idea) ───────────────

CREATE OR REPLACE FUNCTION clear_other_primary_images()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_primary THEN
    UPDATE product_images
       SET is_primary = FALSE
     WHERE product_id = NEW.product_id
       AND id <> NEW.id
       AND is_primary;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER product_images_clear_other_primary
  AFTER INSERT OR UPDATE OF is_primary ON product_images
  FOR EACH ROW EXECUTE FUNCTION clear_other_primary_images();

-- ────────────────────────── Reporting views ─────────────────────────────────
-- Read-only helpers the CMS dashboard queries directly.

-- Products at or below their restock threshold.
CREATE VIEW low_stock_products AS
SELECT p.id,
       p.name,
       p.sku,
       p.slug,
       p.stock_quantity,
       p.low_stock_threshold,
       c.name AS category_name
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
 WHERE p.is_active
   AND p.track_inventory
   AND p.stock_quantity <= p.low_stock_threshold
 ORDER BY p.stock_quantity ASC, p.name ASC;

-- Revenue per day for the last 90 days, excluding cancelled/refunded orders.
CREATE VIEW daily_sales AS
SELECT date_trunc('day', placed_at)::DATE AS day,
       COUNT(*)                           AS order_count,
       SUM(total_amount)                  AS revenue,
       SUM(discount_amount)               AS discounts_given,
       ROUND(AVG(total_amount), 2)        AS average_order_value
  FROM orders
 WHERE status NOT IN ('cancelled', 'refunded')
   AND placed_at >= now() - interval '90 days'
 GROUP BY 1
 ORDER BY 1 DESC;

-- Best sellers by units shipped, used by the dashboard and the storefront's
-- "popular" sort.
CREATE VIEW product_sales_summary AS
SELECT p.id            AS product_id,
       p.name,
       p.slug,
       p.price,
       p.stock_quantity,
       COALESCE(SUM(oi.quantity), 0)   AS units_sold,
       COALESCE(SUM(oi.line_total), 0) AS revenue,
       COUNT(DISTINCT oi.order_id)     AS order_count
  FROM products p
  LEFT JOIN order_items oi ON oi.product_id = p.id
  LEFT JOIN orders o ON o.id = oi.order_id
       AND o.status NOT IN ('cancelled', 'refunded')
 GROUP BY p.id, p.name, p.slug, p.price, p.stock_quantity;
