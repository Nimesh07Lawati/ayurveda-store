# Authentication and security

Two different auth mechanisms for two different consumers. The storefront is a
JavaScript client that can hold a token in memory; the CMS is a browser
following redirects that cannot.

## Storefront: access token + refresh cookie

```
  POST /auth/login
        │
        ├──► response body  { accessToken }     ── held in memory by the client,
        │                                           sent as Authorization: Bearer
        │
        └──► Set-Cookie: ayur_refresh_token     ── httpOnly, SameSite, 30 days
                                                    JavaScript cannot read it
```

The split exists because the two tokens have opposite requirements.

**Access token** — a JWT, 15-minute lifetime. Verifying it is a signature check
with no database round-trip, which is what makes it cheap enough to validate on
every request. Because it is stateless it cannot be revoked, so it expires
quickly.

**Refresh token** — deliberately *not* a JWT. A 64-byte random string whose
SHA-256 hash alone is stored in `refresh_tokens`. A database dump therefore
yields no usable sessions. It lives in an httpOnly cookie, so script injected
into the page cannot exfiltrate it — which is the whole point of not putting
the long-lived credential in `localStorage`.

### Rotation and theft detection

Every call to `POST /auth/refresh` revokes the presented token and issues a new
one. Each token carries a `family_id` identifying the login it descends from.

If a token that was *already revoked* is presented again, that means two
parties hold tokens from the same family — a replay, and a strong signal of
theft. The response revokes **the entire family**:

```js
if (stored.revoked_at) {
  await query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 …');
  throw new UnauthorizedError('Refresh token reuse detected. Please sign in again.');
}
```

Both the attacker and the legitimate user are signed out. The real user
re-authenticates with their password; the attacker cannot.

### Why `req.user` is re-read from the database

`requireAuth` does not trust the token payload for user state. It loads the row:

```js
const payload = verifyAccessToken(token);
req.user = await loadActiveUser(payload.sub);   // throws if deleted or disabled
```

Without this, deactivating an account would leave it working for up to 15
minutes. The CMS "deactivate user" action also revokes that user's refresh
tokens, so both halves of the session die together.

## CMS: signed cookie session

The CMS gets a separate JWT in an httpOnly cookie (`ayur_admin_session`,
12-hour lifetime) with a distinct JWT **audience** claim
(`ayurveda-store:cms` vs `ayurveda-store:api`). The audience check is what
stops an API access token being replayed as a CMS session or vice versa, even
though both are signed with the same secret.

`requireAdminSession` redirects to the login page rather than returning JSON,
because the consumer renders HTML. It also rejects `customer`-role accounts:
valid credentials are not sufficient, the role must be `staff` or `admin`.

## CSRF protection

The API does not need CSRF protection — it authenticates with a bearer header,
which a cross-site form submission cannot set. **The CMS does**, because it
authenticates with a cookie the browser attaches automatically. Without a
token, any page an admin visited while signed in could POST to
`/admin/products/:id/delete` on their behalf.

The implementation is a signed double-submit cookie: a random 32-byte token is
placed in an httpOnly cookie *and* rendered into a hidden form field. Both must
match. An attacker's page can cause the cookie to be sent but cannot read it to
populate the field, because the same-origin policy forbids reading another
origin's cookies.

Comparison uses `crypto.timingSafeEqual`, so a token cannot be recovered
byte-by-byte by measuring response times.

Verified by the smoke test: a CMS POST with no token and one with a wrong token
both return `403`.

## Password handling

- **bcrypt, 12 rounds** (configurable via `BCRYPT_ROUNDS`).
- **Maximum length 72 characters** — bcrypt silently truncates beyond 72 bytes,
  so accepting a longer password would mean ignoring its tail. Rejecting is
  honest; truncating is not.
- **Policy**: 8+ characters with at least one letter and one digit. Length
  contributes more entropy than character-class rules, so the floor is length.

### Two deliberate anti-enumeration measures

