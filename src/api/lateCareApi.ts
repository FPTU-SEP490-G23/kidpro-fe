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

  getMonthlyCompensation: async (month: string) => {
    const response: any = await axiosClient.get('/finance/late-care-compensation', {
      params: { month },
    });
    return response?.data ?? response;
  },
};
