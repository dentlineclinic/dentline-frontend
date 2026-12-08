/**
 * Safe display-formatting utilities for optional strings.
 *
 * Every helper accepts `string | undefined | null` and never throws,
 * returning a stable display fallback instead. These are display-only:
 * they never generate IDs or mutate API data.
 */

/**
 * Safely slice a string without throwing errors if undefined/null.
 * Returns '' for null or undefined.
 */
export const safeSlice = (str: string | undefined | null, length: number = 8): string => {
  if (!str) return '';
  return str.slice(0, length);
};

/**
 * Safely convert an optional string to uppercase.
 * Returns '' for null or undefined.
 */
export const safeToUpperCase = (str: string | undefined | null): string => {
  if (!str) return '';
  return str.toUpperCase();
};

/**
 * Safely get initials from a name for avatar display.
 *
 * - Missing, null, or blank (whitespace-only) name → 'U'
 * - One word → first character of that word
 * - Multiple words → first character of the first and last words
 *
 * Splits on any whitespace (spaces, tabs, newlines), not just ' '.
 */
export const getSafeInitials = (name: string | undefined | null): string => {
  if (!name) return 'U';

  // Split on any whitespace and drop empty parts
  const parts = name.trim().split(/\s+/).filter(Boolean);

  // Blank or whitespace-only name
  if (parts.length === 0) return 'U';

  // Single word → its first character
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }

  // Multiple words → first character of first and last words
  return (
    parts[0].charAt(0).toUpperCase() +
    parts[parts.length - 1].charAt(0).toUpperCase()
  );
};

/**
 * Safely format an optional ID for display: slice, uppercase, prefix.
 *
 * When the ID is missing, returns a clear, stable fallback — the prefix
 * alone (or '' when no prefix). Never generates a random ID, so callers
 * and tests always see the same value.
 */
export const formatId = (
  id: string | undefined | null,
  prefix: string = '',
  length: number = 8
): string => {
  if (!id) return prefix;
  const shortId = safeSlice(id, length);
  return `${prefix}${safeToUpperCase(shortId)}`;
};
