/**
 * On-demand revalidation webhook.
 *
 * Time-based revalidation alone gives the admin a confusing experience: after
 * saving in the CMS they reload the storefront, see no change (the window has
 * not elapsed), reload again later and see stale content once more, because
 * stale-while-revalidate serves the old copy on the first request after expiry
 * and only refreshes on the next one. Two reloads showing old content after a
 * successful save reads as "the CMS is broken".
 *
 * So the backend calls this endpoint after every content write and the matching
 * cache tags are dropped immediately. The `revalidate` windows in lib/queries
 * remain as a backstop for anything that misses the webhook.
 *
 * Authentication is a shared secret compared in constant time. Without it,
 * anyone could force cache purges and turn the cache into a liability.
 */
import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { timingSafeEqual } from 'node:crypto';

/** Tags used by lib/queries. Anything else is rejected rather than ignored. */
const KNOWN_TAGS = new Set(['content', 'catalogue', 'blog']);

function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  // Differing lengths already mean a mismatch, and timingSafeEqual throws on
  // them, so check first.
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const expected = process.env.REVALIDATE_SECRET;

  // Fail closed: with no secret configured the endpoint is disabled, rather
  // than silently accepting every caller.
  if (!expected) {
    return NextResponse.json(
      { revalidated: false, error: 'REVALIDATE_SECRET is not configured.' },
      { status: 503 },
    );
  }

  const provided = request.headers.get('x-revalidate-secret') ?? '';
  if (!secretsMatch(provided, expected)) {
    return NextResponse.json({ revalidated: false, error: 'Unauthorised.' }, { status: 401 });
  }

  let tags: string[];
  try {
    const body = (await request.json()) as { tags?: unknown };
    tags = Array.isArray(body.tags) ? body.tags.filter((tag): tag is string => typeof tag === 'string') : [];
  } catch {
    return NextResponse.json({ revalidated: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const accepted = tags.filter((tag) => KNOWN_TAGS.has(tag));
  if (accepted.length === 0) {
    return NextResponse.json(
      { revalidated: false, error: `No known tags. Expected any of: ${[...KNOWN_TAGS].join(', ')}.` },
      { status: 400 },
    );
  }

  // Next 16 requires a cache profile alongside the tag. `{ expire: 0 }` is the
  // explicit "treat this as stale immediately" form, which is what a CMS save
  // means — the next request must re-fetch rather than serve a stale copy once.
  for (const tag of accepted) revalidateTag(tag, { expire: 0 });

  return NextResponse.json({ revalidated: true, tags: accepted, at: new Date().toISOString() });
}