**Identical error for unknown email and wrong password.** Both produce
`Incorrect email or password.` Distinguishing them would let an attacker
enumerate which addresses have accounts.

**Constant-time failure.** When the email does not exist, the code still runs
a bcrypt comparison against a dummy hash:

```js
const hash = user?.password_hash ?? '$2b$12$invalidinvalid…';
const matches = await bcrypt.compare(password, hash);
```

Without this, "no such user" would return in microseconds while "wrong
password" took ~200 ms, and the timing difference alone would reveal which
addresses are registered.

## Rate limiting

Three tiers, because the cost of abuse differs sharply by endpoint:

| Limiter | Window | Limit | Applied to |
|---|---|---|---|
| `apiLimiter` | 15 min | 600 | The whole `/api/v1` surface |
| `authLimiter` | 15 min | 10 | Login and registration |
| `writeLimiter` | 1 hour | 20 | Contact form, newsletter, review submission |

`authLimiter` keys on **submitted email + client IP**, not IP alone. An office
behind one NAT should not be locked out because a colleague mistyped a
password, and an attacker rotating IPs should still be throttled per account.
`skipSuccessfulRequests` means normal users never accumulate against it.

## Input validation

Every external input is parsed by a Zod schema before a controller sees it.
`validate({ body, query, params })` **replaces** each part with the parsed
result, so downstream code works with coerced, trimmed, defaulted values and
never re-checks types.

Failures become a `422` listing each offending field:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "field": "minPrice", "message": "minPrice cannot be greater than maxPrice" }]
  }
}
```

Note on Express 5: `req.query` is a getter and cannot be assigned, so validated
query parameters are exposed as **`req.validatedQuery`**. Handlers read that,
not `req.query`.

The CMS uses `safeParseForm`, which returns field errors instead of throwing, so
a rejected submission re-renders the form with the admin's input intact rather
than discarding their work.

## SQL injection

`src/config/db.js` is the only module that talks to the driver, and every value
is bound as a parameter. No SQL string is ever built by concatenating user
input.

Two places interpolate into SQL, both from fixed allow-lists, never from
request data:

1. **Sort order** — `resolveSort()` maps a client's `sort` key through
   `SORT_OPTIONS`; anything unrecognised falls back to the default.
2. **Table names** in `uniqueSlug(table, …)` — callers pass a string literal.

## Upload safety

- Accepted MIME types are allow-listed (JPEG, PNG, WebP, GIF, AVIF).
- **The original filename is never used on disk.** It is attacker-controlled and
  could contain path separators; files are stored as
  `<base36-timestamp>-<random>.<ext>` with the extension derived from our own
  MIME map. The original is kept in `media_assets.original_name` for display.
- Size capped at `MAX_UPLOAD_MB` (default 5 MB), max 10 files per request.
- `deleteUploadedFile()` resolves the path and refuses anything that escapes
  the uploads directory — defence in depth against traversal.

## Other protections

**Open-redirect guard.** The login form's `?next=` parameter is validated:

```js
if (!value.startsWith('/') || value.startsWith('//')) return '/admin';
if (!value.startsWith('/admin')) return '/admin';
```

This rejects absolute URLs and protocol-relative `//evil.example` alike, so the
login page cannot be turned into a phishing redirect.

**Error-response hygiene.** The central handler reveals nothing internal in
production. Unrecognised exceptions are logged with their stack and reported as
a plain `500`; database constraint codes map to friendly messages, with the
constraint name included only outside production.

**Guest order lookup requires both** the order number and the email it was
placed with, so an order number alone leaks nothing.

**The contact form has a honeypot** — a hidden `website` field real users never
fill in. A bot that fills every input receives `201` so it believes it
succeeded, but nothing is stored.

**Unsubscribe is response-identical** whether or not the address was on the
list, so it cannot be used to test for subscribers.

**`search_document`** (the internal tsvector) is deleted from product payloads
before they are sent; the smoke test asserts it never leaks.
