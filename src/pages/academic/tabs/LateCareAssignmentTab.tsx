import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Save, Users } from 'lucide-react';
import { lateCareApi, LateCareTeacherOption, LateCareWeekSchedule } from '../../../api/lateCareApi';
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

  const teachersQuery = useQuery<LateCareTeacherOption[]>({
    queryKey: ['late-care-teachers'],
    queryFn: lateCareApi.getTeachers,
  });
  const scheduleQuery = useQuery<LateCareWeekSchedule>({
    queryKey: ['late-care-week', weekStartDate],
    queryFn: () => lateCareApi.getWeek(weekStartDate),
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
    </div>
  );
};

export default LateCareAssignmentTab;
