import { UserRole } from '../types/auth.types';
import { normalizeRole } from '../utils/formatters';

/**
 * Bảng quyền truy cập theo đường dẫn – phản chiếu đúng allowedRoles của <ProtectedRoute> trong App.tsx.
 * null = mọi vai trò đã đăng nhập. Khi thêm/sửa route trong App.tsx phải cập nhật bảng này.
 * Dùng để ẩn các mục menu (ví dụ thanh điều hướng di động) mà vai trò không được mở (tránh trang 403).
 */
export const ROUTE_ACCESS: Record<string, UserRole[] | null> = {
  '/profile': null,
  '/announcements': ['BGH', 'GIAO_VU', 'SYSTEM_ADMIN'],
  '/dashboard': ['BGH', 'GIAO_VU', 'GIAO_VIEN', 'KE_TOAN', 'BEP', 'SYSTEM_ADMIN'],
  '/admin/schools': ['SYSTEM_ADMIN'],
  '/admin/tenants': ['SYSTEM_ADMIN'],
  '/admin/users-rbac': ['SYSTEM_ADMIN', 'BGH'],
  '/admin/rbac': ['SYSTEM_ADMIN', 'BGH'],
  '/admin/integrations': ['SYSTEM_ADMIN'],
  '/admin/system-health': ['SYSTEM_ADMIN'],
  '/admin/health': ['SYSTEM_ADMIN'],
  '/executive-dashboard': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/school-setup': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/academic-planning': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/grade-quotas': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/classrooms': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/academic-approvals': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/class-approvals': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/teaching-assignments': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/timetable-approvals': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/lesson-plan-approvals': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/extracurricular-classes': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/childcare-hub': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/menu-approvals': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/evaluation-approvals': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/development-quality-report': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/finance-hub': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/tuition-summary': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/revenue-report': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/fee-policy-approval': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/finance-policies': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/communications': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/announcements': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/emergency-broadcast': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/staff': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/bus-management': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/buses': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/student-analytics': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/safety-reports': ['BGH', 'SYSTEM_ADMIN'],
  '/bgh/security-audit': ['BGH', 'SYSTEM_ADMIN'],
  '/admin/audit-logs': ['BGH', 'SYSTEM_ADMIN'],
  '/academic': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/students': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/classes': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/timetables': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/timetable-conflicts': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/transfers': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/withdrawals': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/parent-accounts': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/guardians': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/safety-guardians': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/allergies': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/lesson-plan-approvals': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/evaluations': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/health-reports': ['GIAO_VU', 'BGH', 'SYSTEM_ADMIN'],
  '/academic/club-assignments': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/late-care-assignments': ['GIAO_VU'],
  '/academic/equipment': ['GIAO_VU', 'BGH', 'SYSTEM_ADMIN'],
  '/academic/announcements': ['GIAO_VU', 'BGH', 'SYSTEM_ADMIN'],
  '/academic/surveys': ['GIAO_VU', 'BGH', 'SYSTEM_ADMIN'],
  '/academic/medical-bulletins': ['GIAO_VU', 'BGH', 'SYSTEM_ADMIN'],
  '/academic/moet-reports': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/year-archival': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/bus-registrations': ['GIAO_VU', 'BGH', 'SYSTEM_ADMIN'],
  '/academic/meal-registrations': ['GIAO_VU', 'BGH', 'SYSTEM_ADMIN'],
  '/academic/extracurricular-registrations': ['GIAO_VU', 'BGH', 'SYSTEM_ADMIN'],
  '/academic/reports': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/years': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/academic/student-analytics': ['GIAO_VU', 'SYSTEM_ADMIN'],
  '/attendance': ['GIAO_VIEN', 'SYSTEM_ADMIN'],
  '/teacher': ['GIAO_VIEN', 'SYSTEM_ADMIN'],
  '/kitchen': ['BEP', 'SYSTEM_ADMIN'],
  '/kitchen/menus': ['BEP', 'SYSTEM_ADMIN'],
  '/kitchen/allergies': ['BEP', 'SYSTEM_ADMIN'],
  '/kitchen/safety': ['BEP', 'SYSTEM_ADMIN'],
  '/finance': ['KE_TOAN', 'SYSTEM_ADMIN'],
  '/finance/configs': ['KE_TOAN', 'SYSTEM_ADMIN'],
  '/finance/billing-engine': ['KE_TOAN', 'SYSTEM_ADMIN'],
  '/finance/payments': ['KE_TOAN', 'SYSTEM_ADMIN'],
  '/finance/reports': ['KE_TOAN', 'SYSTEM_ADMIN'],
  '/parent': ['PHU_HUYNH', 'SYSTEM_ADMIN'],
  '/parent/children': ['PHU_HUYNH', 'SYSTEM_ADMIN'],
  '/parent/daily-care': ['PHU_HUYNH', 'SYSTEM_ADMIN'],
  '/parent/tuition': ['PHU_HUYNH', 'SYSTEM_ADMIN'],
  '/parent/interactions': ['PHU_HUYNH', 'SYSTEM_ADMIN'],
};

/** Kiểm tra vai trò có được mở đường dẫn hay không (bỏ qua query string, khớp tiền tố route gần nhất). */
export const canAccessPath = (role: UserRole | string | null | undefined, rawPath: string): boolean => {
  if (!role) return false;
  const path = rawPath.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  let probe = path;
  while (probe) {
    if (Object.prototype.hasOwnProperty.call(ROUTE_ACCESS, probe)) {
      const allowed = ROUTE_ACCESS[probe];
      if (allowed === null) return true;
      const r = normalizeRole(role);
      return allowed.some((a) => normalizeRole(a) === r);
    }
    const idx = probe.lastIndexOf('/');
    probe = idx > 0 ? probe.slice(0, idx) : '';
  }
  return false;
};
