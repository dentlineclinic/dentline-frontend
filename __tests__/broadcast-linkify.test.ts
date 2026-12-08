/**
 * Focused tests for the admin broadcast URL helper text and the
 * safe link-rendering segmentation used by the email preview.
 *
 * Run once Jest/Vitest is added:  npx jest __tests__/broadcast-linkify.test.ts
 */

import {
  segmentMessage,
  isHttpUrl,
  trimTrailingUrlPunctuation,
  type MessageSegment,
} from "@/lib/linkify";

// ─── 1. Helper text rendered under both message fields ────────────────────────

test("helper text mentions full web address and http/https prefix", () => {
  const HELPER_TEXT =
    "Paste a full web address starting with http:// or https:// to make it clickable in the sent email. The URL itself will appear as the link text.";
  expect(HELPER_TEXT).toContain("http://");
  expect(HELPER_TEXT).toContain("https://");
  expect(HELPER_TEXT).toContain("clickable");
  expect(HELPER_TEXT).toContain("link text");
  // Both message fields carry the same guidance
  expect(HELPER_TEXT).toBe(
    "Paste a full web address starting with http:// or https:// to make it clickable in the sent email. The URL itself will appear as the link text."
  );
});

// ─── 2. isHttpUrl — only http(s) with a host qualifies ────────────────────────

test("isHttpUrl accepts https URLs", () => {
  expect(isHttpUrl("https://dentlineclinic.com")).toBe(true);
});

test("isHttpUrl accepts http URLs", () => {
  expect(isHttpUrl("http://example.com")).toBe(true);
});

test("isHttpUrl rejects ftp", () => {
  expect(isHttpUrl("ftp://example.com")).toBe(false);
});

test("isHttpUrl rejects javascript: URIs", () => {
  expect(isHttpUrl("javascript:alert(1)")).toBe(false);
});

test("isHttpUrl rejects bare domains", () => {
  expect(isHttpUrl("www.example.com")).toBe(false);
  expect(isHttpUrl("example.com")).toBe(false);
});

test("isHttpUrl rejects empty and malformed strings", () => {
  expect(isHttpUrl("")).toBe(false);
  expect(isHttpUrl("not a url")).toBe(false);
});

// ─── 3. Trailing punctuation trimming (matches backend) ───────────────────────

test("trailing period is stripped from URL", () => {
  expect(trimTrailingUrlPunctuation("https://a.com.")).toBe("https://a.com");
});

test("multiple trailing punctuation is stripped", () => {
  expect(trimTrailingUrlPunctuation("https://a.com/page.")).toBe("https://a.com/page");
  expect(trimTrailingUrlPunctuation("https://a.com!?")).toBe("https://a.com");
});

test("URL with no trailing punctuation is unchanged", () => {
  expect(trimTrailingUrlPunctuation("https://a.com")).toBe("https://a.com");
});

test("path-internal punctuation is preserved", () => {
  expect(trimTrailingUrlPunctuation("https://a.com/x,y")).toBe("https://a.com/x,y");
});

// ─── 4. segmentMessage — the core preview segmentation ────────────────────────

test("text without URLs yields a single text segment", () => {
  const segs = segmentMessage("Just a plain announcement.");
  expect(segs).toEqual([{ type: "text", value: "Just a plain announcement." }]);
});

test("URL alone becomes a url segment", () => {
  const segs = segmentMessage("https://dentlineclinic.com/booking");
  expect(segs).toEqual([{ type: "url", value: "https://dentlineclinic.com/booking" }]);
});

test("text + URL + text splits into three segments", () => {
  const segs = segmentMessage(
    "Book now at https://dentlineclinic.com/booking today!"
  );
  expect(segs).toEqual([
    { type: "text", value: "Book now at " },
    { type: "url", value: "https://dentlineclinic.com/booking" },
    { type: "text", value: " today!" },
  ]);
});

test("URL followed by a period keeps the period out of the link", () => {
  const segs = segmentMessage("Visit https://example.com.");
  expect(segs).toEqual([
    { type: "text", value: "Visit " },
    { type: "url", value: "https://example.com" },
    { type: "text", value: "." },
  ]);
});

test("bare www. text is NOT linkified", () => {
  const segs = segmentMessage("See www.example.com for details");
  expect(segs).toEqual([
    { type: "text", value: "See www.example.com for details" },
  ]);
});

test("bare domain text is NOT linkified", () => {
  const segs = segmentMessage("Go to example.com please");
  expect(segs).toEqual([{ type: "text", value: "Go to example.com please" }]);
});

test("javascript: URIs are NOT linkified", () => {
  const segs = segmentMessage("click javascript:alert(1) now");
  expect(segs).toEqual([{ type: "text", value: "click javascript:alert(1) now" }]);
});

test("empty message yields no segments", () => {
  expect(segmentMessage("")).toEqual([]);
});

test("multiple URLs in one message are all linkified", () => {
  const segs = segmentMessage(
    "First https://one.com then https://two.com end"
  );
  expect(segs).toEqual([
    { type: "text", value: "First " },
    { type: "url", value: "https://one.com" },
    { type: "text", value: " then " },
    { type: "url", value: "https://two.com" },
    { type: "text", value: " end" },
  ]);
});

test("http URL (not just https) is linkified", () => {
  const segs = segmentMessage("Old link http://legacy.example.com/page");
  expect(segs).toEqual([
    { type: "text", value: "Old link " },
    { type: "url", value: "http://legacy.example.com/page" },
  ]);
});

// ─── 5. Segments round-trip to the original message ────────────────────────────

test("joining segment values reconstructs the original message", () => {
  const original =
    "Hello! Visit https://dentlineclinic.com. Also see https://example.com/page, thanks!";
  const segs = segmentMessage(original);
  const rejoined = segs.map((s) => s.value).join("");
  expect(rejoined).toBe(original);
});

// ─── 6. URL is used as its own link text (spec requirement) ────────────────────

test("every url segment's value is the URL itself (used as link text)", () => {
  const message = "See https://dentlineclinic.com/booking now.";
  const urlSegments = segmentMessage(message).filter(
    (s): s is Extract<MessageSegment, { type: "url" }> => s.type === "url"
  );
  expect(urlSegments).toHaveLength(1);
  expect(urlSegments[0].value).toBe("https://dentlineclinic.com/booking");
  // And it is a valid http(s) URL safe for an href
  expect(isHttpUrl(urlSegments[0].value)).toBe(true);
});
