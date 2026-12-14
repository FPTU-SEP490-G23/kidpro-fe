import React from 'react';

interface ResponsiveTableContainerProps {
  children: React.ReactNode;
  /** Accessible label for the scroll region (read by screen readers). */
  label?: string;
  className?: string;
}

/**
 * Horizontally scrollable wrapper for wide data tables (NFR-21).
 *
 * At tablet widths (768-1024px) wide tables keep their readable column widths
 * and scroll inside this box instead of pushing controls outside the viewport.
 * Give the inner <table> a min-width (e.g. `min-w-[960px]`) so columns do not
 * get squeezed. The region is focusable so keyboard users can scroll it with
 * the arrow keys.
 */
export const ResponsiveTableContainer: React.FC<ResponsiveTableContainerProps> = ({
  children,
  label = 'Bảng dữ liệu (cuộn ngang để xem thêm cột)',
  className = '',
}) => (
  <div
    role="region"
    aria-label={label}
    tabIndex={0}
    className={`w-full max-w-full overflow-x-auto overscroll-x-contain focus:outline-none focus-visible:ring-2 focus-visible:ring-[#78C2AD]/40 ${className}`}
  >
    {children}
  </div>
);

export default ResponsiveTableContainer;
