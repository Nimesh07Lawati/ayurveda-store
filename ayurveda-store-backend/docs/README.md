# Technical documentation

Read in order for a full picture, or jump to what you need.

| # | Document | Covers |
|---|---|---|
| 1 | [Architecture](./01-architecture.md) | How the three parts fit together, why each technology was chosen, request lifecycle, layering, project layout |
| 2 | [Data model](./02-data-model.md) | 27 tables, the snapshot-vs-reference decision, the three CMS content stores, triggers, constraints, search, migrations |
| 3 | [Authentication & security](./03-authentication.md) | Token strategy, refresh rotation and theft detection, CSRF, password handling, rate limiting, injection and upload safety |
| 4 | [Cart, pricing & checkout](./04-checkout.md) | Pricing order of operations, worked example, the transaction that prevents overselling, order lifecycle |
| 5 | [The CMS](./05-cms.md) | What is editable, how content blocks work, roles, safety rails, **connecting the Next.js frontend** |
| 6 | [Deployment & operations](./06-deployment.md) | Setup, environment variables, production checklist, scaling, monitoring, known gaps |
| 7 | [API reference](./07-api-reference.md) | Every endpoint, parameters, payloads, error codes |

## Quick orientation

```
Storefront (Next.js :3000)          CMS (server-rendered :4000/admin)
        │                                        │
        │  JSON + Bearer token                   │  HTML + cookie session
        └──────────────┬─────────────────────────┘
                       ▼
            Express API (:4000)  ── services ──► PostgreSQL
```

The storefront reads content the admin edits in the CMS; both share one
database and one Node process. See [Architecture](./01-architecture.md) for why.

## If you are…

- **Wiring up the frontend** → [CMS § Connecting the storefront](./05-cms.md#connecting-the-storefront), then the [API reference](./07-api-reference.md)
- **Deploying** → [Deployment](./06-deployment.md), especially the production checklist
- **Adding a feature** → [Architecture § Layering](./01-architecture.md#layering) and [§ Where each invariant is enforced](./01-architecture.md#where-each-invariant-is-enforced)
- **Reviewing the money path** → [Checkout](./04-checkout.md)
- **Reviewing security** → [Authentication & security](./03-authentication.md)
