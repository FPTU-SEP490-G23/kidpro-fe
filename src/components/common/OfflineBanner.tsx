import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/**
 * Global offline banner (NFR-16). Mounted once at the app root; listens to the
 * browser online/offline events and disappears as soon as the connection is back.
 */
export const OfflineBanner: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );

  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-0 inset-x-0 z-[10000] flex items-center justify-center gap-2 px-4 py-2 bg-amber-500 text-white text-xs sm:text-sm font-semibold shadow-md"
      style={{ paddingTop: 'calc(0.5rem + var(--sat, 0px))' }}
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>Mất kết nối mạng – một số chức năng tạm thời không dùng được.</span>
    </div>
  );
};

export default OfflineBanner;
