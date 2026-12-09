import { axiosClient } from '../api/axiosClient';

export interface TimetableItemDTO {
  itemId?: number;
  dayOfWeek: string; // MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  activityName: string;
  teacherId?: string;
  teacherName?: string;
  roomId?: string;
  roomName?: string;
  activityType?: string;
}

export interface TimetableResponse {
  timetableId: string;
  classId: string;
  className: string;
  gradeLevel: string;
  academicYearId?: string;
  academicYearName?: string;
  weekNumber: number;
  startDate?: string;
  endDate?: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'NEEDS_REVISION';
  reviewNotes?: string;
  items: TimetableItemDTO[];
}

export interface SaveTimetablePayload {
  classId: string;
  weekNumber: number;
  academicYearId?: string;
  startDate?: string;
  endDate?: string;
  items: TimetableItemDTO[];
}

export interface CopyPreviousWeekPayload {
  classId: string;
  sourceWeekNumber: number;
  targetWeekNumber: number;
  academicYearId?: string;
}

export const timetableService = {
  getTimetable: async (classId: string, weekNumber: number = 1, academicYearId?: string): Promise<TimetableResponse> => {
    const res: any = await axiosClient.get('/timetables', {
      params: { classId, weekNumber, academicYearId }
    });
    return res?.data !== undefined ? res.data : res;
  },

  saveDraftTimetable: async (payload: SaveTimetablePayload): Promise<TimetableResponse> => {
    const res: any = await axiosClient.post('/timetables/draft', payload);
    return res?.data !== undefined ? res.data : res;
  },

  copyPreviousWeek: async (payload: CopyPreviousWeekPayload): Promise<TimetableResponse> => {
    const res: any = await axiosClient.post('/timetables/copy-previous-week', payload);
    return res?.data !== undefined ? res.data : res;
  },

  /** MSG-069: kiểm tra khung ăn trưa / ngủ trưa bắt buộc (cùng quy tắc với backend khi lưu). */
  checkMealAndNap: async (items: TimetableItemDTO[]): Promise<{ valid: boolean; message: string }> => {
    const res: any = await axiosClient.post('/timetables/check-meal-nap', { items });
    const data = res?.data !== undefined ? res.data : res;
    return {
      valid: Boolean(data?.valid),
      message: data?.message || res?.message || 'Thời khóa biểu đã bố trí đầy đủ khung ăn trưa và ngủ trưa.',
    };
  },

  getBusyTeachers: async (params: {
    weekNumber: number;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    excludeClassId?: string;
  }): Promise<string[]> => {
    const res: any = await axiosClient.get('/timetables/busy-teachers', { params });
    const data = res?.data !== undefined ? res.data : res;
    return Array.isArray(data) ? data : [];
  }
};