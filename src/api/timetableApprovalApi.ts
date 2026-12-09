import axiosClient from './axiosClient';

export interface TimetableSlot {
  timetableId: number;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  activityName: string;
  activityType?: string;
  teacherId?: string;
  teacherName?: string;
  roomId?: string;
  roomName?: string;
}

export interface TimetableClassApproval {
  classId: string;
  className: string;
  gradeLevel: string;
  roomName: string;
  building: string;
  totalSlots: number;
  status: 'NOT_SUBMITTED' | 'PENDING' | 'PENDING_APPROVAL' | 'APPROVED' | 'PUBLISHED' | 'NEEDS_REVISION';
  revisionNotes?: string;
  slots?: TimetableSlot[];
  timetableId?: string;
  weekNumber?: number;
  startDate?: string;
  endDate?: string;
  academicYearName?: string;
  submittedAt?: string;
}

export const timetableApprovalApi = {
  // Lấy danh sách thời khóa biểu các lớp cần duyệt
  getApprovals: async (status: string = 'ALL'): Promise<TimetableClassApproval[]> => {
    const res: any = await axiosClient.get(`/bgh/timetables/approvals?status=${status}`);
    return Array.isArray(res) ? res : (res?.data || []);
  },

  // Xem chi tiết lịch học tuần của lớp
  getClassTimetableDetail: async (classId: string): Promise<TimetableClassApproval> => {
    const res: any = await axiosClient.get(`/bgh/timetables/class/${classId}`);
    return res?.data || res;
  },

  // Phê duyệt & Ban hành thời khóa biểu
  approveTimetable: async (classId: string): Promise<{ message: string; data: TimetableClassApproval }> => {
    const res: any = await axiosClient.post(`/bgh/timetables/class/${classId}/approve`);
    return res?.data || res;
  },

  // Yêu cầu chỉnh sửa kèm góp ý chuyên môn
  requestRevision: async (classId: string, reason: string): Promise<{ message: string; data: TimetableClassApproval }> => {
    const res: any = await axiosClient.post(`/bgh/timetables/class/${classId}/request-revision`, { reason });
    return res?.data || res;
  },

  // Khôi phục thời khóa biểu về Chờ phê duyệt (PENDING_APPROVAL)
  resetPendingTimetable: async (classId: string): Promise<{ message: string; data: TimetableClassApproval }> => {
    const res: any = await axiosClient.post(`/bgh/timetables/class/${classId}/reset-pending`);
    return res?.data || res;
  },
};

export default timetableApprovalApi;
