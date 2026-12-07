"use client";

import { useRef, useState } from "react";
import { toast } from "react-toastify";
import TopBar from "@/components/layout/TopBar";
import Modal from "@/components/ui/Modal";
import {
  useBookingsBySession,
  useCheckIn,
  useMarkAttendance,
  useSessionsByDateRange,
} from "@/hooks/usePilates";
import type {
  PilatesBooking,
  PilatesSession,
} from "@/services/pilatesService";

export const dynamic = "force-dynamic";

// ── Helpers ───────────────────────────────────────────────────────────────────

const todayISO = () => new Date().toISOString().slice(0, 10);

const daysFromNowISO = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const formatDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const formatTime = (time?: string | null) => {
  if (!time) return "—";
  return time.slice(0, 5);
};

const computeEndTime = (
  startTime?: string | null,
  durationMinutes?: number | null
) => {
  if (!startTime || !durationMinutes) return "";
  const [h, m] = startTime.split(":").map(Number);
  const total = h * 60 + m + durationMinutes;
  const endH = Math.floor(total / 60) % 24;
  const endM = total % 60;
  return `${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`;
};

/** Translate backend error messages into user-friendly text. */
const friendlyCheckInError = (raw: string): string => {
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
};

const BOOKING_STATUS_STYLES: Record<string, string> = {
  BOOKED:    "bg-[#E5EEFF] text-[#1E40AF]",
  ATTENDED:  "bg-[#DCFCE7] text-[#166534]",
  CANCELLED: "bg-[#F1F5F9] text-[#64748B]",
  NO_SHOW:   "bg-[#FFDAD6] text-[#93000A]",
};

// ── Main page ─────────────────────────────────────────────────────────────────

