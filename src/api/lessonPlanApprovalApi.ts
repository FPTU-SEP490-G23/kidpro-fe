import axiosClient from './axiosClient';

export interface LessonPlanApprovalDto {
  id: string;
  title: string;
  topic: string;
  weekNumber: number;
  month: number;
  year: number;
  classId: string;
  className: string;
  gradeLevel: string;
  teacherName: string;
  objectives: string;
  activities: string;
  materials: string;
  /** PENDING = chờ BGH phê duyệt (ACADEMIC_APPROVED: trạng thái cũ, server đã quy về PENDING) */
  status: 'DRAFT' | 'PENDING' | 'ACADEMIC_APPROVED' | 'APPROVED' | 'REVISION_REQUESTED';
  statusLabel?: string;
  reviewNotes?: string;
  reviewComment?: string;
  reviewerRole?: 'GIAO_VU' | 'BGH';
  academicReviewNotes?: string;
  academicReviewerName?: string;
  academicReviewedAt?: string;
  reviewerName?: string;
  reviewedAt?: string;
  submittedDate: string;
  deadlineDate: string;
  submittedAt?: string;
  deadlineAt?: string;
  submittedLate?: boolean;
  weekRange?: string;
  fileUrl?: string;
  message?: string;
}

export const lessonPlanApprovalApi = {
  getLessonPlans: async (params?: { classId?: string; weekNumber?: number; status?: string }) => {
    return axiosClient.get<LessonPlanApprovalDto[]>('/bgh/lesson-plans/approvals', { params });
  },

  getDetail: async (id: string) => {
    return axiosClient.get<LessonPlanApprovalDto>(`/bgh/lesson-plans/approvals/${id}`);
  },

  approve: async (id: string, note?: string) => {
    return axiosClient.post<LessonPlanApprovalDto>(`/bgh/lesson-plans/approvals/${id}/approve`, { note });
  },

  requestRevision: async (id: string, reason: string) => {
    return axiosClient.post<LessonPlanApprovalDto>(`/bgh/lesson-plans/approvals/${id}/request-revision`, { reason });
  },

  resetPending: async (id: string) => {
    return axiosClient.post<LessonPlanApprovalDto>(`/bgh/lesson-plans/approvals/${id}/reset-pending`);
  },
};

export default lessonPlanApprovalApi;
