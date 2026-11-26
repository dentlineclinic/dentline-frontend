"use client";

import { useState, useEffect, useRef } from "react";
import { toast } from "react-toastify";
import {
  PatientHistory,
  ToothObservation,
  DermatologyRecordDetail,
  DermatologySkinCondition,
  addToothObservation,
  deleteToothObservation,
  DentalProcedure,
  DENTAL_PROCEDURE_LABELS,
  ALL_PROCEDURE_LABELS,
  fetchDermatologyRecordById,
  fetchPatientHistoryById,
  updateDermatologyObservation,
  addSkinCondition,
  deleteSkinCondition,
  uploadDermatologyImage,
  deleteDermatologyImage,
  completeDermatologyRecord,
} from "@/services/patientHistoryService";
import {
  updateObservation,
  markHistoryAsCompleted,
  uploadHistoryImage,
  uploadHistoryVideo,
  deleteHistoryImage,
  deleteHistoryVideo,
} from "@/services/doctorService";
import { imageThumbnail } from "@/lib/cloudinary";
import ToothChart from "@/components/ToothChart";

interface PatientHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: PatientHistory | null;
  doctorMode?: boolean;
  onObservationSaved?: () => void;
}

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: "bg-[#DCFCE7] text-[#166534]",
  IN_PROGRESS: "bg-[#FEF3C7] text-[#92400E]",
  PENDING: "bg-[#E5EEFF] text-[#435B7E]",
};

const PAYMENT_COLORS: Record<string, string> = {
  PAID: "bg-[#DCFCE7] text-[#166534]",
  PENDING: "bg-[#FEF3C7] text-[#92400E]",
  UNPAID: "bg-[#FFDAD6] text-[#93000A]",
};

const MODULE_COLORS: Record<string, string> = {
  DENTAL: "bg-[#E5EEFF] text-[#1E40AF]",
  DERMATOLOGY: "bg-[#FCE7F3] text-[#9D174D]",
};

const SEVERITY_COLORS: Record<string, string> = {
  MILD: "bg-[#DCFCE7] text-[#166534]",
  MODERATE: "bg-[#FEF3C7] text-[#92400E]",
  SEVERE: "bg-[#FFDAD6] text-[#93000A]",
};