export default function AdminPilatesCheckInPage() {
  // ── Session picker state ─────────────────────────────────────────────────
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(daysFromNowISO(7));
  const [selectedSession, setSelectedSession] = useState<PilatesSession | null>(null);

  // ── Code lookup state ────────────────────────────────────────────────────
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [lookedUpBooking, setLookedUpBooking] = useState<PilatesBooking | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Prevent duplicate submissions
  const attendanceMarkingRef = useRef<Set<string>>(new Set());

  // ── Queries ──────────────────────────────────────────────────────────────
  const {
    data: sessionsData,
    isLoading: loadingSessions,
    error: sessionsError,
  } = useSessionsByDateRange(startDate, endDate, 0, 50);

  const sessions: PilatesSession[] = sessionsData?.data?.content ?? [];

  const {
    data: bookingsData,
    isLoading: loadingBookings,
    error: bookingsError,
    refetch: refetchBookings,
  } = useBookingsBySession(selectedSession?.id ?? null);

  const bookings: PilatesBooking[] = bookingsData?.data ?? [];

  // ── Mutations ────────────────────────────────────────────────────────────
  const checkIn = useCheckIn();
  const markAttendance = useMarkAttendance();

  // ── Handlers ─────────────────────────────────────────────────────────────

  const handleSessionSelect = (session: PilatesSession) => {
    setSelectedSession(session);
    // Reset code lookup when switching sessions
    setCodeInput("");
    setCodeError(null);
    setLookedUpBooking(null);
  };

  /** Six-digit code validation — must be exactly 6 digits (leading zeroes allowed). */
  const isValidCode = (code: string) => /^\d{6}$/.test(code);

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeError(null);
    setLookedUpBooking(null);

    const trimmed = codeInput.trim();
    if (!isValidCode(trimmed)) {
      setCodeError("Please enter exactly 6 digits.");
      return;
    }

    try {
      const result = await checkIn.mutateAsync({ code: trimmed });
      const booking = result?.data ?? null;

      if (!booking) {
        setCodeError("Unexpected response from server. Please try again.");
        return;
      }

      setLookedUpBooking(booking);
      setShowConfirmModal(true);
    } catch (err: any) {
      const raw =
        err?.response?.data?.message || err?.message || "Failed to look up code.";
      setCodeError(friendlyCheckInError(raw));
    }
  };

  const handleMarkAttended = async () => {
    if (!lookedUpBooking) return;

    // Prevent duplicate marking
    if (attendanceMarkingRef.current.has(lookedUpBooking.id)) {
      toast.error("Attendance already being marked for this booking.");
      return;
    }
    if (lookedUpBooking.status === "ATTENDED") {
      toast.error("This booking is already marked as attended.");
      return;
    }

    attendanceMarkingRef.current.add(lookedUpBooking.id);

    try {
      await markAttendance.mutateAsync({
        bookingId: lookedUpBooking.id,
        payload: { attended: true },
      });

      toast.success(
        `${lookedUpBooking.patientName ?? "Patient"} checked in successfully.`
      );
      setShowConfirmModal(false);
      setCodeInput("");
      setCodeError(null);
      setLookedUpBooking(null);
      // Refresh session bookings list to reflect the new status
      refetchBookings();
    } catch (err: any) {
      const message =
        err?.response?.data?.message || err?.message || "Failed to mark attendance.";
      toast.error(message);
    } finally {
      attendanceMarkingRef.current.delete(lookedUpBooking.id);
    }
  };

  const sessionsErr = sessionsError
    ? (sessionsError as Error).message || "Failed to load sessions."
    : null;

  const bookingsErr = bookingsError
    ? (bookingsError as Error).message || "Failed to load bookings."
    : null;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col min-h-screen">
      <TopBar
        title="Pilates Check-in"
        subtitle="Look up a check-in code or view session attendance"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-10 flex flex-col gap-6">
        {/* ── Top row: code lookup + session selector ────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Code lookup card */}
          <div className="bg-white border border-[#F1F5F9] rounded-xl p-6 shadow-sm flex flex-col gap-4">
            <div>
              <p className="text-xs font-bold text-[#3D4946] uppercase tracking-widest mb-1">
                Check-in by Code
              </p>
              <p className="text-xs text-[#94A3B8]">
                Enter the 6-digit code from the patient's booking confirmation.
              </p>
            </div>

            <form
              onSubmit={handleCodeSubmit}
              noValidate
              className="flex flex-col gap-3"
            >
              <div>
                <label
                  htmlFor="checkin-code"
                  className="block text-sm font-semibold text-[#0B1C30] mb-1.5"
                >
                  Check-in Code <span className="text-[#93000A]" aria-hidden>*</span>
                </label>
                <input
                  id="checkin-code"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  value={codeInput}
                  onChange={(e) => {
                    // Only allow digits; preserve leading zeroes as a string
                    const val = e.target.value.replace(/\D/g, "");
                    setCodeInput(val);
                    if (codeError) setCodeError(null);
                  }}
                  placeholder="000000"
                  aria-describedby={codeError ? "code-error" : undefined}
                  aria-invalid={!!codeError}
                  className={`w-full bg-[#F8FAFC] border rounded-xl px-4 py-3 text-2xl font-bold font-mono tracking-[0.4em] text-center text-[#0B1C30] outline-none transition-colors ${
                    codeError
                      ? "border-[#93000A] focus:border-[#93000A]"
                      : "border-[#E2E8F0] focus:border-[#00685C]"
                  }`}
                />
                {codeError && (
                  <p
                    id="code-error"
                    role="alert"
                    className="text-xs font-semibold text-[#93000A] mt-1.5 flex items-start gap-1"
                  >
                    <svg
                      className="w-3.5 h-3.5 mt-0.5 flex-shrink-0"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    {codeError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={checkIn.isPending || codeInput.length !== 6}
                className="w-full bg-[#00685C] text-white font-semibold text-sm py-3 rounded-lg hover:bg-[#008375] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
              >
                {checkIn.isPending ? (
                  <>
                    <svg
                      className="animate-spin h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <circle
                        className="opacity-25"
                        cx="12" cy="12" r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    Looking up…
                  </>
                ) : (
                  "Look Up Code"
                )}
              </button>
            </form>
          </div>

          {/* Session picker card */}
          <div className="bg-white border border-[#F1F5F9] rounded-xl p-6 shadow-sm flex flex-col gap-4">
            <div>
              <p className="text-xs font-bold text-[#3D4946] uppercase tracking-widest mb-1">
                Select a Session
              </p>
              <p className="text-xs text-[#94A3B8]">
                View all bookings and mark attendance for a specific session.
              </p>
            </div>

            {/* Date range */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="session-start"
                  className="block text-xs font-semibold text-[#3D4946] mb-1"
                >
                  From
                </label>
                <input
                  id="session-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setSelectedSession(null);
                  }}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm text-[#0B1C30] outline-none focus:border-[#00685C]"
                />
              </div>
              <div>
                <label
                  htmlFor="session-end"
                  className="block text-xs font-semibold text-[#3D4946] mb-1"
                >
                  To
                </label>
                <input
                  id="session-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setSelectedSession(null);
                  }}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm text-[#0B1C30] outline-none focus:border-[#00685C]"
                />
              </div>
            </div>

            {/* Session list */}
            {sessionsErr && (
              <div className="bg-[#FFDAD6] text-[#93000A] text-xs font-semibold px-3 py-2 rounded-lg">
                {sessionsErr}
              </div>
            )}

            {loadingSessions ? (
              <div className="flex flex-col gap-2">
                {[...Array(3)].map((_, i) => (
                  <div
                    key={i}
                    className="h-12 bg-[#F1F5F9] rounded-lg animate-pulse"
                  />
                ))}
              </div>
            ) : sessions.length === 0 ? (
              <p className="text-xs text-[#94A3B8] text-center py-4">
                No sessions in this date range.
              </p>
            ) : (
              <div className="flex flex-col gap-2 max-h-[260px] overflow-y-auto pr-1">
                {sessions.map((s) => {
                  const isSelected = selectedSession?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSessionSelect(s)}
                      aria-pressed={isSelected}
                      className={`text-left w-full px-4 py-3 rounded-lg border-2 transition-colors ${
                        isSelected
                          ? "border-[#00685C] bg-[#F0FDFA]"
                          : "border-[#F1F5F9] bg-white hover:border-[#00685C]/40"
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#0B1C30]">
                        {s.className ?? "Session"}
                      </p>
                      <p className="text-xs text-[#94A3B8] mt-0.5">
                        {formatDate(s.sessionDate)} ·{" "}
                        {formatTime(s.startTime)}
                        {s.durationMinutes
                          ? `–${computeEndTime(s.startTime, s.durationMinutes)}`
                          : ""}
                        {" · "}
                        <span
                          className={
                            s.bookedCount >= s.capacity
                              ? "text-[#93000A] font-semibold"
                              : ""
                          }
                        >
                          {s.bookedCount}/{s.capacity} booked
                        </span>
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ── Session bookings table ──────────────────────────────────── */}
        {selectedSession && (
          <div className="bg-white border border-[#F1F5F9] rounded-xl shadow-sm overflow-hidden">
            {/* Table header */}
            <div className="px-6 py-4 border-b border-[#F1F5F9] flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm font-bold text-[#0B1C30]">
                  {selectedSession.className ?? "Session"} — Bookings
                </p>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  {formatDate(selectedSession.sessionDate)} ·{" "}
                  {formatTime(selectedSession.startTime)}
                  {selectedSession.durationMinutes
                    ? `–${computeEndTime(
                        selectedSession.startTime,
                        selectedSession.durationMinutes
                      )}`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-bold px-3 py-1 rounded-full ${
                    selectedSession.status === "SCHEDULED"
                      ? "bg-[#E5EEFF] text-[#1E40AF]"
                      : selectedSession.status === "COMPLETED"
                      ? "bg-[#DCFCE7] text-[#166534]"
                      : "bg-[#F1F5F9] text-[#64748B]"
                  }`}
                >
                  {selectedSession.status}
                </span>
                <span className="text-xs text-[#94A3B8]">
                  {selectedSession.bookedCount}/{selectedSession.capacity} booked
                </span>
              </div>
            </div>

            {bookingsErr && (
              <div className="bg-[#FFDAD6] text-[#93000A] text-xs font-semibold px-6 py-3">
                {bookingsErr}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="bg-[#F8FAFC] border-b border-[#F1F5F9]">
                  <tr>
                    {["PATIENT", "BOOKED ON", "PAYMENT", "STATUS", "ACTION"].map(
                      (h) => (
                        <th
                          key={h}
                          scope="col"
                          className="text-left px-6 py-3 text-xs font-bold text-[#3D4946] tracking-widest"
                        >
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {loadingBookings ? (
                    [...Array(4)].map((_, i) => (
                      <tr key={i} className="border-t border-[#F8FAFC]">
                        {[...Array(5)].map((__, j) => (
                          <td key={j} className="px-6 py-4">
                            <div className="h-4 bg-[#F1F5F9] rounded animate-pulse" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : bookings.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-6 py-10 text-center text-sm text-[#94A3B8]"
                      >
                        No bookings for this session yet.
                      </td>
                    </tr>
                  ) : (
                    bookings.map((booking) => {
                      const isAlreadyAttended = booking.status === "ATTENDED";
                      const canMark =
                        booking.status === "BOOKED" && !isAlreadyAttended;

                      return (
                        <tr
                          key={booking.id}
                          className="border-t border-[#F8FAFC] hover:bg-[#F8FAFC] transition-colors"
                        >
                          <td className="px-6 py-4">
                            <p className="text-sm font-semibold text-[#0B1C30]">
                              {booking.patientName ?? "Unknown Patient"}
                            </p>
                          </td>
                          <td className="px-6 py-4 text-sm text-[#3D4946]">
                            {booking.bookedAt
                              ? new Date(booking.bookedAt).toLocaleDateString(
                                  "en-US",
                                  {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  }
                                )
                              : "—"}
                          </td>
                          <td className="px-6 py-4">
                            {booking.subscriptionId ? (
                              <span className="text-xs font-semibold text-[#0D9488]">
                                Subscription
                              </span>
                            ) : (
                              <span className="text-xs text-[#94A3B8]">
                                Pay-per-class
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                BOOKING_STATUS_STYLES[booking.status] ??
                                "bg-[#F1F5F9] text-[#64748B]"
                              }`}
                            >
                              {booking.status.replace("_", " ")}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            {isAlreadyAttended ? (
                              <span className="text-xs text-[#94A3B8]">
                                ✓ Attended
                              </span>
                            ) : canMark ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (
                                    attendanceMarkingRef.current.has(booking.id)
                                  )
                                    return;
                                  attendanceMarkingRef.current.add(booking.id);
                                  try {
                                    await markAttendance.mutateAsync({
                                      bookingId: booking.id,
                                      payload: { attended: true },
                                    });
                                    toast.success(
                                      `${booking.patientName ?? "Patient"} marked as attended.`
                                    );
                                    refetchBookings();
                                  } catch (err: any) {
                                    toast.error(
                                      err?.response?.data?.message ||
                                        err?.message ||
                                        "Failed to mark attendance."
                                    );
                                  } finally {
                                    attendanceMarkingRef.current.delete(
                                      booking.id
                                    );
                                  }
                                }}
                                className="text-xs font-semibold text-[#00685C] hover:underline"
                              >
                                Mark Attended
                              </button>
                            ) : (
                              <span className="text-xs text-[#94A3B8]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* ── Confirm attendance modal ───────────────────────────────────── */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => {
          setShowConfirmModal(false);
          setLookedUpBooking(null);
        }}
        title="Confirm Check-in"
        subtitle="Review the booking details before marking attendance"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setShowConfirmModal(false);
                setLookedUpBooking(null);
              }}
              className="text-sm font-semibold text-[#3D4946] px-4 py-2 rounded-lg hover:bg-[#F8FAFC]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleMarkAttended}
              disabled={
                markAttendance.isPending ||
                lookedUpBooking?.status === "ATTENDED"
              }
              className="bg-[#00685C] text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-[#008375] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {markAttendance.isPending
                ? "Marking…"
                : lookedUpBooking?.status === "ATTENDED"
                ? "Already Attended"
                : "Mark as Attended"}
            </button>
          </>
        }
      >
        {lookedUpBooking && (
          <div className="flex flex-col gap-4">
            {/* Status warning if not BOOKED */}
            {lookedUpBooking.status !== "BOOKED" && (
              <div
                role="alert"
                className={`rounded-lg px-4 py-3 text-sm font-semibold ${
                  lookedUpBooking.status === "ATTENDED"
                    ? "bg-[#DCFCE7] text-[#166534]"
                    : "bg-[#FFDAD6] text-[#93000A]"
                }`}
              >
                {lookedUpBooking.status === "ATTENDED"
                  ? "This patient is already marked as attended."
                  : `This booking has status "${lookedUpBooking.status.replace(
                      "_",
                      " "
                    )}" and cannot be checked in.`}
              </div>
            )}

            {/* Booking summary */}
            <div className="bg-[#F8FAFC] rounded-xl p-4 flex flex-col gap-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8] flex-shrink-0">Patient</span>
                <span className="font-bold text-[#0B1C30] text-right">
                  {lookedUpBooking.patientName ?? "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8] flex-shrink-0">Class</span>
                <span className="font-semibold text-[#0B1C30] text-right">
                  {lookedUpBooking.sessionName ?? "—"}
                </span>
              </div>
              {lookedUpBooking.sessionDate && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#94A3B8] flex-shrink-0">Date</span>
                  <span className="font-semibold text-[#0B1C30] text-right">
                    {formatDate(lookedUpBooking.sessionDate)}
                  </span>
                </div>
              )}
              {lookedUpBooking.sessionStartTime && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#94A3B8] flex-shrink-0">Time</span>
                  <span className="font-semibold text-[#0B1C30] text-right">
                    {formatTime(lookedUpBooking.sessionStartTime)}
                    {lookedUpBooking.sessionDurationMinutes
                      ? `–${computeEndTime(
                          lookedUpBooking.sessionStartTime,
                          lookedUpBooking.sessionDurationMinutes
                        )}`
                      : ""}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8] flex-shrink-0">Payment</span>
                <span className="font-semibold text-right">
                  {lookedUpBooking.subscriptionId ? (
                    <span className="text-[#0D9488]">Subscription</span>
                  ) : (
                    <span className="text-[#94A3B8]">Pay-per-class</span>
                  )}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#94A3B8] flex-shrink-0">
                  Booking status
                </span>
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                    BOOKING_STATUS_STYLES[lookedUpBooking.status] ??
                    "bg-[#F1F5F9] text-[#64748B]"
                  }`}
                >
                  {lookedUpBooking.status.replace("_", " ")}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
