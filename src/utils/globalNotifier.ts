// Bridge that lets non-React code (e.g. the axios interceptor) raise a toast through
// the app's ToastProvider. ToastProvider listens for this window event (NFR-16).

export type GlobalToastType = 'success' | 'error' | 'warning' | 'info';

export interface GlobalToastDetail {
  message: string;
  type: GlobalToastType;
  duration?: number;
}

export const GLOBAL_TOAST_EVENT = 'kidpro:global-toast';

// Identical notifications raised within this window are collapsed into one,
// so a burst of failing requests produces a single toast.
const DEDUPE_WINDOW_MS = 6000;
const lastShownAt = new Map<string, number>();

export const notifyGlobal = (message: string, type: GlobalToastType = 'error', duration = 6000): void => {
  if (typeof window === 'undefined' || !message) return;
  const key = `${type}:${message}`;
  const now = Date.now();
  const last = lastShownAt.get(key);
  if (last !== undefined && now - last < DEDUPE_WINDOW_MS) return;
  lastShownAt.set(key, now);
  window.dispatchEvent(
    new CustomEvent<GlobalToastDetail>(GLOBAL_TOAST_EVENT, { detail: { message, type, duration } })
  );
};

export const NETWORK_MESSAGES = {
  offline: 'Không có kết nối mạng. Vui lòng kiểm tra kết nối rồi thử lại.',
  timeout: 'Máy chủ phản hồi quá lâu, vui lòng thử lại.',
  busy: 'Hệ thống đang bận, vui lòng thử lại sau ít phút.',
} as const;