export default function PatientHistoryModal({
  isOpen,
  onClose,
  history,
  doctorMode = false,
  onObservationSaved,
}: PatientHistoryModalProps) {
  // Detect module from the history object. Default to DENTAL for backward compat.
  const module = (history as any)?.recordType
    || (history as any)?.module
    || "DENTAL";
  const isDermatology = module === "DERMATOLOGY";

  // ── Dental state ─────────────────────────────────────────────────────────
  const [observation, setObservation] = useState("");
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageIds, setImageIds] = useState<string[]>([]);
  const [videoUrls, setVideoUrls] = useState<string[]>([]);
  const [videoIds, setVideoIds] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [deletingImage, setDeletingImage] = useState<string | null>(null);
  const [deletingVideo, setDeletingVideo] = useState<string | null>(null);

  const [toothObservations, setToothObservations] = useState<ToothObservation[]>([]);
  const [selectedTeeth, setSelectedTeeth] = useState<string[]>([]);
  const [selectedToothType, setSelectedToothType] = useState<"PERMANENT" | "PRIMARY">("PERMANENT");
  const [diagnosis, setDiagnosis] = useState("");
  const [treatment, setTreatment] = useState("");
  const [showToothForm, setShowToothForm] = useState(false);
  const [savingTooth, setSavingTooth] = useState(false);
  const [deletingTooth, setDeletingTooth] = useState<string | null>(null);

  // ── Dermatology state ────────────────────────────────────────────────────
  const [dermRecord, setDermRecord] = useState<DermatologyRecordDetail | null>(null);
  const [loadingDerm, setLoadingDerm] = useState(false);
  const [showSkinForm, setShowSkinForm] = useState(false);
  const [skinConditionName, setSkinConditionName] = useState("");
  const [skinAffectedArea, setSkinAffectedArea] = useState("");
  const [skinSeverity, setSkinSeverity] = useState<"MILD" | "MODERATE" | "SEVERE">("MILD");
  const [skinDiagnosis, setSkinDiagnosis] = useState("");
  const [skinTreatment, setSkinTreatment] = useState("");
  const [savingSkin, setSavingSkin] = useState(false);
  const [deletingSkin, setDeletingSkin] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const dermImageInputRef = useRef<HTMLInputElement>(null);

  // ── Hydrate state when the modal opens ──────────────────────────────────
  useEffect(() => {
    if (!history) return;

    if (isDermatology) {
      setLoadingDerm(true);
      fetchDermatologyRecordById(history.id)
        .then((res) => {
          if (res.success && res.data) {
            setDermRecord(res.data);
            setObservation(res.data.observation || "");
          }
        })
        .catch((err) => {
          toast.error(err.message || "Failed to load dermatology record");
        })
        .finally(() => setLoadingDerm(false));
    } else {
      // Dental path — seed from props
      setObservation(history.observation || "");
      setImageUrls(Array.isArray(history.imageUrls) ? history.imageUrls : []);
      setImageIds(Array.isArray(history.imageIds) ? history.imageIds : []);
      setVideoUrls(Array.isArray(history.videoUrls) ? history.videoUrls : []);
      setVideoIds(Array.isArray(history.videoIds) ? history.videoIds : []);
      setToothObservations(history.toothObservations || []);

      // For patients the unified DTO doesn't carry tooth observations /
      // media IDs, so fetch the full dental record detail.
      if (!doctorMode) {
        fetchPatientHistoryById(history.id)
          .then((res) => {
            if (res.success && res.data) {
              setObservation(res.data.observation || "");
              setImageUrls(Array.isArray(res.data.imageUrls) ? res.data.imageUrls : []);
              setImageIds(Array.isArray(res.data.imageIds) ? res.data.imageIds : []);
              setVideoUrls(Array.isArray(res.data.videoUrls) ? res.data.videoUrls : []);
              setVideoIds(Array.isArray(res.data.videoIds) ? res.data.videoIds : []);
              setToothObservations(res.data.toothObservations || []);
            }
          })
          .catch(() => {
            // Silent — patient still sees the summary from the unified DTO
          });
      }
    }
  }, [history, isDermatology, doctorMode]);

  const showToast = (message: string, type: "success" | "error") => {
    if (type === "success") toast.success(message);
    else toast.error(message);
  };

  // ── Save observation (both modules) ──────────────────────────────────────
  const saveObservation = async () => {
    if (!history) return;
    if (!observation.trim()) {
      showToast("Observation cannot be empty.", "error");
      return;
    }
    setSaving(true);
    try {
      if (isDermatology) {
        const result = await updateDermatologyObservation(history.id, observation);
        if (result.success) {
          showToast("Observation saved successfully!", "success");
          setDermRecord(result.data);
          onObservationSaved?.();
        } else {
          showToast(result.message || "Failed to save observation.", "error");
        }
      } else {
        const result = await updateObservation(history.id, observation);
        if (result.success) {
          showToast("Observation saved successfully!", "success");
          history.observation = observation;
          history.status = "IN_PROGRESS";
          onObservationSaved?.();
        } else {
          showToast(result.message || "Failed to save observation.", "error");
        }
      }
    } catch {
      showToast("Failed to save observation.", "error");
    } finally {
      setSaving(false);
    }
  };

  // ── Complete record (both modules) ───────────────────────────────────────
  const markAsCompleted = async () => {
    if (!history) return;

    const currentObservation = isDermatology
      ? dermRecord?.observation || observation
      : history.observation;

    if (!currentObservation?.trim()) {
      showToast("Please add an observation before completing.", "error");
      return;
    }

    setCompleting(true);
    try {
      if (isDermatology) {
        const result = await completeDermatologyRecord(history.id);
        if (result.success) {
          showToast("Dermatology record completed!", "success");
          onObservationSaved?.();
          setTimeout(onClose, 1500);
        } else {
          showToast(result.message || "Failed to mark as completed.", "error");
        }
      } else {
        const result = await markHistoryAsCompleted(history.id);
        if (result.success) {
          showToast("Appointment marked as completed!", "success");
          history.status = "COMPLETED";
          onObservationSaved?.();
          setTimeout(onClose, 1500);
        } else {
          showToast(result.message || "Failed to mark as completed.", "error");
        }
      }
    } catch {
      showToast("Failed to mark as completed.", "error");
    } finally {
      setCompleting(false);
    }
  };

  // ── Dental: image upload / delete ────────────────────────────────────────
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !history) return;
    e.target.value = "";
    setUploadingImage(true);
    try {
      const result = await uploadHistoryImage(history.id, file);
      if (result.success) {
        const data = result.data;
        setImageUrls(data.imageUrls ?? []);
        setImageIds(data.imageIds ?? []);
        showToast("Image uploaded successfully!", "success");
        onObservationSaved?.();
      } else {
        showToast(result.message || "Failed to upload image.", "error");
      }
    } catch {
      showToast("Failed to upload image.", "error");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !history) return;
    e.target.value = "";
    setUploadingVideo(true);
    try {
      const result = await uploadHistoryVideo(history.id, file);
      if (result.success) {
        const data = result.data;
        setVideoUrls(data.videoUrls ?? []);
        setVideoIds(data.videoIds ?? []);
        showToast("Video uploaded successfully!", "success");
        onObservationSaved?.();
      } else {
        showToast(result.message || "Failed to upload video.", "error");
      }
    } catch {
      showToast("Failed to upload video.", "error");
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleDeleteImage = async (index: number) => {
    if (!history || deletingImage) return;
    const imageId = imageIds[index];
    if (!imageId) {
      showToast("Image ID not available. Please refresh.", "error");
      return;
    }
    const url = imageUrls[index];
    setDeletingImage(url);
    try {
      const result = await deleteHistoryImage(history.id, imageId);
      if (result.success) {
        const data = result.data;
        setImageUrls(data.imageUrls ?? []);
        setImageIds(data.imageIds ?? []);
        showToast("Image deleted.", "success");
        onObservationSaved?.();
      } else {
        showToast(result.message || "Failed to delete image.", "error");
      }
    } catch {
      showToast("Failed to delete image.", "error");
    } finally {
      setDeletingImage(null);
    }
  };

  const handleDeleteVideo = async (index: number) => {
    if (!history || deletingVideo) return;
    const videoId = videoIds[index];
    if (!videoId) {
      showToast("Video ID not available. Please refresh.", "error");
      return;
    }
    const url = videoUrls[index];
    setDeletingVideo(url);
    try {
      const result = await deleteHistoryVideo(history.id, videoId);
      if (result.success) {
        const data = result.data;
        setVideoUrls(data.videoUrls ?? []);
        setVideoIds(data.videoIds ?? []);
        showToast("Video deleted.", "success");
        onObservationSaved?.();
      } else {
        showToast(result.message || "Failed to delete video.", "error");
      }
    } catch {
      showToast("Failed to delete video.", "error");
    } finally {
      setDeletingVideo(null);
    }
  };

  // ── Dental: tooth observations ───────────────────────────────────────────
  const handleToothSelect = (fdiCode: string, toothType: "PERMANENT" | "PRIMARY") => {
    setSelectedTeeth((prev) => {
      if (prev.includes(fdiCode)) return prev;
      if (prev.length >= 32) {
        toast.error("Maximum 32 teeth can be observed at once");
        return prev;
      }
      return [...prev, fdiCode];
    });
    setSelectedToothType(toothType);
    setShowToothForm(true);
  };

  const handleToothDeselect = (fdiCode: string) => {
    setSelectedTeeth((prev) => prev.filter((code) => code !== fdiCode));
    if (selectedTeeth.length === 1) setShowToothForm(false);
  };

  const clearAllSelectedTeeth = () => {
    setSelectedTeeth([]);
    setShowToothForm(false);
    setDiagnosis("");
    setTreatment("");
  };

  const handleSaveToothObservation = async () => {
    if (!history || selectedTeeth.length === 0) return;
    if (!diagnosis.trim() && !treatment.trim()) {
      toast.error("Please enter diagnosis or treatment details");
      return;
    }

    setSavingTooth(true);
    try {
      const result = await addToothObservation(history.id, {
        fdiCodes: selectedTeeth,
        toothType: selectedToothType,
        diagnosis: diagnosis.trim(),
        treatment: treatment.trim(),
      });

      if (result.success) {
        const newObservations =
          result.data.toothObservations?.filter((obs: any) =>
            selectedTeeth.includes(obs.fdiCode)
          ) || [];

        setToothObservations((prev) => [...prev, ...newObservations]);
        toast.success(
          `Added observations for ${selectedTeeth.length} tooth${selectedTeeth.length > 1 ? "s" : ""}!`
        );
        setShowToothForm(false);
        setSelectedTeeth([]);
        setDiagnosis("");
        setTreatment("");
        onObservationSaved?.();
      } else {
        toast.error(result.message || "Failed to add tooth observations");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to add tooth observations");
    } finally {
      setSavingTooth(false);
    }
  };

  const handleDeleteToothObservation = async (observationId: string) => {
    if (!history) return;
    setDeletingTooth(observationId);
    try {
      const result = await deleteToothObservation(history.id, observationId);
      if (result.success) {
        setToothObservations((prev) => prev.filter((obs) => obs.id !== observationId));
        toast.success("Tooth observation deleted");
        onObservationSaved?.();
      } else {
        toast.error(result.message || "Failed to delete tooth observation");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to delete tooth observation");
    } finally {
      setDeletingTooth(null);
    }
  };

  // ── Dermatology: skin conditions ─────────────────────────────────────────
  const resetSkinForm = () => {
    setSkinConditionName("");
    setSkinAffectedArea("");
    setSkinSeverity("MILD");
    setSkinDiagnosis("");
    setSkinTreatment("");
    setShowSkinForm(false);
  };

  const handleAddSkinCondition = async () => {
    if (!history || !skinConditionName.trim()) {
      toast.error("Condition name is required");
      return;
    }
    setSavingSkin(true);
    try {
      const result = await addSkinCondition(history.id, {
        conditionName: skinConditionName.trim(),
        affectedArea: skinAffectedArea.trim() || undefined,
        severity: skinSeverity,
        diagnosis: skinDiagnosis.trim() || undefined,
        treatment: skinTreatment.trim() || undefined,
      });
      if (result.success) {
        setDermRecord(result.data);
        toast.success("Skin condition added");
        resetSkinForm();
        onObservationSaved?.();
      } else {
        toast.error(result.message || "Failed to add skin condition");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to add skin condition");
    } finally {
      setSavingSkin(false);
    }
  };

  const handleDeleteSkinCondition = async (conditionId: string) => {
    if (!history) return;
    setDeletingSkin(conditionId);
    try {
      const result = await deleteSkinCondition(history.id, conditionId);
      if (result.success) {
        setDermRecord(result.data);
        toast.success("Skin condition deleted");
        onObservationSaved?.();
      } else {
        toast.error(result.message || "Failed to delete skin condition");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to delete skin condition");
    } finally {
      setDeletingSkin(null);
    }
  };

  // ── Dermatology: image upload / delete ───────────────────────────────────
  const handleDermImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !history) return;
    e.target.value = "";
    setUploadingImage(true);
    try {
      const result = await uploadDermatologyImage(history.id, file);
      if (result.success) {
        setDermRecord(result.data);
        showToast("Image uploaded successfully!", "success");
        onObservationSaved?.();
      } else {
        showToast(result.message || "Failed to upload image.", "error");
      }
    } catch {
      showToast("Failed to upload image.", "error");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDeleteDermImage = async (imageId: string) => {
    if (!history) return;
    setDeletingImage(imageId);
    try {
      const result = await deleteDermatologyImage(history.id, imageId);
      if (result.success) {
        setDermRecord(result.data);
        showToast("Image deleted.", "success");
        onObservationSaved?.();
      } else {
        showToast(result.message || "Failed to delete image.", "error");
      }
    } catch {
      showToast("Failed to delete image.", "error");
    } finally {
      setDeletingImage(null);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return {
      date: date.toLocaleDateString("en-US", {
        year: "numeric", month: "short", day: "numeric",
      }),
      time: date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
    };
  };

  if (!isOpen || !history) return null;

  const { date, time } = formatDate(history.appointmentDate);

  const isCompleted = isDermatology
    ? dermRecord?.status === "COMPLETED"
    : history.status === "COMPLETED";

  const hasObservation = isDermatology
    ? !!dermRecord?.observation?.trim() || !!observation.trim()
    : !!history.observation?.trim();

  const moduleLabel = isDermatology ? "Dermatology" : "Dental";
  const skinConditions = dermRecord?.skinConditions ?? [];
  const dermImages = dermRecord?.images ?? [];

  // procedures — works for both dental and dermatology
  const procedures: string[] = Array.isArray(history.procedures)
    ? history.procedures
    : [];

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm" onClick={onClose} />

      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="sticky top-0 bg-white border-b border-[#F1F5F9] px-6 py-4 flex items-center justify-between rounded-t-2xl">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-[#0B1C30]">
                  {moduleLabel} Record
                </h2>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${MODULE_COLORS[module]}`}>
                  {moduleLabel}
                </span>
              </div>
              <p className="text-sm text-[#94A3B8] mt-0.5">
                Record ID: {history.id.slice(0, 8)}…
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center transition-colors"
            >
              <svg className="w-5 h-5 text-[#3D4946]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="p-6 flex flex-col gap-5">
            {loadingDerm ? (
              <div className="bg-[#F8FAFC] rounded-xl p-8 text-center text-sm text-[#94A3B8]">
                Loading dermatology record…
              </div>
            ) : (
              <>
                {/* Patient Info */}
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-[#CCFBF1] flex items-center justify-center text-base font-bold text-[#0F766E] flex-shrink-0">
                    {history.patientName?.split(" ").map((n) => n[0]).join("") || "NA"}
                  </div>
                  <div className="flex-1">
                    <p className="text-base font-bold text-[#0B1C30]">{history.patientName}</p>
                    <p className="text-sm text-[#94A3B8]">
                      Patient ID: {history.patientId.slice(0, 8)}…
                    </p>
                    {history.appointmentType === "FAMILY" && history.familyMemberName && (
                      <p className="text-sm font-semibold text-[#00685C] mt-0.5">
                        👤 Family Member: {history.familyMemberName}
                      </p>
                    )}
                  </div>
                </div>

                {/* Appointment Details */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white border border-[#F1F5F9] rounded-xl p-4">
                    <p className="text-xs text-[#94A3B8] mb-1">Doctor</p>
                    <p className="text-sm font-semibold text-[#0B1C30]">{history.doctorName}</p>
                  </div>
                  <div className="bg-white border border-[#F1F5F9] rounded-xl p-4">
                    <p className="text-xs text-[#94A3B8] mb-1">Appointment Date</p>
                    <p className="text-sm font-semibold text-[#0B1C30]">{date}</p>
                    <p className="text-xs text-[#3D4946]">{time}</p>
                  </div>
                  <div className="bg-white border border-[#F1F5F9] rounded-xl p-4">
                    <p className="text-xs text-[#94A3B8] mb-1">Amount</p>
                    <p className="text-sm font-bold text-[#0B1C30]">
                      {history.amount === 0 || history.amount === null || history.amount === undefined ? (
                        <span className="text-[#0D9488]">Checkup</span>
                      ) : (
                        `₦${typeof history.amount === "number" ? history.amount.toLocaleString() : history.amount}`
                      )}
                    </p>
                  </div>
                  <div className="bg-white border border-[#F1F5F9] rounded-xl p-4">
                    <p className="text-xs text-[#94A3B8] mb-1">Status</p>
                    <div className="flex gap-2 mt-1 flex-wrap">
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${PAYMENT_COLORS[history.paymentStatus] ?? "bg-[#F1F5F9] text-[#64748B]"}`}>
                        {history.paymentStatus}
                      </span>
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${STATUS_COLORS[isCompleted ? "COMPLETED" : history.status] ?? "bg-[#F1F5F9] text-[#64748B]"}`}>
                        {(isCompleted ? "COMPLETED" : history.status).replace("_", " ")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* ✅ Procedures section (from HEAD) */}
                <div className="bg-white border border-[#F1F5F9] rounded-xl p-5 flex flex-col gap-3">
                  <h3 className="text-base font-bold text-[#0B1C30]">
                    Procedures
                    {procedures.length > 0 && (
                      <span className="text-sm font-normal text-[#94A3B8] ml-2">
                        ({procedures.length})
                      </span>
                    )}
                  </h3>
                  {procedures.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {procedures.map((p) => (
                        <span
                          key={p}
                          className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[#E5EEFF] text-[#435B7E]"
                        >
                          {ALL_PROCEDURE_LABELS[p] ?? p}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-[#94A3B8]">
                      No procedures recorded for this visit.
                    </p>
                  )}
                </div>

                {/* ── Module-specific middle section ─────────────────────────── */}

                {isDermatology ? (
                  // ═══ DERMATOLOGY — Skin Conditions ═══
                  <div className="bg-white border border-[#F1F5F9] rounded-xl p-5 flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-[#0B1C30]">
                        Skin Conditions
                        <span className="text-sm font-normal text-[#94A3B8] ml-2">
                          ({skinConditions.length})
                        </span>
                      </h3>
                      {doctorMode && !isCompleted && (
                        <button
                          onClick={() => setShowSkinForm(!showSkinForm)}
                          className="text-xs font-semibold text-[#00685C] hover:underline flex items-center gap-1"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                          </svg>
                          Add Condition
                        </button>
                      )}
                    </div>

                    {showSkinForm && doctorMode && !isCompleted && (
                      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-4 flex flex-col gap-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#3D4946] mb-1">
                              Condition Name *
                            </label>
                            <input
                              type="text"
                              value={skinConditionName}
                              onChange={(e) => setSkinConditionName(e.target.value)}
                              placeholder="e.g., Eczema"
                              className="w-full bg-white border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#00685C]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#3D4946] mb-1">
                              Affected Area
                            </label>
                            <input
                              type="text"
                              value={skinAffectedArea}
                              onChange={(e) => setSkinAffectedArea(e.target.value)}
                              placeholder="e.g., Left arm"
                              className="w-full bg-white border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#00685C]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#3D4946] mb-1">
                              Severity
                            </label>
                            <select
                              value={skinSeverity}
                              onChange={(e) => setSkinSeverity(e.target.value as any)}
                              className="w-full bg-white border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#00685C]"
                            >
                              <option value="MILD">Mild</option>
                              <option value="MODERATE">Moderate</option>
                              <option value="SEVERE">Severe</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#3D4946] mb-1">Diagnosis</label>
                          <input
                            type="text"
                            value={skinDiagnosis}
                            onChange={(e) => setSkinDiagnosis(e.target.value)}
                            placeholder="e.g., Atopic dermatitis"
                            className="w-full bg-white border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#00685C]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#3D4946] mb-1">Treatment</label>
                          <input
                            type="text"
                            value={skinTreatment}
                            onChange={(e) => setSkinTreatment(e.target.value)}
                            placeholder="e.g., Topical corticosteroid"
                            className="w-full bg-white border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#00685C]"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={handleAddSkinCondition}
                            disabled={savingSkin}
                            className="flex-1 bg-[#00685C] text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-[#008375] transition-colors disabled:opacity-50"
                          >
                            {savingSkin ? "Saving…" : "Save Condition"}
                          </button>
                          <button
                            onClick={resetSkinForm}
                            className="flex-1 border border-[#E2E8F0] text-sm font-semibold px-4 py-2 rounded-lg hover:bg-[#F8FAFC] transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {skinConditions.length === 0 && !showSkinForm && (
                      <p className="text-sm text-[#94A3B8] text-center py-4">
                        No skin conditions recorded yet.
                      </p>
                    )}

                    {skinConditions.length > 0 && (
                      <div className="space-y-2">
                        {skinConditions.map((c) => (
                          <div key={c.id} className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-bold text-[#0B1C30]">{c.conditionName}</span>
                                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${SEVERITY_COLORS[c.severity] ?? "bg-[#F1F5F9] text-[#64748B]"}`}>
                                    {c.severity}
                                  </span>
                                  {c.affectedArea && (
                                    <span className="text-xs text-[#94A3B8]">📍 {c.affectedArea}</span>
                                  )}
                                </div>
                                {c.diagnosis && (
                                  <p className="text-xs mt-1">
                                    <span className="font-semibold">Dx:</span> {c.diagnosis}
                                  </p>
                                )}
                                {c.treatment && (
                                  <p className="text-xs mt-0.5">
                                    <span className="font-semibold">Tx:</span> {c.treatment}
                                  </p>
                                )}
                              </div>
                              {doctorMode && !isCompleted && (
                                <button
                                  onClick={() => handleDeleteSkinCondition(c.id)}
                                  disabled={deletingSkin === c.id}
                                  className="text-[#93000A] hover:text-[#7A0000] transition-colors disabled:opacity-50 flex-shrink-0"
                                >
                                  {deletingSkin === c.id ? (
                                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                                    </svg>
                                  ) : (
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  // ═══ DENTAL — Tooth Observations (renders for patients too, read-only) ═══
                  (doctorMode || toothObservations.length > 0) && (
                    <div className="bg-white border border-[#F1F5F9] rounded-xl p-5 flex flex-col gap-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-[#0B1C30]">
                          Tooth Observations (FDI)
                        </h3>
                        {doctorMode && !isCompleted && (
                          <button
                            onClick={() => setShowToothForm(!showToothForm)}
                            className="text-xs font-semibold text-[#00685C] hover:underline flex items-center gap-1"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            Add Teeth
                          </button>
                        )}
                      </div>

                      {doctorMode && (
                        <div className="flex gap-4">
                          <div className="flex-1">
                            <div className="flex gap-2 mb-3">
                              <button
                                onClick={() => setSelectedToothType("PERMANENT")}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                                  selectedToothType === "PERMANENT" ? "bg-[#00685C] text-white" : "bg-[#F1F5F9] text-[#3D4946] hover:bg-[#E2E8F0]"
                                }`}
                              >
                                Permanent
                              </button>
                              <button
                                onClick={() => setSelectedToothType("PRIMARY")}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                                  selectedToothType === "PRIMARY" ? "bg-[#00685C] text-white" : "bg-[#F1F5F9] text-[#3D4946] hover:bg-[#E2E8F0]"
                                }`}
                              >
                                Primary
                              </button>
                            </div>
                            <ToothChart
                              selectedTeeth={selectedTeeth}
                              onToothSelect={handleToothSelect}
                              onToothDeselect={handleToothDeselect}
                              toothType={selectedToothType}
                              existingObservations={toothObservations.map((obs) => obs.fdiCode)}
                              isReadOnly={isCompleted}
                              maxSelection={32}
                            />
                          </div>
                        </div>
                      )}

                      {showToothForm && selectedTeeth.length > 0 && !isCompleted && doctorMode && (
                        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-4 mt-3">
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="text-sm font-bold text-[#0B1C30]">
                              {selectedTeeth.length} Tooth{selectedTeeth.length > 1 ? "s" : ""} Selected
                              <span className="text-xs font-normal text-[#94A3B8] ml-2">({selectedTeeth.join(", ")})</span>
                            </h4>
                            <button onClick={clearAllSelectedTeeth} className="text-[#94A3B8] hover:text-[#3D4946]">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </div>
                          <div className="space-y-3">
                            <div>
                              <label className="block text-xs font-semibold text-[#3D4946] mb-1">Diagnosis</label>
                              <input
                                type="text"
                                value={diagnosis}
                                onChange={(e) => setDiagnosis(e.target.value)}
                                placeholder="e.g., Caries, Fracture, etc."
                                className="w-full bg-white border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#00685C]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#3D4946] mb-1">Treatment</label>
                              <input
                                type="text"
                                value={treatment}
                                onChange={(e) => setTreatment(e.target.value)}
                                placeholder="e.g., Filling, Extraction, etc."
                                className="w-full bg-white border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#00685C]"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                onClick={handleSaveToothObservation}
                                disabled={savingTooth}
                                className="flex-1 bg-[#00685C] text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-[#008375] transition-colors disabled:opacity-50"
                              >
                                {savingTooth ? "Saving..." : `Save for ${selectedTeeth.length} Tooth${selectedTeeth.length > 1 ? "s" : ""}`}
                              </button>
                              <button
                                onClick={clearAllSelectedTeeth}
                                className="flex-1 border border-[#E2E8F0] text-sm font-semibold px-4 py-2 rounded-lg hover:bg-[#F8FAFC] transition-colors"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {toothObservations.length > 0 && (
                        <div className="mt-3 space-y-2">
                          <h4 className="text-sm font-semibold text-[#0B1C30]">Recorded Teeth</h4>
                          {toothObservations.map((obs) => (
                            <div key={obs.id} className="flex items-center justify-between bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3">
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-bold text-[#00685C]">{obs.fdiCode}</span>
                                  <span className="text-xs bg-[#E5EEFF] text-[#435B7E] px-2 py-0.5 rounded-full">{obs.toothType}</span>
                                  <span className="text-xs text-[#94A3B8]">{obs.toothLabel}</span>
                                </div>
                                <div className="flex gap-4 mt-1 text-xs">
                                  {obs.diagnosis && <span><span className="font-semibold">Dx:</span> {obs.diagnosis}</span>}
                                  {obs.treatment && <span><span className="font-semibold">Tx:</span> {obs.treatment}</span>}
                                </div>
                              </div>
                              {doctorMode && !isCompleted && (
                                <button
                                  onClick={() => handleDeleteToothObservation(obs.id)}
                                  disabled={deletingTooth === obs.id}
                                  className="text-[#93000A] hover:text-[#7A0000] transition-colors disabled:opacity-50"
                                >
                                  {deletingTooth === obs.id ? (
                                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                                    </svg>
                                  ) : (
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                  )}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                )}

                {/* ── Clinical Observation (both modules) ────────────────────── */}
                <div className="bg-white border border-[#F1F5F9] rounded-xl p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#0B1C30]">Clinical Observation</h3>
                    {isCompleted && <span className="text-xs text-[#94A3B8]">Read-only — completed</span>}
                  </div>

                  {isCompleted ? (
                    <div className="bg-[#F8FAFC] rounded-lg px-4 py-3 text-sm text-[#485F83] leading-relaxed">
                      {observation || "No observation recorded."}
                    </div>
                  ) : doctorMode ? (
                    <>
                      <textarea
                        rows={5}
                        value={observation}
                        onChange={(e) => setObservation(e.target.value)}
                        placeholder="Enter clinical observation, treatment details, and follow-up notes…"
                        className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-4 py-3 text-sm text-[#0B1C30] outline-none focus:border-[#00685C] focus:ring-1 focus:ring-[#00685C] resize-none placeholder:text-[#94A3B8] transition-colors"
                      />
                      <button
                        onClick={saveObservation}
                        disabled={saving || !observation.trim()}
                        className="self-start flex items-center gap-2 bg-[#00685C] text-white text-sm font-semibold px-5 py-2.5 rounded-lg hover:bg-[#008375] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {saving && (
                          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                          </svg>
                        )}
                        {hasObservation ? "Update Observation" : "Save Observation"}
                      </button>
                    </>
                  ) : (
                    <div className="bg-[#F8FAFC] rounded-lg px-4 py-3 text-sm text-[#485F83] leading-relaxed">
                      {observation || "No observation recorded."}
                    </div>
                  )}
                </div>

                {/* ── Media Upload (doctor only) ────────────────────────────── */}
                {doctorMode && !isCompleted && (
                  <div className="bg-white border border-[#F1F5F9] rounded-xl p-5 flex flex-col gap-4">
                    <h3 className="text-base font-bold text-[#0B1C30]">Upload Media</h3>
                    <div className="flex gap-3">
                      <button
                        onClick={() =>
                          isDermatology
                            ? dermImageInputRef.current?.click()
                            : imageInputRef.current?.click()
                        }
                        disabled={uploadingImage}
                        className="flex items-center gap-2 border border-[#E2E8F0] text-sm font-semibold px-4 py-2.5 rounded-lg text-[#3D4946] hover:bg-[#F8FAFC] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {uploadingImage ? (
                          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                          </svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        )}
                        {uploadingImage ? "Uploading…" : "Upload Image"}
                      </button>

                      {!isDermatology && (
                        <button
                          onClick={() => videoInputRef.current?.click()}
                          disabled={uploadingVideo}
                          className="flex items-center gap-2 border border-[#E2E8F0] text-sm font-semibold px-4 py-2.5 rounded-lg text-[#3D4946] hover:bg-[#F8FAFC] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {uploadingVideo ? (
                            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                            </svg>
                          ) : (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          )}
                          {uploadingVideo ? "Uploading…" : "Upload Video"}
                        </button>
                      )}

                      {isDermatology ? (
                        <input
                          ref={dermImageInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={handleDermImageUpload}
                        />
                      ) : (
                        <>
                          <input
                            ref={imageInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={handleImageUpload}
                          />
                          <input
                            ref={videoInputRef}
                            type="file"
                            accept="video/mp4,video/avi,video/quicktime,video/webm"
                            className="hidden"
                            onChange={handleVideoUpload}
                          />
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* ── Images display ─────────────────────────────────────────── */}
                {isDermatology ? (
                  dermImages.length > 0 && (
                    <div className="bg-white border border-[#F1F5F9] rounded-xl p-5 flex flex-col gap-3">
                      <h3 className="text-base font-bold text-[#0B1C30]">
                        Clinical Images <span className="text-sm font-normal text-[#94A3B8]">({dermImages.length})</span>
                      </h3>
                      <div className="grid grid-cols-3 gap-3">
                        {dermImages.map((img, i) => (
                          <div key={img.id || i} className="relative group aspect-square rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC]">
                            <a href={img.imageUrl} target="_blank" rel="noopener noreferrer" className="block w-full h-full">
                              <img src={imageThumbnail(img.imageUrl)} alt={`Dermatology image ${i + 1}`} className="w-full h-full object-cover" />
                            </a>
                            {doctorMode && !isCompleted && (
                              <button
                                onClick={() => handleDeleteDermImage(img.id)}
                                disabled={deletingImage === img.id}
                                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-[#93000A]/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-[#93000A] disabled:opacity-60"
                              >
                                {deletingImage === img.id ? (
                                  <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                                  </svg>
                                ) : (
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                )}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                ) : (
                  imageUrls.length > 0 && (
                    <div className="bg-white border border-[#F1F5F9] rounded-xl p-5 flex flex-col gap-3">
                      <h3 className="text-base font-bold text-[#0B1C30]">
                        Clinical Images <span className="text-sm font-normal text-[#94A3B8]">({imageUrls.length})</span>
                      </h3>
                      <div className="grid grid-cols-3 gap-3">
                        {imageUrls.map((url, i) => (
                          <div key={i} className="relative group aspect-square rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC]">
                            <a href={url} target="_blank" rel="noopener noreferrer" className="block w-full h-full">
                              <img src={imageThumbnail(url)} alt={`Clinical image ${i + 1}`} className="w-full h-full object-cover" />
                            </a>
                            {doctorMode && !isCompleted && (
                              <button
                                onClick={() => handleDeleteImage(i)}
                                disabled={deletingImage === url}
                                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-[#93000A]/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-[#93000A] disabled:opacity-60"
                              >
                                {deletingImage === url ? (
                                  <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                                  </svg>
                                ) : (
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                )}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                )}

                {/* ── Dental videos ─────────────────────────────────────────── */}
                {!isDermatology && videoUrls.length > 0 && (
                  <div className="bg-white border border-[#F1F5F9] rounded-xl p-5 flex flex-col gap-3">
                    <h3 className="text-base font-bold text-[#0B1C30]">
                      Clinical Videos <span className="text-sm font-normal text-[#94A3B8]">({videoUrls.length})</span>
                    </h3>
                    <div className="flex flex-col gap-2">
                      {videoUrls.map((url, i) => (
                        <div key={i} className="flex items-center gap-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-4 py-3">
                          <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 flex-1 min-w-0 hover:opacity-80 transition-opacity">
                            <div className="w-8 h-8 bg-[#F0FDFA] rounded-lg flex items-center justify-center flex-shrink-0">
                              <svg className="w-4 h-4 text-[#00685C]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            </div>
                            <span className="text-sm text-[#0B1C30] font-medium flex-1 truncate">Video {i + 1}</span>
                          </a>
                          {doctorMode && !isCompleted && (
                            <button
                              onClick={() => handleDeleteVideo(i)}
                              disabled={deletingVideo === url}
                              className="w-7 h-7 rounded-lg bg-[#FFDAD6] text-[#93000A] flex items-center justify-center flex-shrink-0 hover:bg-[#93000A] hover:text-white transition-colors disabled:opacity-50"
                            >
                              {deletingVideo === url ? (
                                <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                                </svg>
                              ) : (
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              )}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Balance warning */}
                {(history.amount ?? 0) > 0 && history.balance !== undefined && history.balance > 0 && (
                  <div className="bg-[#FEF3C7] border border-[#FDE68A] rounded-xl p-4 flex items-center gap-3">
                    <svg className="w-5 h-5 text-[#92400E] flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div>
                      <p className="text-sm font-semibold text-[#92400E]">Outstanding Balance</p>
                      <p className="text-xs text-[#78350F] mt-0.5">
                        ₦{typeof history.balance === "number" ? history.balance.toLocaleString() : history.balance} remaining
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 bg-[#F8FAFC] border-t border-[#F1F5F9] px-6 py-4 flex items-center justify-between gap-3 rounded-b-2xl">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold border border-[#E2E8F0] text-[#3D4946] hover:bg-white transition-colors"
            >
              Close
            </button>

            {doctorMode && !isCompleted && (
              <button
                onClick={markAsCompleted}
                disabled={completing || !hasObservation}
                title={!hasObservation ? "Add an observation first" : "Mark as completed"}
                className="flex items-center gap-2 bg-[#0F766E] text-white text-sm font-semibold px-5 py-2.5 rounded-lg hover:bg-[#0D5C56] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {completing && (
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                )}
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                {completing ? "Completing…" : "Mark as Complete"}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}