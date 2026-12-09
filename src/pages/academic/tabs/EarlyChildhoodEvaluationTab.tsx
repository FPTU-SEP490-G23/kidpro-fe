import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Save,
  Send,
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Info,
  Calendar,
  Layers,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import axiosClient from '../../../api/axiosClient';
import { ClassStudentEvaluationItem, DomainEvaluationStatus } from '../../../types/classroom.types';
import { useSaveGrowthEvaluations } from '../../../hooks/useSaveGrowthEvaluations';
import { useAuth } from '../../../contexts/AuthContext';
import { EarlyChildhoodRadarModal } from '../components/EarlyChildhoodRadarModal';
import { unwrapList } from '../../../utils/lessonPlanMapper';

// System Messages
const MSG_263 = 'Tất cả chỉ số bắt buộc thuộc 5 lĩnh vực phải được đánh giá đầy đủ theo Thông tư 28/2016/TT-BGDĐT.';
const MSG_264 = 'MSG-264: Thời hạn đánh giá của kỳ đã kết thúc. Cần Cán bộ Giáo vụ phê duyệt mở khóa để chỉnh sửa.';
const MSG_004 = 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại đường truyền mạng.';

type DomainKey = 'physical' | 'cognitive' | 'language' | 'emotional' | 'aesthetic';
const DOMAINS: { key: DomainKey; label: string; hint: string }[] = [
  { key: 'physical', label: '1. Thể Chất', hint: 'vận động thô & tinh' },
  { key: 'cognitive', label: '2. Nhận Thức', hint: 'toán & khoa học' },
  { key: 'language', label: '3. Ngôn Ngữ', hint: 'nghe hiểu & phát âm' },
  { key: 'emotional', label: '4. Tình Cảm & XH', hint: 'cảm xúc & bạn bè' },
  { key: 'aesthetic', label: '5. Thẩm Mỹ', hint: 'hát & tạo hình' },
];

