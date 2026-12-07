import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Clock3, Users } from 'lucide-react';
import { lateCareApi } from '../../../api/lateCareApi';
import { formatCurrency } from '../../../utils/formatters';

interface CompensationDay {
  date: string;
  teacherId?: string | null;
  teacherName?: string | null;
  lateStudentCount: number;
  compensation: number;
  students: { studentId: string; studentName: string; className?: string | null; feeAmount: number }[];
}

interface CompensationReport {
  month: string;
  totalCompensation: number;
  totalLatePickups: number;
  days: CompensationDay[];
}

const localMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export const LateCareCompensationTab: React.FC = () => {
  const [month, setMonth] = useState(localMonth);
  const { data, isLoading, isError, error } = useQuery<CompensationReport>({
    queryKey: ['late-care-compensation', month],
    queryFn: () => lateCareApi.getMonthlyCompensation(month) as Promise<CompensationReport>,
  });

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Tính tiền công trông muộn</h2>
            <p className="mt-1 text-sm text-slate-600">
              Tổng hợp phí đón muộn theo từng ngày và giáo viên được phân công trong tháng.
            </p>
          </div>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Tháng tính công
            <span className="relative">
              <input
                type="month"
                value={month}
                max={localMonth()}
                onChange={(event) => setMonth(event.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 pr-9 text-sm"
              />
              <CalendarDays className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            </span>
          </label>
        </div>

        {isError && (
          <div role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
            Không tính được tiền công: {error instanceof Error ? error.message : 'Lỗi không xác định.'}
          </div>
        )}

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-indigo-50 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase text-indigo-800"><Clock3 className="h-4 w-4" /> Tổng công</p>
            <p className="mt-1 text-2xl font-extrabold text-indigo-950">
              {isLoading ? '...' : formatCurrency(data?.totalCompensation ?? 0)}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase text-amber-800"><Users className="h-4 w-4" /> Lượt trẻ đón muộn</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-950">{isLoading ? '...' : data?.totalLatePickups ?? 0}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-4">
            <p className="text-xs font-semibold uppercase text-emerald-800">Số ngày có phát sinh</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-950">{isLoading ? '...' : data?.days.length ?? 0}</p>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Ngày</th>
                <th className="px-4 py-3">Giáo viên trông muộn</th>
                <th className="px-4 py-3 text-right">Số trẻ</th>
                <th className="px-4 py-3 text-right">Tiền công</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.days ?? []).map((day) => (
                <React.Fragment key={day.date}>
                  <tr>
                    <td className="px-4 py-3 font-semibold">{day.date}</td>
                    <td className="px-4 py-3">{day.teacherName || 'Chưa có phân công'}</td>
                    <td className="px-4 py-3 text-right">{day.lateStudentCount}</td>
                    <td className="px-4 py-3 text-right font-bold">{formatCurrency(day.compensation)}</td>
                  </tr>
                  <tr className="bg-slate-50/70">
                    <td colSpan={4} className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {day.students.map((student) => (
                          <span key={student.studentId} className="rounded-full bg-white px-3 py-1 text-xs text-slate-700 ring-1 ring-slate-200">
                            {student.studentName}{student.className ? ` · ${student.className}` : ''}: {formatCurrency(student.feeAmount)}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                </React.Fragment>
              ))}
              {!isLoading && !isError && (data?.days.length ?? 0) === 0 && (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">Không có phát sinh đón muộn trong tháng này.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default LateCareCompensationTab;
