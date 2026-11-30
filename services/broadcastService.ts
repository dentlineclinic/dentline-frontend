import api from "@/lib/axios";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface BroadcastRecipient {
  id: string;
  email: string;
  name: string | null;
  optOut: boolean;
  createdAt: string;
}

export interface BroadcastHistoryDto {
  id: string;
  subject: string;
  body: string;
  recipientCount: number;
  createdBy: string;
  createdAt: string;
  flyerImageUrl?: string;
  imagePosition?: string;
  imageWidth?: number;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

// ── Recipients ────────────────────────────────────────────────────────────────

export const addBroadcastRecipient = async (payload: {
  email: string;
  name?: string;
}): Promise<{ success: boolean; message: string; data: BroadcastRecipient }> => {
  const res = await api.post("/admin/broadcasts/recipients", payload);
  return res.data;
};

export const getBroadcastRecipients = async (
  page = 0,
  size = 10
): Promise<{ success: boolean; message: string; data: PageResponse<BroadcastRecipient> }> => {
  const res = await api.get("/admin/broadcasts/recipients", { params: { page, size } });
  return res.data;
};

// ── Search + Opt-out / Opt-in ─────────────────────────────────────────────────

export const searchBroadcastRecipient = async (
  email: string
): Promise<{ success: boolean; message: string; data: BroadcastRecipient } | null> => {
  try {
    const res = await api.get("/admin/broadcasts/recipients/search", {
      params: { email },
    });
    return res.data;
  } catch (err: any) {
    // 404 = no recipient found — return null instead of throwing
    if (err?.response?.status === 404) return null;
    throw err;
  }
};

export const optOutBroadcastRecipient = async (
  email: string
): Promise<{ success: boolean; message: string; data: BroadcastRecipient }> => {
  const res = await api.patch("/admin/broadcasts/recipients/opt-out", null, {
    params: { email },
  });
  return res.data;
};

export const optInBroadcastRecipient = async (
  email: string
): Promise<{ success: boolean; message: string; data: BroadcastRecipient }> => {
  const res = await api.patch("/admin/broadcasts/recipients/opt-in", null, {
    params: { email },
  });
  return res.data;
};

// ── Send broadcast ────────────────────────────────────────────────────────────

// Updated to accept FormData
export const sendBroadcast = async (
  formData: FormData
): Promise<{ success: boolean; message: string; data: BroadcastHistoryDto }> => {
  const res = await api.post("/admin/broadcasts", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
    // Bulk email sends (300+ recipients) take much longer than the default
    // 100-second timeout. 5 minutes covers any realistic send volume without
    // masking genuine network failures on other endpoints.
    timeout: 5 * 60 * 1000, // 5 minutes
  });
  return res.data;
};

// ── CSV Import ────────────────────────────────────────────────────────────────

export interface ImportRecipientsResponse {
  fileName: string;
  totalProcessed: number;
  successCount: number;
  failedCount: number;
  failedEmails: string[];
  duplicateEmails: string[];
  message: string;
}

export const importRecipientsFromCsv = async (
  file: File
): Promise<{ success: boolean; message: string; data: ImportRecipientsResponse }> => {
  const form = new FormData();
  form.append("file", file);
  const res = await api.post("/admin/broadcasts/import", form);
  return res.data;
};

export const getBroadcastHistory = async (
  page = 0,
  size = 10
): Promise<{ success: boolean; message: string; data: PageResponse<BroadcastHistoryDto> }> => {
  const res = await api.get("/admin/broadcasts/history", { params: { page, size } });
  return res.data;
};