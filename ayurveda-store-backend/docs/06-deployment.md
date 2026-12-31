# Deployment and operations

## Local setup from scratch

```bash
cd ayurveda-store-backend
npm install
cp .env.example .env          # then edit — see below
npm run db:create             # CREATE DATABASE if absent
npm run db:migrate            # apply all migrations
npm run db:seed               # catalogue + CMS content + admin user
npm run dev                   # http://localhost:4000
```

`npm run setup` runs the three database steps in order.

### Generating secrets

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Run it twice — `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` must differ. In
development a short or default secret only warns; in production it refuses to
boot.

### Two local gotchas

**Port 4000, not 5000.** macOS AirPlay Receiver occupies port 5000 and answers
with `403 Server: AirTunes`, which looks like an application bug. That is why
this project defaults to 4000. To use 5000, turn off AirPlay Receiver in
System Settings → General → AirDrop & Handoff.

**Homebrew PostgreSQL has no `postgres` role.** It creates a superuser named
after your macOS account. If `db:create` fails to authenticate, set:

```ini
DATABASE_URL=postgresql://<your-username>@localhost:5432/ayurveda_store
PGUSER=<your-username>
PGPASSWORD=
```

## Environment variables

| Variable | Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | `production` enables strict secrets, JSON logs, secure cookies |
| `PORT` | `4000` | |
| `API_URL` | `http://localhost:4000` | Used in the API index response |
| `DATABASE_URL` | — | Takes precedence over the `PG*` variables |
| `PGHOST` `PGPORT` `PGUSER` `PGPASSWORD` `PGDATABASE` | localhost / 5432 / postgres / postgres / ayurveda_store | Used when `DATABASE_URL` is unset |
| `PGSSL` | `false` | Set `true` for managed Postgres (Neon, RDS, Supabase) |
| `PG_POOL_MAX` | `10` | Keep `instances × PG_POOL_MAX` under the server's `max_connections` |
| `JWT_ACCESS_SECRET` | — | **Required.** ≥32 chars |
| `JWT_REFRESH_SECRET` | — | **Required.** ≥32 chars, must differ |
| `ACCESS_TOKEN_TTL` | `15m` | |
| `REFRESH_TOKEN_TTL_DAYS` | `30` | |
| `BCRYPT_ROUNDS` | `12` | |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated. **Must include your deployed storefront** |
| `COOKIE_SAMESITE` | unset (`lax`) | Set `none` only when the storefront is on a different registrable domain; requires HTTPS |
| `COOKIE_DOMAIN` | unset | e.g. `.example.com` to share cookies across subdomains |
| `REVALIDATE_SECRET` | unset | Shared secret for the storefront's `/api/revalidate` webhook; must match the frontend |
| `STOREFRONT_REVALIDATE_URL` | `<FRONTEND_URL>/api/revalidate` | Override if the webhook lives elsewhere |
| `FRONTEND_URL` | `http://localhost:3000` | "View store" links in the CMS |
| `UPLOAD_DIR` | `uploads` | |
| `MAX_UPLOAD_MB` | `5` | |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | admin@ayurveda.com / Admin@12345 / Store Admin | Seed only. **Change before any public deploy** |
| `CURRENCY` / `CURRENCY_SYMBOL` | `NPR` / `Rs.` | |
| `TAX_PERCENT` | `13` | |
| `FREE_SHIPPING_THRESHOLD` | `2000` | |
| `SHIPPING_FLAT_RATE` | `150` | |
| `LOG_LEVEL` | `debug` dev / `info` prod | |
| `DISABLE_RATE_LIMIT` | unset | `true` disables limiting in development only |

## Production checklist

