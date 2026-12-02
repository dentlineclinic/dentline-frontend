import { useQuery } from "@tanstack/react-query";
import {
  fetchAllClinicalRecords,
  fetchClinicalRecordsByPatient,
  fetchClinicalRecordsByDoctor,
  ClinicalModule,
} from "@/services/clinicalRecordService";

export const useAllClinicalRecords = (
  page: number,
  size: number,
  recordType?: ClinicalModule,
  search?: string
) => {
  return useQuery({
    queryKey: [
      "clinical-records",
      "all",
      page,
      size,
      recordType ?? "ALL",
      search?.trim() ?? "",
    ],
    queryFn: () => fetchAllClinicalRecords(page, size, recordType, search),
    placeholderData: (prev) => prev,
  });
};

export const useClinicalRecordsByPatient = (
  patientId: string | null,
  page: number,
  size: number
) => {
  return useQuery({
    queryKey: ["clinical-records", "patient", patientId, page, size],
    queryFn: () => fetchClinicalRecordsByPatient(patientId!, page, size),
    enabled: !!patientId,
  });
};

export const useClinicalRecordsByDoctor = (
  doctorId: string | null,
  page: number,
  size: number
) => {
  return useQuery({
    queryKey: ["clinical-records", "doctor", doctorId, page, size],
    queryFn: () => fetchClinicalRecordsByDoctor(doctorId!, page, size),
    enabled: !!doctorId,
  });
};