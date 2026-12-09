import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  BookOpen,
  Clock,
  AlertTriangle,
  CheckCircle2,
  X,
  Save,
  Send,
  Upload,
  FileText,
  Sparkles,
  Layers,
  Edit3,
  RefreshCw,
  Award,
  AlertCircle,
} from 'lucide-react';
import { academicApi } from '../../../api/academicApi';
import {
  WeeklyLessonPlan,
  DevelopmentObjectives,
  DayActivities,
  CreateLessonPlanPayload,
} from '../../../types/classroom.types';
import { useDeadlineTimer } from '../../../hooks/useDeadlineTimer';
import axiosClient from '../../../api/axiosClient';
import {
  LessonPlanApiDto,
  isoWeekMonday,
  isoWeekOf,
  mapLessonPlanDto,
  nextIsoWeek,
  unwrapList,
  weekLabel,
} from '../../../utils/lessonPlanMapper';

// System Message Codes
const MSG_301 = 'Nộp kế hoạch giáo án tuần thành công. Đang chờ Cán bộ Giáo vụ phê duyệt.';
const MSG_302 = 'Giáo án nộp quá thời hạn quy định (17:00 Thứ Sáu). Hệ thống đã ghi nhận nộp trễ.';
const MSG_303 = 'Vui lòng hoàn thiện đầy đủ các mục tiêu giáo dục bắt buộc trong kế hoạch tuần.';

// Zod Schema for Lesson Plan
const lessonPlanSchema = z.object({
  weekNumber: z.number().min(1).max(52),
  weekRange: z.string().min(1),
  classId: z.string().min(1, 'Vui lòng chọn lớp học'),
  themeTopic: z.string().min(3, 'Chủ đề tuần phải có ít nhất 3 ký tự'),
  objectives: z.object({
    physical: z.string().min(1, 'Mục tiêu thể chất không được để trống'),
    cognitive: z.string().min(1, 'Mục tiêu nhận thức không được để trống'),
    language: z.string().min(1, 'Mục tiêu ngôn ngữ không được để trống'),
    socialEmotional: z.string().min(1, 'Mục tiêu tình cảm & KN xã hội không được để trống'),
    aesthetic: z.string().min(1, 'Mục tiêu thẩm mỹ không được để trống'),
  }),
  scheduleMatrix: z.object({
    monday: z.object({
      morningWarmup: z.string().min(1),
      focusedLearning: z.string().min(1),
      cornerPlay: z.string().min(1),
      outdoorActivity: z.string().min(1),
      afternoonRoutine: z.string().min(1),
    }),
    tuesday: z.object({
      morningWarmup: z.string().min(1),
      focusedLearning: z.string().min(1),
      cornerPlay: z.string().min(1),
      outdoorActivity: z.string().min(1),
      afternoonRoutine: z.string().min(1),
    }),
    wednesday: z.object({
      morningWarmup: z.string().min(1),
      focusedLearning: z.string().min(1),
      cornerPlay: z.string().min(1),
      outdoorActivity: z.string().min(1),
      afternoonRoutine: z.string().min(1),
    }),
    thursday: z.object({
      morningWarmup: z.string().min(1),
      focusedLearning: z.string().min(1),
      cornerPlay: z.string().min(1),
      outdoorActivity: z.string().min(1),
      afternoonRoutine: z.string().min(1),
    }),
    friday: z.object({
      morningWarmup: z.string().min(1),
      focusedLearning: z.string().min(1),
      cornerPlay: z.string().min(1),
      outdoorActivity: z.string().min(1),
      afternoonRoutine: z.string().min(1),
    }),
  }),
  attachmentUrls: z.array(z.string()).optional(),
});

type LessonPlanFormData = z.infer<typeof lessonPlanSchema>;

const EMPTY_OBJECTIVES: DevelopmentObjectives = {
  physical: '',
  cognitive: '',
  language: '',
  socialEmotional: '',
  aesthetic: '',
};

const EMPTY_DAY: DayActivities = {
  morningWarmup: '',
  focusedLearning: '',
  cornerPlay: '',
  outdoorActivity: '',
  afternoonRoutine: '',
};

