/**
 * Focused tests for the optional-string display utilities in lib/safeUtils.
 *
 * Run once Jest/Vitest is added:  npx jest __tests__/safeUtils.test.ts
 */

import {
  safeSlice,
  safeToUpperCase,
  getSafeInitials,
  formatId,
} from "@/lib/safeUtils";

// ─── safeSlice ─────────────────────────────────────────────────────────────

test("safeSlice returns '' for null", () => {
  expect(safeSlice(null)).toBe("");
});

test("safeSlice returns '' for undefined", () => {
  expect(safeSlice(undefined)).toBe("");
});

test("safeSlice returns '' for empty string", () => {
  expect(safeSlice("")).toBe("");
});

test("safeSlice truncates to the requested length", () => {
  expect(safeSlice("abcdefgh", 3)).toBe("abc");
});

test("safeSlice returns the full string when shorter than the limit", () => {
  expect(safeSlice("ab", 8)).toBe("ab");
});

test("safeSlice uses a default length of 8", () => {
  expect(safeSlice("abcdefghijklmnop")).toBe("abcdefgh");
});

// ─── safeToUpperCase ───────────────────────────────────────────────────────

test("safeToUpperCase returns '' for null", () => {
  expect(safeToUpperCase(null)).toBe("");
});

test("safeToUpperCase returns '' for undefined", () => {
  expect(safeToUpperCase(undefined)).toBe("");
});

test("safeToUpperCase uppercases a normal string", () => {
  expect(safeToUpperCase("abc-def")).toBe("ABC-DEF");
});

test("safeToUpperCase leaves an already-uppercase string unchanged", () => {
  expect(safeToUpperCase("ABC123")).toBe("ABC123");
});

// ─── getSafeInitials ───────────────────────────────────────────────────────

test("getSafeInitials returns 'U' for null", () => {
  expect(getSafeInitials(null)).toBe("U");
});

test("getSafeInitials returns 'U' for undefined", () => {
  expect(getSafeInitials(undefined)).toBe("U");
});

test("getSafeInitials returns 'U' for empty string", () => {
  expect(getSafeInitials("")).toBe("U");
});

test("getSafeInitials returns 'U' for a blank name (spaces only)", () => {
  expect(getSafeInitials("   ")).toBe("U");
});

test("getSafeInitials returns 'U' for a blank name (tabs only)", () => {
  expect(getSafeInitials("\t\t")).toBe("U");
});

test("getSafeInitials returns 'U' for a blank name (newlines only)", () => {
  expect(getSafeInitials("\n \n")).toBe("U");
});

test("getSafeInitials returns 'U' for a mixed-whitespace blank name", () => {
  expect(getSafeInitials(" \t \n ")).toBe("U");
});

test("single-word name returns its first character", () => {
  expect(getSafeInitials("Ada")).toBe("A");
});

test("single lowercase word is uppercased", () => {
  expect(getSafeInitials("ada")).toBe("A");
});

test("two-word name returns first and last initials", () => {
  expect(getSafeInitials("Ada Okafor")).toBe("AO");
});

test("multi-word name returns first and LAST word initials", () => {
  expect(getSafeInitials("Ada Bola C Okafor")).toBe("AO");
});

test("name with tab separator is handled", () => {
  expect(getSafeInitials("Ada\tOkafor")).toBe("AO");
});

test("name with newline separator is handled", () => {
  expect(getSafeInitials("Ada\nOkafor")).toBe("AO");
});

test("name with mixed whitespace separators is handled", () => {
  expect(getSafeInitials(" Ada \t Bola \n Okafor ")).toBe("AO");
});

test("multiple leading/trailing spaces around two words", () => {
  expect(getSafeInitials("   Ada   Okafor   ")).toBe("AO");
});

// ─── formatId ─────────────────────────────────────────────────────────────

test("formatId slices and uppercases a present ID with prefix", () => {
  expect(formatId("a1b2c3d4-e5f6", "APT-", 6)).toBe("APT-A1B2C3");
});

test("formatId defaults to 8 characters and no prefix", () => {
  expect(formatId("a1b2c3d4e5")).toBe("A1B2C3D4");
});

test("formatId uses a custom length", () => {
  expect(formatId("a1b2c3d4e5", "#", 3)).toBe("#A1B");
});

test("formatId with a missing ID returns the prefix alone (no random)", () => {
  expect(formatId(null, "APT-", 6)).toBe("APT-");
});

test("formatId with an empty-string ID returns the prefix alone", () => {
  expect(formatId("", "APT-", 6)).toBe("APT-");
});

test("formatId with a missing ID and no prefix returns ''", () => {
  expect(formatId(undefined)).toBe("");
});

test("formatId fallback is stable — same input, same output every time", () => {
  const first = formatId(null, "APT-", 6);
  const second = formatId(null, "APT-", 6);
  const third = formatId(null, "APT-", 6);
  expect(first).toBe(second);
  expect(second).toBe(third);
  expect(first).toBe("APT-");
});

test("formatId never returns a random-looking fallback", () => {
  // A random fallback would produce different values across calls and
  // contain unpredictable characters. The stable prefix never does.
  const result = formatId(null, "HIS-", 6);
  expect(result).toBe("HIS-");
  expect(result).not.toMatch(/[0-9A-F]{6}/);
});
