import axiosClient from './axiosClient';
import { ExtracurricularClassDto } from './extracurricularApi';

export interface ExtracurricularRegistrationItem {
  registerId: number;
  studentId: string;
  studentName: string;
  studentCode: string;
  className: string;
  parentName: string;
  parentPhone: string;
  extracurricularClassId: string;
  extracurricularClassName: string;
  scheduleDescription: string;
  tuitionFee: number;
  currentApprovedCount: number;
  maxCapacity: number;
  classIsActive: boolean;
  registeredDate: string;
  startDate: string;
  endDate?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  note?: string;
  createdAt: string;
}

export const extracurricularRegistrationApprovalApi = {
  getAllRegistrations: async (
    status?: string,
    extracurricularClassId?: string
  ): Promise<ExtracurricularRegistrationItem[]> => {
    const params: Record<string, string> = {};
    if (status && status !== 'ALL') params.status = status;
    if (extracurricularClassId) params.extracurricularClassId = extracurricularClassId;

    const res = await axiosClient.get<{ data: ExtracurricularRegistrationItem[] }>(
      '/academic/extracurricular-registrations',
      { params }
    );
    if (res && (res as any).data && Array.isArray((res as any).data)) {
      return (res as any).data;
    }
    return Array.isArray(res) ? (res as any) : [];
  },

  getClasses: async (academicYearId?: string): Promise<ExtracurricularClassDto[]> => {
    const params = academicYearId ? { academicYearId } : undefined;
    const res = await axiosClient.get<{ data: ExtracurricularClassDto[] }>(
      '/academic/extracurricular-registrations/classes',
      { params }
    );
    if (res && (res as any).data && Array.isArray((res as any).data)) {
      return (res as any).data;
    }
    return Array.isArray(res) ? (res as any) : [];
  },

  toggleClassStatus: async (classId: string): Promise<ExtracurricularClassDto> => {
    const res = await axiosClient.patch<{ data: ExtracurricularClassDto }>(
      `/academic/extracurricular-registrations/classes/${classId}/toggle-status`
    );
    return (res as any)?.data || (res as any);
  },

  approveRegistration: async (
    id: number,
    note?: string
  ): Promise<ExtracurricularRegistrationItem> => {
    const res = await axiosClient.post<{ data: ExtracurricularRegistrationItem }>(
      `/academic/extracurricular-registrations/${id}/approve`,
      { note }
    );
    return (res as any)?.data || (res as any);
  },

  rejectRegistration: async (
    id: number,
    reason: string
  ): Promise<ExtracurricularRegistrationItem> => {
    const res = await axiosClient.post<{ data: ExtracurricularRegistrationItem }>(
      `/academic/extracurricular-registrations/${id}/reject`,
      { reason }
    );
    return (res as any)?.data || (res as any);
  },
};

export default extracurricularRegistrationApprovalApi;