export const WeeklyLessonPlanTab: React.FC = () => {
  const queryClient = useQueryClient();
  const deadlineTimer = useDeadlineTimer();

  // Giáo án soạn cho tuần kế tiếp (nộp trước 17:00 Thứ Sáu tuần này)
  const [selectedWeek, setSelectedWeek] = useState<number>(() => nextIsoWeek());
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [activeDayTab, setActiveDayTab] = useState<'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday'>('monday');
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [selectedPlanForReview, setSelectedPlanForReview] = useState<WeeklyLessonPlan | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [autoSavedTime, setAutoSavedTime] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(null);

  // Lớp được phân công (đã duyệt) của giáo viên đang đăng nhập
  const { data: myClasses = [] } = useQuery<{ classId: string; className: string; gradeLevel?: string }[]>({
    queryKey: ['teacher-my-classes-lesson-plan'],
    queryFn: async () => {
      const res: any = await axiosClient.get('/teachers/my-classes');
      return unwrapList<{ classId: string; className: string; gradeLevel?: string }>(res);
    },
  });

  useEffect(() => {
    if (myClasses.length > 0 && !myClasses.some((c) => c.classId === selectedClassId)) {
      setSelectedClassId(myClasses[0].classId);
    }
  }, [myClasses, selectedClassId]);

  const selectedClassName = myClasses.find((c) => c.classId === selectedClassId)?.className || '';

  // Giáo án đã nộp của lớp (dữ liệu thật từ backend)
  const { data: lessonPlans = [], refetch } = useQuery<WeeklyLessonPlan[]>({
    queryKey: ['academic-lesson-plans', selectedClassId],
    enabled: Boolean(selectedClassId),
    queryFn: async () => {
      const res: any = await axiosClient.get(`/academic/lesson-plans/class/${selectedClassId}`);
      return unwrapList<LessonPlanApiDto>(res).map(mapLessonPlanDto);
    },
  });

  // Giáo án của tuần đang chọn
  const currentPlan: WeeklyLessonPlan | undefined = lessonPlans.find(
    (p: WeeklyLessonPlan) => p.weekNumber === selectedWeek
  );
  const isPlanLocked =
    !!currentPlan && ['PENDING_APPROVAL', 'ACADEMIC_APPROVED', 'APPROVED'].includes(currentPlan.status);

  const weekMonday = isoWeekMonday(selectedWeek);
  const weekRangeText = (() => {
    const fri = new Date(weekMonday.getFullYear(), weekMonday.getMonth(), weekMonday.getDate() + 4);
    return `${weekMonday.toLocaleDateString('vi-VN')} - ${fri.toLocaleDateString('vi-VN')}`;
  })();

  // React Hook Form for Composer
  const {
    register,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LessonPlanFormData>({
    resolver: zodResolver(lessonPlanSchema),
    defaultValues: {
      weekNumber: selectedWeek,
      weekRange: weekRangeText,
      classId: selectedClassId,
      themeTopic: '',
      objectives: EMPTY_OBJECTIVES,
      scheduleMatrix: {
        monday: EMPTY_DAY,
        tuesday: EMPTY_DAY,
        wednesday: EMPTY_DAY,
        thursday: EMPTY_DAY,
        friday: EMPTY_DAY,
      },
      attachmentUrls: [],
    },
  });

  // Tự động lưu bản nháp vào trình duyệt mỗi 30s (chỉ là bản nháp cục bộ, chưa gửi máy chủ)
  const watchedFormData = watch();
  const formDataRef = useRef(watchedFormData);
  formDataRef.current = watchedFormData;

  useEffect(() => {
    const timer = setInterval(() => {
      if (isComposerOpen && formDataRef.current?.themeTopic) {
        localStorage.setItem(
          `kidpro_lesson_plan_draft_${selectedClassId}_${selectedWeek}`,
          JSON.stringify(formDataRef.current)
        );
        setAutoSavedTime(new Date().toLocaleTimeString('vi-VN'));
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [selectedWeek, selectedClassId, isComposerOpen]);

  const showToast = (type: 'success' | 'error' | 'warning', text: string, ms = 6000) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), ms);
  };

  // Mutation Save / Submit Plan (gọi API thật, hiển thị đúng thông báo của máy chủ)
  const submitPlanMutation = useMutation({
    mutationFn: async ({ payload, isDraft }: { payload: LessonPlanFormData; isDraft: boolean }) => {
      const data: CreateLessonPlanPayload & { title: string } = {
        weekNumber: selectedWeek,
        weekRange: weekRangeText,
        classId: selectedClassId,
        title: payload.themeTopic,
        themeTopic: payload.themeTopic,
        objectives: payload.objectives,
        scheduleMatrix: payload.scheduleMatrix,
        attachmentUrls: payload.attachmentUrls,
        isDraft,
      };
      const res: any = await academicApi.saveLessonPlan(data);
      return res;
    },
    onSuccess: (res: any, variables) => {
      queryClient.invalidateQueries({ queryKey: ['academic-lesson-plans'] });
      setIsComposerOpen(false);
      localStorage.removeItem(`kidpro_lesson_plan_draft_${selectedClassId}_${selectedWeek}`);
      const msg: string = res?.message || (variables.isDraft ? 'Đã lưu bản nháp giáo án tuần.' : MSG_301);
      const isLate = Boolean(res?.data?.submittedLate) || msg.startsWith('MSG-302');
      showToast(isLate ? 'warning' : 'success', isLate && !msg.includes('MSG-302') ? MSG_302 : msg);
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại đường truyền mạng.', 7000);
    },
  });

  // Thẩm định cấp 1 (chỉ dành cho Cán bộ Giáo vụ – giữ tương thích, không hiển thị với giáo viên)
  const reviewMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: 'APPROVED' | 'REVISION_REQUESTED'; notes: string }) =>
      academicApi.academicReviewLessonPlan(id, { action: status, reviewNotes: notes }),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['academic-lesson-plans'] });
      setSelectedPlanForReview(null);
      showToast('success', res?.message || 'Đã thẩm định giáo án.', 5000);
    },
    onError: (err: any) => showToast('error', err?.response?.data?.message || 'Không thể thẩm định giáo án.'),
  });

  // Handle Form Submit
  const handleFinalSubmit = (isDraft: boolean) => {
    const values = watch();
    if (!selectedClassId) {
      showToast('error', 'Bạn chưa được phân công lớp nào (đã duyệt) để soạn giáo án.');
      return;
    }
    if (!values.themeTopic || values.themeTopic.trim().length < 3) {
      showToast('error', 'Vui lòng nhập tiêu đề / chủ đề kế hoạch giáo dục tuần (tối thiểu 3 ký tự).');
      return;
    }

    if (!isDraft) {
      const obj = values.objectives;
      if (!obj.physical?.trim() || !obj.cognitive?.trim() || !obj.language?.trim() || !obj.socialEmotional?.trim() || !obj.aesthetic?.trim()) {
        showToast('error', `${MSG_303}`, 5000);
        return;
      }
      const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as const;
      const missingDay = days.find((d) => !values.scheduleMatrix[d]?.focusedLearning?.trim());
      if (missingDay) {
        showToast('error', `Chưa điền "Hoạt động học có chủ đích" cho ${dayLabels[missingDay]}. Giáo án phải đủ 5 ngày (Thứ 2 → Thứ 6).`, 5000);
        setActiveDayTab(missingDay);
        return;
      }
    }

    submitPlanMutation.mutate({ payload: values, isDraft });
  };

  const openComposer = () => {
    if (isPlanLocked) {
      showToast('warning', `Giáo án tuần ${selectedWeek} đang ở trạng thái "${currentPlan?.status === 'APPROVED' ? 'BGH đã duyệt' : 'đang thẩm định'}", không thể chỉnh sửa.`);
      return;
    }
    const localDraft = localStorage.getItem(`kidpro_lesson_plan_draft_${selectedClassId}_${selectedWeek}`);
    if (currentPlan) {
      reset({
        weekNumber: selectedWeek,
        weekRange: weekRangeText,
        classId: selectedClassId,
        themeTopic: currentPlan.themeTopic,
        objectives: { ...EMPTY_OBJECTIVES, ...currentPlan.objectives },
        scheduleMatrix: currentPlan.scheduleMatrix,
        attachmentUrls: currentPlan.attachmentUrls || [],
      });
    } else if (localDraft) {
      try {
        reset({ ...JSON.parse(localDraft), weekNumber: selectedWeek, weekRange: weekRangeText, classId: selectedClassId });
      } catch {
        /* bỏ qua bản nháp hỏng */
      }
    } else {
      reset({
        weekNumber: selectedWeek,
        weekRange: weekRangeText,
        classId: selectedClassId,
        themeTopic: '',
        objectives: EMPTY_OBJECTIVES,
        scheduleMatrix: { monday: EMPTY_DAY, tuesday: EMPTY_DAY, wednesday: EMPTY_DAY, thursday: EMPTY_DAY, friday: EMPTY_DAY },
        attachmentUrls: [],
      });
    }
    setIsComposerOpen(true);
  };

  const dayDate = (offset: number) => {
    const d = new Date(weekMonday.getFullYear(), weekMonday.getMonth(), weekMonday.getDate() + offset);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const dayLabels = {
    monday: `Thứ Hai (${dayDate(0)})`,
    tuesday: `Thứ Ba (${dayDate(1)})`,
    wednesday: `Thứ Tư (${dayDate(2)})`,
    thursday: `Thứ Năm (${dayDate(3)})`,
    friday: `Thứ Sáu (${dayDate(4)})`,
  };

  const currentObjectives = currentPlan?.objectives || EMPTY_OBJECTIVES;
  const currentDaySchedule = currentPlan?.scheduleMatrix?.[activeDayTab] || EMPTY_DAY;

  return (
    <div className="space-y-6">
      {/* Toast Feedback */}
      {toastMessage && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between shadow-md transition-all ${
            toastMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : toastMessage.type === 'warning'
              ? 'bg-amber-50 border-amber-300 text-amber-800'
              : 'bg-rose-50 border-rose-300 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-3">
            {toastMessage.type === 'success' && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
            {toastMessage.type === 'warning' && <AlertTriangle className="h-5 w-5 text-amber-600" />}
            {toastMessage.type === 'error' && <AlertCircle className="h-5 w-5 text-rose-600" />}
            <span className="text-sm font-semibold">{toastMessage.text}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Header & Deadline Widget */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1E4D40] flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-[#275A4E]" />
            <span>Kế Hoạch & Phê Duyệt Giáo Án Tuần</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Soạn thảo, nộp kế hoạch bài giảng 5 lĩnh vực mầm non và thẩm định chuyên môn trước 17:00 Thứ Sáu
          </p>
        </div>

        {/* Đồng hồ đếm ngược hạn nộp (Deadline Countdown Widget) */}
        <div
          className={`p-3 rounded-2xl border flex items-center gap-3 shadow-xs ${
            deadlineTimer.isExpired
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : deadlineTimer.isUrgent
              ? 'bg-amber-50 border-amber-200 text-amber-800 animate-pulse'
              : 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
          }`}
        >
          <Clock className={`h-6 w-6 ${deadlineTimer.isExpired ? 'text-rose-600' : 'text-[#275A4E]'}`} />
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider">
              {deadlineTimer.isExpired
                ? 'HẠN NỘP GIÁO ÁN ĐÃ QUÁ HẠN'
                : 'ĐỒNG HỒ ĐẾM NGƯỢC HẠN NỘP (17:00 THỨ SÁU)'}
            </div>
            <div className="text-base font-extrabold flex items-center gap-2">
              <span>{deadlineTimer.formattedCountdown}</span>
              <span className="text-xs font-normal opacity-80">({deadlineTimer.deadlineDisplay})</span>
            </div>
          </div>
        </div>
      </div>

      {/* Control Bar: Week & Class Selectors */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600 uppercase">Tuần Học:</span>
            <select
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(Number(e.target.value))}
              className="px-3.5 py-2 text-sm font-semibold rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#275A4E]"
            >
              {Array.from({ length: 12 }, (_, i) => {
                const base = isoWeekOf(new Date());
                const w = ((base - 4 + i - 1 + 52) % 52) + 1;
                return (
                  <option key={w} value={w}>
                    {weekLabel(w)}{w === nextIsoWeek() ? ' – tuần kế tiếp' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600 uppercase">Lớp Học:</span>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3.5 py-2 text-sm font-semibold rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-[#275A4E]"
            >
              {myClasses.length === 0 && <option value="">Chưa được phân công lớp</option>}
              {myClasses.map((c) => (
                <option key={c.classId} value={c.classId}>
                  {c.className}{c.gradeLevel ? ` (${c.gradeLevel})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => refetch()}
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
            title="Làm mới dữ liệu"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            onClick={openComposer}
            className="px-5 py-2 rounded-xl bg-[#275A4E] hover:bg-[#1E4D40] text-white font-semibold text-xs shadow-sm transition min-h-[40px] flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="h-4 w-4" />
            <span>Soạn Thảo / Nộp Giáo Án</span>
          </button>
        </div>
      </div>

      {/* Status Overview Card */}
      {currentPlan ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg font-bold text-slate-800">
                  {currentPlan.className} - {currentPlan.themeTopic}
                </span>
                {/* Status Badges */}
                {currentPlan.status === 'APPROVED' && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>ĐÃ PHÊ DUYỆT BAN HÀNH</span>
                  </span>
                )}
                {currentPlan.status === 'PENDING_APPROVAL' && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    <span>CHỜ GIÁO VỤ PHÊ DUYỆT</span>
                  </span>
                )}
                {currentPlan.status === 'ACADEMIC_APPROVED' && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-300 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    <span>GIÁO VỤ ĐÃ THẨM ĐỊNH – CHỜ BGH DUYỆT</span>
                  </span>
                )}
                {currentPlan.isSubmittedLate && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                    NỘP MUỘN
                  </span>
                )}
                {currentPlan.status === 'REVISION_REQUESTED' && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>YÊU CẦU CHỈNH SỬA</span>
                  </span>
                )}
                {currentPlan.status === 'DRAFT' && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300">
                    BẢN NHÁP CHƯA GỬI
                  </span>
                )}
                {currentPlan.isSubmittedLate && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-300">
                    NỘP TRỄ (SUBMITTED_LATE)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Giáo viên phụ trách: <strong>{currentPlan.teacherName}</strong> • Niên khóa:{' '}
                {currentPlan.academicYear} • {currentPlan.weekRange}
              </p>
            </div>

            {currentPlan.attachmentUrls && currentPlan.attachmentUrls.length > 0 && (
              <a
                href={currentPlan.attachmentUrls[0]}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 text-xs font-semibold self-start"
              >
                <FileText className="h-4 w-4" />
                <span>Xem Tệp Đính Kèm</span>
              </a>
            )}
          </div>

          {/* Review Feedback Banner if REVISION_REQUESTED */}
          {currentPlan.reviewerFeedback && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1">
              <div className="font-bold text-amber-800 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>
                  {currentPlan.reviewerRole === 'BGH' ? 'Ý kiến Ban Giám hiệu' : 'Nhận xét chuyên môn của Cán bộ Giáo vụ'}
                  {currentPlan.reviewerName ? ` (${currentPlan.reviewerName})` : ''}:
                </span>
              </div>
              <p className="text-amber-900 leading-relaxed pl-5">{currentPlan.reviewerFeedback}</p>
            </div>
          )}

          {/* 5 Educational Objectives Display */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[#275A4E]" />
              <span>Mục Tiêu Phát Triển 5 Lĩnh Vực Mầm Non Chuẩn Bộ GD&ĐT</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {[
                { label: '1. Thể Chất', content: currentObjectives.physical, color: 'border-blue-200 bg-blue-50/40 text-blue-900' },
                { label: '2. Nhận Thức', content: currentObjectives.cognitive, color: 'border-emerald-200 bg-emerald-50/40 text-emerald-900' },
                { label: '3. Ngôn Ngữ', content: currentObjectives.language, color: 'border-purple-200 bg-purple-50/40 text-purple-900' },
                { label: '4. KN Xã Hội', content: currentObjectives.socialEmotional, color: 'border-amber-200 bg-amber-50/40 text-amber-900' },
                { label: '5. Thẩm Mỹ', content: currentObjectives.aesthetic, color: 'border-rose-200 bg-rose-50/40 text-rose-900' },
              ].map((domain, i) => (
                <div key={i} className={`p-3 rounded-xl border ${domain.color} space-y-1`}>
                  <div className="text-[11px] font-bold uppercase">{domain.label}</div>
                  <div className="text-xs text-slate-700 line-clamp-4 leading-relaxed">{domain.content}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 5-Day Activity Matrix Viewer */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between border-b pb-2">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-[#275A4E]" />
                <span>Ma Trận Hoạt Động Tuần (Thứ Hai - Thứ Sáu)</span>
              </h4>

              {/* Day Tabs */}
              <div className="flex gap-1">
                {(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as const).map((day) => (
                  <button
                    key={day}
                    onClick={() => setActiveDayTab(day)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      activeDayTab === day
                        ? 'bg-[#275A4E] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {day === 'monday'
                      ? 'T2'
                      : day === 'tuesday'
                      ? 'T3'
                      : day === 'wednesday'
                      ? 'T4'
                      : day === 'thursday'
                      ? 'T5'
                      : 'T6'}
                  </button>
                ))}
              </div>
            </div>

            {/* Daily Schedule Card */}
            <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 space-y-2.5">
              <div className="text-xs font-bold text-[#1E4D40] uppercase">
                Lịch Hoạt Động Chi Tiết: {dayLabels[activeDayTab]}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="font-bold text-slate-800 mb-1">1. Đón Trẻ & Thể Dục Sáng</div>
                  <p className="text-slate-600">{currentDaySchedule.morningWarmup}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-emerald-200">
                  <div className="font-bold text-emerald-800 mb-1">2. Hoạt Động Học Có Chủ Đích</div>
                  <p className="text-slate-700 font-medium">
                    {currentDaySchedule.focusedLearning}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="font-bold text-slate-800 mb-1">3. Chơi Ở Các Góc</div>
                  <p className="text-slate-600">{currentDaySchedule.cornerPlay}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="font-bold text-slate-800 mb-1">4. Hoạt Động Ngoài Trời</div>
                  <p className="text-slate-600">{currentDaySchedule.outdoorActivity}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="font-bold text-slate-800 mb-1">5. Chiều & Trả Trẻ</div>
                  <p className="text-slate-600">{currentDaySchedule.afternoonRoutine}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 text-slate-500">
          <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <div className="text-sm font-bold text-slate-700">Chưa có kế hoạch giáo án cho tuần {selectedWeek}</div>
          <div className="text-xs text-slate-400 mt-1">Giáo viên có thể nhấn nút &quot;Soạn Thảo / Nộp Giáo Án&quot; ở trên để tạo giáo án mới.</div>
        </div>
      )}

      {/* ================= MODAL TRÌNH SOẠN THẢO KẾ HOẠCH GIÁO ÁN TUẦN ================= */}
      {isComposerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-6 animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#275A4E] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BookOpen className="h-6 w-6 text-[#78C2AD]" />
                <div>
                  <h3 className="text-lg font-bold">Soạn Thảo Kế Hoạch Giáo Án Tuần {selectedWeek}</h3>
                  <p className="text-xs text-white/80">
                    Hoàn thiện 5 mục tiêu phát triển và ma trận hoạt động 5 ngày mầm non
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {autoSavedTime && (
                  <span className="text-[11px] bg-[#1E4D40] px-2.5 py-1 rounded-full text-[#78C2AD]">
                    Đã tự động lưu nháp: {autoSavedTime}
                  </span>
                )}
                <button
                  onClick={() => setIsComposerOpen(false)}
                  className="text-white/80 hover:text-white p-1 rounded-lg"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <form className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Thông tin chung */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Chủ Đề Tuần <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register('themeTopic')}
                    placeholder="vd: Thế giới Động vật - Bé yêu thú cưng"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-[#275A4E]"
                  />
                  {errors.themeTopic && (
                    <p className="text-xs text-rose-500 mt-1">{errors.themeTopic.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Khoảng Thời Gian Áp Dụng
                  </label>
                  <input
                    type="text"
                    {...register('weekRange')}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 bg-slate-50 text-slate-600"
                    readOnly
                  />
                </div>
              </div>

              {/* Mục tiêu phát triển 5 lĩnh vực (BẮT BUỘC) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-[#275A4E]" />
                    <span>Mục Tiêu Phát Triển 5 Lĩnh Vực Mầm Non (Bắt buộc không được để trống)</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-blue-800 mb-1">1. Thể chất</label>
                    <textarea
                      rows={3}
                      {...register('objectives.physical')}
                      placeholder="Kỹ năng vận động cơ bản..."
                      className="w-full p-2 text-xs rounded-lg border border-slate-300 focus:border-[#275A4E]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-emerald-800 mb-1">2. Nhận thức</label>
                    <textarea
                      rows={3}
                      {...register('objectives.cognitive')}
                      placeholder="Khám phá khoa học, toán..."
                      className="w-full p-2 text-xs rounded-lg border border-slate-300 focus:border-[#275A4E]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-purple-800 mb-1">3. Ngôn ngữ</label>
                    <textarea
                      rows={3}
                      {...register('objectives.language')}
                      placeholder="Thơ, truyện, đàm thoại..."
                      className="w-full p-2 text-xs rounded-lg border border-slate-300 focus:border-[#275A4E]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-amber-800 mb-1">4. KN Xã hội</label>
                    <textarea
                      rows={3}
                      {...register('objectives.socialEmotional')}
                      placeholder="Cảm xúc, kỹ năng ứng xử..."
                      className="w-full p-2 text-xs rounded-lg border border-slate-300 focus:border-[#275A4E]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-rose-800 mb-1">5. Thẩm mỹ</label>
                    <textarea
                      rows={3}
                      {...register('objectives.aesthetic')}
                      placeholder="Tạo hình, ca hát, vẽ..."
                      className="w-full p-2 text-xs rounded-lg border border-slate-300 focus:border-[#275A4E]"
                    />
                  </div>
                </div>
              </div>

              {/* Ma trận hoạt động 5 ngày */}
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b pb-2">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-[#275A4E]" />
                    <span>Chi Tiết Hoạt Động Giảng Dạy Từng Ngày (Thứ 2 - Thứ 6)</span>
                  </label>

                  {/* Day Picker */}
                  <div className="flex gap-1">
                    {(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as const).map((day) => (
                      <button
                        type="button"
                        key={day}
                        onClick={() => setActiveDayTab(day)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                          activeDayTab === day
                            ? 'bg-[#275A4E] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {day === 'monday'
                          ? 'T2'
                          : day === 'tuesday'
                          ? 'T3'
                          : day === 'wednesday'
                          ? 'T4'
                          : day === 'thursday'
                          ? 'T5'
                          : 'T6'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="text-xs font-bold text-[#1E4D40]">{dayLabels[activeDayTab]}</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        1. Đón Trẻ & Thể Dục Sáng
                      </label>
                      <input
                        type="text"
                        {...register(`scheduleMatrix.${activeDayTab}.morningWarmup`)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-emerald-800 mb-1">
                        2. Hoạt Động Học Có Chủ Đích (Môn Học Chính)
                      </label>
                      <input
                        type="text"
                        {...register(`scheduleMatrix.${activeDayTab}.focusedLearning`)}
                        className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white font-medium text-emerald-900"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        3. Hoạt Động Chơi Ở Các Góc
                      </label>
                      <input
                        type="text"
                        {...register(`scheduleMatrix.${activeDayTab}.cornerPlay`)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        4. Hoạt Động Ngoài Trời
                      </label>
                      <input
                        type="text"
                        {...register(`scheduleMatrix.${activeDayTab}.outdoorActivity`)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                  </div>
                  <div className="text-xs">
                    <label className="block font-semibold text-slate-700 mb-1">
                      5. Hoạt Động Chiều & Trả Trẻ
                    </label>
                    <input
                      type="text"
                      {...register(`scheduleMatrix.${activeDayTab}.afternoonRoutine`)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Tải lên học cụ / bài giảng */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Đính Kèm Slide Bài Giảng / Kế Hoạch Học Cụ Tự Làm
                </label>
                <div className="p-3 border-2 border-dashed border-slate-300 rounded-xl text-center bg-slate-50 hover:bg-slate-100 transition cursor-pointer">
                  <Upload className="h-5 w-5 text-slate-400 mx-auto mb-1" />
                  <span className="text-xs text-slate-600 font-medium">
                    Tải lên file PDF, Slide PowerPoint hoặc Word (&lt; 20MB)
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-500">
                  {deadlineTimer.isExpired ? (
                    <span className="text-rose-600 font-bold">
                      Đã qua 17:00 Thứ Sáu. Giáo án khi nộp sẽ bị gắn cờ SUBMITTED_LATE.
                    </span>
                  ) : (
                    <span>Hạn nộp chính thức: 17:00 Thứ Sáu hàng tuần.</span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsComposerOpen(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFinalSubmit(true)}
                    disabled={isSubmitting || submitPlanMutation.isPending}
                    className="px-4 py-2 text-xs font-bold rounded-xl border border-[#275A4E] text-[#275A4E] hover:bg-[#275A4E]/10 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    <span>Lưu Bản Nháp (Save Draft)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFinalSubmit(false)}
                    disabled={isSubmitting || submitPlanMutation.isPending}
                    className="px-5 py-2 text-xs font-bold rounded-xl bg-[#275A4E] text-white hover:bg-[#1E4D40] shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    <span>Gửi Phê Duyệt Giáo Án</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL THẨM ĐỊNH GIÁO ÁN (CÁN BỘ GIÁO VỤ) ================= */}
      {selectedPlanForReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Award className="h-6 w-6 text-[#E5A93C]" />
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    Thẩm Định & Phê Duyệt Kế Hoạch Giáo Án Tuần {selectedPlanForReview.weekNumber}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Lớp: {selectedPlanForReview.className} • Giáo viên: {selectedPlanForReview.teacherName}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedPlanForReview(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <div className="text-slate-500">Chủ đề tuần:</div>
                <div className="text-sm font-bold text-[#1E4D40]">{selectedPlanForReview.themeTopic}</div>
                <div className="text-slate-500 mt-1">
                  Thời gian gửi: {selectedPlanForReview.submittedAt || 'Chưa gửi'}
                  {selectedPlanForReview.isSubmittedLate && (
                    <span className="text-rose-600 font-bold ml-2">[Nộp Trễ]</span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Nhận Xét Chuyên Môn / Yêu Cầu Chỉnh Sửa Của Giáo Vụ
                </label>
                <textarea
                  rows={3}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Nhập góp ý sư phạm, điều chỉnh độ khó mục tiêu, bổ sung học cụ an toàn..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-[#275A4E]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t">
              <button
                onClick={() => setSelectedPlanForReview(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Đóng
              </button>

              <div className="flex items-center gap-2">
                <button
                  disabled={reviewMutation.isPending}
                  onClick={() => {
                    reviewMutation.mutate({
                      id: selectedPlanForReview.id,
                      status: 'REVISION_REQUESTED',
                      notes: reviewNotes,
                    });
                  }}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                >
                  Yêu Cầu Chỉnh Sửa
                </button>
                <button
                  disabled={reviewMutation.isPending}
                  onClick={() => {
                    reviewMutation.mutate({
                      id: selectedPlanForReview.id,
                      status: 'APPROVED',
                      notes: reviewNotes,
                    });
                  }}
                  className="px-5 py-2 text-xs font-bold rounded-xl bg-[#275A4E] text-white hover:bg-[#1E4D40] shadow-sm cursor-pointer"
                >
                  Phê Duyệt Ban Hành
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WeeklyLessonPlanTab;
