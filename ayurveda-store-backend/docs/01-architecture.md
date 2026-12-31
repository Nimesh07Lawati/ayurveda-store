# Architecture

## What this system is

A single-vendor Ayurvedic e-commerce backend made of three cooperating parts
that share one database and one Node process:

| Part | Audience | Protocol | Auth |
|---|---|---|---|
| **REST API** (`/api/v1`) | The Next.js storefront | JSON over HTTP | Bearer access token + refresh cookie |
| **CMS** (`/admin`) | The store owner and staff | Server-rendered HTML | Signed cookie session + CSRF token |
| **Static files** (`/uploads`) | Both | HTTP | None (public assets) |

They are one deployable unit on purpose. A separate CMS service would need its
own auth, its own database connection and its own deploy pipeline to manage
content that only ever belongs to this one store — cost with no benefit at this
size. The split that *does* matter is enforced inside the process: the API
never renders HTML, and the CMS never serves JSON.

## Why these technology choices

**PostgreSQL over MongoDB.** An order is a financial record with real
invariants: stock cannot go negative, a total must equal the sum of its parts,
a coupon must be counted exactly once. Those are transactional constraints, and
Postgres enforces them in the database where they cannot be bypassed by a bug
in application code. See `orders_total_balances` in
[the data model](./02-data-model.md).

**Raw SQL (`pg`) over an ORM.** The product listing combines seven optional
filters, full-text search, trigram fuzzy matching and nine sort options. Every
ORM expresses that as either a string escape hatch or an unreadable builder
chain. Writing the SQL directly means the query that runs is the query in the
file — which matters when you need to read an `EXPLAIN` plan. The cost is that
parameterisation is the programmer's responsibility; `src/config/db.js` is the
only module that talks to the driver, and it only accepts `$1`-style
placeholders.

**Server-rendered CMS over a React admin SPA.** The CMS is forms and tables. A
SPA would add a build step, a second dependency tree, a client-side router and
a token-refresh dance to deliver forms that HTML has done natively for thirty
years. Every CMS action here works without JavaScript; `admin.js` only adds
conveniences (slug preview, confirm dialogs, copy-to-clipboard).

**JavaScript (ESM) over TypeScript.** No build step, so `node src/server.js`
runs the files you edit. Types are documented in JSDoc where they are not
obvious, and every external input is validated at runtime by Zod — which is
what actually protects the database, since TypeScript types vanish at runtime.

## Request lifecycle

Middleware order in `src/app.js` is load-bearing and reads top to bottom as the
path a request takes:

```
            ┌──────────────────────────────────────────────┐
  request → │ 1  trust proxy      real client IP           │
            │ 2  requestContext   assign X-Request-Id      │
            │ 3  helmet           security headers         │
            │ 4  cors             origin allow-list        │
            │ 5  compression                               │
            │ 6  json/urlencoded/cookies   parse body      │
            │ 7  morgan           log (needs parsed body)  │
            │ 8  static /uploads  images bypass the router │
            └──────────────────────────────────────────────┘
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
      /api/v1  (JSON)                 /admin  (HTML)
      ─────────────────               ──────────────────
      apiLimiter                      flash
      route                           csrfToken
      validate(zod)                   requireAdminSession
      requireAuth / optionalAuth      verifyCsrf
      controller                      controller
      service                         service
      db                              db
              └───────────────┬───────────────┘
                              ▼
            ┌──────────────────────────────────────────────┐
            │ notFoundHandler → errorHandler → response     │
            └──────────────────────────────────────────────┘
```

Four details in that ordering are deliberate:

1. **CORS before anything that can reject.** If CORS ran after the rate
   limiter, a 429 would arrive without the `Access-Control-Allow-Origin`
   header and the browser would report an opaque network error instead of the
   real status.
2. **Body parsing before logging.** Morgan's format references request
   properties that only exist once the body is parsed.
3. **Static `/uploads` before the router.** A product image never touches
   route matching, validation or the database.
4. **Error handlers last.** Express identifies the error handler by its
   four-parameter signature, and it only catches what is registered before it.

## Layering

```
routes/        HTTP shape: paths, methods, which middleware applies
   ↓
schema/        Zod contracts — the only place input shape is defined
   ↓
controller/    HTTP concerns: status codes, cookies, redirects, flash
   ↓
service/       Business rules. No req/res. Reusable by API and CMS alike.
   ↓
config/db.js   Parameterised SQL, transactions, the connection pool
   ↓
PostgreSQL     Constraints and triggers that hold regardless of caller
```

The rule that keeps this honest: **a service never touches `req` or `res`.**
That is why `placeOrder` can be called from the storefront checkout and
`verifyCredentials` from both the JSON login and the CMS login form, with no
duplicated logic and no second definition of what a valid password is.

## Where each invariant is enforced

Business rules live at the lowest layer that can guarantee them:

| Rule | Enforced by | Why there |
|---|---|---|
| Email format, password policy, field lengths | Zod schema | Reject before any query runs |
| `total = subtotal − discount + tax + shipping` | CHECK constraint | Cannot be bypassed by any code path |
| Stock never oversold | `SELECT … FOR UPDATE` in a transaction | Needs a lock, not a check |
| One default address per user | Partial unique index + trigger | Declarative, no race |
| `rating_average` matches approved reviews | AFTER trigger | Must be atomic with the review write |
| Order status transitions | `ALLOWED_TRANSITIONS` in the service | Policy, not data integrity |
| Only staff reach the CMS | `requireAdminSession` middleware | Cross-cutting concern |

## Project layout

```
ayurveda-store-backend/
├── src/
│   ├── server.js              boot, graceful shutdown
│   ├── app.js                 middleware assembly
│   ├── routes.js              the whole public API surface, one screen
│   ├── config/
│   │   ├── env.js             every env var, read once, validated
│   │   └── db.js              pool, query(), withTransaction()
│   ├── db/
│   │   ├── migrations/        006 numbered .sql files
│   │   ├── migrate.js         runner with checksum guard
│   │   ├── seed.js            idempotent seeding
│   │   └── seeds/             seed data as plain JS
│   ├── middleware/            auth, validate, error, csrf, flash, upload…
│   ├── modules/               one folder per domain
│   │   ├── auth/              tokens, credentials, sessions
│   │   ├── products/          catalogue reads and writes
│   │   ├── cart/              cart + pricing engine
│   │   ├── orders/            transactional checkout
│   │   ├── content/           CMS read API + cache
│   │   └── admin/             CMS controllers
│   ├── admin/
│   │   ├── views/             EJS templates
│   │   └── public/            CMS stylesheet and progressive JS
│   └── utils/                 logger, errors, response envelope, slug…
├── scripts/smoke-test.js      36 end-to-end checks
├── docs/                      this documentation
└── uploads/                   uploaded images (git-ignored)
```

Modules are organised by **domain, not by technical role**. Everything about
carts — routes, controller, service, pricing — sits in `modules/cart/`, so a
change to how carts work touches one folder instead of five.