interface EvaluationPeriod {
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

interface SavedEvaluation {
  evaluationId: number;
  studentId: string;
  status: string;
  statusLabel?: string;
  domainStatuses?: (string | null)[];
  physicalScore?: string;
  cognitiveScore?: string;
  languageScore?: string;
  socialEmotionalScore?: string;
  aestheticScore?: string;
  teacherComments?: string;
  reviewNote?: string;
}

interface ClassOption {
  classId: string;
  className: string;
  gradeLevel?: string;
}

const currentAcademicYear = () => {
  const now = new Date();
  const start = now.getMonth() + 1 >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${start + 1}`;
};

/** Suy ra Đạt/Cần rèn từ phiếu đã lưu (ma trận web lưu domainStatuses; phiếu app lưu điểm 1-10). */
const statusFromSaved = (saved: SavedEvaluation | undefined, idx: number, score?: string): DomainEvaluationStatus | null => {
  const st = saved?.domainStatuses?.[idx];
  if (st === 'PASS' || st === 'DEVELOPING') return st;
  if (!score) return null;
  const n = score.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (n === 'dat') return 'PASS';
  if (n.startsWith('can ren')) return 'DEVELOPING';
  const v = Number(score.replace(',', '.'));
  if (Number.isFinite(v)) return v > 6 ? 'PASS' : 'DEVELOPING';
  return null;
};

const scoreOf = (st: DomainEvaluationStatus | null) => (st === 'PASS' ? 5 : st === 'DEVELOPING' ? 2 : 0);

export const EarlyChildhoodEvaluationTab: React.FC = () => {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const isTeacher = role === 'GIAO_VIEN';
  const canUnlock = role === 'GIAO_VU' || role === 'SYSTEM_ADMIN';

  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>(currentAcademicYear());
  const [selectedTerm, setSelectedTerm] = useState<string>('');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');
  const [unlockDays, setUnlockDays] = useState(7);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'warning'; message: string } | null>(null);
  const [selectedStudentForRadar, setSelectedStudentForRadar] = useState<ClassStudentEvaluationItem | null>(null);
  const [matrixStudents, setMatrixStudents] = useState<ClassStudentEvaluationItem[]>([]);
  const [savedStatusMap, setSavedStatusMap] = useState<Record<string, SavedEvaluation>>({});
  const [isDirty, setIsDirty] = useState(false);

  const saveEvaluationsMutation = useSaveGrowthEvaluations();
  const inputRefs = useRef<{ [key: string]: HTMLButtonElement | HTMLTextAreaElement | null }>({});

  // 1. Năm học đang hoạt động
  useQuery({
    queryKey: ['active-academic-year-eval'],
    queryFn: async () => {
      const res: any = await axiosClient.get('/academic-years/active');
      const name: string | undefined = res?.data?.yearName || res?.data?.name || res?.yearName || res?.name;
      const m = name?.match(/(20\d{2})\s*[-–/]\s*(20\d{2})/);
      if (m) setSelectedAcademicYear(`${m[1]}-${m[2]}`);
      return name || null;
    },
    retry: false,
  });

  // 2. Lớp: giáo viên chỉ thấy lớp được phân công; Giáo vụ / quản trị thấy toàn trường
  const { data: classes = [], isLoading: isLoadingClasses } = useQuery<ClassOption[]>({
    queryKey: ['eval-classes', role],
    queryFn: async () => {
      if (isTeacher) {
        return unwrapList<ClassOption>(await axiosClient.get('/teachers/my-classes'));
      }
      const res: any = await axiosClient.get('/classes', { params: { page: 0, size: 200 } });
      const list: any[] = Array.isArray(res) ? res : res?.data?.content || res?.content || unwrapList<any>(res);
      return list.map((c) => ({
        classId: c.classId || c.id,
        className: c.className || c.name,
        gradeLevel: c.gradeLevel || c.ageGroup,
      }));
    },
  });

  useEffect(() => {
    if (classes.length > 0 && !classes.some((c) => c.classId === selectedClassId)) {
      setSelectedClassId(classes[0].classId);
    }
  }, [classes, selectedClassId]);

  const selectedClass = classes.find((c) => c.classId === selectedClassId);

  // 3. Danh mục kỳ đánh giá chuẩn (dùng chung với App giáo viên và BGH)
  const { data: periods = [], refetch: refetchPeriods } = useQuery<EvaluationPeriod[]>({
    queryKey: ['evaluation-periods', selectedAcademicYear, selectedClassId],
    queryFn: async () =>
      unwrapList<EvaluationPeriod>(
        await axiosClient.get('/academic/development-evaluations/periods', {
          params: { academicYear: selectedAcademicYear, classId: selectedClassId || undefined },
        })
      ),
  });

  useEffect(() => {
    if (periods.length > 0 && !periods.some((p) => p.code === selectedTerm)) {
      setSelectedTerm((periods.find((p) => p.recommended) || periods[0]).code);
    }
  }, [periods, selectedTerm]);

  const currentPeriod = periods.find((p) => p.code === selectedTerm);
  const isEvaluationLocked = Boolean(currentPeriod?.locked);

  // 4. Học sinh đang học của lớp
  const { data: studentsData = [], isLoading: isLoadingStudents, error: studentsError } = useQuery<any[]>({
    queryKey: ['eval-students', selectedClassId],
    enabled: Boolean(selectedClassId),
    queryFn: async () => {
      const res: any = await axiosClient.get('/academic/students', { params: { classId: selectedClassId } });
      return unwrapList<any>(res).filter((s) => !s.status || s.status === 'ENROLLED');
    },
  });

  // 5. Phiếu đã lưu (kể cả bản nháp) của lớp trong kỳ
  const { data: savedEvaluations = [], isFetching: isLoadingSaved } = useQuery<SavedEvaluation[]>({
    queryKey: ['development-evaluations', selectedClassId, selectedAcademicYear, selectedTerm],
    enabled: Boolean(selectedClassId && selectedTerm),
    queryFn: async () =>
      unwrapList<SavedEvaluation>(
        await axiosClient.get('/academic/development-evaluations', {
          params: { classId: selectedClassId, term: selectedTerm, academicYear: selectedAcademicYear },
        })
      ),
  });

  useEffect(() => {
    if (studentsError) setFeedback({ type: 'error', message: MSG_004 });
  }, [studentsError]);

  // Khởi tạo ma trận từ học sinh + phiếu đã lưu (không dùng dữ liệu mẫu)
  const buildMatrix = () => {
    const byStudent: Record<string, SavedEvaluation> = {};
    savedEvaluations.forEach((e) => {
      if (e.studentId) byStudent[e.studentId] = e;
    });
    setSavedStatusMap(byStudent);
    setMatrixStudents(
      studentsData.map((s: any) => {
        const id = s.studentId || s.id;
        const saved = byStudent[id];
        const st = [
          statusFromSaved(saved, 0, saved?.physicalScore),
          statusFromSaved(saved, 1, saved?.cognitiveScore),
          statusFromSaved(saved, 2, saved?.languageScore),
          statusFromSaved(saved, 3, saved?.socialEmotionalScore),
          statusFromSaved(saved, 4, saved?.aestheticScore),
        ];
        return {
          studentId: id,
          studentCode: s.studentCode || '',
          studentName: s.fullName || s.studentName || '',
          dateOfBirth: s.dateOfBirth,
          gender: s.gender,
          scores: {
            physicalStatus: st[0] as DomainEvaluationStatus,
            physicalScore: scoreOf(st[0]),
            cognitiveStatus: st[1] as DomainEvaluationStatus,
            cognitiveScore: scoreOf(st[1]),
            languageStatus: st[2] as DomainEvaluationStatus,
            languageScore: scoreOf(st[2]),
            emotionalStatus: st[3] as DomainEvaluationStatus,
            emotionalScore: scoreOf(st[3]),
            aestheticStatus: st[4] as DomainEvaluationStatus,
            aestheticScore: scoreOf(st[4]),
            teacherNotes: saved?.teacherComments || '',
          },
          isSavedDraft: saved?.status === 'DRAFT',
          isSubmitted: Boolean(saved && saved.status !== 'DRAFT'),
        } as ClassStudentEvaluationItem;
      })
    );
    setIsDirty(false);
  };

  useEffect(() => {
    buildMatrix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentsData, savedEvaluations]);

  const isRowLocked = (studentId: string) => savedStatusMap[studentId]?.status === 'APPROVED';

  const handleDomainStatusChange = (studentId: string, domain: DomainKey, status: DomainEvaluationStatus) => {
    if (isEvaluationLocked) {
      setFeedback({ type: 'warning', message: MSG_264 });
      return;
    }
    if (isRowLocked(studentId)) {
      setFeedback({ type: 'warning', message: 'Phiếu của trẻ đã được Ban Giám hiệu phê duyệt và công bố, không thể chỉnh sửa.' });
      return;
    }
    setIsDirty(true);
    setMatrixStudents((prev) =>
      prev.map((item) =>
        item.studentId !== studentId
          ? item
          : { ...item, scores: { ...item.scores, [`${domain}Status`]: status, [`${domain}Score`]: status === 'PASS' ? 5 : 2 } }
      )
    );
  };

  const handleTeacherNotesChange = (studentId: string, notes: string) => {
    if (isEvaluationLocked || isRowLocked(studentId)) return;
    setIsDirty(true);
    setMatrixStudents((prev) =>
      prev.map((item) => (item.studentId === studentId ? { ...item, scores: { ...item.scores, teacherNotes: notes } } : item))
    );
  };

  const statusesOf = (s: ClassStudentEvaluationItem) => [
    s.scores.physicalStatus,
    s.scores.cognitiveStatus,
    s.scores.languageStatus,
    s.scores.emotionalStatus,
    s.scores.aestheticStatus,
  ];

  // Tiến độ: trẻ đã đủ 5 lĩnh vực + có nhận xét
  const totalStudents = matrixStudents.length;
  const completedStudents = matrixStudents.filter(
    (s) => statusesOf(s).every(Boolean) && (s.scores.teacherNotes || '').trim().length > 0
  ).length;
  const progressPercent = totalStudents > 0 ? Math.round((completedStudents / totalStudents) * 100) : 0;

  const submittedCount = useMemo(
    () => Object.values(savedStatusMap).filter((e) => e.status !== 'DRAFT').length,
    [savedStatusMap]
  );

  const save = async (isDraft: boolean) => {
    if (!selectedClassId || !currentPeriod) return;
    if (isEvaluationLocked) {
      setFeedback({ type: 'warning', message: MSG_264 });
      if (canUnlock) setShowUnlockModal(true);
      return;
    }
    if (!isDraft) {
      const incomplete = matrixStudents.find((s) => !isRowLocked(s.studentId) && !statusesOf(s).every(Boolean));
      if (incomplete) {
        setFeedback({ type: 'error', message: `${MSG_263} Bé ${incomplete.studentName} còn lĩnh vực chưa đánh giá.` });
        return;
      }
    }
    try {
      const res: any = await saveEvaluationsMutation.mutateAsync({
        classId: selectedClassId,
        academicYearId: selectedAcademicYear,
        term: selectedTerm as any,
        isDraft,
        evaluations: matrixStudents
          .filter((s) => !isRowLocked(s.studentId))
          .map((s) => ({
            studentId: s.studentId,
            physicalScore: s.scores.physicalScore,
            cognitiveScore: s.scores.cognitiveScore,
            languageScore: s.scores.languageScore,
            emotionalScore: s.scores.emotionalScore,
            aestheticScore: s.scores.aestheticScore,
            physicalStatus: s.scores.physicalStatus,
            cognitiveStatus: s.scores.cognitiveStatus,
            languageStatus: s.scores.languageStatus,
            emotionalStatus: s.scores.emotionalStatus,
            aestheticStatus: s.scores.aestheticStatus,
            teacherNotes: s.scores.teacherNotes,
            status: isDraft ? 'DRAFT' : 'SUBMITTED',
          })) as any,
      });
      const body = res?.data ?? res;
      const alerts: { message: string }[] = body?.alerts || res?.data?.alerts || [];
      const msg: string = res?.message || body?.message || (isDraft ? 'Đã lưu bản nháp.' : 'Đã trình phiếu đánh giá.');
      setFeedback({
        type: alerts.length > 0 ? 'warning' : 'success',
        message: alerts.length > 0 ? `${msg} ${alerts.map((a) => a.message).join(' ')}` : msg,
      });
      setIsDirty(false);
      queryClient.invalidateQueries({ queryKey: ['development-evaluations'] });
    } catch (err: any) {
      const message: string = err?.response?.data?.message || MSG_004;
      setFeedback({ type: 'error', message });
      if (message.includes('MSG-264')) refetchPeriods();
    }
  };

  const handleUnlock = async () => {
    if (!currentPeriod) return;
    if (unlockReason.trim().length < 5) {
      setFeedback({ type: 'error', message: 'Vui lòng nhập lý do mở khóa (tối thiểu 5 ký tự).' });
      return;
    }
    try {
      const res: any = await axiosClient.post('/academic/development-evaluations/periods/unlock', {
        academicYear: selectedAcademicYear,
        periodCode: currentPeriod.code,
        classId: selectedClassId || undefined,
        days: unlockDays,
        reason: unlockReason.trim(),
      });
      setShowUnlockModal(false);
      setUnlockReason('');
      setFeedback({ type: 'success', message: res?.message || res?.data?.message || 'Đã mở khóa kỳ đánh giá.' });
      refetchPeriods();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.response?.data?.message || MSG_004 });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent, studentIndex: number, fieldIndex: number) => {
    let targetStudent = studentIndex;
    let targetField = fieldIndex;
    if (e.key === 'ArrowDown') targetStudent = Math.min(matrixStudents.length - 1, studentIndex + 1);
    else if (e.key === 'ArrowUp') targetStudent = Math.max(0, studentIndex - 1);
    else if (e.key === 'ArrowRight' && fieldIndex < 5) targetField = fieldIndex + 1;
    else if (e.key === 'ArrowLeft' && fieldIndex > 0) targetField = fieldIndex - 1;
    else return;
    const key = `cell-${targetStudent}-${targetField}`;
    if (inputRefs.current[key]) {
      e.preventDefault();
      inputRefs.current[key]?.focus();
    }
  };

  const rowStatusBadge = (studentId: string) => {
    const saved = savedStatusMap[studentId];
    if (!saved) return <span className="text-[10px] text-slate-400">Chưa lưu</span>;
    const color =
      saved.status === 'APPROVED'
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : saved.status === 'NEEDS_REVISION'
        ? 'bg-rose-50 text-rose-700 border-rose-200'
        : saved.status === 'DRAFT'
        ? 'bg-slate-100 text-slate-600 border-slate-200'
        : 'bg-amber-50 text-amber-700 border-amber-200';
    return (
      <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold ${color}`} title={saved.reviewNote || ''}>
        {saved.statusLabel || saved.status}
      </span>
    );
  };

  const isSaving = saveEvaluationsMutation.isPending;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#1E4D40] via-[#275A4E] to-[#1E4D40] p-6 rounded-2xl text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E5A93C] text-slate-900 flex items-center gap-1.5 shadow-xs">
                <Sparkles className="w-3.5 h-3.5" />
                THÔNG TƯ 28/2016/TT-BGDĐT
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/20 text-white backdrop-blur-xs">
                [UC-061] Đánh Giá 5 Trục Phát Triển
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Đánh Giá 5 Lĩnh Vực Phát Triển Mầm Non</h2>
            <p className="text-xs sm:text-sm text-white/80 mt-1 max-w-2xl leading-relaxed">
              Đánh giá Đạt / Cần rèn luyện cho từng lĩnh vực: Thể chất, Nhận thức, Ngôn ngữ, Tình cảm & Kỹ năng xã hội, Thẩm mỹ.
              Phiếu sau khi trình sẽ được Ban Giám hiệu phê duyệt trước khi công bố cho phụ huynh.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start md:self-center">
            {isEvaluationLocked ? (
              <button
                onClick={() => (canUnlock ? setShowUnlockModal(true) : setFeedback({ type: 'warning', message: MSG_264 }))}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold text-xs sm:text-sm transition flex items-center gap-2 shadow-md cursor-pointer min-h-[44px]"
              >
                <Lock className="w-4 h-4" />
                <span>{canUnlock ? 'Kỳ Đã Khóa – Mở Khóa' : 'Kỳ Đã Khóa Sổ'}</span>
              </button>
            ) : (
              <div className="px-4 py-2 rounded-xl bg-white/10 border border-white/20 text-white/90 text-xs flex items-center gap-2">
                <Unlock className="w-4 h-4 text-[#78C2AD]" />
                <span>
                  {currentPeriod?.unlockedUntil
                    ? `Đã mở khóa đến ${new Date(currentPeriod.unlockedUntil).toLocaleDateString('vi-VN')}`
                    : 'Kỳ Đánh Giá Đang Mở'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-start gap-3 shadow-sm border transition animate-in fade-in ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedback.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : feedback.type === 'warning' ? (
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 text-xs sm:text-sm leading-relaxed">{feedback.message}</div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* Toolbar & Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <Layers className="w-4 h-4 text-[#275A4E]" />
            <h3 className="text-sm font-bold text-slate-800">Thiết Lập Kỳ Đánh Giá & Chọn Lớp</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Niên Khóa Học</label>
              <select
                value={selectedAcademicYear}
                onChange={(e) => setSelectedAcademicYear(e.target.value)}
                className="w-full h-11 px-3 text-xs sm:text-sm font-medium rounded-xl border border-slate-200 bg-white text-slate-800 cursor-pointer"
              >
                {[0, -1].map((offset) => {
                  const start = Number(currentAcademicYear().slice(0, 4)) + offset;
                  const y = `${start}-${start + 1}`;
                  return (
                    <option key={y} value={y}>
                      Năm học {y}
                      {offset === 0 ? ' (Hiện hành)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Đợt / Học Kỳ Đánh Giá</label>
              <select
                value={selectedTerm}
                onChange={(e) => setSelectedTerm(e.target.value)}
                className="w-full h-11 px-3 text-xs sm:text-sm font-medium rounded-xl border border-slate-200 bg-white text-slate-800 cursor-pointer"
              >
                {periods.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.label}
                    {p.locked ? ' – đã khóa sổ' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Lớp Học</label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                disabled={isLoadingClasses}
                className="w-full h-11 px-3 text-xs sm:text-sm font-medium rounded-xl border border-slate-200 bg-white text-slate-800 cursor-pointer"
              >
                {classes.length === 0 && <option value="">{isTeacher ? 'Chưa được phân công lớp' : 'Chưa có lớp'}</option>}
                {classes.map((cls) => (
                  <option key={cls.classId} value={cls.classId}>
                    {cls.className} {cls.gradeLevel ? `(${cls.gradeLevel})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-[#275A4E]" />
              <span>
                Đã trình: <strong>{submittedCount}</strong> / {totalStudents} trẻ
                {isDirty && <span className="ml-2 text-amber-600 font-semibold">• Có thay đổi chưa lưu</span>}
              </span>
            </div>
            {currentPeriod && (
              <div className={`flex items-center gap-1.5 ${currentPeriod.overdue ? 'text-rose-600 font-semibold' : 'text-slate-400'}`}>
                <Calendar className="w-3.5 h-3.5" />
                <span>Hạn chót {currentPeriod.name}: {currentPeriod.deadlineText}</span>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 bg-gradient-to-br from-slate-50 to-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-[#275A4E]" />
                Tiến Độ Đánh Giá Lớp
              </span>
              <span className="text-xs font-bold text-[#275A4E] bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                {progressPercent}% Hoàn thành
              </span>
            </div>
            <div className="flex items-baseline gap-2 mb-3">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#1E4D40]">{completedStudents}</span>
              <span className="text-sm font-bold text-slate-400">/ {totalStudents} học sinh</span>
            </div>
            <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200/60">
              <div
                className="h-full bg-gradient-to-r from-[#275A4E] to-[#78C2AD] rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {isTeacher && (
            <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
              <button
                onClick={() => save(true)}
                disabled={isSaving || totalStudents === 0}
                className="flex-1 py-2.5 px-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] disabled:opacity-50"
              >
                <Save className="w-4 h-4 text-slate-500" />
                <span>Lưu Bản Nháp</span>
              </button>
              <button
                onClick={() => save(false)}
                disabled={isSaving || totalStudents === 0}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#275A4E] hover:bg-[#1E4D40] text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-md shadow-[#275A4E]/20 cursor-pointer min-h-[44px] disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>Lưu & Trình Duyệt</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Ma trận */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#1E4D40] flex items-center gap-2">
              <Award className="w-5 h-5 text-[#275A4E]" />
              <span>Ma Trận Đánh Giá 5 Lĩnh Vực Cả Lớp {currentPeriod ? `– ${currentPeriod.label}` : ''}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn "Đạt" hoặc "Cần rèn" cho từng lĩnh vực. Dùng Tab / phím mũi tên để di chuyển nhanh giữa các ô.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1050px]">
            <thead>
              <tr className="bg-slate-50/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-3 w-12 text-center">STT</th>
                <th className="py-3 px-4 w-56">Thông Tin Học Sinh</th>
                {DOMAINS.map((d) => (
                  <th key={d.key} className="py-3 px-3 text-center w-36">
                    {d.label}
                    <span className="block font-normal text-[10px] text-slate-400 lowercase">{d.hint}</span>
                  </th>
                ))}
                <th className="py-3 px-4">Nhận Xét Sư Phạm Của Cô</th>
                <th className="py-3 px-3 text-center w-28">Biểu Đồ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {isLoadingStudents || isLoadingSaved ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-8 h-8 border-4 border-[#275A4E] border-t-transparent rounded-full animate-spin" />
                      <span>Đang tải danh sách học sinh và phiếu đã lưu...</span>
                    </div>
                  </td>
                </tr>
              ) : matrixStudents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    Không có học sinh đang học nào trong lớp đã chọn.
                  </td>
                </tr>
              ) : (
                matrixStudents.map((student, idx) => {
                  const locked = isEvaluationLocked || isRowLocked(student.studentId);
                  return (
                    <tr key={student.studentId} className={`transition-colors ${locked ? 'bg-slate-50/50' : 'hover:bg-slate-50/60'}`}>
                      <td className="py-3.5 px-3 text-center font-semibold text-slate-400">{idx + 1}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800">{student.studentName}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span>{student.studentCode}</span>
                          {rowStatusBadge(student.studentId)}
                        </div>
                        {savedStatusMap[student.studentId]?.status === 'NEEDS_REVISION' && savedStatusMap[student.studentId]?.reviewNote && (
                          <div className="text-[10px] text-rose-600 mt-1">BGH: {savedStatusMap[student.studentId]?.reviewNote}</div>
                        )}
                      </td>
                      {DOMAINS.map((d, dIdx) => {
                        const value = (student.scores as any)[`${d.key}Status`] as DomainEvaluationStatus | null;
                        return (
                          <td key={d.key} className="py-3.5 px-3 text-center">
                            <div
                              className={`inline-flex p-0.5 rounded-lg border ${
                                value ? 'border-slate-200 bg-slate-50' : 'border-rose-200 bg-rose-50/40'
                              }`}
                            >
                              <button
                                type="button"
                                disabled={locked}
                                ref={(el) => {
                                  inputRefs.current[`cell-${idx}-${dIdx}`] = el;
                                }}
                                onKeyDown={(e) => handleKeyDown(e, idx, dIdx)}
                                onClick={() => handleDomainStatusChange(student.studentId, d.key, 'PASS')}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition min-h-[32px] ${
                                  value === 'PASS' ? 'bg-[#275A4E] text-white shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                                } ${locked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                              >
                                Đạt
                              </button>
                              <button
                                type="button"
                                disabled={locked}
                                onClick={() => handleDomainStatusChange(student.studentId, d.key, 'DEVELOPING')}
                                className={`px-2 py-1 rounded-md text-[11px] font-bold transition min-h-[32px] ${
                                  value === 'DEVELOPING' ? 'bg-amber-500 text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                                } ${locked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                              >
                                Cần rèn
                              </button>
                            </div>
                          </td>
                        );
                      })}
                      <td className="py-3.5 px-4">
                        <textarea
                          rows={2}
                          disabled={locked}
                          ref={(el) => {
                            inputRefs.current[`cell-${idx}-5`] = el;
                          }}
                          onKeyDown={(e) => handleKeyDown(e, idx, 5)}
                          value={student.scores.teacherNotes}
                          onChange={(e) => handleTeacherNotesChange(student.studentId, e.target.value)}
                          placeholder="Nhập nhận xét chi tiết của cô..."
                          className="w-full text-xs p-2 rounded-lg border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-[#275A4E] resize-none bg-slate-50/50 focus:bg-white text-slate-700 disabled:opacity-70"
                        />
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedStudentForRadar(student)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-[#275A4E] hover:bg-[#275A4E] hover:text-white font-bold text-xs transition cursor-pointer min-h-[36px]"
                        >
                          <span>Radar</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="p-4 bg-slate-50/80 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            Hiển thị <strong>{matrixStudents.length}</strong> học sinh • Mẫu TT-28/GDĐT
          </div>
          {isTeacher && (
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  buildMatrix();
                  setFeedback({ type: 'warning', message: 'Đã hoàn tác các thay đổi chưa lưu, khôi phục dữ liệu đã lưu trên máy chủ.' });
                }}
                disabled={!isDirty}
                className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 font-semibold cursor-pointer min-h-[44px] disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Hoàn Tác</span>
              </button>
              <button
                onClick={() => save(true)}
                disabled={isSaving || totalStudents === 0}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold hover:bg-slate-50 transition cursor-pointer min-h-[44px] disabled:opacity-50"
              >
                Lưu Bản Nháp
              </button>
              <button
                onClick={() => save(false)}
                disabled={isSaving || totalStudents === 0}
                className="px-4 py-2 rounded-xl bg-[#275A4E] text-white font-bold hover:bg-[#1E4D40] transition cursor-pointer min-h-[44px] disabled:opacity-50"
              >
                Lưu & Trình Duyệt
              </button>
            </div>
          )}
        </div>
      </div>

      <EarlyChildhoodRadarModal
        student={selectedStudentForRadar}
        isOpen={!!selectedStudentForRadar}
        onClose={() => setSelectedStudentForRadar(null)}
        ageGroupName={selectedClass?.className || ''}
        termLabel={currentPeriod?.label || ''}
      />

      {/* Modal mở khóa kỳ (Cán bộ Giáo vụ) */}
      {showUnlockModal && canUnlock && currentPeriod && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 text-amber-600">
              <Lock className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900">Mở Khóa Kỳ Đánh Giá {currentPeriod.label}</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Kỳ đã quá hạn chót {currentPeriod.deadlineText}. Mở khóa cho lớp <strong>{selectedClass?.className}</strong> để giáo viên
              tiếp tục lưu / chỉnh sửa phiếu trong thời gian cho phép.
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Số ngày</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={unlockDays}
                  onChange={(e) => setUnlockDays(Number(e.target.value))}
                  className="w-full h-10 px-3 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lý do mở khóa *</label>
                <input
                  type="text"
                  value={unlockReason}
                  onChange={(e) => setUnlockReason(e.target.value)}
                  placeholder="VD: Bổ sung phiếu trẻ nghỉ ốm dài ngày"
                  className="w-full h-10 px-3 text-sm rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowUnlockModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer min-h-[44px]"
              >
                Hủy Bỏ
              </button>
              <button
                onClick={handleUnlock}
                className="px-4 py-2.5 rounded-xl bg-[#275A4E] text-white text-xs font-bold hover:bg-[#1E4D40] transition cursor-pointer min-h-[44px]"
              >
                Xác Nhận Mở Khóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EarlyChildhoodEvaluationTab;