- [ ] `NODE_ENV=production`
- [ ] Fresh `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`, different from each other
- [ ] `ADMIN_PASSWORD` changed, then sign in and change it again from the CMS
- [ ] `CORS_ORIGINS` lists the real storefront origin — nothing else
- [ ] `PGSSL=true` if the database is managed
- [ ] HTTPS terminated upstream (cookies are `secure` + `SameSite=strict` in production and will not be sent over plain HTTP)
- [ ] `trust proxy` matches your proxy depth (currently `1`)
- [ ] Automated database backups enabled
- [ ] `/api/v1/health` wired as the load-balancer health check
- [ ] Uploads on a persistent volume or object storage (see below)
- [ ] A process supervisor restarts on exit (systemd, PM2, or the platform's own)

## Graceful shutdown

On `SIGTERM`/`SIGINT` the server stops accepting connections, lets in-flight
requests finish, closes the pool, then exits — with a 10-second cap so a hung
request cannot block a deploy forever. `keepAliveTimeout` is 65 s, slightly
above the typical 60 s load-balancer idle timeout, so the balancer closes idle
connections first and a response is never cut mid-flight.

## Running more than one process

Three things to know before scaling past a single instance.

**1. The content cache is per-process.** `content.service.js` caches for 60 s
and clears on every CMS write — but only in the worker that handled the write.
Other workers serve stale content until their own TTL expires. For a
single-vendor store this is usually acceptable: the worst case is one minute.
To make it immediate, replace the `Map` with Redis and publish the
invalidation, or run the CMS on a single instance.

**2. Everything else is already stateless.** Sessions are JWTs, flash messages
are cookies, refresh tokens live in the database. There is no session store to
share.

**3. Uploads are on local disk.** `uploads/` must be a persistent shared volume,
or you should move to object storage. The abstraction point is
`middleware/upload.js` — swapping `multer.diskStorage` for an S3 engine and
changing `publicUrlFor()` is the whole change; nothing else references the
filesystem.

**4. Size the pool.** `instances × PG_POOL_MAX` must stay below the database's
`max_connections`.

## Database operations

```bash
npm run db:migrate:status                     # what is applied
pg_dump ayurveda_store > backup.sql           # backup
psql ayurveda_store < backup.sql              # restore
npm run db:reset                              # DEV ONLY: drop schema and re-seed
```

`db:reset` refuses to run with `NODE_ENV=production`.

Re-running `npm run db:seed` is safe at any time. Every insert is an upsert on a
natural key, and crucially **it never overwrites the `value` of a setting or
content block** — only their metadata (label, help text, input type). An
admin's edits survive a re-seed; adding new seed rows does not revert their
copy.

### Housekeeping

Two cleanup functions exist but are not scheduled. Wire them to a cron job if
the tables grow:

- `purgeExpiredTokens()` — deletes refresh tokens expired over 7 days ago
- `purgeStaleGuestCarts()` — deletes anonymous carts untouched for 30 days

## Monitoring

`GET /api/v1/health` returns `200` with `status: "ok"` normally, and `503` with
`status: "degraded"` when PostgreSQL is unreachable — a process that cannot
reach its database is not healthy and should leave the rotation.

Production logs are one JSON object per line for ingestion without a custom
parser. Every line carries the `requestId` echoed in the `X-Request-Id`
response header, so a customer's "it failed at 14:32" maps to an exact trace.
Queries slower than 300 ms are logged as `Slow query` with the statement
truncated.

## Verifying a deployment

```bash
npm start          # in one terminal
npm run smoke      # in another
```

36 checks covering health, catalogue, search, content API, auth, cart,
pricing arithmetic, checkout, CMS login, CSRF enforcement and content
propagation. The suite is idempotent — it restores any content it edits, so it
is safe to run against staging repeatedly.

```bash
SMOKE_BASE_URL=https://api.example.com npm run smoke
```

Note that it signs in with `ADMIN_EMAIL`/`ADMIN_PASSWORD` and creates a real
order, so prefer staging over production.

## Integrating a payment gateway

Cash on delivery works end to end. The other methods record the customer's
choice and leave the order `unpaid` for manual confirmation in the CMS.

To wire eSewa, Khalti or Stripe:

1. On checkout, if `paymentMethod !== 'cod'`, create a gateway payment intent
   and return its redirect URL alongside the order.
2. Add `POST /api/v1/payments/:provider/webhook`, **verify the signature**, and
   call the existing `updatePaymentStatus(orderId, 'paid', reference)`.
3. Optionally advance the order to `confirmed` on success via
   `updateOrderStatus`.

The data model (`payment_status`, `payment_reference`), the service functions
and the CMS payment panel already exist — only the provider call and the
webhook are missing.

## Known gaps

Honest list of what is not built:

- **No transactional email.** Order confirmations are not sent. The schema and
  the `order_notification_email` setting are in place; add Nodemailer or a
  provider SDK and call it after `placeOrder` commits.
- **No payment gateway**, as above.
- **No password reset flow.** Users can change a password when signed in, but
  there is no "forgot password" email. Adding it needs a `password_resets`
  table and the email sender above.
- **No image resizing.** Uploads are stored as sent. Adding `sharp` to generate
  thumbnails would reduce storefront payloads.
- **Storefront integration caveats.** A storefront on a *different domain* from
  the API needs `COOKIE_SAMESITE=none` over HTTPS, or the browser silently
  withholds the cart and session cookies. Same registrable domain needs nothing.
- **No automated test suite beyond the smoke test.** The smoke test covers the
  critical paths end to end; unit tests around the pricing service and the
  order state machine would be the highest-value addition.
- **Content cache is per-process**, as above.
