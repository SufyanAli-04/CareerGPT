import React, { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Shell } from './AppShell';
import { InsideShell } from './InsideShell';
import { PageSkeleton, RouteErrorBoundary } from './PageState';
import { preloadAppPages } from '../../routes/protectedRoutes';

const skeletonFor = (pathname: string) =>
  pathname === '/chatbot' ? 'chat'
  : pathname === '/admin/dashboard' ? 'admin-dash'
  : pathname.startsWith('/admin/') ? 'list'
  : pathname === '/profile' || pathname === '/settings' ? 'form'
  : pathname === '/notes' || pathname === '/roadmap' ? 'list'
  : 'cards';

/**
 * One persistent shell for every tool page, profile and settings. The sidebar mounts once; only the content
 * area swaps. While a page's code is still loading the content area shows a matching skeleton immediately.
 */
const AppLayout: React.FC = () => {
  const { pathname } = useLocation();

  // Warm every tool page's code in the background so later switches are instant.
  useEffect(() => {
    const idle = (window as any).requestIdleCallback as undefined | ((cb: () => void) => number);
    const t = idle ? idle(preloadAppPages) : window.setTimeout(preloadAppPages, 1200);
    return () => { if (!idle) window.clearTimeout(t as number); };
  }, []);

  return (
    <InsideShell.Provider value>
      <Shell wide={pathname === '/chatbot'}>
        <RouteErrorBoundary key={pathname}>
          <Suspense fallback={<PageSkeleton variant={skeletonFor(pathname)} />}>
            <Outlet />
          </Suspense>
        </RouteErrorBoundary>
      </Shell>
    </InsideShell.Provider>
  );
};

export default AppLayout;
