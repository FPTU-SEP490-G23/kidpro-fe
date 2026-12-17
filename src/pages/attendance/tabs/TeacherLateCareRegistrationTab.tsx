import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, CheckCircle2, ClipboardCheck, Send, Users, X } from 'lucide-react';
import { attendanceApi } from '../../../api/attendanceApi';
import { lateCareApi, LateCareRequest } from '../../../api/lateCareApi';

const toLocalDateStr = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

interface TeacherClass {
  id?: string;
  classId?: string;
  name?: string;
  className?: string;
}

interface RegistrationStudent {
  id?: string;
  studentId?: string;
  fullName?: string;
  studentName?: string;
  studentCode?: string;
  status?: string;
}

export const TeacherLateCareRegistrationTab: React.FC = () => {
  const queryClient = useQueryClient();
  const [classes, setClasses] = useState<TeacherClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [students, setStudents] = useState<RegistrationStudent[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [dateMode, setDateMode] = useState<'ONE' | 'MULTIPLE'>('ONE');
  const [singleDate, setSingleDate] = useState(toLocalDateStr(new Date()));
  const [multiDates, setMultiDates] = useState<string[]>([toLocalDateStr(new Date())]);
  const [newDate, setNewDate] = useState('');
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    attendanceApi.getTeacherMyClasses().then((list: any[]) => {
      const mapped = (list || []).map((item: any) => ({
        id: item.classId || item.id,
        classId: item.classId || item.id,
        name: item.className || item.name,
        className: item.className || item.name,
      }));
      setClasses(mapped);
      if (mapped.length > 0) setSelectedClassId(mapped[0].classId || mapped[0].id || '');
    });
  }, []);

  useEffect(() => {
    if (!selectedClassId) {
      setStudents([]);
      setSelectedStudentIds([]);
      return;
    }
    attendanceApi.getClassStudents(selectedClassId).then((list: any[]) => {
      setStudents(list || []);
      setSelectedStudentIds([]);
    });
  }, [selectedClassId]);

  const myRequestsQuery = useQuery<LateCareRequest[]>({
    queryKey: ['my-late-care-requests'],
    queryFn: () => lateCareApi.getMyTeacherRequests(),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      lateCareApi.submitTeacherRequests(
        selectedStudentIds,
        dateMode === 'ONE' ? [singleDate] : multiDates,
        note.trim() || undefined,
      ),
    onSuccess: async (created) => {
      setMessage({
        type: 'success',
        text: `Đã gửi ${created.length} đơn trông muộn cho Giáo vụ.`
      });
      setSelectedStudentIds([]);
      setNote('');
      await queryClient.invalidateQueries({ queryKey: ['my-late-care-requests'] });
    },
    onError: (error: any) => setMessage({
      type: 'error',
      text: error?.response?.data?.message || error?.message || 'Không thể gửi đơn trông muộn.',
    }),
  });

  const selectedClassName = classes.find((item) =>
    (item.classId || item.id) === selectedClassId
  )?.className || '';

  const dates = useMemo(
    () => dateMode === 'ONE' ? (singleDate ? [singleDate] : []) : multiDates,
    [dateMode, singleDate, multiDates],
  );

  const toggleStudent = (studentId: string) => {
    setMessage(null);
    setSelectedStudentIds((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId],
    );
  };

  const addDate = () => {
    if (!newDate || multiDates.includes(newDate)) return;
    setMultiDates((current) => [...current, newDate].sort());
    setNewDate('');
  };

  const removeDate = (date: string) => {
    setMultiDates((current) => current.filter((item) => item !== date));
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <ClipboardCheck className="h-5 w-5 text-emerald-700" />
            Tạo đơn đăng ký trông muộn
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Chọn học sinh và ngày cụ thể. Đơn sẽ được gửi đến Giáo vụ để duyệt.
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
          <label className="text-sm font-bold text-slate-700">
            Lớp phụ trách
            <select
              value={selectedClassId}
              onChange={(event) => setSelectedClassId(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              {classes.map((item) => (
                <option key={item.classId || item.id} value={item.classId || item.id}>
                  {item.className || item.name}
                </option>
              ))}
            </select>
          </label>

          <div className="text-sm font-bold text-slate-700">
            Loại đăng ký
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDateMode('ONE')}
                className={`min-h-11 rounded-xl border px-3 text-sm ${
                  dateMode === 'ONE'
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 text-slate-600'
                }`}
              >
                Một ngày
              </button>
              <button
                type="button"
                onClick={() => setDateMode('MULTIPLE')}
                className={`min-h-11 rounded-xl border px-3 text-sm ${
                  dateMode === 'MULTIPLE'
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 text-slate-600'
                }`}
              >
                Nhiều ngày cụ thể
              </button>
            </div>
          </div>
        </div>

        {dateMode === 'ONE' ? (
          <label className="mt-4 flex flex-col text-sm font-bold text-slate-700">
            Ngày trông muộn
            <input
              type="date"
              value={singleDate}
              onChange={(event) => setSingleDate(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm md:w-64"
            />
          </label>
        ) : (
          <div className="mt-4">
            <span className="text-sm font-bold text-slate-700">Các ngày trông muộn</span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={newDate}
                onChange={(event) => setNewDate(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
              />
              <button
                type="button"
                onClick={addDate}
                disabled={!newDate}
                className="min-h-11 rounded-xl bg-slate-800 px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                Thêm ngày
              </button>
              {multiDates.map((date) => (
                <span key={date} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-50 px-3 text-sm font-semibold text-emerald-800">
                  {date}
                  <button type="button" onClick={() => removeDate(date)} title="Xóa ngày">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-bold text-slate-700">
              <Users className="h-4 w-4" />
              Học sinh cần trông muộn
            </span>
            <span className="text-xs text-slate-500">Đã chọn: {selectedStudentIds.length}</span>
          </div>
          <div className="grid max-h-72 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-3 md:grid-cols-2">
            {students.map((student) => {
              const id = student.studentId || student.id || '';
              return (
                <label key={id} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-100 p-3 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={selectedStudentIds.includes(id)}
                    onChange={() => toggleStudent(id)}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  <span>
                    <span className="block text-sm font-bold text-slate-900">{student.fullName || student.studentName}</span>
                    <span className="block text-xs text-slate-500">{student.studentCode || 'Chưa có mã'}</span>
                  </span>
                </label>
              );
            })}
            {students.length === 0 && (
              <p className="col-span-full p-4 text-center text-sm text-slate-500">Lớp chưa có học sinh.</p>
            )}
          </div>
        </div>

        <label className="mt-4 block text-sm font-bold text-slate-700">
          Ghi chú gửi Giáo vụ
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            placeholder="Ví dụ: Trông muộn từ 17:30 đến 19:00..."
            className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </label>

        <div className="mt-5 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => submitMutation.mutate()}
            disabled={
              submitMutation.isPending
              || selectedStudentIds.length === 0
              || dates.length === 0
            }
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitMutation.isPending ? 'Đang gửi...' : `Gửi ${selectedStudentIds.length} học sinh cho Giáo vụ`}
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <CalendarDays className="h-5 w-5 text-emerald-700" />
          Đơn đã gửi
        </h3>
        {myRequestsQuery.isLoading && <p className="mt-3 text-sm text-slate-500">Đang tải đơn...</p>}
        {!myRequestsQuery.isLoading && (myRequestsQuery.data?.length ?? 0) === 0 && (
          <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Chưa có đơn đăng ký trông muộn.</p>
        )}
        <div className="mt-3 space-y-2">
          {myRequestsQuery.data?.map((request) => (
            <article key={request.requestId} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900">{request.studentName} - {request.className || selectedClassName}</p>
                <p className="mt-1 text-xs text-slate-500">Ngày: {request.requestDate}</p>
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
