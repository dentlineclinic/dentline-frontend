"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import TopBar from "@/components/layout/TopBar";
import Modal from "@/components/ui/Modal";
import {
  useActiveClassesPublic,
  useUpcomingSessionsForClass,
  useMyActiveSubscriptions,
  useBookSession,
} from "@/hooks/usePilates";
import type {
  PilatesClass,
  PilatesSession,
  Subscription,
} from "@/services/pilatesService";
import {
  type AgeCategory,
  AGE_CATEGORY_LABELS,
  AGE_CATEGORY_COLORS,
} from "@/services/pilatesService";
import { avatarSmall } from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

const DAY_LABELS: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};

const formatTime = (time: string) => time?.slice(0, 5) ?? "—";

const formatDisplayDate = (dateStr: string) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
};

const getInitials = (name?: string | null) => {
  if (!name) return "PI";
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
};

export default function PatientPilatesPage() {
  const [expandedClassId, setExpandedClassId] = useState<string | null>(null);

  // Booking modal state
  const [bookingSession, setBookingSession] = useState<PilatesSession | null>(null);
  const [bookingClassName, setBookingClassName] = useState<string>("");
  const [bookingProgramAgeCategory, setBookingProgramAgeCategory] = useState<AgeCategory | null>(null);
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState<string>("");
  const [showBookingModal, setShowBookingModal] = useState(false);

  // Confirmation state — set after a successful booking
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const [confirmedCheckInCode, setConfirmedCheckInCode] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);

  // Age category filter for the classes list
  const [ageCategoryFilter, setAgeCategoryFilter] = useState<AgeCategory | "All">("All");

  // Load active classes
  const {
    data: classesData,
    isLoading: loadingClasses,
    error: classesError,
  } = useActiveClassesPublic();

  const classes: PilatesClass[] = classesData?.data ?? [];

  // Load patient's active subscriptions (for the summary + booking dropdown)
  const { data: subsData } = useMyActiveSubscriptions();
  const activeSubscriptions: Subscription[] = subsData?.data ?? [];

  // Load upcoming sessions for the expanded class
  const {
    data: sessionsData,
    isLoading: loadingSessions,
  } = useUpcomingSessionsForClass(expandedClassId);

  const sessions: PilatesSession[] = sessionsData?.data ?? [];

  // Booking mutation
  const bookSession = useBookSession();

  const error = classesError
    ? typeof classesError === "string"
      ? classesError
      : (classesError as Error).message || "Failed to load classes."
    : null;

  const totalCredits = activeSubscriptions.reduce(
    (sum, s) => sum + s.creditsRemaining,
    0
  );

  const filteredClasses =
    ageCategoryFilter === "All"
      ? classes
      : classes.filter((cls) => cls.programAgeCategory === ageCategoryFilter);

  const openBookingModal = (session: PilatesSession, cls: PilatesClass) => {
    const programAgeCategory = cls.programAgeCategory ?? null;
    setBookingSession(session);
    setBookingClassName(cls.name);
    setBookingProgramAgeCategory(programAgeCategory);
    // Pre-select first matching subscription, or fall back to empty (pay per class)
    const matchingSubs = programAgeCategory
      ? activeSubscriptions.filter((s) => s.packageAgeCategory === programAgeCategory)
      : activeSubscriptions;
    setSelectedSubscriptionId(matchingSubs[0]?.id ?? "");
    setShowBookingModal(true);
  };

  const closeBookingModal = () => {
    setShowBookingModal(false);
    setBookingSession(null);
    setBookingConfirmed(false);
    setConfirmedCheckInCode(null);
    setCodeCopied(false);
  };

  const handleBook = async () => {
    if (!bookingSession) return;

    try {
      const result = await bookSession.mutateAsync({
        sessionId: bookingSession.id,
        subscriptionId: selectedSubscriptionId || undefined,
      });

      // Show confirmation view inside the same modal.
      // Treat checkInCode as a string to preserve leading zeroes (e.g. "012345").
      const code = result?.data?.checkInCode ?? null;
      setConfirmedCheckInCode(typeof code === "string" ? code : null);
      setBookingConfirmed(true);
    } catch (err: any) {
      // Surface the backend's category mismatch message directly
      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to book session";
      toast.error(message);
    }
  };

  const handleCopyCode = async () => {
    if (!confirmedCheckInCode) return;
    try {
      await navigator.clipboard.writeText(confirmedCheckInCode);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2500);
    } catch {
      // Fallback: select the code text so user can copy manually
      const el = document.getElementById("checkin-code-display");
      if (el) {
        const range = document.createRange();
        range.selectNode(el);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
      }
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <TopBar title="Pilates" subtitle="Browse and book classes" />

      <main className="flex-1 p-4 sm:p-6 lg:p-10 flex flex-col gap-6">
        {/* Welcome banner */}
        <div className="bg-gradient-to-r from-[#00685C] to-[#008375] rounded-xl p-6 sm:p-8 text-white relative overflow-hidden">
          <div className="absolute right-0 top-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2" />
          <h2 className="text-xl sm:text-2xl font-bold mb-1">
            Move, breathe, strengthen 🧘
          </h2>
          <p className="text-white/80 text-sm sm:text-base">
            Browse available Pilates classes and book a session that fits your
            schedule.
          </p>
        </div>

        {/* Subscription summary card */}
        {activeSubscriptions.length > 0 && (
          <div className="bg-white border border-[#F1F5F9] rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-[#F0FDFA] rounded-xl flex items-center justify-center flex-shrink-0">
                  <svg
                    className="w-6 h-6 text-[#00685C]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="text-xs text-[#94A3B8]">
                    Active Subscriptions
                  </p>
                  <p className="text-lg font-bold text-[#0B1C30]">
                    {totalCredits} credit{totalCredits === 1 ? "" : "s"} available
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Across {activeSubscriptions.length} package
                    {activeSubscriptions.length === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
              <Link
                href="/patient/pilates/subscriptions"
                className="text-sm font-semibold text-[#00685C] hover:underline"
              >
                View Subscriptions →
              </Link>
            </div>
          </div>
        )}

        {activeSubscriptions.length === 0 && !loadingClasses && (
          <div className="bg-[#FEF3C7] border border-[#FCD34D] rounded-xl p-5">
            <p className="text-sm text-[#92400E]">
              <strong>No active subscription.</strong> You can still book
              sessions by paying per class at the clinic.
            </p>
          </div>
        )}

        {error && (
          <div className="bg-[#FFDAD6] text-[#93000A] text-sm font-semibold px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {/* Classes list */}
        <div className="flex flex-col gap-4">
          <h3 className="text-lg sm:text-xl font-semibold text-[#0B1C30]">
            Available Classes
          </h3>

          {/* Age group filter */}
          <div className="flex items-center gap-2 flex-wrap">
            {(["All", "KID", "TEEN", "YOUNG_ADULT", "ADULT", "AGING"] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setAgeCategoryFilter(cat)}
                className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors ${
                  ageCategoryFilter === cat
                    ? "bg-[#00685C] text-white border-[#00685C]"
                    : "bg-white text-[#3D4946] border-[#E2E8F0] hover:border-[#00685C]"
                }`}
              >
                {cat === "All" ? "All Ages" : AGE_CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {loadingClasses ? (
            <div className="flex flex-col gap-3">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="h-24 bg-[#F1F5F9] rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : filteredClasses.length === 0 ? (
            <div className="bg-white border border-[#F1F5F9] rounded-xl p-10 shadow-sm text-center">
              <div className="w-16 h-16 mx-auto bg-[#F0FDFA] rounded-full flex items-center justify-center mb-4">
                <svg
                  className="w-8 h-8 text-[#0D9488]"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                  />
                </svg>
              </div>
              <p className="text-sm font-semibold text-[#0B1C30] mb-1">
                {ageCategoryFilter === "All"
                  ? "No classes available yet"
                  : `No ${AGE_CATEGORY_LABELS[ageCategoryFilter]} classes available`}
              </p>
              <p className="text-xs text-[#94A3B8]">
                Check back soon — the studio is setting up its schedule.
              </p>
            </div>
          ) : (
            filteredClasses.map((cls) => {
              const isExpanded = expandedClassId === cls.id;

              return (
                <div
                  key={cls.id}
                  className="bg-white border border-[#F1F5F9] rounded-xl shadow-sm overflow-hidden"
                >
                  {/* Class header */}
                  <button
                    onClick={() =>
                      setExpandedClassId(isExpanded ? null : cls.id)
                    }
                    className="w-full text-left p-5 hover:bg-[#F8FAFC] transition-colors flex items-center gap-4"
                  >
                    {/* Instructor avatar */}
                    {cls.instructorProfilePhotoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatarSmall(cls.instructorProfilePhotoUrl)}
                        alt={cls.instructorName ?? "Instructor"}
                        className="w-12 h-12 rounded-full object-cover flex-shrink-0 border-2 border-[#E2E8F0]"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center text-sm font-bold flex-shrink-0 border-2 border-[#E2E8F0]">
                        {getInitials(cls.instructorName)}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-base font-bold text-[#0B1C30]">
                          {cls.name}
                        </p>
                        {cls.programAgeCategory && (
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${AGE_CATEGORY_COLORS[cls.programAgeCategory]}`}>
                            {AGE_CATEGORY_LABELS[cls.programAgeCategory]}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-0.5">
                        {cls.programName ?? "Program"} ·{" "}
                        {DAY_LABELS[cls.dayOfWeek] ?? `Day ${cls.dayOfWeek}`} at{" "}
                        {formatTime(cls.startTime)}
                      </p>
                      {cls.instructorName && (
                        <p className="text-xs text-[#0D9488] font-semibold mt-0.5">
                          with {cls.instructorName}
                        </p>
                      )}
                      {cls.description && (
                        <p className="text-xs text-[#485F83] mt-1 line-clamp-1">
                          {cls.description}
                        </p>
                      )}
                    </div>
                    <svg
                      className={`w-5 h-5 text-[#94A3B8] transition-transform flex-shrink-0 ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </button>

                  {/* Expanded sessions */}
                  {isExpanded && (
                    <div className="border-t border-[#F1F5F9] bg-[#F8FAFC] p-5">
                      {loadingSessions ? (
                        <div className="flex flex-col gap-2">
                          {[...Array(3)].map((_, i) => (
                            <div
                              key={i}
                              className="h-16 bg-white rounded-lg animate-pulse"
                            />
                          ))}
                        </div>
                      ) : sessions.length === 0 ? (
                        <p className="text-sm text-[#94A3B8] italic text-center py-4">
                          No upcoming sessions for this class.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {sessions.map((session) => {
                            const available = Math.max(
                              0,
                              session.capacity - session.bookedCount
                            );
                            const isFull = available === 0;

                            return (
                              <div
                                key={session.id}
                                className="bg-white border border-[#E2E8F0] rounded-lg p-4 flex items-center gap-4"
                              >
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-semibold text-[#0B1C30]">
                                    {formatDisplayDate(session.sessionDate)}
                                  </p>
                                  <p className="text-xs text-[#94A3B8] mt-0.5">
                                    {formatTime(session.startTime)} ·{" "}
                                    {session.durationMinutes}min
                                  </p>
                                </div>

                                <div className="text-right flex-shrink-0">
                                  <p
                                    className={`text-sm font-bold ${
                                      isFull
                                        ? "text-[#93000A]"
                                        : available <= 3
                                        ? "text-[#92400E]"
                                        : "text-[#0F766E]"
                                    }`}
                                  >
                                    {available} / {session.capacity}
                                  </p>
                                  <p className="text-xs text-[#94A3B8]">
                                    {isFull
                                      ? "Full"
                                      : `${available} slot${
                                          available === 1 ? "" : "s"
                                        } left`}
                                  </p>
                                </div>

                                <button
                                  onClick={() =>
                                    openBookingModal(session, cls)
                                  }
                                  disabled={isFull}
                                  className="bg-[#00685C] text-white text-xs font-semibold px-4 py-2 rounded-lg hover:bg-[#008375] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex-shrink-0"
                                >
                                  {isFull ? "Full" : "Book"}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link
            href="/patient/pilates/bookings"
            className="bg-white border border-[#F1F5F9] rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4"
          >
            <div className="w-10 h-10 bg-[#F0FDFA] rounded-lg flex items-center justify-center flex-shrink-0">
              <svg
                className="w-5 h-5 text-[#00685C]"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0B1C30]">
                My Bookings
              </p>
              <p className="text-xs text-[#94A3B8]">
                View and manage your class bookings
              </p>
            </div>
          </Link>

          <Link
            href="/patient/pilates/subscriptions"
            className="bg-white border border-[#F1F5F9] rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4"
          >
            <div className="w-10 h-10 bg-[#F0FDFA] rounded-lg flex items-center justify-center flex-shrink-0">
              <svg
                className="w-5 h-5 text-[#00685C]"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0B1C30]">
                My Subscriptions
              </p>
              <p className="text-xs text-[#94A3B8]">
                View your packages and credits
              </p>
            </div>
          </Link>
        </div>
      </main>

      {/* ── Booking Modal ────────────────────────────────────────────────── */}
      <Modal
        isOpen={showBookingModal}
        onClose={closeBookingModal}
        title={bookingConfirmed ? "Booking Confirmed ✓" : "Book a Session"}
        subtitle={bookingConfirmed ? bookingClassName : bookingClassName}
        size="md"
        footer={
          bookingConfirmed ? (
            <button
              onClick={closeBookingModal}
              className="bg-[#00685C] text-white text-sm font-semibold px-5 py-2 rounded-lg hover:bg-[#008375] transition-colors"
            >
              Done
            </button>
          ) : (
            <>
              <button
                onClick={closeBookingModal}
                className="text-sm font-semibold text-[#3D4946] px-4 py-2 rounded-lg hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                onClick={handleBook}
                disabled={bookSession.isPending}
                className="bg-[#00685C] text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-[#008375] disabled:opacity-50"
              >
                {bookSession.isPending ? "Booking…" : "Confirm Booking"}
              </button>
            </>
          )
        }
      >
        {bookingConfirmed ? (
          /* ── Confirmation view ─────────────────────────────────────── */
          <div className="flex flex-col gap-5">
            {/* Success banner */}
            <div className="flex items-center gap-3 bg-[#F0FDFA] border border-[#99F6E4] rounded-xl p-4">
              <div className="w-10 h-10 bg-[#CCFBF1] rounded-full flex items-center justify-center flex-shrink-0">
                <svg
                  className="w-5 h-5 text-[#0F766E]"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F766E]">
                  You're booked!
                </p>
                <p className="text-xs text-[#0D9488] mt-0.5">
                  {bookingSession?.sessionDate
                    ? `${formatDisplayDate(bookingSession.sessionDate)} · ${formatTime(bookingSession.startTime)}`
                    : bookingClassName}
                </p>
              </div>
            </div>

            {/* Check-in code */}
            {confirmedCheckInCode ? (
              <div className="flex flex-col gap-3">
                <div>
                  <p className="text-xs font-bold text-[#3D4946] uppercase tracking-widest mb-1">
                    Your Check-in Code
                  </p>
                  <p className="text-xs text-[#94A3B8]">
                    Show this to the instructor when you arrive at the studio.
                  </p>
                </div>

                {/* Large code display — easy to read on mobile */}
                <div className="flex items-center gap-3">
                  <div
                    id="checkin-code-display"
                    aria-label={`Check-in code: ${confirmedCheckInCode.split("").join(" ")}`}
                    className="flex-1 bg-[#F8FAFC] border-2 border-[#E2E8F0] rounded-xl px-5 py-4 text-center"
                  >
                    <span className="text-4xl font-bold tracking-[0.35em] text-[#0B1C30] font-mono select-all">
                      {confirmedCheckInCode}
                    </span>
                  </div>

                  <button
                    onClick={handleCopyCode}
                    aria-label="Copy check-in code to clipboard"
                    className={`flex flex-col items-center gap-1 px-4 py-3 rounded-xl border-2 transition-colors flex-shrink-0 ${
                      codeCopied
                        ? "bg-[#DCFCE7] border-[#86EFAC] text-[#166534]"
                        : "bg-white border-[#E2E8F0] text-[#3D4946] hover:border-[#00685C] hover:text-[#00685C]"
                    }`}
                  >
                    {codeCopied ? (
                      <>
                        <svg
                          className="w-5 h-5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                        <span className="text-xs font-semibold">Copied</span>
                      </>
                    ) : (
                      <>
                        <svg
                          className="w-5 h-5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                          />
                        </svg>
                        <span className="text-xs font-semibold">Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-xs text-[#94A3B8] text-center">
                  This code is shown once. Take a screenshot or copy it now.
                </p>
              </div>
            ) : (
              /* Code missing from response */
              <div className="bg-[#FEF3C7] border border-[#FCD34D] rounded-xl p-4">
                <p className="text-sm font-semibold text-[#92400E] mb-1">
                  No check-in code received
                </p>
                <p className="text-xs text-[#78350F]">
                  Your booking was recorded successfully, but the system did not
                  return a check-in code. Please contact the clinic to obtain
                  your code before attending.
                </p>
              </div>
            )}

            {/* Quick link to bookings */}
            <Link
              href="/patient/pilates/bookings"
              onClick={closeBookingModal}
              className="text-sm font-semibold text-[#00685C] hover:underline text-center"
            >
              View all my bookings →
            </Link>
          </div>
        ) : (
          /* ── Booking form view ─────────────────────────────────────── */
          bookingSession && (
            <div className="flex flex-col gap-4">
              {/* Session details */}
              <div className="bg-[#F8FAFC] rounded-lg p-4 flex flex-col gap-2">
                <div className="flex justify-between text-sm">
                  <span className="text-[#94A3B8]">Class</span>
                  <span className="font-semibold text-[#0B1C30]">
                    {bookingClassName}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[#94A3B8]">Date</span>
                  <span className="font-semibold text-[#0B1C30]">
                    {formatDisplayDate(bookingSession.sessionDate)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[#94A3B8]">Time</span>
                  <span className="font-semibold text-[#0B1C30]">
                    {formatTime(bookingSession.startTime)} ·{" "}
                    {bookingSession.durationMinutes}min
                  </span>
                </div>
              </div>

              {/* Subscription choice — filtered to matching age category */}
              {(() => {
                const matchingSubs = bookingProgramAgeCategory
                  ? activeSubscriptions.filter(
                      (s) => s.packageAgeCategory === bookingProgramAgeCategory
                    )
                  : activeSubscriptions;

                if (activeSubscriptions.length === 0) {
                  return (
                    <div className="bg-[#FEF3C7] border border-[#FCD34D] rounded-lg p-4">
                      <p className="text-sm text-[#92400E]">
                        You have no active subscription. Please pay at the clinic
                        for this class.
                      </p>
                    </div>
                  );
                }

                if (bookingProgramAgeCategory && matchingSubs.length === 0) {
                  return (
                    <div className="bg-[#FEF3C7] border border-[#FCD34D] rounded-lg p-4 flex flex-col gap-2">
                      <p className="text-sm text-[#92400E]">
                        You need a{" "}
                        <strong>
                          {AGE_CATEGORY_LABELS[bookingProgramAgeCategory]}
                        </strong>{" "}
                        package to book this class. Your current subscriptions are
                        for a different age group.
                      </p>
                      <Link
                        href="/patient/pilates/subscriptions"
                        onClick={closeBookingModal}
                        className="text-sm font-semibold text-[#00685C] hover:underline"
                      >
                        Browse packages →
                      </Link>
                    </div>
                  );
                }

                return (
                  <div>
                    <label className="block text-sm font-semibold text-[#0B1C30] mb-1.5">
                      Payment Method
                    </label>
                    <select
                      value={selectedSubscriptionId}
                      onChange={(e) => setSelectedSubscriptionId(e.target.value)}
                      className="w-full bg-white border border-[#F1F5F9] rounded-lg px-3 py-2.5 text-sm text-[#0B1C30] outline-none focus:border-[#00685C]"
                    >
                      <option value="">Pay per class at the clinic</option>
                      {matchingSubs.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          Use subscription ({sub.packageName ?? "Package"}) —{" "}
                          {sub.creditsRemaining} credit
                          {sub.creditsRemaining === 1 ? "" : "s"} remaining
                        </option>
                      ))}
                    </select>

                    {selectedSubscriptionId ? (
                      <p className="text-xs text-[#0F766E] mt-2 flex items-start gap-1.5">
                        <svg
                          className="w-3.5 h-3.5 flex-shrink-0 mt-0.5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                        1 credit will be deducted from your subscription.
                      </p>
                    ) : (
                      <p className="text-xs text-[#92400E] mt-2 flex items-start gap-1.5">
                        <svg
                          className="w-3.5 h-3.5 flex-shrink-0 mt-0.5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                        You'll be expected to pay at the clinic for this class.
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>
          )
        )}
      </Modal>
    </div>
  );
}