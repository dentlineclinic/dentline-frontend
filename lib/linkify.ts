/**
 * Safe URL segmentation for rendering plain text with clickable links.
 *
 * Mirrors the backend's BroadcastEmailTemplateRenderer logic so the
 * admin preview matches what patients receive in the sent email:
 *   - Only full http:// or https:// web addresses become links
 *   - Trailing punctuation (.,!?;:) is kept OUT of the link
 *   - The URL itself is used as the link text
 *
 * Rendering is done with plain React elements — never injects raw
 * user input as HTML (no dangerouslySetInnerHTML).
 */

export type MessageSegment =
  | { type: "text"; value: string }
  | { type: "url"; value: string };

/** Same pattern the backend uses: https?:// followed by non-whitespace/quote chars. */
const HTTP_URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;

/** Punctuation that reads as sentence-adjacent, not part of the URL. */
const TRAILING_PUNCTUATION = ".,!?;:";

/** Strip trailing punctuation from a candidate URL (matches backend trimTrailingUrlPunctuation). */
export function trimTrailingUrlPunctuation(candidate: string): string {
  let end = candidate.length;
  while (end > 0 && TRAILING_PUNCTUATION.includes(candidate.charAt(end - 1))) {
    end--;
  }
  return candidate.substring(0, end);
}

/**
 * Validates that a candidate string is a proper http(s) URL with a host,
 * mirroring the backend's isHttpUrl check.
 */
export function isHttpUrl(value: string): boolean {
  try {
    const uri = new URL(value);
    return (
      (uri.protocol === "http:" || uri.protocol === "https:") &&
      uri.hostname.length > 0
    );
  } catch {
    return false;
  }
}

/**
 * Splits a plain-text message into text and URL segments.
 * Only valid http(s) URLs become "url" segments; everything else
 * (including www. or bare domain text) stays as plain text.
 */
export function segmentMessage(message: string): MessageSegment[] {
  if (!message) return [];

  const segments: MessageSegment[] = [];
  const pattern = new RegExp(HTTP_URL_PATTERN.source, "gi");
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(message)) !== null) {
    const candidate = match[0];
    const url = trimTrailingUrlPunctuation(candidate);

    if (!isHttpUrl(url)) {
      // Not a valid http(s) URL — treat as plain text (do not advance
      // the regex, let it continue scanning after this match).
      continue;
    }

    // Text before the URL
    if (match.index > cursor) {
      segments.push({ type: "text", value: message.substring(cursor, match.index) });
    }

    // The URL itself — trailing punctuation becomes text after it
    const punctuation = candidate.substring(url.length);
    segments.push({ type: "url", value: url });
    if (punctuation) {
      segments.push({ type: "text", value: punctuation });
    }

    cursor = match.index + candidate.length;
  }

  // Remaining text after the last URL
  if (cursor < message.length) {
    segments.push({ type: "text", value: message.substring(cursor) });
  }

  return segments;
}
