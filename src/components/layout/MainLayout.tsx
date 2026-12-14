import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import MobileBottomNav from './MobileBottomNav';
import { ErrorBoundary } from '../common/ErrorBoundary';
import ActiveAcademicYearGuard from '../common/ActiveAcademicYearGuard';

export const MainLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      {/* min-w-0 lets the content column shrink below its children's intrinsic width,
          so wide tables scroll inside their own overflow-x-auto wrappers instead of
          pushing the whole page wider than the viewport (NFR-21). */}
      <div className="flex flex-1 min-w-0 w-full">
        <Sidebar />
        <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 pb-20 md:pb-8 overflow-y-auto max-w-7xl mx-auto w-full">
          <ErrorBoundary>
            <ActiveAcademicYearGuard>
              <Outlet />
            </ActiveAcademicYearGuard>
          </ErrorBoundary>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
};

export default MainLayout;

