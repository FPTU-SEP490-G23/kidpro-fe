import axiosClient from './axiosClient';
import { AuditLogEntry, AuditLogFilter, AuditAction } from '../types/auditLog.types';

function parseJsonSafe(val: any): Record<string, any> | null {
  if (!val) return null;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return { raw: String(val) };
  }
}

function mapAction(actionStr: string): AuditAction {
  const act = (actionStr || '').toUpperCase();
  if (act.includes('CREATE') || act.includes('INSERT')) return 'CREATE';
  if (act.includes('DELETE') || act.includes('REMOVE')) return 'DELETE';
  if (act.includes('LOGIN')) return 'LOGIN';
  if (act.includes('LOGOUT')) return 'LOGOUT';
  if (act.includes('VERIFY')) return 'VERIFY';
  return 'UPDATE';
}

function mapToAuditLogEntry(item: any): AuditLogEntry {
  const role = item.role || (item.accountId ? 'USER' : 'SYSTEM');
  const actionRaw = item.action ? String(item.action).trim() : 'UPDATE';
  return {
    id: String(item.logId || item.id || ''),
    userId: String(item.accountId || ''),
    userName: item.fullName || item.username || (item.accountId ? 'Người dùng #' + String(item.accountId).slice(0, 8) : 'Hệ thống'),
    userEmail: item.email || (item.username && item.username !== 'Hệ thống' ? `${item.username}@kidpro.edu.vn` : 'system@kidpro.edu.vn'),
    userRole: role,
    action: actionRaw,
    tableName: item.targetEntity || 'System',
    recordId: String(item.logId || ''),
    ipAddress: item.ipAddress || '127.0.0.1',
    userAgent: item.userAgent,
    oldValues: parseJsonSafe(item.oldData ?? item.oldValues),
    newValues: parseJsonSafe(item.newData ?? item.newValues),
    createdAt: item.createdAt || new Date().toISOString(),
  };
}

export const auditLogApi = {
  // Lấy danh sách nhật ký kiểm toán với các bộ lọc (, BR-010)
  async getAuditLogs(filter?: AuditLogFilter): Promise<{ data: AuditLogEntry[]; total: number }> {
    try {
      const params = new URLSearchParams();
      if (filter?.action && filter.action !== 'ALL') params.append('action', filter.action);
      // NFR-32: bộ lọc "Bảng tác động" được gửi lên server
      if (filter?.tableName && filter.tableName !== 'ALL') params.append('tableName', filter.tableName);
      if (filter?.keyword) params.append('search', filter.keyword);
      if (filter?.fromDate) params.append('fromDate', filter.fromDate);
      if (filter?.toDate) params.append('toDate', filter.toDate);
      // Phân trang ở server (page của UI bắt đầu từ 1, API bắt đầu từ 0).
      // Server luôn phân trang; muốn lấy đủ bản ghi phải dùng exportAuditLogs (bắt buộc nhập lại mật khẩu).
      params.append('page', String((filter?.page || 1) - 1));
      params.append('size', String(filter?.size || 10));

      const res: any = await axiosClient.get(`/audit-logs?${params.toString()}`);
      if (res && !Array.isArray(res) && Array.isArray(res.content)) {
        return { data: res.content.map(mapToAuditLogEntry), total: Number(res.totalElements) || 0 };
      }
      const rawList = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);

      const mapped: AuditLogEntry[] = rawList.map(mapToAuditLogEntry);
      return { data: mapped, total: mapped.length };
    } catch (err) {
      console.warn('Lỗi gọi API getAuditLogs:', err);
      return { data: [], total: 0 };
    }
  },

  // Xem chi tiết một bản ghi nhật ký kiểm toán
  async getAuditLogById(id: string): Promise<AuditLogEntry | null> {
    try {
      const res: any = await axiosClient.get(`/audit-logs/${id}`);
      const item = res?.data || res;
      if (!item) return null;
      return mapToAuditLogEntry(item);
    } catch (err) {
      console.warn('Lỗi gọi API getAuditLogById:', err);
      return null;
    }
  },

  // NFR-19: xuất toàn bộ nhật ký khớp bộ lọc. Server kiểm tra mật khẩu hiện tại trước khi trả dữ liệu.
  // Sai mật khẩu → 403 MSG-055 (trả về null); lỗi mạng / máy chủ thì throw để UI báo lỗi kết nối.
  async exportAuditLogs(password: string, filter?: AuditLogFilter, includeData = false): Promise<AuditLogEntry[] | null> {
    try {
      // NFR-29: CSV chỉ cần 10 cột -> không yêu cầu old/new data (giảm từ ~13 MB xuống vài trăm KB)
      const res: any = await axiosClient.post('/audit-logs/export', {
        password,
        includeData,
        tableName: filter?.tableName && filter.tableName !== 'ALL' ? filter.tableName : undefined,
        search: filter?.keyword || undefined,
        action: filter?.action && filter.action !== 'ALL' ? filter.action : undefined,
        fromDate: filter?.fromDate || undefined,
        toDate: filter?.toDate || undefined,
      });
      const rawList = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      return rawList.map(mapToAuditLogEntry);
    } catch (err: any) {
      const status = err?.response?.status ?? err?.status;
      const code = err?.response?.data?.code ?? err?.code;
      if (status === 403 || status === 400 || code === 'MSG-055') return null;
      throw err;
    }
  },

  // Tái xác thực mật khẩu người dùng qua backend (sai mật khẩu → 400 MSG-055)
  // Trả về false khi mật khẩu sai; lỗi mạng / máy chủ thì throw để UI báo lỗi kết nối.
  async reauthenticate(password: string): Promise<boolean> {
    try {
      await axiosClient.post('/auth/reauthenticate', { password, purpose: 'EXPORT_AUDIT_LOG' });
      return true;
    } catch (err: any) {
      const status = err?.response?.status ?? err?.status;
      const code = err?.response?.data?.code ?? err?.code;
      if (status === 400 || code === 'MSG-055') return false;
      throw err;
    }
  },
};

export default auditLogApi;
