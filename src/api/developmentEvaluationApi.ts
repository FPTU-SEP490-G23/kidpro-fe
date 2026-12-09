import axiosClient from './axiosClient';

export interface DevelopmentEvaluationDto {
  evaluationId: number;
  studentId: string;
  studentCode: string;
  studentName: string;
  className: string;
  evaluationPeriod: string;
  physicalScore: string;
  cognitiveScore: string;
  languageScore: string;
  socialEmotionalScore: string;
  aestheticScore: string;
  teacherName: string;
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'NEEDS_REVISION';
  statusLabel?: string;
  reviewNote?: string;
  message?: string;
  classId?: string;
  teacherComments?: string;
  academicYear?: string;
  periodCode?: string;
  periodLabel?: string;
  domainStatuses?: (string | null)[];
  submittedAt?: string;
  reviewedAt?: string;
}

export interface EvaluationPeriodDto {
  code: string;
  name: string;
  label: string;
  academicYear: string;
  deadline: string;
  deadlineText: string;
  overdue: boolean;
  locked: boolean;
  unlockedUntil?: string | null;
  recommended?: boolean;
}

export const developmentEvaluationApi = {
  getEvaluations: async (params?: {
    classId?: string;
    period?: string;
    status?: string;
    academicYear?: string;
    enrolledOnly?: boolean;
  }) => {
    return axiosClient.get<DevelopmentEvaluationDto[]>('/bgh/evaluations/approvals', { params });
  },

  approve: async (id: number, note?: string) => {
    return axiosClient.post<DevelopmentEvaluationDto>(`/bgh/evaluations/approvals/${id}/approve`, { note });
  },

  /** Danh mục kỳ đánh giá chuẩn (Học kỳ I/II) – dùng chung với App giáo viên. */
  getPeriods: async (academicYear?: string, classId?: string): Promise<EvaluationPeriodDto[]> => {
    const res: any = await axiosClient.get('/academic/development-evaluations/periods', { params: { academicYear, classId } });
    return Array.isArray(res) ? res : res?.data || [];
  },

  batchApprove: async (payload: { evaluationIds?: number[]; classId?: string; period?: string; academicYear?: string; note?: string }) => {
    return axiosClient.post<{ success: boolean; approvedCount: number; message: string }>(
      '/bgh/evaluations/approvals/batch-approve',
      payload
    );
  },

  reject: async (id: number, reason: string) => {
    return axiosClient.post<DevelopmentEvaluationDto>(`/bgh/evaluations/approvals/${id}/reject`, { reason });
  },
};

export default developmentEvaluationApi;
