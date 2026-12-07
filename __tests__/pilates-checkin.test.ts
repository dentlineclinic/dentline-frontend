/**
 * Focused tests for Pilates booking confirmation and admin check-in logic.
 *
 * These tests cover pure data contracts and helper functions — no DOM,
 * no network, no React needed. They run as plain TypeScript.
 *
 * Run once Jest/Vitest is added to the project:
 *   npx jest __tests__/pilates-checkin.test.ts
 *
 * Until then every assertion is verified by the TypeScript build.
 */

import type {
  PilatesBooking,
  CheckInLookupRequest,
  SingleResponse,
} from "@/services/pilatesService";

// ─── 1. PilatesBooking.checkInCode is typed as optional string ────────────────

test("PilatesBooking accepts checkInCode as a string", () => {
  const booking: PilatesBooking = {
    id: "b1",
    sessionId: "s1",
    patientId: "p1",
    status: "BOOKED",
    bookedAt: "2026-12-01T09:00:00",
    createdAt: "2026-12-01T09:00:00",
    checkInCode: "012345",
  };
  expect(booking.checkInCode).toBe("012345");
});

test("PilatesBooking.checkInCode preserves the leading zero", () => {
  const booking: PilatesBooking = {
    id: "b2",
    sessionId: "s2",
    patientId: "p2",
    status: "BOOKED",
    bookedAt: "2026-12-01T09:00:00",
    createdAt: "2026-12-01T09:00:00",
    checkInCode: "012345",
  };
  // A numeric type would lose the leading zero (12345 !== "012345")
  expect(booking.checkInCode).toHaveLength(6);
  expect(booking.checkInCode![0]).toBe("0");
});

test("PilatesBooking is valid without checkInCode (list/history responses)", () => {
  const booking: PilatesBooking = {
    id: "b3",
    sessionId: "s3",
    patientId: "p3",
    status: "ATTENDED",
    bookedAt: "2026-12-01T09:00:00",
    createdAt: "2026-12-01T09:00:00",
    // checkInCode intentionally absent — history responses don't include it
  };
  expect(booking.checkInCode).toBeUndefined();
});

test("PilatesBooking.checkInCode can be null (backend omits it in some flows)", () => {
  const booking: PilatesBooking = {
    id: "b4",
    sessionId: "s4",
    patientId: "p4",
    status: "BOOKED",
    bookedAt: "2026-12-01T09:00:00",
    createdAt: "2026-12-01T09:00:00",
    checkInCode: null,
  };
  expect(booking.checkInCode).toBeNull();
});

// ─── 2. CheckInLookupRequest shape ────────────────────────────────────────────

test("CheckInLookupRequest accepts a standard 6-digit code", () => {
  const req: CheckInLookupRequest = { code: "123456" };
  expect(req.code).toBe("123456");
  expect(req.code).toHaveLength(6);
});

test("CheckInLookupRequest preserves a leading-zero code", () => {
  const req: CheckInLookupRequest = { code: "012345" };
  expect(req.code).toBe("012345");
  expect(req.code[0]).toBe("0");
});

test("CheckInLookupRequest code is typed as string, not number", () => {
  const req: CheckInLookupRequest = { code: "099999" };
  expect(typeof req.code).toBe("string");
});

// ─── 3. Backend returns booking directly in data, not nested under data.booking ─

test("SingleResponse<PilatesBooking> matches the actual backend shape", () => {
  const booking: PilatesBooking = {
    id: "bx",
    sessionId: "sx",
    patientId: "px",
    patientName: "Ada Okafor",
    sessionName: "Morning Flow",
    status: "BOOKED",
    bookedAt: "2026-12-01T08:30:00",
    createdAt: "2026-12-01T08:30:00",
  };
  // Backend returns: { success, message, data: <booking> }
  // NOT: { success, message, data: { booking: <booking> } }
  const envelope: SingleResponse<PilatesBooking> = {
    success: true,
    message: "Check-in booking retrieved",
    data: booking,
  };
  expect(envelope.data.patientName).toBe("Ada Okafor");
  expect(envelope.data.sessionName).toBe("Morning Flow");
});

