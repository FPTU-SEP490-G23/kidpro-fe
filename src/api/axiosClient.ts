import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { supabase } from '../config/supabase';
import { notifyGlobal, NETWORK_MESSAGES } from '../utils/globalNotifier';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

export const axiosClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// Request Interceptor: Attach Spring Boot JWT Token or Supabase Token
axiosClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    try {
      // 1. Ưu tiên accessToken từ Spring Boot (schema core)
      const springToken = localStorage.getItem('accessToken');
      if (springToken && config.headers) {
        config.headers.Authorization = `Bearer ${springToken}`;
        return config;
      }

      // 2. Tiếp theo kiểm tra Supabase session hoặc kidpro_token
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || localStorage.getItem('kidpro_token');

      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      const fallbackToken = localStorage.getItem('accessToken') || localStorage.getItem('kidpro_token');
      if (fallbackToken && config.headers) {
        config.headers.Authorization = `Bearer ${fallbackToken}`;
      }
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error)
);

// Hàm làm sạch chuỗi thông báo, gỡ bỏ triệt để mã tài liệu nội bộ (UC, BR, MSG)
const cleanDocCodes = (str?: string): string => {
  if (!str || typeof str !== 'string') return str || '';
  return str
    .replace(/(?:\[|\()?(?:G\d+-)?(?:UC|BR|MSG)-?[0-9/]+(?:-[0-9]+)?(?:\s*[\/&,]\s*(?:UC|BR|MSG)-?[0-9/]+)*(?:\]|\))?:?\s*/gi, '')
    .replace(/\[\s*(?:G\d+-)?(?:UC|BR|MSG)[^\]]*\]/gi, '')
    .replace(/\(\s*(?:G\d+-)?(?:UC|BR|MSG)[^)]*\)/gi, '')
    .trim();
};

const sanitizeResponsePayload = (payload: any): any => {
  if (!payload || typeof payload !== 'object') return payload;
  if (typeof payload.message === 'string') {
    payload.message = cleanDocCodes(payload.message);
  }
  if (payload.data && typeof payload.data === 'object' && typeof payload.data.message === 'string') {
    payload.data.message = cleanDocCodes(payload.data.message);
  }
  return payload;
};

// Response Interceptor: Handle Global Errors (401, 403, 500)
axiosClient.interceptors.response.use(
  (response) => sanitizeResponsePayload(response.data),
  async (error: AxiosError<{ message?: string }>) => {
    if (error.response?.data) {
      sanitizeResponsePayload(error.response.data);
    }

    // No response at all: offline, DNS/CORS failure or timeout (NFR-16).
    // Cancelled requests (AbortController / unmount) are intentional and stay silent.
    if (!error.response && !axios.isCancel(error) && error.code !== 'ERR_CANCELED') {
      const isTimeout =
        error.code === 'ETIMEDOUT' ||
        (error.code === 'ECONNABORTED' && /timeout/i.test(error.message || ''));
      // ECONNABORTED without "timeout" = request aborted by the browser (e.g. page unload): stay silent
      const isBrowserAbort = error.code === 'ECONNABORTED' && !isTimeout;
      if (isTimeout) {
        notifyGlobal(NETWORK_MESSAGES.timeout, 'error');
      } else if (!isBrowserAbort) {
        notifyGlobal(NETWORK_MESSAGES.offline, 'error');
      }
    }

    // Backend overload protection returns 503 with a ready-to-show message
    if (error.response?.status === 503) {
      notifyGlobal(error.response.data?.message || NETWORK_MESSAGES.busy, 'warning');
    }
    if (error.response?.status === 401) {
      // Phiên hết hạn / token không hợp lệ: xóa phiên và quay về trang đăng nhập (CL-09).
      // Không đăng nhập ngầm bằng tài khoản khác (DEF-ST54-11, DEF-ST54-12).
      const requestUrl = String(error.config?.url || '');
      const isLoginCall = requestUrl.includes('/auth/login');
      if (!isLoginCall) {
        ['accessToken', 'kidpro_token', 'kidpro_user', 'userRole', 'userId', 'userEmail', 'userFullName']
          .forEach((k) => localStorage.removeItem(k));
        delete axios.defaults.headers.common['Authorization'];
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login?expired=true';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
