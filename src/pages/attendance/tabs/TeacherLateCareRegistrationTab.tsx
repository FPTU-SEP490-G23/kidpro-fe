import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, CheckCircle2, ClipboardCheck, Send, X } from 'lucide-react';
import { lateCareApi, LateCareRequest } from '../../../api/lateCareApi';

const toLocalDateStr = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const TeacherLateCareRegistrationTab: React.FC = () => {
  const queryClient = useQueryClient();
  const today = toLocalDateStr(new Date());
  const [requestDate, setRequestDate] = useState(today);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const myRequestsQuery = useQuery<LateCareRequest[]>({
    queryKey: ['my-late-care-requests'],
    queryFn: () => lateCareApi.getMyTeacherRequests(),
  });
  const dutyRequests = (myRequestsQuery.data ?? []).filter((request) => request.requestType === 'TEACHER_DUTY');

  const submitMutation = useMutation({
    mutationFn: () => lateCareApi.submitTeacherDutyRequest(requestDate, note.trim() || undefined),
    onSuccess: async () => {
      setMessage({ type: 'success', text: 'Đã gửi đơn xin trực trông muộn cho Giáo vụ.' });
      setNote('');
      await queryClient.invalidateQueries({ queryKey: ['my-late-care-requests'] });
    },
    onError: (error: any) => setMessage({
      type: 'error',
      text: error?.response?.data?.message || error?.message || 'Không thể gửi đơn xin trực trông muộn.',
    }),
  });

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <ClipboardCheck className="h-5 w-5 text-emerald-700" />
            Đăng ký bản thân trực trông muộn
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Chọn ngày bạn có thể phụ trách trông muộn. Đơn sẽ được gửi đến Giáo vụ để duyệt.
          </p>
        </div>

        {message && (
          <div className={`mt-4 flex items-center gap-2 rounded-xl p-3 text-sm ${
            message.type === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
          }`}>
            {message.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <X className="h-4 w-4" />}
            {message.text}
          </div>
        )}

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="flex flex-col text-sm font-bold text-slate-700">
            Ngày xin trực
            <span className="relative mt-2">
              <input
                type="date"
                min={today}
                value={requestDate}
                onChange={(event) => {
                  setMessage(null);
                  setRequestDate(event.target.value);
                }}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 pr-10 text-sm"
              />
              <CalendarDays className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
            </span>
          </label>

          <label className="block text-sm font-bold text-slate-700">
            Ghi chú (không bắt buộc)
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={2}
              maxLength={300}
              placeholder="Thông tin thêm về ca trực"
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setMessage(null);
              submitMutation.mutate();
            }}
            disabled={submitMutation.isPending || !requestDate}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitMutation.isPending ? 'Đang gửi...' : 'Gửi đơn xin trực'}
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <CalendarDays className="h-5 w-5 text-emerald-700" />
          Đơn đã gửi
        </h3>
        {myRequestsQuery.isLoading && <p className="mt-3 text-sm text-slate-500">Đang tải đơn...</p>}
        {myRequestsQuery.isError && (
          <p role="alert" className="mt-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
            Không tải được danh sách đơn đã gửi.
          </p>
        )}
        {!myRequestsQuery.isLoading && !myRequestsQuery.isError && dutyRequests.length === 0 && (
          <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Chưa có đơn xin trực trông muộn.</p>
        )}
        <div className="mt-3 space-y-2">
          {dutyRequests.map((request) => (
            <article key={request.requestId} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Xin trực trông muộn
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Ngày: {request.requestDate}{request.note ? ` · ${request.note}` : ''}
                </p>
                {request.reviewNote && <p className="mt-1 text-xs text-rose-700">Lý do: {request.reviewNote}</p>}
              </div>
              <span className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${
                request.status === 'APPROVED'
                  ? 'bg-emerald-100 text-emerald-800'
                  : request.status === 'REJECTED'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-amber-100 text-amber-800'
              }`}>
                {request.status === 'APPROVED' ? 'Đã duyệt' : request.status === 'REJECTED' ? 'Từ chối' : 'Chờ duyệt'}
              </span>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};

export default TeacherLateCareRegistrationTab;
