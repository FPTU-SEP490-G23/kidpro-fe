import axiosClient from './axiosClient';

export interface LateCareTeacherOption {
  teacherId: string;
  teacherName: string;
  email?: string | null;
}

export interface LateCareDayAssignment {
  dayOfWeek: number;
  teacherId: string;
  teacherName: string;
  teacherEmail?: string | null;
}

export interface LateCareWeekSchedule {
  weekStartDate: string;
  days: LateCareDayAssignment[];
}

export interface LateCareRequest {
  requestId: number;
  requestType?: 'TEACHER_DUTY' | 'STUDENT_CARE';
  studentId?: string | null;
  studentName?: string | null;
  studentCode?: string | null;
  className?: string | null;
  teacherName: string;
  requestDate: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  note?: string | null;
  reviewNote?: string | null;
}

export const lateCareApi = {
  getTeachers: async (): Promise<LateCareTeacherOption[]> => {
    const response: any = await axiosClient.get('/late-care/assignments/teachers');
    return response?.data ?? response ?? [];
  },

  getWeek: async (weekStartDate: string): Promise<LateCareWeekSchedule> => {
    const response: any = await axiosClient.get('/late-care/assignments', {
      params: { weekStartDate },
    });
    return response?.data ?? response;
  },

  saveWeek: async (weekStartDate: string, days: { dayOfWeek: number; teacherId: string | null }[]) => {
    const response: any = await axiosClient.put('/late-care/assignments', {
      weekStartDate,
      days,
    });
    return response?.data ?? response;
  },

  submitTeacherDutyRequest: async (requestDate: string, note?: string): Promise<LateCareRequest[]> => {
    const response: any = await axiosClient.post('/teachers/late-care/requests', {
      requestDate,
      note,
    });
    return response?.data ?? response ?? [];
  },

  getMyTeacherRequests: async (date?: string): Promise<LateCareRequest[]> => {
    const response: any = await axiosClient.get('/teachers/late-care/requests', {
      params: date ? { date } : {},
    });
    return response?.data ?? response ?? [];
  },

  getPendingRequests: async (fromDate: string, toDate: string): Promise<LateCareRequest[]> => {
    const response: any = await axiosClient.get('/late-care/requests', {
      params: { fromDate, toDate },
    });
    return response?.data ?? response ?? [];
  },

  reviewRequest: async (
    requestId: number,
    decision: 'APPROVED' | 'REJECTED',
    reviewNote?: string,
  ): Promise<LateCareRequest> => {
    const response: any = await axiosClient.patch(`/late-care/requests/${requestId}/review`, {
      decision,
      reviewNote,
    });
    return response?.data ?? response;
  },

  getMonthlyCompensation: async (month: string) => {
    const response: any = await axiosClient.get('/finance/late-care-compensation', {
      params: { month },
    });
    return response?.data ?? response;
  },
};
