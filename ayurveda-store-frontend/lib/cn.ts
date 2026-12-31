/**
 * Conditional className joiner.
 *
 * A six-line local helper instead of `clsx` — this is the only thing the
 * dependency would be used for, and a dependency that saves six lines is not
 * worth the install.
 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
