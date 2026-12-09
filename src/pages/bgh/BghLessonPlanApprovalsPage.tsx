import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import lessonPlanApprovalApi, { LessonPlanApprovalDto } from '../../api/lessonPlanApprovalApi';
import { useToast } from '../../contexts/ToastContext';
import { formatDateTimeVi, unwrapList, weekLabel } from '../../utils/lessonPlanMapper';
import {
  BookOpen,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Clock,
  Sparkles,
  Eye,
  RefreshCw,
  Filter,
  X,
  Paperclip,
} from 'lucide-react';

type StatusTab = 'PENDING' | 'APPROVED' | 'REVISION_REQUESTED' | 'ALL';

const MSG_272 = 'MSG-272: Vui lòng nhập đầy đủ nội dung góp ý chuyên môn hoặc yêu cầu điều chỉnh khi trả lại giáo án.';

const statusBadge = (status: LessonPlanApprovalDto['status']) => {
  switch (status) {
    case 'APPROVED':
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>BGH ĐÃ DUYỆT</span>
        </span>
      );
    case 'REVISION_REQUESTED':
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>CẦN SỬA ĐỔI</span>
        </span>
      );
    case 'PENDING':
    case 'ACADEMIC_APPROVED':
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-50 text-amber-700 border border-amber-200">
          <Clock className="w-3.5 h-3.5" />
          <span>CHỜ BGH DUYỆT</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-slate-100 text-slate-600">
          <span>BẢN NHÁP</span>
        </span>
      );
  }
};

export const BghLessonPlanApprovalsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { success, error } = useToast();

  const [statusFilter, setStatusFilter] = useState<StatusTab>('PENDING');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [weekFilter, setWeekFilter] = useState<string>('ALL');
  const [selectedPlan, setSelectedPlan] = useState<LessonPlanApprovalDto | null>(null);
  const [approvingPlan, setApprovingPlan] = useState<LessonPlanApprovalDto | null>(null);
  const [approveNote, setApproveNote] = useState('Đạt yêu cầu');
  const [revisingPlan, setRevisingPlan] = useState<LessonPlanApprovalDto | null>(null);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [validationError, setValidationError] = useState('');

  // Tải toàn bộ giáo án đã nộp (lọc trạng thái / lớp / tuần phía client)
  const { data: allPlans = [], isFetching, refetch } = useQuery<LessonPlanApprovalDto[]>({
    queryKey: ['lesson-plan-approvals-bgh'],
    queryFn: async () => unwrapList<LessonPlanApprovalDto>(await lessonPlanApprovalApi.getLessonPlans({ status: 'ALL' })),
  });

  const submittedPlans = useMemo(() => allPlans.filter((p) => p.status !== 'DRAFT'), [allPlans]);

  const classOptions = useMemo(() => {
    const map = new Map<string, string>();
    submittedPlans.forEach((p) => p.classId && map.set(p.classId, p.className));
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [submittedPlans]);

  const weekOptions = useMemo(
    () => Array.from(new Set(submittedPlans.map((p) => p.weekNumber).filter((w) => w != null))).sort((a, b) => b - a),
    [submittedPlans]
  );

  const plans = useMemo(
    () =>
      submittedPlans.filter(
        (p) =>
          (statusFilter === 'ALL' || p.status === statusFilter) &&
          (classFilter === 'ALL' || p.classId === classFilter) &&
          (weekFilter === 'ALL' || String(p.weekNumber) === weekFilter)
      ),
    [submittedPlans, statusFilter, classFilter, weekFilter]
  );

  const countOf = (st: StatusTab) =>
    st === 'ALL' ? submittedPlans.length : submittedPlans.filter((p) => p.status === st).length;

  const afterAction = () => {
    queryClient.invalidateQueries({ queryKey: ['lesson-plan-approvals-bgh'] });
    queryClient.invalidateQueries({ queryKey: ['weekly-lesson-plans'] });
  };

  const approveMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => lessonPlanApprovalApi.approve(id, note),
    onSuccess: (res: any) => {
      afterAction();
      success(res?.message || res?.data?.message || 'Kế hoạch giáo án đã được Ban Giám hiệu phê duyệt và ban hành thành công (MSG-270).');
      setApprovingPlan(null);
      setSelectedPlan(null);
    },
    onError: (err: any) => {
      error(err?.response?.data?.message || 'Không thể phê duyệt giáo án');
    },
  });

  const revisionMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => lessonPlanApprovalApi.requestRevision(id, reason),
    onSuccess: (res: any) => {
      afterAction();
      success(res?.message || res?.data?.message || 'Đã gửi yêu cầu chỉnh sửa bài giảng tới giáo viên thành công.');
      closeRevisionModal();
      setSelectedPlan(null);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || err?.message || 'Không thể yêu cầu chỉnh sửa giáo án';
      setValidationError(msg);
      error(msg);
    },
  });

  const openApproveModal = (p: LessonPlanApprovalDto) => {
    setApprovingPlan(p);
    setApproveNote('Đạt yêu cầu');
  };

  const openRevisionModal = (p: LessonPlanApprovalDto) => {
    setRevisingPlan(p);
    setRevisionNotes('');
    setValidationError('');
  };

  const closeRevisionModal = () => {
    setRevisingPlan(null);
    setRevisionNotes('');
    setValidationError('');
  };

  const handleConfirmRevision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisionNotes.trim()) {
      setValidationError(MSG_272);
      return;
    }
    if (!revisingPlan) return;
    revisionMutation.mutate({ id: revisingPlan.id, reason: revisionNotes.trim() });
  };

  const canDecide = (p: LessonPlanApprovalDto) => p.status === 'PENDING';

  return (
    <div className="space-y-6 p-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-3xl bg-gradient-to-r from-[#275A4E] to-[#1E4D40] p-8 text-white shadow-xl shadow-[#275A4E]/20">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-xs font-semibold backdrop-blur-md mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#78C2AD]" />
            <span>Ban Giám Hiệu</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">Phê Duyệt Kế Hoạch Giáo Án Tuần</h1>
          <p className="mt-2 text-white/80 max-w-2xl text-sm leading-relaxed">
            Giáo án tuần do giáo viên nộp (sau khi thời khóa biểu tuần đã ban hành). Ban Giám hiệu phê duyệt hoặc yêu cầu giáo viên chỉnh sửa.
          </p>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="self-start sm:self-center inline-flex items-center gap-2 rounded-2xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-medium backdrop-blur-md transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Bộ lọc */}
      <div className="flex flex-col gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Filter className="w-4 h-4 text-[#275A4E]" />
            <span>Lớp:</span>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-700"
            >
              <option value="ALL">Tất cả lớp</option>
              {classOptions.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <span>Tuần:</span>
            <select
              value={weekFilter}
              onChange={(e) => setWeekFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-700"
            >
              <option value="ALL">Tất cả tuần</option>
              {weekOptions.map((w) => (
                <option key={w} value={String(w)}>{weekLabel(w)}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {([
            { id: 'PENDING', label: 'Chờ BGH phê duyệt' },
            { id: 'APPROVED', label: 'Đã phê duyệt' },
            { id: 'REVISION_REQUESTED', label: 'Cần chỉnh sửa' },
            { id: 'ALL', label: 'Tất cả giáo án' },
          ] as { id: StatusTab; label: string }[]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#275A4E] text-white shadow-2xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {tab.label} ({countOf(tab.id)})
            </button>
          ))}
        </div>
      </div>

      {/* Danh sách */}
      {plans.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-slate-400">
          <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-30 text-[#275A4E]" />
          <p className="text-base font-bold text-slate-700">Không có giáo án phù hợp bộ lọc</p>
          <p className="text-xs mt-1">Giáo án giáo viên nộp sẽ xuất hiện tại đây để Ban Giám hiệu phê duyệt.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {plans.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs hover:shadow-md hover:border-[#78C2AD] transition-all duration-200 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4 gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-[#78C2AD]/15 text-[#275A4E] flex items-center justify-center font-bold">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  {statusBadge(p.status)}
                </div>

                <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">{p.title}</h3>
                <p className="text-xs font-semibold text-[#275A4E] mt-0.5">{weekLabel(p.weekNumber)}</p>

                <div className="mt-4 space-y-2 text-xs text-slate-600 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Giáo viên soạn:</span>
                    <strong className="text-slate-800 font-bold">{p.teacherName}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Lớp học:</span>
                    <strong className="text-slate-800 font-bold">{p.className}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Nộp lúc:</span>
                    <strong className="text-slate-800 font-bold">{formatDateTimeVi(p.submittedAt) || '—'}</strong>
                  </div>
                  {p.submittedLate && (
                    <div className="flex items-center gap-1 text-rose-600 font-bold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Nộp muộn (sau 17:00 Thứ Sáu {p.deadlineDate ? p.deadlineDate.split('-').reverse().join('/') : ''})</span>
                    </div>
                  )}
                </div>

                {p.academicReviewNotes && (
                  <div className="mt-3 p-3 rounded-2xl bg-sky-50 border border-sky-200 text-sky-800 text-xs">
                    <strong>Giáo vụ ({p.academicReviewerName || 'Cán bộ Giáo vụ'}):</strong> {p.academicReviewNotes}
                  </div>
                )}
                {p.status === 'REVISION_REQUESTED' && p.reviewComment && (
                  <div className="mt-3 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                    <strong>Ý kiến BGH:</strong> {p.reviewComment}
                  </div>
                )}
                {p.status === 'APPROVED' && p.reviewNotes && (
                  <div className="mt-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                    <strong>Ý kiến BGH:</strong> {p.reviewNotes}
                  </div>
                )}
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPlan(p)}
                  className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Xem giáo án</span>
                </button>

                {canDecide(p) && (
                  <>
                    <button
                      type="button"
                      onClick={() => openApproveModal(p)}
                      className="py-2 px-3 rounded-xl bg-[#275A4E] hover:bg-[#1E4D40] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Phê Duyệt Giáo Án</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openRevisionModal(p)}
                      className="py-2 px-3 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold transition cursor-pointer"
                    >
                      Yêu Cầu Chỉnh Sửa
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal chi tiết */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-5 bg-gradient-to-r from-[#275A4E] to-[#1E4D40] text-white shrink-0">
              <div>
                <h3 className="text-lg font-bold">{selectedPlan.title}</h3>
                <p className="text-xs text-[#78C2AD]">
                  {weekLabel(selectedPlan.weekNumber)} • Giáo viên: {selectedPlan.teacherName} • Lớp: {selectedPlan.className}
                </p>
              </div>
              <button onClick={() => setSelectedPlan(null)} className="p-1 rounded-full text-white/80 hover:bg-white/10 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3">
              {selectedPlan.topic && selectedPlan.topic !== selectedPlan.title && (
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <h4 className="text-xs font-bold text-[#275A4E] uppercase tracking-wider mb-1">Chủ đề</h4>
                  <p className="text-sm font-semibold text-slate-800">{selectedPlan.topic}</p>
                </div>
              )}
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">1. Mục tiêu giáo dục</h4>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{selectedPlan.objectives || 'Giáo viên chưa nhập mục tiêu.'}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">2. Kế hoạch hoạt động 5 ngày</h4>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{selectedPlan.activities || '—'}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">3. Đồ dùng & học liệu</h4>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{selectedPlan.materials || 'Giáo viên chưa khai báo.'}</p>
              </div>
              {selectedPlan.fileUrl && (
                <a
                  href={selectedPlan.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#275A4E] underline"
                >
                  <Paperclip className="w-3.5 h-3.5" /> Tệp giáo án đính kèm
                </a>
              )}
              {selectedPlan.academicReviewNotes && (
                <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-sky-800 text-xs">
                  <strong>Ý kiến thẩm định của Giáo vụ:</strong> {selectedPlan.academicReviewNotes}
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              {statusBadge(selectedPlan.status)}
              {canDecide(selectedPlan) && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openRevisionModal(selectedPlan)}
                    className="px-4 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold transition cursor-pointer"
                  >
                    Yêu Cầu Chỉnh Sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => openApproveModal(selectedPlan)}
                    className="px-5 py-2 rounded-xl bg-[#275A4E] hover:bg-[#1E4D40] text-white text-xs font-bold transition shadow-sm cursor-pointer"
                  >
                    Phê Duyệt Giáo Án
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal phê duyệt */}
      {approvingPlan && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-800">Phê Duyệt Giáo Án</h3>
                <p className="text-xs text-slate-500">
                  {approvingPlan.className} • {weekLabel(approvingPlan.weekNumber)} • {approvingPlan.teacherName}
                </p>
              </div>
              <button type="button" onClick={() => setApprovingPlan(null)} className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Ý kiến Ban Giám hiệu (gửi kèm cho giáo viên)</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {['Đạt yêu cầu', 'Giáo án tốt, triển khai theo kế hoạch', 'Đạt yêu cầu, lưu ý an toàn khi tổ chức ngoài trời'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setApproveNote(t)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      approveNote === t ? 'bg-[#275A4E] text-white border-[#275A4E]' : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                className="w-full text-sm p-3 border border-slate-200 rounded-2xl focus:outline-none focus:border-[#275A4E]"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setApprovingPlan(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={approveMutation.isPending}
                onClick={() => approveMutation.mutate({ id: approvingPlan.id, note: approveNote.trim() })}
                className="px-5 py-2.5 rounded-xl bg-[#275A4E] hover:bg-[#1E4D40] text-white text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {approveMutation.isPending ? 'Đang phê duyệt...' : 'Đồng Ý Phê Duyệt'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal yêu cầu chỉnh sửa */}
      {revisingPlan && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-800">Yêu Cầu Chỉnh Sửa Giáo Án</h3>
                <p className="text-xs text-slate-500">
                  {revisingPlan.className} • {weekLabel(revisingPlan.weekNumber)} • {revisingPlan.teacherName}
                </p>
              </div>
              <button type="button" onClick={closeRevisionModal} className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmRevision} className="space-y-4 mt-4" noValidate>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Nội dung góp ý chuyên môn / yêu cầu điều chỉnh <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  value={revisionNotes}
                  onChange={(e) => {
                    setRevisionNotes(e.target.value);
                    setValidationError('');
                  }}
                  placeholder="Ví dụ: Cần bổ sung giáo cụ trực quan an toàn cho hoạt động khám phá..."
                  className="w-full text-sm p-3.5 border border-slate-200 rounded-2xl focus:outline-none focus:border-[#275A4E]"
                />
                {validationError && (
                  <p className="text-xs text-rose-500 font-semibold mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {validationError}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeRevisionModal}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={revisionMutation.isPending}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {revisionMutation.isPending ? 'Đang gửi...' : 'Gửi Yêu Cầu Sửa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BghLessonPlanApprovalsPage;
