import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Check, ClipboardList, Save, Users, X } from 'lucide-react';
import { lateCareApi, LateCareRequest, LateCareTeacherOption, LateCareWeekSchedule } from '../../../api/lateCareApi';
import { toLocalDateStr } from '../../../utils/dateUtils';

const WEEKDAYS = [
  { value: 1, label: 'Thứ Hai' },
  { value: 2, label: 'Thứ Ba' },
  { value: 3, label: 'Thứ Tư' },
  { value: 4, label: 'Thứ Năm' },
  { value: 5, label: 'Thứ Sáu' },
  { value: 6, label: 'Thứ Bảy' },
  { value: 7, label: 'Chủ nhật' },
];

const getMonday = (date: Date) => {
  const monday = new Date(date);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return toLocalDateStr(monday);
};

const currentMonday = () => getMonday(new Date());

export const LateCareAssignmentTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [weekStartDate, setWeekStartDate] = useState(currentMonday);
  const [selectedTeachers, setSelectedTeachers] = useState<Record<number, string>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showRequests, setShowRequests] = useState(false);
  const [rejectingRequestId, setRejectingRequestId] = useState<number | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  const teachersQuery = useQuery<LateCareTeacherOption[]>({
    queryKey: ['late-care-teachers'],
    queryFn: lateCareApi.getTeachers,
  });
  const scheduleQuery = useQuery<LateCareWeekSchedule>({
    queryKey: ['late-care-week', weekStartDate],
    queryFn: () => lateCareApi.getWeek(weekStartDate),
  });
  const weekEndDate = useMemo(() => {
    const end = new Date(`${weekStartDate}T12:00:00`);
    end.setDate(end.getDate() + 6);
    return toLocalDateStr(end);
  }, [weekStartDate]);
  const requestsQuery = useQuery<LateCareRequest[]>({
    queryKey: ['late-care-requests', weekStartDate, weekEndDate],
    queryFn: () => lateCareApi.getPendingRequests(weekStartDate, weekEndDate),
    enabled: showRequests,
  });

  useEffect(() => {
    const assignments = scheduleQuery.data?.days ?? [];
    setSelectedTeachers(Object.fromEntries(assignments.map((day) => [day.dayOfWeek, day.teacherId])));
  }, [scheduleQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () => lateCareApi.saveWeek(
      weekStartDate,
      WEEKDAYS.map(({ value }) => ({
        dayOfWeek: value,
        teacherId: selectedTeachers[value] || null,
      })),
    ),
    onSuccess: async () => {
      setMessage({ type: 'success', text: 'Đã lưu lịch phân công và gửi thông báo tới giáo viên mới được phân công.' });
      await queryClient.invalidateQueries({ queryKey: ['late-care-week', weekStartDate] });
    },
    onError: (error: any) => setMessage({
      type: 'error',
      text: error?.response?.data?.message || error?.message || 'Không thể lưu lịch phân công.',
    }),
  });
  const reviewMutation = useMutation({
    mutationFn: (input: { requestId: number; decision: 'APPROVED' | 'REJECTED'; reviewNote?: string }) =>
      lateCareApi.reviewRequest(input.requestId, input.decision, input.reviewNote),
    onSuccess: async (_result, variables) => {
      setMessage({
        type: 'success',
        text: variables.decision === 'APPROVED'
          ? 'Đã duyệt đơn và thông báo cho giáo viên.'
          : 'Đã từ chối đơn và thông báo cho giáo viên.',
      });
      setRejectingRequestId(null);
      setReviewNote('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['late-care-requests', weekStartDate] }),
        queryClient.invalidateQueries({ queryKey: ['late-care-week'] }),
      ]);
    },
    onError: (error: any) => setMessage({
      type: 'error',
      text: error?.response?.data?.message || error?.message || 'Không thể xử lý đơn đăng ký.',
    }),
  });

  const teacherOptions = useMemo(() => teachersQuery.data ?? [], [teachersQuery.data]);

  const handleWeekChange = (value: string) => {
    if (!value) return;
    setWeekStartDate(getMonday(new Date(`${value}T12:00:00`)));
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Users className="h-5 w-5 text-emerald-700" />
              Phân công giáo viên trông muộn theo tuần
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Chọn giáo viên trực cho từng thứ. Khi đổi phân công, hệ thống gửi thông báo tới tài khoản giáo viên.
            </p>
          </div>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Tuần bắt đầu
            <span className="relative">
              <input
                type="date"
                value={weekStartDate}
                onChange={(event) => handleWeekChange(event.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 pr-9 text-sm"
              />
              <CalendarDays className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            </span>
          </label>
        </div>

        {message && (
          <div className={`mt-4 rounded-xl p-3 text-sm ${message.type === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
            {message.text}
          </div>
        )}
        {teachersQuery.isError && (
          <div role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
            Không tải được danh sách giáo viên.
          </div>
        )}
        {scheduleQuery.isError && (
          <div role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
            Không tải được lịch tuần đã lưu.
          </div>
        )}

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {WEEKDAYS.map((day) => (
            <label key={day.value} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
              <span className="min-w-24 text-sm font-bold text-slate-800">{day.label}</span>
              <select
                value={selectedTeachers[day.value] ?? ''}
                onChange={(event) => {
                  setMessage(null);
                  setSelectedTeachers((current) => ({ ...current, [day.value]: event.target.value }));
                }}
                disabled={teachersQuery.isLoading || scheduleQuery.isLoading || teachersQuery.isError}
                className="min-h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Chưa phân công</option>
                {teacherOptions.map((teacher) => (
                  <option key={teacher.teacherId} value={teacher.teacherId}>
                    {teacher.teacherName}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setMessage(null);
              saveMutation.mutate();
            }}
            disabled={saveMutation.isPending || scheduleQuery.isLoading || teachersQuery.isLoading || teachersQuery.isError}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saveMutation.isPending ? 'Đang lưu...' : 'Lưu phân công tuần'}
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <ClipboardList className="h-5 w-5 text-emerald-700" />
              Đơn đăng ký trông muộn
            </h2>
            <p className="mt-1 text-sm text-slate-600">Xem và xử lý đơn trong tuần đang chọn.</p>
          </div>
          <button
            type="button"
            onClick={() => setShowRequests((open) => !open)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-emerald-700 px-4 text-sm font-bold text-emerald-800 hover:bg-emerald-50"
          >
            <ClipboardList className="h-4 w-4" />
            {showRequests ? 'Ẩn đơn đăng ký' : 'Xem đơn đăng ký'}
          </button>
        </div>

        {showRequests && (
          <div className="mt-4 space-y-3">
            {requestsQuery.isLoading && <p className="text-sm text-slate-500">Đang tải đơn đăng ký...</p>}
            {requestsQuery.isError && (
              <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
                Không tải được đơn đăng ký đón muộn.
              </p>
            )}
            {!requestsQuery.isLoading && !requestsQuery.isError && (requestsQuery.data?.length ?? 0) === 0 && (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                Không có đơn nào đang chờ duyệt trong tuần này.
              </p>
            )}
            {requestsQuery.data?.map((request) => (
              <article key={request.requestId} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="font-bold text-slate-900">
                      {request.studentName
                        ? `Đăng ký trông muộn cho ${request.studentName}`
                        : `Xin trực trông muộn: ${request.teacherName}`}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {request.studentName && `${request.className || 'Chưa xếp lớp'} · `}
                      {request.requestDate}
                      {request.studentName && ` · GV đăng ký: ${request.teacherName}`}
                    </p>
                    {request.note && <p className="mt-2 text-sm text-slate-700">Ghi chú: {request.note}</p>}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      disabled={reviewMutation.isPending}
                      onClick={() => reviewMutation.mutate({ requestId: request.requestId, decision: 'APPROVED' })}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-700 px-3 text-sm font-bold text-white disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" /> Duyệt
                    </button>
                    <button
                      type="button"
                      disabled={reviewMutation.isPending}
                      onClick={() => {
                        setRejectingRequestId(request.requestId);
                        setReviewNote('');
                      }}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-rose-300 px-3 text-sm font-bold text-rose-700 disabled:opacity-50"
                    >
                      <X className="h-4 w-4" /> Từ chối
                    </button>
                  </div>
                </div>
                {rejectingRequestId === request.requestId && (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      value={reviewNote}
                      onChange={(event) => setReviewNote(event.target.value)}
                      placeholder="Nhập lý do từ chối"
                      className="min-h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm"
                      maxLength={500}
                    />
                    <button
                      type="button"
                      disabled={!reviewNote.trim() || reviewMutation.isPending}
                      onClick={() => reviewMutation.mutate({
                        requestId: request.requestId,
                        decision: 'REJECTED',
                        reviewNote: reviewNote.trim(),
                      })}
                      className="min-h-10 rounded-lg bg-rose-700 px-4 text-sm font-bold text-white disabled:opacity-50"
                    >
                      Xác nhận từ chối
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectingRequestId(null)}
                      className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700"
                    >
                      Hủy
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default LateCareAssignmentTab;
