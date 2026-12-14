import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { UserRole } from '../../types/auth.types';
import { canAccessPath } from '../../config/routeAccess';
import {
  Home,
  MessageSquare,
  AlertTriangle,
  Baby,
  GraduationCap,
  ClipboardCheck,
  UtensilsCrossed,
  Receipt,
  HeartPulse,
  Megaphone,
  UserCheck,
  LayoutDashboard,
  LineChart,
  Users,
  ShieldCheck,
  School,
  Activity,
  Cable,
} from 'lucide-react';

interface BottomNavItem {
  name: string;
  path: string;
  icon: React.ElementType;
}

const getRoleBottomNav = (role?: UserRole | null): BottomNavItem[] => {
  switch (role) {
    case 'PHU_HUYNH':
      return [
        { name: 'Sổ liên lạc', path: '/parent', icon: Baby },
        { name: 'Học phí', path: '/parent?tab=invoice', icon: Receipt },
        { name: 'Tài khoản', path: '/profile', icon: UserCheck },
      ];

    case 'GIAO_VIEN':
      return [
        { name: 'Trang chủ', path: '/teacher', icon: Home },
        { name: 'Điểm danh', path: '/teacher/attendance', icon: ClipboardCheck },
        { name: 'Tan học', path: '/teacher/dismissal', icon: ShieldCheck },
        { name: 'Nhóm lớp', path: '/teacher/chat', icon: MessageSquare },
        { name: 'Tài khoản', path: '/teacher/profile', icon: UserCheck },
      ];

    case 'BEP':
      return [
        { name: 'Bếp ăn', path: '/kitchen', icon: UtensilsCrossed },
        { name: 'Khóa suất', path: '/kitchen?tab=portions', icon: ClipboardCheck },
        { name: 'Dị ứng', path: '/kitchen?tab=allergies', icon: AlertTriangle },
        { name: 'Tài khoản', path: '/profile', icon: UserCheck },
      ];

    case 'KE_TOAN':
      return [
        { name: 'Học phí', path: '/finance', icon: Receipt },
        { name: 'Tổng quan', path: '/dashboard', icon: LayoutDashboard },
        { name: 'Báo cáo', path: '/finance?tab=revenue-report', icon: LineChart },
        { name: 'Tài khoản', path: '/profile', icon: UserCheck },
      ];

    case 'GIAO_VU':
      return [
        { name: 'Học vụ', path: '/academic', icon: GraduationCap },
        { name: 'Học sinh', path: '/academic/students', icon: Baby },
        { name: 'Biến động HS', path: '/academic/student-analytics', icon: Users },
        { name: 'Bản tin', path: '/announcements', icon: Megaphone },
        { name: 'Tài khoản', path: '/profile', icon: UserCheck },
      ];

    case 'BGH':
      return [
        { name: 'Điều hành', path: '/executive-dashboard', icon: LineChart },
        { name: 'Học vụ', path: '/bgh/academic-approvals', icon: GraduationCap },
        { name: 'Tài chính', path: '/bgh/finance-hub', icon: Receipt },
        { name: 'Bán trú', path: '/bgh/childcare-hub', icon: HeartPulse },
        { name: 'Bản tin', path: '/bgh/communications', icon: Megaphone },
      ];

    case 'SYSTEM_ADMIN':
      return [
        { name: 'Trường học', path: '/admin/schools', icon: School },
        { name: 'Phân quyền', path: '/admin/users-rbac', icon: ShieldCheck },
        { name: 'Tích hợp', path: '/admin/integrations', icon: Cable },
        { name: 'Giám sát', path: '/admin/system-health', icon: Activity },
      ];

    default:
      return [
        { name: 'Tổng quan', path: '/dashboard', icon: LayoutDashboard },
        { name: 'Bản tin', path: '/announcements', icon: Megaphone },
        { name: 'Tài khoản', path: '/profile', icon: UserCheck },
      ];
  }
};

export const MobileBottomNav: React.FC = () => {
  const { role } = useAuth();
  // Chỉ hiển thị mục mà vai trò được phép mở (cùng quy tắc với ProtectedRoute trong App.tsx) – tránh dẫn tới trang 403.
  const navItems = getRoleBottomNav(role).filter((item) => canAccessPath(role, item.path));

  return (
    <nav
      aria-label="Thanh tác vụ di động theo vai trò"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] flex items-center justify-around px-1 py-1 safe-area-bottom"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex-1 min-h-[48px] min-w-[48px] py-1 px-1 flex flex-col items-center justify-center transition-all duration-150 rounded-xl select-none ${
                isActive
                  ? 'text-[#275A4E] font-bold bg-[#275A4E]/8 scale-[1.02]'
                  : 'text-slate-500 hover:text-slate-800 font-medium'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className="relative">
                  <Icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-[#275A4E]' : 'text-slate-500'}`} />
                  {isActive && (
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1 w-3 rounded-full bg-[#275A4E]" />
                  )}
                </div>
                <span className="text-[10px] tracking-tight leading-tight mt-1 line-clamp-1 truncate max-w-[64px]">
                  {item.name}
                </span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
};

export default MobileBottomNav;