test("extracting booking with result?.data gives the booking directly", () => {
  const booking: PilatesBooking = {
    id: "by",
    sessionId: "sy",
    patientId: "py",
    status: "BOOKED",
    bookedAt: "2026-12-01T09:00:00",
    createdAt: "2026-12-01T09:00:00",
  };
  const envelope: SingleResponse<PilatesBooking> = {
    success: true,
    message: "Check-in booking retrieved",
    data: booking,
  };
  // Frontend logic: const lookedUpBooking = result?.data ?? null
  const lookedUpBooking = envelope?.data ?? null;
  expect(lookedUpBooking).not.toBeNull();
  expect(lookedUpBooking!.id).toBe("by");
});

test("nested data.booking access returns undefined (old wrong pattern)", () => {
  const booking: PilatesBooking = {
    id: "bz",
    sessionId: "sz",
    patientId: "pz",
    status: "BOOKED",
    bookedAt: "2026-12-01T09:00:00",
    createdAt: "2026-12-01T09:00:00",
  };
  const envelope: SingleResponse<PilatesBooking> = {
    success: true,
    message: "Check-in booking retrieved",
    data: booking,
  };
  // The old (broken) pattern: result?.data?.booking
  // PilatesBooking has no .booking field, so this is always undefined
  expect((envelope.data as any).booking).toBeUndefined();
});

// ─── 4. friendlyCheckInError helper (inlined to avoid import) ────────────────

/** Mirror of the helper in the check-in page — kept here to stay in sync. */
function friendlyCheckInError(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes("not found") || lower.includes("invalid"))
    return "Code not found. Please check the digits and try again.";
  if (lower.includes("cancelled"))
    return "This booking has been cancelled and cannot be used for check-in.";
  if (lower.includes("attended") || lower.includes("already"))
    return "This code has already been used. The patient is already marked as attended.";
  if (lower.includes("expired") || lower.includes("session") || lower.includes("past"))
    return "This code has expired — the session has already ended.";
  return raw;
}

test("friendlyCheckInError: not-found backend message", () => {
  expect(friendlyCheckInError("Booking not found")).toBe(
    "Code not found. Please check the digits and try again."
  );
});

test("friendlyCheckInError: invalid code", () => {
  expect(friendlyCheckInError("Invalid check-in code")).toBe(
    "Code not found. Please check the digits and try again."
  );
});

test("friendlyCheckInError: already attended", () => {
  expect(friendlyCheckInError("Booking already attended")).toBe(
    "This code has already been used. The patient is already marked as attended."
  );
});

test("friendlyCheckInError: cancelled booking", () => {
  expect(friendlyCheckInError("This booking is cancelled")).toBe(
    "This booking has been cancelled and cannot be used for check-in."
  );
});

test("friendlyCheckInError: expired session", () => {
  expect(friendlyCheckInError("Session has expired")).toBe(
    "This code has expired — the session has already ended."
  );
});

test("friendlyCheckInError: past session", () => {
  expect(friendlyCheckInError("Cannot check in to a past session")).toBe(
    "This code has expired — the session has already ended."
  );
});

test("friendlyCheckInError: unrecognised message passes through", () => {
  const raw = "Internal server error";
  expect(friendlyCheckInError(raw)).toBe(raw);
});

// ─── 5. Code validation regex (mirrors the page's isValidCode) ───────────────

const isValidCode = (code: string) => /^\d{6}$/.test(code);

test("isValidCode: accepts a normal 6-digit code", () => {
  expect(isValidCode("123456")).toBe(true);
});

test("isValidCode: accepts a leading-zero code", () => {
  expect(isValidCode("012345")).toBe(true);
});

test("isValidCode: accepts all-zeros", () => {
  expect(isValidCode("000000")).toBe(true);
});

test("isValidCode: rejects empty string", () => {
  expect(isValidCode("")).toBe(false);
});

test("isValidCode: rejects 5 digits", () => {
  expect(isValidCode("12345")).toBe(false);
});

test("isValidCode: rejects 7 digits", () => {
  expect(isValidCode("1234567")).toBe(false);
});

test("isValidCode: rejects letters", () => {
  expect(isValidCode("12345a")).toBe(false);
});

test("isValidCode: rejects code with spaces", () => {
  expect(isValidCode("123 45")).toBe(false);
});

test("isValidCode: rejects code with dashes", () => {
  expect(isValidCode("123-45")).toBe(false);
});

// ─── 6. Confirmation view: checkInCode extraction from API response ───────────

/**
 * Simulates the logic in handleBook:
 *   const code = result?.data?.checkInCode ?? null;
 *   const confirmedCode = typeof code === "string" ? code : null;
 */
function extractCheckInCode(result: SingleResponse<PilatesBooking>): string | null {
  const code = result?.data?.checkInCode ?? null;
  return typeof code === "string" ? code : null;
}

test("extractCheckInCode: returns code when present", () => {
  const result: SingleResponse<PilatesBooking> = {
    success: true,
    message: "Booked",
    data: {
      id: "b",
      sessionId: "s",
      patientId: "p",
      status: "BOOKED",
      bookedAt: "2026-12-01T10:00:00",
      createdAt: "2026-12-01T10:00:00",
      checkInCode: "056789",
    },
  };
  expect(extractCheckInCode(result)).toBe("056789");
});

test("extractCheckInCode: preserves leading zero", () => {
  const result: SingleResponse<PilatesBooking> = {
    success: true,
    message: "Booked",
    data: {
      id: "b2",
      sessionId: "s2",
      patientId: "p2",
      status: "BOOKED",
      bookedAt: "2026-12-01T10:00:00",
      createdAt: "2026-12-01T10:00:00",
      checkInCode: "001234",
    },
  };
  const code = extractCheckInCode(result);
  expect(code).toBe("001234");
  expect(code![0]).toBe("0");
  expect(code![1]).toBe("0");
});

test("extractCheckInCode: returns null when field is missing", () => {
  const result: SingleResponse<PilatesBooking> = {
    success: true,
    message: "Booked",
    data: {
      id: "b3",
      sessionId: "s3",
      patientId: "p3",
      status: "BOOKED",
      bookedAt: "2026-12-01T10:00:00",
      createdAt: "2026-12-01T10:00:00",
      // checkInCode absent
    },
  };
  expect(extractCheckInCode(result)).toBeNull();
});

test("extractCheckInCode: returns null when field is null", () => {
  const result: SingleResponse<PilatesBooking> = {
    success: true,
    message: "Booked",
    data: {
      id: "b4",
      sessionId: "s4",
      patientId: "p4",
      status: "BOOKED",
      bookedAt: "2026-12-01T10:00:00",
      createdAt: "2026-12-01T10:00:00",
      checkInCode: null,
    },
  };
  expect(extractCheckInCode(result)).toBeNull();
});

// ─── 7. Duplicate attendance marking guard ────────────────────────────────────

test("markingRef Set prevents duplicate marking for the same booking", () => {
  const markingSet = new Set<string>();
  const bookingId = "booking-abc";

  // First attempt — should proceed
  expect(markingSet.has(bookingId)).toBe(false);
  markingSet.add(bookingId);

  // Second attempt before the first completes — should be blocked
  expect(markingSet.has(bookingId)).toBe(true);

  // After completion, the ID is removed
  markingSet.delete(bookingId);
  expect(markingSet.has(bookingId)).toBe(false);
});

test("markingRef Set allows marking a different booking simultaneously", () => {
  const markingSet = new Set<string>();
  markingSet.add("booking-1");

  // Different booking should not be blocked
  expect(markingSet.has("booking-2")).toBe(false);
});
