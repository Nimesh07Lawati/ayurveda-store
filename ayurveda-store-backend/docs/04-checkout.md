# Cart, pricing and checkout

The commercially critical path. Everything here is designed around one
question: can the customer ever be charged a number different from the one
they were shown, or can stock ever go negative?

## Cart ownership

A cart belongs either to a signed-in user (`carts.user_id`) or to an anonymous
visitor holding an opaque `session_token` cookie. `resolveCart()` hides the
distinction, so one set of handlers serves both — which is why every cart route
uses `optionalAuth` rather than `requireAuth`.

A bare `GET /cart` from a visitor with no cookie returns an empty cart
**without writing to the database**. Only an action that needs a cart creates
one. Crawlers therefore cannot fill the table with empty rows.

### Merging on login

When a visitor who already filled a cart signs in, `mergeGuestCartIntoUser()`
runs in a single transaction:

- **No existing user cart** → the guest cart is simply re-owned (`user_id` set,
  `session_token` nulled).
- **Both exist** → quantities are summed per product via
  `ON CONFLICT … DO UPDATE SET quantity = LEAST(quantity + EXCLUDED.quantity, 999)`,
  the guest's coupon carries over only if the user had none, and the guest cart
  is deleted.

One transaction, so a failure can never leave the visitor with two carts
or none.

## Pricing

`calculateTotals()` in `modules/cart/pricing.service.js` is the **single source
of truth** for how a basket becomes a bill. Both the cart preview and the real
checkout call it. That is the only way to guarantee the cart total equals the
charged total.

The order of operations is fixed and load-bearing:

```
1.  subtotal  = Σ (unit_price × quantity)
2.  discount  = coupon applied to subtotal, capped at max_discount_amount,
                and never more than the subtotal itself
3.  tax       = tax% × (subtotal − discount)        ← tax follows the discount
4.  shipping  = flat rate, waived when (subtotal − discount) ≥ threshold
                                                     ← a coupon can lose you
                                                        free shipping
5.  total     = subtotal − discount + tax + shipping
```

Steps 3 and 4 are the ones people get wrong. Taxing before the discount
overcharges. Testing the free-shipping threshold against the *undiscounted*
subtotal would promise free shipping on an order that, after the coupon, falls
below the threshold.

Every amount is rounded to 2 decimal places **at the point it is produced**, so
the stored figures satisfy `orders_total_balances` exactly rather than
approximately:

```js
export const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
```

### Worked example

Two units of a Rs. 899 product with `WELCOME10` (10% off, max Rs. 300,
minimum Rs. 500), 13% VAT, Rs. 150 shipping, free above Rs. 2000:

| Step | Calculation | Result |
|---|---|---|
| Subtotal | 899 × 2 | 1798.00 |
| Discount | 10% of 1798 = 179.80, under the 300 cap | 179.80 |
| Taxable base | 1798 − 179.80 | 1618.20 |
| Tax | 13% of 1618.20 | 210.37 |
| Shipping | 1618.20 < 2000, so charged | 150.00 |
| **Total** | 1798 − 179.80 + 210.37 + 150 | **1978.57** |

These are the actual figures this system produces; the arithmetic identity is
asserted by the smoke test on every run.

### Coupon validation

`resolveCoupon()` checks, in order: the code exists, is active, has started,
has not expired, has not hit its global usage limit, meets the minimum order
value, and has not exceeded this customer's per-user limit (counted from
non-cancelled orders). Each failure produces its own specific message, because
"invalid coupon" tells the customer nothing actionable.

A coupon that becomes invalid while a cart sits open does **not** break the cart
read — `getCartDetail` catches the failure, drops the coupon and reports
`couponError`. The cart must still render.

## Checkout

`placeOrder()` runs entirely inside one transaction and must hold five
invariants together:

1. Stock is never oversold, even under concurrency.
2. Totals are recomputed server-side from live prices — the client's numbers
   are never trusted.
3. Product details are snapshotted so later catalogue edits cannot rewrite
   history.
4. Coupon usage is counted exactly once.
5. The cart is emptied only if all of the above succeeded.

```
BEGIN
 ├─ 1. read cart_items
 ├─ 2. SELECT … FROM products WHERE id = ANY($1) ORDER BY id FOR UPDATE
 │        ← locks every product in the cart, in id order
 ├─ 3. validate availability against the LOCKED rows
 ├─ 4. re-validate the coupon, recompute totals server-side
 ├─ 5. INSERT INTO orders            (order_number from the sequence trigger)
 ├─ 6. INSERT INTO order_items       (snapshot name, sku, slug, image, price)
 │     UPDATE products SET stock = stock − qty, units_sold = units_sold + qty
 ├─ 7. UPDATE coupons SET times_used = times_used + 1
 ├─ 8. DELETE FROM cart_items
 └─ 9. INSERT INTO order_status_history  ('pending', 'Order placed')
COMMIT
```

### How oversell is actually prevented

Step 2 is the whole mechanism. `SELECT … FOR UPDATE` takes a row lock on every
product in the cart before stock is checked. A second checkout for the same
product **blocks** until the first commits, then re-reads the decremented stock
and fails cleanly.

`ORDER BY id` is not cosmetic. Two concurrent carts holding overlapping
products would deadlock if each locked rows in a different order; locking in a
deterministic order makes that impossible.

**This is verified, not assumed.** Two simultaneous checkouts for the last unit
in stock produce:

```
cart1 -> OK AYU-2026-000004
cart2 -> REJECTED: "Aloe Vera Gel" sold out while you were checking out.
final stock: 0        units sold in orders: 1
```

Exactly one order, stock at zero, and the loser got a message that explains
what happened rather than a generic error.

### Why checkout accepts no prices

The request body carries contact details and a shipping address — nothing else.
No prices, no totals, no line items. Everything financial is read from the
database inside the transaction. A tampered request cannot change what is
charged because nothing about money is taken from it.

Blocking problems (out of stock, delisted product) are surfaced *before* the
transaction opens, via `getCartDetail().issues`, so the customer gets the
specific reason rather than a rolled-back generic failure.

## Order status lifecycle

```
   pending ──► confirmed ──► processing ──► shipped ──► delivered
      │            │             │             │            │
      └────────────┴─────────────┘             └────────────┴──► refunded
                   ▼
               cancelled
```

Transitions are declared in `ALLOWED_TRANSITIONS` and enforced by
`updateOrderStatus()`. An illegal jump (`delivered → pending`) is rejected with
the permitted options listed. The CMS only renders the transitions the service
would accept, so an admin never sees a button that produces an error.

**Cancelling or refunding returns the reserved stock** to the catalogue and
decrements `units_sold`, inside the same transaction as the status change.

The `record_order_status_change()` trigger writes the history row and stamps
the matching lifecycle timestamp automatically; the service then enriches that
row with who made the change and why. Application code cannot forget to do
both, because the database does the first half.

## Payment

Payment is modelled but intentionally not integrated. `payment_method`
(`cod`, `esewa`, `khalti`, `card`, `bank_transfer`) and `payment_status`
(`unpaid`, `paid`, `failed`, `refunded`, `partially_refunded`) are recorded,
and `payment_reference` holds a gateway transaction id.

**Cash on delivery works end to end today.** The other methods record the
customer's choice and leave the order `unpaid` for an admin to confirm in the
CMS once payment clears.

Wiring a real gateway means adding one webhook endpoint that calls the existing
`updatePaymentStatus(orderId, 'paid', reference)` — the data model and the
admin UI for it are already in place. See
[deployment](./06-deployment.md#integrating-a-payment-gateway).
