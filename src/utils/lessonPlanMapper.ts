import {
  DayActivities,
  DevelopmentObjectives,
  LessonPlanStatus,
  WeeklyLessonPlan,
} from '../types/classroom.types';

/** Dữ liệu giáo án do backend trả về (LessonPlanApprovalDto). */
export interface LessonPlanApiDto {
  id: string;
  title?: string;
  topic?: string;
  themeTopic?: string;
  weekNumber?: number;
  weekRange?: string;
  weekStartDate?: string;
  academicYear?: string;
  classId?: string;
  className?: string;
  gradeLevel?: string;
  teacherName?: string;
  objectives?: string;
  activities?: string;
  materials?: string;
  status?: string;
  statusLabel?: string;
  reviewNotes?: string;
  reviewComment?: string;
  reviewerRole?: 'GIAO_VU' | 'BGH';
  academicReviewNotes?: string;
  academicReviewedAt?: string;
  academicReviewerName?: string;
  reviewerName?: string;
  reviewedAt?: string;
  submittedAt?: string;
  createdAt?: string;
  deadlineAt?: string;
  submittedLate?: boolean;
  fileUrl?: string;
  objectivesDetail?: Partial<DevelopmentObjectives>;
  scheduleMatrix?: Partial<Record<keyof WeeklyLessonPlan['scheduleMatrix'], Partial<DayActivities>>>;
  updatedAt?: string;
}

const DAY_KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as const;
const OBJECTIVE_KEYS: (keyof DevelopmentObjectives)[] = ['physical', 'cognitive', 'language', 'socialEmotional', 'aesthetic'];

/** Body trả về có thể là mảng trực tiếp hoặc bọc trong {data}. */
export const unwrapList = <T,>(res: any): T[] => {
  if (Array.isArray(res)) return res as T[];
  if (Array.isArray(res?.data)) return res.data as T[];
  if (Array.isArray(res?.data?.data)) return res.data.data as T[];
  return [];
};

export const formatDateTimeVi = (iso?: string): string | undefined => {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
};

const emptyDay = (): DayActivities => ({
  morningWarmup: '',
  focusedLearning: '',
  cornerPlay: '',
  outdoorActivity: '',
  afternoonRoutine: '',
});

/** Đọc mục tiêu dạng chữ "1. Thể chất: ...\n2. Nhận thức: ..." (giáo án nộp từ app). */
const parseObjectivesText = (text?: string): DevelopmentObjectives => {
  const result: DevelopmentObjectives = { physical: '', cognitive: '', language: '', socialEmotional: '', aesthetic: '' };
  if (!text) return result;
  text.split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([1-5])\.[^:]*:\s*(.*)$/);
    if (m) result[OBJECTIVE_KEYS[Number(m[1]) - 1]] = m[2].trim();
  });
  return result;
};

/** Chuyển trạng thái backend sang trạng thái hiển thị web. */
export const toUiLessonPlanStatus = (status?: string): LessonPlanStatus => {
  const s = (status || 'PENDING').toUpperCase();
  if (s === 'PENDING' || s === 'PENDING_APPROVAL' || s === 'SUBMITTED') return 'PENDING_APPROVAL';
  if (s === 'REJECTED') return 'REVISION_REQUESTED';
  return s as LessonPlanStatus;
};

export const mapLessonPlanDto = (dto: LessonPlanApiDto): WeeklyLessonPlan => {
  const objectives: DevelopmentObjectives = {
    ...parseObjectivesText(dto.objectives),
    ...(dto.objectivesDetail || {}),
  } as DevelopmentObjectives;

  const matrix = {} as WeeklyLessonPlan['scheduleMatrix'];
  const dayLines = (dto.activities || '').split(/\r?\n/).map((l) => l.replace(/^\s*Thứ\s*[2-6]\s*:\s*/, '').trim());
  DAY_KEYS.forEach((key, idx) => {
    const fromMatrix = dto.scheduleMatrix?.[key];
    matrix[key] = fromMatrix
      ? { ...emptyDay(), ...fromMatrix }
      : { ...emptyDay(), focusedLearning: dayLines[idx] || '' };
  });

  return {
    id: dto.id,
    weekNumber: dto.weekNumber ?? 0,
    weekRange: dto.weekRange || '',
    academicYear: dto.academicYear || '',
    classId: dto.classId || '',
    className: dto.className || '',
    ageGroup: dto.gradeLevel || '',
    themeTopic: dto.title || dto.themeTopic || dto.topic || '',
    teacherId: '',
    teacherName: dto.teacherName || '',
    status: toUiLessonPlanStatus(dto.status),
    objectives,
    scheduleMatrix: matrix,
    attachmentUrls: dto.fileUrl ? [dto.fileUrl] : [],
    submittedAt: formatDateTimeVi(dto.submittedAt || dto.createdAt),
    isSubmittedLate: Boolean(dto.submittedLate),
    reviewedAt: formatDateTimeVi(dto.reviewedAt || dto.academicReviewedAt),
    reviewerName: dto.reviewerName || dto.academicReviewerName,
    reviewerFeedback: dto.reviewComment || dto.academicReviewNotes || dto.reviewNotes,
    updatedAt: dto.updatedAt,
    materials: dto.materials,
    academicReviewNotes: dto.academicReviewNotes,
    principalReviewNotes: dto.reviewNotes,
    reviewerRole: dto.reviewerRole,
  };
};

/** Thứ Hai của tuần ISO {@code week}, chọn năm gần ngày hiện tại nhất (giống backend). */
export const isoWeekMonday = (week: number, today: Date = new Date()): Date => {
  let best: Date | null = null;
  let bestDist = Number.MAX_SAFE_INTEGER;
  for (let y = today.getFullYear() - 1; y <= today.getFullYear() + 1; y++) {
    const jan4 = new Date(y, 0, 4);
    const day = (jan4.getDay() + 6) % 7; // 0 = Thứ Hai
    const week1Monday = new Date(y, 0, 4 - day);
    const monday = new Date(week1Monday.getFullYear(), week1Monday.getMonth(), week1Monday.getDate() + (week - 1) * 7);
    // Bỏ tuần 53 không tồn tại
    const thursday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 3);
    if (thursday.getFullYear() !== y) continue;
    const dist = Math.abs(monday.getTime() - today.getTime());
    if (dist < bestDist) {
      bestDist = dist;
      best = monday;
    }
  }
  return best || today;
};

export const isoWeekOf = (date: Date): number => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
};

const dm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Nhãn tuần: "Tuần 47 (16/11 – 20/11/2026)". */
export const weekLabel = (week: number): string => {
  const monday = isoWeekMonday(week);
  const friday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 4);
  return `Tuần ${week} (${dm(monday)} – ${dm(friday)}/${friday.getFullYear()})`;
};

/** Tuần ISO của tuần kế tiếp (giáo án soạn cho tuần sau). */
export const nextIsoWeek = (): number => {
  const now = new Date();
  const nextMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((8 - now.getDay()) % 7 || 7));
  return isoWeekOf(nextMonday);
};
