# AyurVeda Store — Backend & CMS

REST API and content management system for a single-vendor Ayurvedic
e-commerce store. Node.js, Express 5, PostgreSQL 16.

> 📘 **Full technical documentation is in [`docs/`](./docs/README.md).**

## What this gives you

- **REST API** at `/api/v1` — catalogue with full-text and typo-tolerant
  search, guest and member carts, transactional checkout, reviews, blog,
  CMS-driven content
- **Admin CMS** at `/admin` — a server-rendered panel where the store owner
  edits products, orders, site copy, pages, navigation, blog and settings
  without a developer or a redeploy
- **PostgreSQL schema** — 27 tables with constraints and triggers that enforce
  the rules the business depends on, not just the ones the code remembers

## Quick start

```bash
npm install
cp .env.example .env
# generate two different secrets:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
npm run setup          # create database, migrate, seed
npm run dev
```

| | |
|---|---|
| API | http://localhost:4000/api/v1 |
| Health | http://localhost:4000/api/v1/health |
| **CMS** | **http://localhost:4000/admin** |
| CMS login | `admin@ayurveda.com` / `Admin@12345` |
| Demo customer | `customer@example.com` / `Customer@123` |

> **Port 4000, not 5000** — macOS AirPlay Receiver occupies 5000 and answers
> with a confusing `403`.
>
> **Homebrew PostgreSQL** has no `postgres` role; it uses your macOS username.
> Set `PGUSER` accordingly if `db:create` cannot authenticate.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Start with file watching |
| `npm start` | Start normally |
| `npm run setup` | `db:create` + `db:migrate` + `db:seed` |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:migrate:status` | List applied and pending |
| `npm run db:seed` | Seed (idempotent — never overwrites edited content) |
| `npm run db:reset` | **Dev only.** Drop schema, re-migrate, re-seed |
| `npm run smoke` | 36 end-to-end checks against a running server |

## Verifying it works

```bash
npm start      # terminal 1
npm run smoke  # terminal 2
```

```
  36 passed, 0 failed
```

The suite covers health, catalogue, fuzzy search, the content API, auth and
token rotation, cart and coupon arithmetic, checkout with stock movement, CMS
login, CSRF enforcement, and a content edit propagating to the public API. It
restores anything it changes, so it is repeatable.

## Project structure

```
src/
├── server.js       boot and graceful shutdown
├── app.js          middleware assembly (order matters — see docs)
├── routes.js       the entire public API surface in one file
├── config/         env validation, PostgreSQL pool
├── db/             migrations, runner, seeds
├── middleware/     auth, validation, errors, CSRF, flash, uploads
├── modules/        one folder per domain (auth, products, cart, orders, …)
├── admin/          CMS views and assets
└── utils/          logger, error taxonomy, response envelope, slugs
```

## Connecting the Next.js storefront

The frontend in `../ayurveda-store-frontend` still hard-codes its copy and
product data. One call replaces most of the shared chrome:

```ts
const { data } = await fetch(`${API}/api/v1/content/bootstrap`).then(r => r.json());
// data.settings, data.navigation, data.blocks, data.categories
```

Set `CORS_ORIGINS` to include the storefront origin, and send
`credentials: 'include'` on any request that touches the cart.

Step-by-step migration order is in
[docs § Connecting the storefront](./docs/05-cms.md#connecting-the-storefront).

## Not built yet

Transactional email, a live payment gateway (COD works; others record intent),
password reset, and image resizing. Each is scoped in
[docs § Known gaps](./docs/06-deployment.md#known-gaps).
