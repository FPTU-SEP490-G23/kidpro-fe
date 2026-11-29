import React, { useState, useEffect, useMemo } from 'react';
import {
  Award,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Check,
  X,
  Phone,
  Calendar,
  RefreshCw,
  Users,
  Power,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import {
  extracurricularRegistrationApprovalApi,
  ExtracurricularRegistrationItem,
} from '../../../api/extracurricularRegistrationApprovalApi';
import { ExtracurricularClassDto } from '../../../api/extracurricularApi';
import { useToast } from '../../../contexts/ToastContext';

export const ExtracurricularRegistrationApprovalTab: React.FC = () => {
  const { success, error } = useToast();
  const [loading, setLoading] = useState<boolean>(true);
  const [registrations, setRegistrations] = useState<ExtracurricularRegistrationItem[]>([]);
  const [classes, setClasses] = useState<ExtracurricularClassDto[]>([]);
  const [togglingClassId, setTogglingClassId] = useState<string | null>(null);

  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [filterClassId, setFilterClassId] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Modal approve state
  const [approvingItem, setApprovingItem] = useState<ExtracurricularRegistrationItem | null>(null);
  const [approvalNote, setApprovalNote] = useState<string>('Đã duyệt đơn đăng ký lớp ngoại khóa thành công.');
  const [submittingApprove, setSubmittingApprove] = useState<boolean>(false);

  // Modal reject state
  const [rejectingItem, setRejectingItem] = useState<ExtracurricularRegistrationItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [submittingReject, setSubmittingReject] = useState<boolean>(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [regList, classList] = await Promise.all([
        extracurricularRegistrationApprovalApi.getAllRegistrations(
          filterStatus === 'ALL' ? undefined : filterStatus,
          filterClassId === 'ALL' ? undefined : filterClassId
        ),
        extracurricularRegistrationApprovalApi.getClasses(),
      ]);
      setRegistrations(regList);
      setClasses(classList);
    } catch (err: any) {
      error(err?.response?.data?.message || 'Không thể tải danh sách đơn đăng ký lớp ngoại khóa');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [filterStatus, filterClassId]);

  const stats = useMemo(() => {
    const total = registrations.length;
    const pending = registrations.filter((r) => r.status === 'PENDING').length;
    const approved = registrations.filter((r) => r.status === 'APPROVED').length;
    const rejected = registrations.filter((r) => r.status === 'REJECTED').length;
    return { total, pending, approved, rejected };
  }, [registrations]);

  const filteredList = useMemo(() => {
    if (!searchTerm.trim()) return registrations;
    const term = searchTerm.toLowerCase();
    return registrations.filter(
      (r) =>
        r.studentName?.toLowerCase().includes(term) ||
        r.studentCode?.toLowerCase().includes(term) ||
        r.className?.toLowerCase().includes(term) ||
        r.extracurricularClassName?.toLowerCase().includes(term) ||
        r.parentName?.toLowerCase().includes(term) ||
        r.parentPhone?.toLowerCase().includes(term)
    );
  }, [registrations, searchTerm]);

  const handleToggleClassStatus = async (cls: ExtracurricularClassDto) => {
    const nextActionLabel = cls.isActive ? 'chuyển sang Ngừng nhận' : 'mở lại nhận đăng ký';
    if (!window.confirm(`Bạn có chắc muốn ${nextActionLabel} cho lớp "${cls.className}"?`)) {
      return;
    }
    setTogglingClassId(cls.extracurricularClassId);
    try {
      const updated = await extracurricularRegistrationApprovalApi.toggleClassStatus(cls.extracurricularClassId);
      success(
        updated.message ||
          (updated.isActive
            ? `Đã mở lại nhận đăng ký cho lớp ${cls.className}.`
            : `Đã chuyển lớp ${cls.className} sang trạng thái Ngừng nhận.`)
      );
      await fetchData();
    } catch (err: any) {
      error(err?.response?.data?.message || 'Không thể thay đổi trạng thái lớp ngoại khóa.');
    } finally {
      setTogglingClassId(null);
    }
  };

  const handleConfirmApprove = async () => {
    if (!approvingItem) return;
    setSubmittingApprove(true);
    try {
      await extracurricularRegistrationApprovalApi.approveRegistration(approvingItem.registerId, approvalNote);
      success(
        `Đã phê duyệt đơn đăng ký lớp ${approvingItem.extracurricularClassName} cho học sinh ${approvingItem.studentName}!`
      );
      setApprovingItem(null);
      setApprovalNote('Đã duyệt đơn đăng ký lớp ngoại khóa thành công.');
      await fetchData();
    } catch (err: any) {
      error(err?.response?.data?.message || 'Phê duyệt thất bại. Vui lòng kiểm tra sĩ số hoặc trạng thái lớp.');
    } finally {
      setSubmittingApprove(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectingItem) return;
    if (!rejectionReason.trim()) {
      error('Vui lòng nhập lý do từ chối để phản hồi cho phụ huynh.');
      return;
    }
    setSubmittingReject(true);
    try {
      await extracurricularRegistrationApprovalApi.rejectRegistration(
        rejectingItem.registerId,
        rejectionReason.trim()
      );
      success(`Đã từ chối đơn đăng ký ngoại khóa của học sinh ${rejectingItem.studentName}!`);
      setRejectingItem(null);
      setRejectionReason('');
      await fetchData();
    } catch (err: any) {
      error(err?.response?.data?.message || 'Từ chối thất bại. Vui lòng thử lại.');
    } finally {
      setSubmittingReject(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Đã Duyệt
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3.5 h-3.5" />
            Từ Chối
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <XCircle className="w-3.5 h-3.5" />
            Đã Hủy
          </span>
        );
      case 'PENDING':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5" />
            Chờ Duyệt
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* DANH SÁCH LỚP NGOẠI KHÓA & QUẢN LÝ SĨ SỐ / TRẠNG THÁI NGỪNG NHẬN */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-[#275A4E]" />
              <span>Quản Lý Sĩ Số & Trạng Thái Nhận Đăng Ký Lớp Ngoại Khóa</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Theo dõi sĩ số đã duyệt so với chỉ tiêu tối đa. Giáo vụ có thể chuyển lớp sang <strong>Ngừng nhận</strong> bất kỳ lúc nào.
            </p>
          </div>
          {filterClassId !== 'ALL' && (
            <button
              type="button"
              onClick={() => setFilterClassId('ALL')}
              className="text-xs font-bold text-[#275A4E] hover:underline self-start sm:self-center cursor-pointer"
            >
              Xem đơn của tất cả lớp
            </button>
          )}
        </div>

        {classes.length === 0 ? (
          <div className="text-xs text-slate-500 py-4 text-center bg-slate-50 rounded-2xl">
            Chưa có lớp ngoại khóa nào được mở.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {classes.map((cls) => {
              const enrolled = cls.currentEnrollment ?? 0;
              const maxCap = cls.maxCapacity ?? 20;
              const pending = cls.pendingCount ?? 0;
              const isFull = enrolled >= maxCap;
              const isSelected = filterClassId === cls.extracurricularClassId;
              const pct = Math.min(100, Math.round((enrolled / Math.max(1, maxCap)) * 100));

              return (
                <div
                  key={cls.extracurricularClassId}
                  onClick={() =>
                    setFilterClassId(isSelected ? 'ALL' : cls.extracurricularClassId)
                  }
                  className={`rounded-2xl border p-4 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'border-[#275A4E] ring-2 ring-[#78C2AD]/40 bg-emerald-50/20'
                      : !cls.isActive
                      ? 'border-slate-200 bg-slate-50/70'
                      : 'border-slate-200 bg-white hover:border-[#78C2AD]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">{cls.className}</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">{cls.scheduleDescription}</p>
                      </div>
                      {cls.isActive ? (
                        <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> Đang nhận
                        </span>
                      ) : (
                        <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                          <Lock className="w-3 h-3" /> Ngừng nhận
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-medium flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          Sĩ số đã duyệt / Tối đa:
                        </span>
                        <span className={`font-extrabold ${isFull ? 'text-rose-600' : 'text-[#275A4E]'}`}>
                          {enrolled} / {maxCap} trẻ {isFull ? '(Đủ chỗ)' : ''}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isFull ? 'bg-rose-500' : 'bg-[#275A4E]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {pending > 0 && (
                        <p className="text-[11px] text-amber-700 font-semibold">
                          Có {pending} đơn đang chờ phê duyệt
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      {(cls.tuitionFee || 0).toLocaleString('vi-VN')} đ/tháng
                    </span>
                    <button
                      type="button"
                      disabled={togglingClassId === cls.extracurricularClassId}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleClassStatus(cls);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                        cls.isActive
                          ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{cls.isActive ? 'Ngừng nhận' : 'Mở nhận lại'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* KPI METRICS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tổng Số Đơn</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
            <Award className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-amber-200/90 shadow-2xs flex items-center justify-between bg-gradient-to-br from-amber-50/40 to-transparent">
          <div>
            <p className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Chờ Phê Duyệt</p>
            <p className="text-2xl font-extrabold text-amber-600 mt-1">{stats.pending}</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-emerald-200/90 shadow-2xs flex items-center justify-between bg-gradient-to-br from-emerald-50/40 to-transparent">
          <div>
            <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">Đã Phê Duyệt</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.approved}</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-rose-200/90 shadow-2xs flex items-center justify-between bg-gradient-to-br from-rose-50/40 to-transparent">
          <div>
            <p className="text-xs font-semibold text-rose-700 uppercase tracking-wider">Đã Từ Chối</p>
            <p className="text-2xl font-extrabold text-rose-600 mt-1">{stats.rejected}</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-rose-100 flex items-center justify-center text-rose-700">
            <XCircle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl w-full md:w-auto">
          <button
            onClick={() => setFilterStatus('ALL')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filterStatus === 'ALL'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tất cả ({stats.total})
          </button>
          <button
            onClick={() => setFilterStatus('PENDING')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filterStatus === 'PENDING'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'text-amber-800 hover:text-amber-950'
            }`}
          >
            Chờ duyệt ({stats.pending})
          </button>
          <button
            onClick={() => setFilterStatus('APPROVED')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filterStatus === 'APPROVED'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-emerald-800 hover:text-emerald-950'
            }`}
          >
            Đã duyệt ({stats.approved})
          </button>
          <button
            onClick={() => setFilterStatus('REJECTED')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filterStatus === 'REJECTED'
                ? 'bg-rose-600 text-white shadow-2xs'
                : 'text-rose-800 hover:text-rose-950'
            }`}
          >
            Đã từ chối ({stats.rejected})
          </button>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <select
            value={filterClassId}
            onChange={(e) => setFilterClassId(e.target.value)}
            className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
          >
            <option value="ALL">-- Tất cả lớp ngoại khóa --</option>
            {classes.map((c) => (
              <option key={c.extracurricularClassId} value={c.extracurricularClassId}>
                {c.className} ({c.currentEnrollment ?? 0}/{c.maxCapacity})
              </option>
            ))}
          </select>

          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm tên HS, mã HS, lớp CLB..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            />
          </div>
          <button
            onClick={fetchData}
            title="Làm mới danh sách"
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-emerald-600" />
            <p className="text-sm font-medium">Đang tải danh sách đơn đăng ký lớp ngoại khóa...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <div className="h-16 w-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
              <Award className="w-8 h-8" />
            </div>
            <p className="text-base font-bold text-slate-800">Không có đơn đăng ký lớp ngoại khóa nào</p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {searchTerm
                ? 'Không tìm thấy kết quả phù hợp với từ khóa tìm kiếm.'
                : 'Hiện chưa có đơn đăng ký nào theo bộ lọc đã chọn.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4">Mã Đơn</th>
                  <th className="py-3 px-4">Học Sinh</th>
                  <th className="py-3 px-4">Lớp Ngoại Khóa & Sĩ Số</th>
                  <th className="py-3 px-4">Phụ Huynh Liên Hệ</th>
                  <th className="py-3 px-4">Ngày Bắt Đầu</th>
                  <th className="py-3 px-4">Ghi Chú</th>
                  <th className="py-3 px-4 text-center">Trạng Thái</th>
                  <th className="py-3 px-4 text-center">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredList.map((item) => {
                  const classFull = (item.currentApprovedCount ?? 0) >= (item.maxCapacity ?? 20);
                  const classStopped = !item.classIsActive;

                  return (
                    <tr key={item.registerId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-500">
                        #{item.registerId}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-sm">{item.studentName}</div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                          <span className="font-mono bg-slate-100 px-1.5 py-0.2 rounded font-semibold text-slate-600">
                            {item.studentCode || 'Chưa cấp'}
                          </span>
                          <span>•</span>
                          <span className="text-emerald-700 font-semibold">{item.className || 'Chưa gán lớp'}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <Award className="w-3.5 h-3.5 text-[#275A4E] shrink-0" />
                          <span>{item.extracurricularClassName}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{item.scheduleDescription}</div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              classFull
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            Sĩ số: {item.currentApprovedCount}/{item.maxCapacity}
                          </span>
                          {classStopped && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
                              Ngừng nhận
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{item.parentName || 'Phụ huynh'}</div>
                        <div className="flex items-center gap-1 mt-0.5 text-[11px] text-slate-500">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{item.parentPhone || 'Chưa cập nhật'}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1 text-[11px] text-slate-700">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{item.startDate}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-[200px]">
                        <p className="text-xs text-slate-600 line-clamp-2 italic">
                          {item.note || 'Không có ghi chú'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {getStatusBadge(item.status)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {item.status === 'PENDING' ? (
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => {
                                setApprovingItem(item);
                                setApprovalNote('Đã duyệt đơn đăng ký lớp ngoại khóa thành công.');
                              }}
                              disabled={classFull || classStopped}
                              title={
                                classStopped
                                  ? 'Lớp đang ở trạng thái Ngừng nhận đăng ký'
                                  : classFull
                                  ? 'Lớp đã đạt sĩ số tối đa'
                                  : 'Phê duyệt đơn đăng ký'
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Duyệt</span>
                            </button>
                            <button
                              onClick={() => {
                                setRejectingItem(item);
                                setRejectionReason('');
                              }}
                              title="Từ chối đơn đăng ký"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Từ chối</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium">Đã xử lý</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL PHÊ DUYỆT ĐƠN */}
      {approvingItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Xác Nhận Phê Duyệt Đơn Ngoại Khóa</h3>
                <p className="text-xs text-slate-500">
                  Sĩ số hiện tại của lớp: {approvingItem.currentApprovedCount}/{approvingItem.maxCapacity} trẻ
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl space-y-2 text-xs text-slate-700 border border-slate-100">
              <div className="flex justify-between">
                <span className="text-slate-500">Học sinh:</span>
                <span className="font-bold text-slate-900">{approvingItem.studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Lớp ngoại khóa:</span>
                <span className="font-bold text-emerald-700">{approvingItem.extracurricularClassName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sĩ số sau khi duyệt:</span>
                <span className="font-bold text-slate-900">
                  {approvingItem.currentApprovedCount + 1} / {approvingItem.maxCapacity} trẻ
                </span>
              </div>
            </div>

            {approvingItem.currentApprovedCount + 1 >= approvingItem.maxCapacity && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Sau khi duyệt đơn này, lớp sẽ đạt sĩ số tối đa. Giáo vụ nên chuyển trạng thái lớp sang <strong>Ngừng nhận</strong> nếu không mở thêm chỉ tiêu.
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Ghi chú phản hồi cho phụ huynh (tùy chọn)
              </label>
              <textarea
                rows={3}
                value={approvalNote}
                onChange={(e) => setApprovalNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-3 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                placeholder="VD: Đã duyệt đơn đăng ký lớp ngoại khóa..."
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setApprovingItem(null)}
                disabled={submittingApprove}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmApprove}
                disabled={submittingApprove}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submittingApprove ? 'Đang xử lý...' : 'Xác Nhận Duyệt'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TỪ CHỐI ĐƠN */}
      {rejectingItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <XCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Từ Chối Đơn Đăng Ký Ngoại Khóa</h3>
                <p className="text-xs text-slate-500">
                  Nhập lý do từ chối để thông báo lại cho phụ huynh
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl space-y-1.5 text-xs text-slate-700 border border-slate-100">
              <div className="flex justify-between">
                <span className="text-slate-500">Học sinh:</span>
                <span className="font-bold text-slate-900">{rejectingItem.studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Lớp đăng ký:</span>
                <span className="font-bold text-slate-900">{rejectingItem.extracurricularClassName}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Lý do từ chối <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 p-3 text-xs focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 outline-none"
                placeholder="VD: Lớp đã đủ sĩ số tối đa hoặc lớp đang tạm ngừng nhận đăng ký..."
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRejectingItem(null)}
                disabled={submittingReject}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                disabled={submittingReject}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submittingReject ? 'Đang gửi...' : 'Xác Nhận Từ Chối'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExtracurricularRegistrationApprovalTab;
