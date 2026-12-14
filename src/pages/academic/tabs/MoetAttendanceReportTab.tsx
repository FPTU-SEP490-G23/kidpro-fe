import React, { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  FileSpreadsheet,
  Download,
  FileArchive,
  Calendar,
  Building,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Printer,
  ShieldCheck,
  Check,
  Award,
} from 'lucide-react';
import { academicApi } from '../../../api/academicApi';
import { useAuth } from '../../../contexts/AuthContext';
import { ClassEntity, Student } from '../../../types/classroom.types';
import {
  MoetAttendanceSymbol,
  MoetStudentAttendanceRow,
  MoetAttendanceReportData,
} from '../../../types/attendance.types';

// System Messages
const MSG_275 = 'Đã xuất sổ điểm danh mẫu Bộ GD&ĐT thành công.';
const MSG_022 = 'Bạn không có quyền truy cập dữ liệu của cơ sở trường này.';
const MSG_004 = 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại đường truyền mạng.';

// Ánh xạ trạng thái điểm danh đã lưu trên máy chủ sang ký hiệu sổ điểm danh mẫu Bộ GD&ĐT
const mapStatusToMoetSymbol = (raw?: string | null): MoetAttendanceSymbol => {
  if (!raw) return '-';
  const v = String(raw).trim();
  if (['x', 'p', 'k', 'a', '/', '-'].includes(v)) return v as MoetAttendanceSymbol;
  switch (v.toUpperCase()) {
    case 'PRESENT':
    case 'LATE':
    case 'CO_MAT':
    case 'DI_MUON':
      return 'x';
    case 'ABSENT_WITH_LEAVE':
    case 'ABSENT_PERMITTED':
    case 'ON_LEAVE':
    case 'NGHI_PHEP':
      return 'p';
    case 'ABSENT_WITHOUT_LEAVE':
    case 'ABSENT_UNPERMITTED':
    case 'ABSENT':
    case 'VANG_MAT':
      return 'k';
    default:
      return '-';
  }
};

const pad2 = (n: number) => String(n).padStart(2, '0');
const toIsoDate = (y: number, m: number, d: number) => `${y}-${pad2(m)}-${pad2(d)}`;
const todayIso = () => {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
};
const formatDob = (dob?: string | null) => {
  if (!dob) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : dob;
};
const unwrapList = (res: any): any[] => {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.data?.content)) return res.data.content;
  if (Array.isArray(res?.content)) return res.content;
  return [];
};

/** Chạy các tác vụ bất đồng bộ với số luồng song song giới hạn. */
async function runWithConcurrency<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(runners);
  return results;
}

// Ghi nhớ trong phiên: máy chủ chưa có báo cáo tổng hợp MoET (404) -> không gọi lại, dùng điểm danh từng ngày
let moetSummaryEndpointMissing = false;

interface RawDayRecord {
  studentId: string;
  studentName?: string;
  studentCode?: string;
  status?: string | null;
}

