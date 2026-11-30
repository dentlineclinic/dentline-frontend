"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { completeGoogleProfile } from "@/services/authService";
import type { CompleteProfilePayload } from "@/services/authService";
import { STORAGE_KEYS } from "@/lib/constants";

const HMO_OPTIONS = [
  "RELIANCE",
  "LEADWAY",
  "REDCARE",
  "NOOR",
  "LIFE_WORTH",
  "LIFE_ACTION",
  "PHILLIPS",
  "VEO",
  "ASPIRE",
  "MEDIPLAN",
  "AVILIA",
  "THT",
  "HCI",
  "NOVO",
  "ALTU",
  "AXAMANSARD",
] as const;

const HMO_LABELS: Record<string, string> = {
  RELIANCE: "Reliance HMO",
  LEADWAY: "Leadway Health",
  REDCARE: "Redcare HMO",
  NOOR: "Noor Takaful",
  LIFE_WORTH: "LifeWorth HMO",
  LIFE_ACTION: "Life Action HMO",
  PHILLIPS: "Phillips HMO",
  VEO: "Veo Healthcare",
  ASPIRE: "Aspire HMO",
  MEDIPLAN: "Mediplan Healthcare",
  AVILIA: "Avilia HMO",
  THT: "Total Health Trust",
  HCI: "Healthcare International",
  NOVO: "Novo Health",
  ALTU: "Altu Health",
  AXAMANSARD: "AXA Mansard Health",
};

interface FormValues {
  dateOfBirth: string;
  gender: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  phoneNumber: string;
  hmo: string;
  hmoId: string;
  referenceCode: string;
}

const INITIAL: FormValues = {
  dateOfBirth: "",
  gender: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  phoneNumber: "",
  hmo: "",
  hmoId: "",
  referenceCode: "",
};

