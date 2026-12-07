import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock, Coffee, RefreshCw } from 'lucide-react';
import { kitchenApi } from '../../../api/kitchenApi';
import { BreakfastHeadcountSnapshot } from '../../../types/kitchen.types';
import { toLocalDateStr } from '../../../utils/dateUtils';

export const BreakfastSnapshotPanel: React.FC = () => {
  const date = toLocalDateStr();
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery<BreakfastHeadcountSnapshot>({
    queryKey: ['breakfast-snapshot', date],
    queryFn: async () => {
      const response: any = await kitchenApi.getBreakfastSnapshot(date);
      return response?.data ?? response;
    },
    refetchInterval: 60000,
  });

  return (
    <section className="space-y-4 rounded-3xl border border-sky-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <Coffee className="h-5 w-5 text-sky-700" />
            Snapshot suất ăn sáng
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Tự lưu lúc 07:00 từ đăng ký ăn sáng, trừ các đơn xin nghỉ gửi trước 07:00. Bếp chỉ xem, không thể chỉnh sửa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {isError && (
        <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
          Không tải được snapshot bữa sáng: {error instanceof Error ? error.message : 'Lỗi không xác định.'}
        </p>
      )}

      {!isError && !isLoading && data && !data.snapshotAvailable && (
        <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          Snapshot chưa được tạo. Hệ thống sẽ tự tính và lưu vào 07:00 hằng ngày.
        </div>
      )}

      {data?.snapshotAvailable && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-sky-50 p-4">
              <p className="text-xs font-semibold uppercase text-sky-800">Đã đăng ký</p>
              <p className="mt-1 text-2xl font-extrabold text-sky-950">{data.totalRegistered}</p>
            </div>
            <div className="rounded-2xl bg-amber-50 p-4">
              <p className="text-xs font-semibold uppercase text-amber-800">Nghỉ trước 07:00</p>
              <p className="mt-1 text-2xl font-extrabold text-amber-950">{data.totalLeaveBefore0700}</p>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-4">
              <p className="text-xs font-semibold uppercase text-emerald-800">Suất cần chuẩn bị</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-950">{data.totalMealsToPrepare}</p>
            </div>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Lớp</th>
                  <th className="px-4 py-3 text-right">Đăng ký</th>
                  <th className="px-4 py-3 text-right">Nghỉ trước 07:00</th>
                  <th className="px-4 py-3 text-right">Suất sáng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.classBreakdowns.map((row) => (
                  <tr key={row.classId}>
                    <td className="px-4 py-3 font-semibold text-slate-800">{row.className}</td>
                    <td className="px-4 py-3 text-right">{row.registeredCount}</td>
                    <td className="px-4 py-3 text-right">{row.leaveBefore0700Count}</td>
                    <td className="px-4 py-3 text-right font-bold">{row.mealCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" />
            {data.savedAt ? `Đã lưu lúc ${new Date(data.savedAt).toLocaleString('vi-VN')}` : 'Đã lưu tự động lúc 07:00'}
          </p>
        </>
      )}
    </section>
  );
};

export default BreakfastSnapshotPanel;
