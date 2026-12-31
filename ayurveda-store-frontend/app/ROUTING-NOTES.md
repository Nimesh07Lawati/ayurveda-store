# Routing notes

## Why there is no root `loading.tsx`

An `app/loading.tsx` was tried and removed. A root loading file wraps the whole
tree in a Suspense boundary, which makes Next.js **flush the response shell
early**. Once the first byte is sent the HTTP status is committed, so a later
`notFound()` can still render the 404 *page* but can no longer set the 404
*status*.

The symptom is subtle and easy to ship: every missing product, draft post and
unknown slug returned `200 OK` with "We couldn't find that page" in the body.
Browsers look fine; search engines index the 404s as real pages.

Measured directly:

```
            with app/loading.tsx     without
/products/not-a-real-product   200       404
/definitely-not-a-page         200       404
/blog/<a draft>                200       404
```

A segment-scoped `loading.tsx` has the same problem wherever a child route can
`notFound()` — `app/products/loading.tsx` would break `/products/[slug]`, and
`app/blog/loading.tsx` would break `/blog/[slug]`.

Loading feedback is therefore handled **inside** components instead:

- `Skeleton` placeholders in the client pages that fetch after mount
  (`/cart`, `/checkout`, `/account`, `/orders/confirmation`)
- `Spinner` inside buttons and the catalogue toolbar during transitions
- `useTransition` in the filter controls, which dims the grid while the server
  component re-renders

If a future page genuinely needs a route-level loading state, give it its own
`loading.tsx` in a segment with no `notFound()` descendants, and re-run
`npm run check` to confirm the 404 statuses still hold.

## Route precedence

`app/[slug]/page.tsx` serves CMS pages (privacy, shipping, returns, faq, and
anything the admin adds). Next matches static segments before dynamic ones, so
`/cart`, `/products`, `/blog`, `/login` and the rest resolve to their own files;
only unmatched single-segment paths reach the CMS handler, and an unknown slug
404s there.