export default function CompleteProfilePage() {
  const router = useRouter();
  const [form, setForm] = useState<FormValues>(INITIAL);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<FormValues>>({});

  // Guard: if there is no access token in storage this page was reached
  // without going through Google sign-in. Redirect to login immediately.
  useEffect(() => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    if (!token) {
      router.replace("/login");
    }
  }, [router]);

  function set(field: keyof FormValues, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setError(null);
  }

  function validate(): boolean {
    const errors: Partial<FormValues> = {};

    if (!form.dateOfBirth) {
      errors.dateOfBirth = "Date of birth is required.";
    } else if (new Date(form.dateOfBirth) >= new Date()) {
      errors.dateOfBirth = "Date of birth must be in the past.";
    }

    if (!form.gender) errors.gender = "Please select a gender.";

    if (!form.emergencyContactName.trim()) {
      errors.emergencyContactName = "Emergency contact name is required.";
    }

    if (!form.emergencyContactPhone.trim()) {
      errors.emergencyContactPhone = "Emergency contact phone is required.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setError(null);

    const payload: CompleteProfilePayload = {
      dateOfBirth: form.dateOfBirth,
      gender: form.gender,
      emergencyContactName: form.emergencyContactName.trim(),
      emergencyContactPhone: form.emergencyContactPhone.trim(),
      ...(form.phoneNumber.trim() && { phoneNumber: form.phoneNumber.trim() }),
      ...(form.hmo && { hmo: form.hmo }),
      ...(form.hmoId.trim() && { hmoId: form.hmoId.trim() }),
      ...(form.referenceCode.trim() && { referenceCode: form.referenceCode.trim() }),
    };

    try {
      await completeGoogleProfile(payload);
      router.push("/patient");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8F9FF] to-white flex flex-col">
      {/* Background blobs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-[#008375]/10 rounded-full blur-[80px]" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-[#BBD3FD]/20 rounded-full blur-[80px]" />
      </div>

      <main className="flex-1 flex items-center justify-center px-6 py-20">
        <div className="w-full max-w-[560px] bg-white rounded-xl shadow-xl border border-[#BDC9C5]/30 p-10">
          {/* Header */}
          <div className="flex items-center gap-2 mb-2">
            <Image
              src="https://res.cloudinary.com/da00pceww/image/upload/v1778523653/DENTLINE_logo_lettermark-02_d0vx2k.png"
              alt="Dentline Logo"
              width={24}
              height={24}
              className="object-contain"
            />
            <span className="text-[#008375] font-bold text-lg">Dentline Clinic</span>
          </div>

          <h2 className="text-2xl font-bold text-[#0B1C30] mt-4">
            Complete Your Clinic Profile
          </h2>
          <p className="text-sm text-[#485F83] mt-1 mb-8">
            We need a few more details to set up your patient record. This only
            takes a moment.
          </p>

          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
            {/* ── REQUIRED FIELDS ───────────────────────── */}
            <fieldset className="flex flex-col gap-5">
              <legend className="text-xs font-bold text-[#00685C] uppercase tracking-widest mb-1">
                Required Information
              </legend>

              {/* Date of Birth */}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold text-[#3D4946]">
                  Date of Birth <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => set("dateOfBirth", e.target.value)}
                  max={new Date().toISOString().split("T")[0]}
                  className={`w-full bg-[#EFF4FF] border rounded-lg px-4 py-3 text-base text-[#0B1C30] outline-none focus:border-[#00685C] focus:ring-1 focus:ring-[#00685C] transition-colors ${
                    fieldErrors.dateOfBirth ? "border-red-400" : "border-[#BDC9C5]"
                  }`}
                />
                {fieldErrors.dateOfBirth && (
                  <p className="text-xs text-red-600 mt-0.5">{fieldErrors.dateOfBirth}</p>
                )}
              </div>

              {/* Gender */}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold text-[#3D4946]">
                  Gender <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {["MALE", "FEMALE", "OTHER"].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => set("gender", g)}
                      className={`py-2.5 rounded-lg border-2 text-sm font-semibold transition-all ${
                        form.gender === g
                          ? "border-[#00685C] bg-[#00685C]/5 text-[#00685C]"
                          : "border-[#BDC9C5] text-[#485F83] hover:border-[#00685C]/50"
                      }`}
                    >
                      {g.charAt(0) + g.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
                {fieldErrors.gender && (
                  <p className="text-xs text-red-600 mt-0.5">{fieldErrors.gender}</p>
                )}
              </div>

              {/* Emergency Contact Name */}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold text-[#3D4946]">
                  Emergency Contact Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.emergencyContactName}
                  onChange={(e) => set("emergencyContactName", e.target.value)}
                  placeholder="Full name of emergency contact"
                  className={`w-full bg-[#EFF4FF] border rounded-lg px-4 py-3 text-base text-[#0B1C30] outline-none focus:border-[#00685C] focus:ring-1 focus:ring-[#00685C] transition-colors ${
                    fieldErrors.emergencyContactName
                      ? "border-red-400"
                      : "border-[#BDC9C5]"
                  }`}
                />
                {fieldErrors.emergencyContactName && (
                  <p className="text-xs text-red-600 mt-0.5">
                    {fieldErrors.emergencyContactName}
                  </p>
                )}
              </div>

              {/* Emergency Contact Phone */}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold text-[#3D4946]">
                  Emergency Contact Phone <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={form.emergencyContactPhone}
                  onChange={(e) => set("emergencyContactPhone", e.target.value)}
                  placeholder="+2348012345678"
                  className={`w-full bg-[#EFF4FF] border rounded-lg px-4 py-3 text-base text-[#0B1C30] outline-none focus:border-[#00685C] focus:ring-1 focus:ring-[#00685C] transition-colors ${
                    fieldErrors.emergencyContactPhone
                      ? "border-red-400"
                      : "border-[#BDC9C5]"
                  }`}
                />
                {fieldErrors.emergencyContactPhone && (
                  <p className="text-xs text-red-600 mt-0.5">
                    {fieldErrors.emergencyContactPhone}
                  </p>
                )}
              </div>
            </fieldset>

            {/* ── OPTIONAL FIELDS ───────────────────────── */}
            <fieldset className="flex flex-col gap-5 mt-2">
              <legend className="text-xs font-bold text-[#94A3B8] uppercase tracking-widest mb-1">
                Optional — Add Anytime Later
              </legend>

              {/* Phone Number */}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold text-[#3D4946]">
                  Your Phone Number
                  <span className="ml-1 text-xs font-normal text-[#94A3B8]">
                    (enables SMS reminders)
                  </span>
                </label>
                <input
                  type="tel"
                  value={form.phoneNumber}
                  onChange={(e) => set("phoneNumber", e.target.value)}
                  placeholder="+2348098765432"
                  className="w-full bg-[#EFF4FF] border border-[#BDC9C5] rounded-lg px-4 py-3 text-base text-[#0B1C30] outline-none focus:border-[#00685C] focus:ring-1 focus:ring-[#00685C] transition-colors"
                />
              </div>

              {/* HMO */}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold text-[#3D4946]">
                  HMO Provider
                </label>
                <div className="relative">
                  <select
                    value={form.hmo}
                    onChange={(e) => set("hmo", e.target.value)}
                    className="w-full appearance-none bg-[#EFF4FF] border border-[#BDC9C5] rounded-lg pl-4 pr-10 py-3 text-base text-[#0B1C30] outline-none focus:border-[#00685C] focus:ring-1 focus:ring-[#00685C] transition-colors cursor-pointer"
                  >
                    <option value="">Select your HMO (if any)</option>
                    {HMO_OPTIONS.map((h) => (
                      <option key={h} value={h}>
                        {HMO_LABELS[h]}
                      </option>
                    ))}
                  </select>
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[#6B7280] pointer-events-none">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                </div>
              </div>

              {/* HMO ID — only shown when an HMO is selected */}
              {form.hmo && (
                <div className="flex flex-col gap-1">
                  <label className="text-sm font-semibold text-[#3D4946]">
                    HMO Member ID
                  </label>
                  <input
                    type="text"
                    value={form.hmoId}
                    onChange={(e) => set("hmoId", e.target.value)}
                    placeholder="e.g. REL-123456"
                    className="w-full bg-[#EFF4FF] border border-[#BDC9C5] rounded-lg px-4 py-3 text-base text-[#0B1C30] outline-none focus:border-[#00685C] focus:ring-1 focus:ring-[#00685C] transition-colors"
                  />
                </div>
              )}

              {/* Referral Code */}
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold text-[#3D4946]">
                  Referral Code
                </label>
                <input
                  type="text"
                  value={form.referenceCode}
                  onChange={(e) => set("referenceCode", e.target.value)}
                  placeholder="e.g. ABC123"
                  className="w-full bg-[#EFF4FF] border border-[#BDC9C5] rounded-lg px-4 py-3 text-base text-[#0B1C30] outline-none focus:border-[#00685C] focus:ring-1 focus:ring-[#00685C] transition-colors"
                />
              </div>
            </fieldset>

            {/* Submit */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 w-full bg-[#00685C] text-white font-semibold text-base py-4 rounded-lg shadow-sm hover:bg-[#008375] transition-colors flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Saving profile…
                </>
              ) : (
                <>
                  Complete Profile & Continue
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      <footer className="border-t border-[#BDC9C5]/20 px-6 py-8">
        <div className="max-w-[1280px] mx-auto">
          <p className="text-sm text-[#485F83] text-center">
            © 2024 Dentline Clinic. Clinical Excellence Guaranteed.
          </p>
        </div>
      </footer>
    </div>
  );
}