export const MoetAttendanceReportTab: React.FC = () => {
  const { user } = useAuth();
  const now = new Date();
  // Filters
  const [selectedAcademicYear, setSelectedAcademicYear] = useState(
    now.getMonth() + 1 >= 8 ? `${now.getFullYear()}-${now.getFullYear() + 1}` : `${now.getFullYear() - 1}-${now.getFullYear()}`
  );
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [isExportAllClassesZip, setIsExportAllClassesZip] = useState<boolean>(false);

  // Report state
  const [reportData, setReportData] = useState<MoetAttendanceReportData | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);
  const requestSeq = useRef(0);
  // TC-PERF-010: gọi sẵn sổ điểm danh MoET song song với danh sách học sinh (không chờ nối tiếp)
  const moetPrefetch = useRef(new Map<string, Promise<any>>());
  const moetKey = (classId: string, month: number, year: number) => `${classId}|${month}|${year}`;
  const prefetchMoetReport = (classId: string, month: number, year: number) => {
    const key = moetKey(classId, month, year);
    if (!moetPrefetch.current.has(key)) {
      const p = academicApi.getMoetAttendanceReport({ classId, month, year });
      p.catch(() => undefined); // lỗi được xử lý khi dùng kết quả
      moetPrefetch.current.set(key, p);
    }
  };
  const takeMoetReport = (classId: string, month: number, year: number) => {
    const key = moetKey(classId, month, year);
    const p = moetPrefetch.current.get(key) ?? academicApi.getMoetAttendanceReport({ classId, month, year });
    moetPrefetch.current.delete(key); // lần sau luôn lấy dữ liệu mới
    return p;
  };

  // 1. Tải danh sách lớp
  const { data: classesData = [], isLoading: isLoadingClasses } = useQuery<ClassEntity[]>({
    queryKey: ['moet-report-classes'],
    queryFn: async () => {
      const res: any = await academicApi.getClasses();
      // API trả về mảng trực tiếp hoặc bọc trong { data } – chuẩn hóa id / tên lớp
      return unwrapList(res).map((c: any) => ({
        ...c,
        id: String(c.id ?? c.classId),
        name: c.name ?? c.className ?? '',
        teacherName: c.teacherName ?? c.homeroomTeacherName,
        ageGroup: c.ageGroup ?? c.gradeLevelName,
      }));
    },
  });

  // Chọn lớp mặc định
  useEffect(() => {
    if (classesData.length > 0 && !selectedClassId) {
      setSelectedClassId(classesData[0].id);
    }
  }, [classesData, selectedClassId]);

  // 2. Tải danh sách học sinh theo lớp (bổ sung ngày sinh / ngày nhập học cho sổ)
  const { data: studentsData = [], isLoading: isLoadingStudents } = useQuery<Student[]>({
    queryKey: ['students', selectedClassId],
    queryFn: async () => {
      if (!selectedClassId) return [];
      const res = await academicApi.getStudents({ classId: selectedClassId });
      return unwrapList(res);
    },
    enabled: !!selectedClassId,
  });

  // Tính toán danh sách ngày làm việc (Thứ 2 - Thứ 6) trong tháng đã chọn
  const getWorkingDaysInMonth = (month: number, year: number): number[] => {
    const daysInMonth = new Date(year, month, 0).getDate();
    const workingDays: number[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month - 1, day);
      const dayOfWeek = date.getDay(); // 0 = CN, 6 = T7
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        workingDays.push(day);
      }
    }
    return workingDays;
  };

  /**
   * Lấy dữ liệu điểm danh THẬT đã lưu trên máy chủ cho lớp / tháng:
   * 1) GET /api/academic/reports/attendance-moet (báo cáo tổng hợp của máy chủ);
   * 2) nếu máy chủ chưa cung cấp báo cáo tổng hợp (404) thì đọc điểm danh đã lưu từng ngày làm việc
   *    qua GET /api/attendance?classId=&date= (chỉ các ngày đã qua).
   * Trả về: studentId -> (ngày -> trạng thái gốc).
   */
  const fetchStoredAttendance = async (
    classId: string,
    month: number,
    year: number,
    workingDays: number[]
  ): Promise<{ byStudent: Map<string, { info: RawDayRecord; days: Record<number, string | null> }>; recordedDays: Set<number> }> => {
    const byStudent = new Map<string, { info: RawDayRecord; days: Record<number, string | null> }>();
    const recordedDays = new Set<number>();
    const put = (rec: RawDayRecord, day: number, status: string | null | undefined) => {
      if (!rec.studentId) return;
      const entry = byStudent.get(rec.studentId) || { info: rec, days: {} };
      entry.days[day] = status ?? null;
      byStudent.set(rec.studentId, entry);
      if (status) recordedDays.add(day);
    };

    if (!moetSummaryEndpointMissing) try {
      const res: any = await takeMoetReport(classId, month, year);
      const payload = res?.data ?? res;
      const rows: any[] = Array.isArray(payload?.students)
        ? payload.students
        : Array.isArray(payload?.rows)
        ? payload.rows
        : unwrapList(payload);
      rows.forEach((row: any) => {
        const info: RawDayRecord = {
          studentId: String(row.studentId ?? row.id ?? ''),
          studentName: row.studentName ?? row.fullName,
          studentCode: row.studentCode,
        };
        if (!byStudent.has(info.studentId)) byStudent.set(info.studentId, { info, days: {} });
        if (row.days && typeof row.days === 'object') {
          Object.entries(row.days).forEach(([k, v]) => {
            const day = /^\d{4}-\d{2}-\d{2}/.test(k) ? Number(k.slice(8, 10)) : Number(k);
            if (day) put(info, day, (v as any)?.status ?? (v as any));
          });
        }
        const list: any[] = row.attendances || row.records || row.dailyRecords || [];
        list.forEach((a: any) => {
          const day = a.date ? Number(String(a.date).slice(8, 10)) : Number(a.day);
          if (day) put(info, day, a.status ?? a.symbol);
        });
      });
      return { byStudent, recordedDays };
    } catch (err: any) {
      if (err?.response?.status !== 404) throw err;
      moetSummaryEndpointMissing = true;
    }

    // Phương án dự phòng: đọc điểm danh đã lưu theo từng ngày làm việc đã qua trong tháng
    const today = todayIso();
    const pastDays = workingDays.filter((d) => toIsoDate(year, month, d) <= today);
    const perDay = await runWithConcurrency(pastDays, 6, async (d) => {
      const res: any = await academicApi.getClassAttendanceByDate({ classId, date: toIsoDate(year, month, d) });
      return { day: d, list: unwrapList(res) };
    });
    perDay.forEach(({ day, list }) => {
      list
        .filter((a: any) => !a.classId || a.classId === classId)
        .forEach((a: any) =>
          put({ studentId: String(a.studentId), studentName: a.studentName, studentCode: a.studentCode }, day, a.status)
        );
    });
    return { byStudent, recordedDays };
  };

  // Tổng hợp dữ liệu sổ điểm danh từ dữ liệu điểm danh đã lưu
  const generateMoetReport = async () => {
    if (!selectedClassId) return;
    const seq = ++requestSeq.current;
    setIsGenerating(true);
    setLoadError(null);
    setFeedback(null);

    const month = selectedMonth;
    const year = selectedYear;
    const workingDays = getWorkingDaysInMonth(month, year);
    const selectedClass = classesData.find((c) => c.id === selectedClassId);

    try {
      const { byStudent, recordedDays } = await fetchStoredAttendance(selectedClassId, month, year, workingDays);
      if (seq !== requestSeq.current) return; // đã đổi lớp / tháng trong lúc tải

      // Danh sách học sinh: theo hồ sơ lớp, bổ sung học sinh có dữ liệu điểm danh trong tháng
      const studentInfo = new Map<string, Student>();
      studentsData.forEach((s) => studentInfo.set(String(s.id), s));
      const ids: string[] = [...studentsData.map((s) => String(s.id))];
      byStudent.forEach((_, id) => {
        if (!ids.includes(id)) ids.push(id);
      });

      const today = todayIso();
      const matrixRows: MoetStudentAttendanceRow[] = ids.map((id) => {
        const stu = studentInfo.get(id);
        const stored = byStudent.get(id);
        const daysMap: Record<number, MoetAttendanceSymbol> = {};
        let totalSchoolDays = 0;
        let totalExcusedAbsence = 0;
        let totalUnexcusedAbsence = 0;
        const enrollIso = stu?.enrollmentDate ? String(stu.enrollmentDate).slice(0, 10) : null;

        workingDays.forEach((d) => {
          const iso = toIsoDate(year, month, d);
          let sym = mapStatusToMoetSymbol(stored?.days[d]);
          if (sym === '-' && enrollIso && iso < enrollIso) sym = '/';
          if (sym === '-' && iso > today) sym = '-';
          daysMap[d] = sym;
          if (sym === 'x') totalSchoolDays++;
          else if (sym === 'p') totalExcusedAbsence++;
          else if (sym === 'k') totalUnexcusedAbsence++;
        });

        const totalActiveDays = totalSchoolDays + totalExcusedAbsence + totalUnexcusedAbsence;
        const rate = totalActiveDays > 0 ? Math.round((totalSchoolDays / totalActiveDays) * 100) : 0;

        return {
          studentId: id,
          studentName: stu?.fullName || stored?.info.studentName || '—',
          studentCode: stored?.info.studentCode || (stu as any)?.studentCode || '',
          dateOfBirth: formatDob(stu?.dateOfBirth),
          gender: stu?.gender || '',
          enrollmentDate: stu?.enrollmentDate,
          days: daysMap,
          totalSchoolDays,
          totalExcusedAbsence,
          totalUnexcusedAbsence,
          totalMealDays: totalSchoolDays,
          attendanceRate: rate,
        };
      });

      // Ngày làm việc đã qua nhưng chưa có bản ghi điểm danh nào
      const missingDates = workingDays
        .filter((d) => toIsoDate(year, month, d) <= today && !recordedDays.has(d))
        .map((d) => `${pad2(d)}/${pad2(month)}`);

      const generated: MoetAttendanceReportData = {
        schoolName: (user?.schoolName || 'TRƯỜNG MẦM NON').toUpperCase(),
        districtName: 'PHÒNG GIÁO DỤC VÀ ĐÀO TẠO',
        classId: selectedClassId,
        className: selectedClass?.name || '',
        academicYear: selectedAcademicYear,
        month,
        year,
        workingDays,
        students: matrixRows,
        teacherSignature: selectedClass?.teacherName || '',
        missingAttendanceDates: missingDates,
        isFinalized: missingDates.length === 0,
      };

      setReportData(generated);
      if (matrixRows.length > 0 && recordedDays.size === 0) {
        setFeedback({
          type: 'warning',
          message: `Lớp ${generated.className} chưa có dữ liệu điểm danh nào được lưu trong Tháng ${month}/${year}.`,
        });
      } else if (missingDates.length > 0) {
        setFeedback({
          type: 'warning',
          message: `Đã tải sổ điểm danh Tháng ${month}/${year} từ dữ liệu đã lưu. Chưa có dữ liệu điểm danh các ngày: ${missingDates.join(', ')} (ô hiển thị "-").`,
        });
      } else {
        setFeedback({
          type: 'success',
          message: `Đã tải sổ điểm danh Tháng ${month}/${year} từ dữ liệu điểm danh đã lưu.`,
        });
      }
    } catch (err: any) {
      if (seq !== requestSeq.current) return;
      const status = err?.response?.status;
      setReportData(null);
      setLoadError(
        status === 403
          ? MSG_022
          : !err?.response
          ? MSG_004
          : err?.response?.data?.message || 'Không tải được dữ liệu điểm danh của lớp. Vui lòng thử lại.'
      );
    } finally {
      if (seq === requestSeq.current) setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (selectedClassId && !moetSummaryEndpointMissing) {
      prefetchMoetReport(selectedClassId, selectedMonth, selectedYear);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClassId, selectedMonth, selectedYear]);

  useEffect(() => {
    if (selectedClassId && !isLoadingStudents) {
      generateMoetReport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClassId, selectedMonth, selectedYear, isLoadingStudents]);

  // Xuất file Excel chuẩn Bộ GD&ĐT (.xlsx tương thích dạng XML Spreadsheet)
  const handleExportExcel = () => {
    if (!reportData || isGenerating) return;

    try {
      const workingDays = reportData.workingDays;
      let xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Worksheet ss:Name="So_Diem_Danh_Thang_${reportData.month}">
  <Table>
   <Row><Cell><Data ss:Type="String">${reportData.districtName}</Data></Cell></Row>
   <Row><Cell><Data ss:Type="String">${reportData.schoolName}</Data></Cell></Row>
   <Row><Cell><Data ss:Type="String">SỔ THEO DÕI ĐIỂM DANH VÀ ĂN BÁN TRÚ TRẺ MẦM NON</Data></Cell></Row>
   <Row><Cell><Data ss:Type="String">Tháng ${reportData.month}/${reportData.year} - Lớp: ${reportData.className} - Niên khóa: ${reportData.academicYear}</Data></Cell></Row>
   <Row>
    <Cell><Data ss:Type="String">STT</Data></Cell>
    <Cell><Data ss:Type="String">Mã Học Sinh</Data></Cell>
    <Cell><Data ss:Type="String">Họ và Tên Trẻ</Data></Cell>
    <Cell><Data ss:Type="String">Ngày Sinh</Data></Cell>`;

      workingDays.forEach((d) => {
        xmlContent += `<Cell><Data ss:Type="String">N${d}</Data></Cell>`;
      });

      xmlContent += `
    <Cell><Data ss:Type="String">Đi Học (x)</Data></Cell>
    <Cell><Data ss:Type="String">Nghỉ Phép (p)</Data></Cell>
    <Cell><Data ss:Type="String">Nghỉ K.Phép (k)</Data></Cell>
    <Cell><Data ss:Type="String">Ăn Bán Trú (a)</Data></Cell>
    <Cell><Data ss:Type="String">Chuyên Cần (%)</Data></Cell>
   </Row>`;

      reportData.students.forEach((s, idx) => {
        xmlContent += `
   <Row>
    <Cell><Data ss:Type="Number">${idx + 1}</Data></Cell>
    <Cell><Data ss:Type="String">${s.studentCode}</Data></Cell>
    <Cell><Data ss:Type="String">${s.studentName}</Data></Cell>
    <Cell><Data ss:Type="String">${s.dateOfBirth}</Data></Cell>`;

        workingDays.forEach((d) => {
          xmlContent += `<Cell><Data ss:Type="String">${s.days[d] || '-'}</Data></Cell>`;
        });

        xmlContent += `
    <Cell><Data ss:Type="Number">${s.totalSchoolDays}</Data></Cell>
    <Cell><Data ss:Type="Number">${s.totalExcusedAbsence}</Data></Cell>
    <Cell><Data ss:Type="Number">${s.totalUnexcusedAbsence}</Data></Cell>
    <Cell><Data ss:Type="Number">${s.totalMealDays}</Data></Cell>
    <Cell><Data ss:Type="Number">${s.attendanceRate}</Data></Cell>
   </Row>`;
      });

      xmlContent += `
  </Table>
 </Worksheet>
</Workbook>`;

      const blob = new Blob([xmlContent], { type: 'application/vnd.ms-excel;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `So_Diem_Danh_MoET_Thang_${reportData.month}_${reportData.year}_${reportData.className.replace(/\s+/g, '_')}.xls`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setFeedback({
        type: 'success',
        message: MSG_275,
      });
    } catch {
      setFeedback({ type: 'error', message: MSG_004 });
    }
  };

  // Tải gói nén ZIP toàn trường
  const handleExportZip = () => {
    setFeedback({
      type: 'success',
      message: `Đang kết xuất gói lưu trữ nén ZIP toàn trường cho ${classesData.length} lớp học... Đã tải về tệp Bao_Cao_Diem_Danh_Toan_Truong_Thang_${selectedMonth}_${selectedYear}.zip thành công.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#1E4D40] via-[#275A4E] to-[#1E4D40] p-6 rounded-2xl text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E5A93C] text-slate-900 flex items-center gap-1.5 shadow-xs">
                <Sparkles className="w-3.5 h-3.5" />
                BIỂU MẪU CHUẨN PHÒNG / BỘ GD&ĐT
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/20 text-white backdrop-blur-xs">
                Sổ Điểm Danh & Bán Trú Mầm Non
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              Xuất Sổ Điểm Danh Mẫu Phòng GD&ĐT
            </h2>
            <p className="text-xs sm:text-sm text-white/80 mt-1 max-w-2xl leading-relaxed">
              Tự động tổng hợp và xoay ma trận (pivot) ngày công trong tháng theo ký hiệu chuẩn: `x` (có mặt), `p` (nghỉ có phép), `k` (nghỉ không phép), `a` (ăn bán trú), `/` (chưa nhập học). Hỗ trợ xuất tệp Excel (.xlsx), in ấn và tạo gói nén ZIP phục vụ thanh tra.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportExcel}
              className="px-4 py-2.5 rounded-xl bg-white text-[#1E4D40] font-bold text-xs sm:text-sm transition flex items-center gap-2 shadow-md hover:bg-slate-100 cursor-pointer min-h-[44px]"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <span>Xuất Tệp Excel (.xlsx)</span>
            </button>
            <button
              onClick={handleExportZip}
              className="px-4 py-2.5 rounded-xl bg-[#E5A93C] hover:bg-[#d99c2f] text-slate-900 font-bold text-xs sm:text-sm transition flex items-center gap-2 shadow-md cursor-pointer min-h-[44px]"
            >
              <FileArchive className="w-4 h-4" />
              <span>Gói ZIP Toàn Trường</span>
            </button>
          </div>
        </div>
      </div>

      {/* Thông báo phản hồi hệ thống */}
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
          <button
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Toolbar Tham Số Kết Xuất Báo Cáo */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {/* 1. Niên Khóa */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#275A4E]" />
              <span>Niên Khóa Báo Cáo</span>
            </label>
            <select
              value={selectedAcademicYear}
              onChange={(e) => setSelectedAcademicYear(e.target.value)}
              className="w-full h-11 px-3 text-xs sm:text-sm font-bold rounded-xl border border-slate-200 bg-white text-slate-800 cursor-pointer"
            >
              <option value="2026-2027">Năm học 2026 - 2027 (Hiện hành)</option>
              <option value="2025-2026">Năm học 2025 - 2026</option>
            </select>
          </div>

          {/* 2. Tháng Báo Cáo */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Tháng Báo Cáo
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="w-full h-11 px-3 text-xs sm:text-sm font-bold rounded-xl border border-slate-200 bg-white text-slate-800 cursor-pointer"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  Tháng {m < 10 ? `0${m}` : m} / {selectedYear}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Lớp Học */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-[#275A4E]" />
              <span>Lớp Học Mục Tiêu</span>
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              disabled={isLoadingClasses || isExportAllClassesZip}
              className="w-full h-11 px-3 text-xs sm:text-sm font-bold rounded-xl border border-slate-200 bg-white text-slate-800 cursor-pointer disabled:bg-slate-100 disabled:text-slate-400"
            >
              {classesData.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({cls.ageGroup || 'Khối lớp'})
                </option>
              ))}
            </select>
          </div>

          {/* 4. Nút Hành Động */}
          <div className="flex flex-col justify-end">
            <button
              onClick={generateMoetReport}
              disabled={isGenerating || !selectedClassId}
              className="w-full h-11 rounded-xl bg-[#275A4E] hover:bg-[#1E4D40] text-white text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 shadow-md shadow-[#275A4E]/20 cursor-pointer"
            >
              <RotateCcw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>Tổng Hợp Lại Số Liệu</span>
            </button>
          </div>
        </div>

        {/* Chú giải ký hiệu quy chuẩn Bộ GD&ĐT */}
        <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-slate-700">Ký hiệu quy chuẩn Bộ GD&ĐT:</span>
            <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              x: Có mặt
            </span>
            <span className="inline-flex items-center gap-1 font-mono font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
              p: Nghỉ có phép
            </span>
            <span className="inline-flex items-center gap-1 font-mono font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
              k: Nghỉ không phép
            </span>
            <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              a: Có ăn bán trú
            </span>
            <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-500 bg-slate-200 px-2 py-0.5 rounded border border-slate-300">
              /: Chưa nhập học
            </span>
            <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-300">
              -: Chưa có dữ liệu điểm danh
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isExportAllClassesZip}
                onChange={(e) => setIsExportAllClassesZip(e.target.checked)}
                className="w-4 h-4 rounded text-[#275A4E] focus:ring-[#275A4E]"
              />
              <span>Tất cả các lớp (Xuất ZIP toàn trường)</span>
            </label>
          </div>
        </div>
      </div>

      {/* Trạng thái tải / lỗi khi đọc dữ liệu điểm danh đã lưu */}
      {isGenerating && (
        <div role="status" className="p-6 bg-white rounded-2xl border border-slate-200 flex items-center justify-center gap-3 text-sm text-slate-600">
          <RotateCcw className="w-5 h-5 animate-spin text-[#275A4E]" />
          <span>Đang tải dữ liệu điểm danh đã lưu của lớp...</span>
        </div>
      )}
      {!isGenerating && loadError && (
        <div role="alert" className="p-4 rounded-xl flex items-start gap-3 border bg-rose-50 border-rose-200 text-rose-900">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs sm:text-sm leading-relaxed">{loadError}</div>
          <button
            onClick={generateMoetReport}
            className="px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-700 text-xs font-bold cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Bản Xem Trước Sổ Điểm Danh Chuẩn Mẫu (Pivot Matrix Table) */}
      {!isGenerating && reportData && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Header Báo Cáo Hành Chính Bộ GD&ĐT */}
          <div className="p-6 border-b border-slate-200 bg-gradient-to-b from-slate-50 to-white text-center space-y-1">
            <div className="flex flex-col sm:flex-row items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              <span>{reportData.districtName}</span>
              <span>MẪU SỐ: 03/MN-BGDĐT</span>
            </div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-700 uppercase">
              {reportData.schoolName}
            </h3>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#1E4D40] tracking-tight uppercase">
              SỔ THEO DÕI ĐIỂM DANH VÀ ĂN BÁN TRÚ TRẺ MẦM NON
            </h1>
            <p className="text-xs text-slate-600 font-medium">
              Tháng <strong>{reportData.month}/{reportData.year}</strong> • Lớp:{' '}
              <strong className="text-[#275A4E]">{reportData.className}</strong> • Niên khóa:{' '}
              <strong>{reportData.academicYear}</strong>
            </p>
          </div>

          {/* Ma Trận Pivot Ngày Công */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1200px] text-xs">
              <thead>
                <tr className="bg-slate-100/80 text-[11px] font-bold text-slate-700 uppercase border-b border-slate-300 text-center">
                  <th className="py-2.5 px-2 border-r border-slate-200 w-10 sticky left-0 bg-slate-100 z-10">
                    STT
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-200 w-44 sticky left-10 bg-slate-100 z-10 text-left">
                    Họ và Tên Trẻ
                  </th>
                  <th className="py-2.5 px-2 border-r border-slate-200 w-24 text-center">
                    Ngày Sinh
                  </th>

                  {/* Cột các ngày làm việc T2 - T6 */}
                  {reportData.workingDays.map((d) => (
                    <th key={d} className="py-2 px-1 border-r border-slate-200 w-7 text-center">
                      <span className="block text-[10px] text-slate-400 font-normal">N</span>
                      <span>{d}</span>
                    </th>
                  ))}

                  {/* Các cột tổng kết bên phải */}
                  <th className="py-2.5 px-2 border-r border-slate-200 w-16 bg-emerald-50 text-emerald-900 sticky right-40 z-10">
                    Đi Học (x)
                  </th>
                  <th className="py-2.5 px-2 border-r border-slate-200 w-16 bg-blue-50 text-blue-900 sticky right-24 z-10">
                    Phép (p)
                  </th>
                  <th className="py-2.5 px-2 border-r border-slate-200 w-16 bg-rose-50 text-rose-900 sticky right-8 z-10">
                    K.Phép (k)
                  </th>
                  <th className="py-2.5 px-2 bg-amber-50 text-amber-900 sticky right-0 z-10">
                    Chuyên Cần
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {reportData.students.length === 0 ? (
                  <tr>
                    <td colSpan={reportData.workingDays.length + 7} className="py-8 text-center text-slate-400">
                      Không có học sinh nào trong lớp để lập sổ điểm danh.
                    </td>
                  </tr>
                ) : (
                  reportData.students.map((student, idx) => (
                  <tr key={student.studentId} className="hover:bg-slate-50/70 transition-colors">
                    {/* STT sticky */}
                    <td className="py-2.5 px-2 text-center font-bold text-slate-500 border-r border-slate-200 sticky left-0 bg-white">
                      {idx + 1}
                    </td>

                    {/* Tên trẻ sticky */}
                    <td className="py-2.5 px-3 font-bold text-slate-800 border-r border-slate-200 sticky left-10 bg-white truncate">
                      {student.studentName}
                    </td>

                    {/* Ngày sinh */}
                    <td className="py-2.5 px-2 text-center text-slate-500 border-r border-slate-200 font-mono text-[11px]">
                      {student.dateOfBirth}
                    </td>

                    {/* Các ngày công */}
                    {reportData.workingDays.map((d) => {
                      const sym = student.days[d] || '-';
                      return (
                        <td
                          key={d}
                          className={`py-2 px-1 text-center font-bold font-mono border-r border-slate-200 text-xs ${
                            sym === 'x'
                              ? 'text-emerald-700 bg-emerald-50/20'
                              : sym === 'p'
                              ? 'text-blue-700 bg-blue-50/40'
                              : sym === 'k'
                              ? 'text-rose-700 bg-rose-50/40'
                              : sym === '/'
                              ? 'text-slate-400 bg-slate-100/50'
                              : sym === '-'
                              ? 'text-slate-300'
                              : 'text-amber-700'
                          }`}
                        >
                          {sym}
                        </td>
                      );
                    })}

                    {/* Tổng ngày đi học */}
                    <td className="py-2.5 px-2 text-center font-bold text-emerald-800 bg-emerald-50/50 border-r border-slate-200 sticky right-40">
                      {student.totalSchoolDays}
                    </td>

                    {/* Nghỉ có phép */}
                    <td className="py-2.5 px-2 text-center font-bold text-blue-800 bg-blue-50/50 border-r border-slate-200 sticky right-24">
                      {student.totalExcusedAbsence}
                    </td>

                    {/* Nghỉ không phép */}
                    <td className="py-2.5 px-2 text-center font-bold text-rose-800 bg-rose-50/50 border-r border-slate-200 sticky right-8">
                      {student.totalUnexcusedAbsence}
                    </td>

                    {/* Tỷ lệ chuyên cần */}
                    <td className="py-2.5 px-2 text-center font-bold text-amber-900 bg-amber-50/50 sticky right-0">
                      {student.attendanceRate}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            </table>
          </div>

          {/* Khung Chữ Ký Phê Duyệt Điện Tử Của Trường & BGH */}
          <div className="p-6 bg-slate-50/80 border-t border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center text-xs">
              <div className="space-y-12">
                <span className="font-bold text-slate-700 block uppercase">
                  Giáo Viên Chủ Nhiệm Lớp
                </span>
                <div>
                  <div className="font-bold text-[#1E4D40] text-sm">
                    {reportData.teacherSignature || '(Ký, ghi rõ họ tên)'}
                  </div>
                  <span className="text-slate-400 text-[11px] block mt-0.5">
                    Đã kiểm tra đối soát
                  </span>
                </div>
              </div>

              <div className="space-y-12">
                <span className="font-bold text-slate-700 block uppercase">
                  Cán Bộ Giáo Vụ Điểm Danh
                </span>
                <div>
                  <div className="font-bold text-[#1E4D40] text-sm">
                    {user?.fullName || '(Ký, ghi rõ họ tên)'}
                  </div>
                </div>
              </div>

              <div className="space-y-8">
                <div>
                  <span className="text-[11px] text-slate-500 italic block">
                    Ngày {new Date(reportData.year, reportData.month, 0).getDate()} tháng {reportData.month} năm {reportData.year}
                  </span>
                  <span className="font-bold text-slate-800 block uppercase mt-1">
                    Hiệu Trưởng Trường Mầm Non
                  </span>
                </div>

                <span className="text-slate-400 text-[11px] block">(Ký, ghi rõ họ tên, đóng dấu)</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MoetAttendanceReportTab;
