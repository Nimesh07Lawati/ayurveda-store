/**
 * Typed access to CMS content blocks.
 *
 * Blocks arrive as `Record<string, unknown>` because their value shape depends
 * on a `block_type` the admin controls. Rather than casting at every call site,
 * these readers coerce once and guarantee a usable value — so a template can
 * write `text(blocks, 'heroTitle', 'Welcome')` and never render `undefined`,
 * `[object Object]`, or crash on a block the admin deleted.
 *
 * That resilience is the point: content is live-editable, so the frontend must
 * tolerate a block being renamed, emptied or mistyped without taking the page
 * down.
 */
import type { ContentBlocks } from './types';

/** A plain string block, with a fallback for when it is missing or empty. */
export function text(blocks: ContentBlocks, key: string, fallback = ''): string {
  const value = blocks?.[key];
  if (typeof value === 'string' && value.trim() !== '') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return fallback;
}

/** A number block (thresholds, counts). */
export function num(blocks: ContentBlocks, key: string, fallback = 0): number {
  const value = Number(blocks?.[key]);
  return Number.isFinite(value) ? value : fallback;
}

/** A boolean block (feature toggles). */
export function bool(blocks: ContentBlocks, key: string, fallback = false): boolean {
  const value = blocks?.[key];
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return ['true', '1', 'yes', 'on'].includes(value.toLowerCase());
  return fallback;
}

/**
 * A `list` block — an array of objects.
 *
 * Returns the fallback when the stored value is not an array, which can happen
 * if an admin saved `{}` into a list block. Entries that are not objects are
 * dropped rather than rendered as garbage.
 */
export function list<T>(blocks: ContentBlocks, key: string, fallback: T[] = []): T[] {
  const value = blocks?.[key];
  if (!Array.isArray(value)) return fallback;
  const cleaned = value.filter((item): item is T => item !== null && typeof item === 'object');
  return cleaned.length > 0 ? cleaned : fallback;
}

/** A `json` block — a single object, e.g. a call-to-action `{ label, href }`. */
export function obj<T extends object>(blocks: ContentBlocks, key: string, fallback: T): T {
  const value = blocks?.[key];
  if (value && typeof value === 'object' && !Array.isArray(value)) return { ...fallback, ...value } as T;
  return fallback;
}
