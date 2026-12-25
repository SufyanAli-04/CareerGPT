import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';
import PublicRoute from './routes/PublicRoute';
import { landingRoute } from './routes/landingRoute';
import { publicRouteConfig } from './routes/publicRoutes';
import { protectedRouteConfig, appLayoutRouteConfig } from './routes/protectedRoutes';
import AppLayout from './components/Light/AppLayout';
import ScrollToTop from './components/Common/ScrollToTop';
import PageLoader from './components/Common/PageLoader';
import UpgradeModal from './components/Light/UpgradeModal';

// Import general public pages
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const TermsOfService = lazy(() => import('./pages/TermsOfService'));
const CookiePolicy = lazy(() => import('./pages/CookiePolicy'));
const HelpCenter = lazy(() => import('./pages/HelpCenter'));
const BookSession = lazy(() => import('./pages/BookSession'));
const Pricing = lazy(() => import('./pages/Pricing'));
const NotFound = lazy(() => import('./pages/NotFound'));

// ─── App Routes ───────────────────────────────────────────────────────────────
const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<PageLoader />}>
    <Routes>
      {/* Public Routes */}
      <Route element={<PublicRoute />}>
        {publicRouteConfig.map(({ path, element }) => (
          <Route key={path} path={path} element={element} />
        ))}
      </Route>

      {/* Protected Routes */}
      <Route element={<ProtectedRoute />}>
        {protectedRouteConfig.map(({ path, element }) => (
          <Route key={path} path={path} element={element} />
        ))}
        {/* One persistent shell: the sidebar mounts once and only the content swaps */}
        <Route element={<AppLayout />}>
          {appLayoutRouteConfig.map(({ path, element }) => (
            <Route key={path} path={path} element={element} />
          ))}
        </Route>
      </Route>

      {/* Landing Page */}
      <Route path={landingRoute.path} element={landingRoute.element} />
      <Route path="/book-session" element={<BookSession />} />
      <Route path="/pricing" element={<Pricing />} />

      {/* General Public Pages */}
      <Route path="/privacy" element={<PrivacyPolicy />} />
      <Route path="/terms" element={<TermsOfService />} />
      <Route path="/cookies" element={<CookiePolicy />} />
      <Route path="/help" element={<HelpCenter />} />

      {/* Unknown paths */}
      <Route path="*" element={<NotFound />} />
    </Routes>
    </Suspense>
  );
};

// ─── Root App ─────────────────────────────────────────────────────────────────
const App: React.FC = () => {
  return (
    // useTransitions off: the loading skeleton shows the instant you navigate, instead of the old page lingering.
    <BrowserRouter useTransitions={false}>
      <ScrollToTop />
      <AuthProvider>
        <AppRoutes />
        <UpgradeModal />
        <ToastContainer
          position="top-right"
          autoClose={3000}
          hideProgressBar={false}
          closeOnClick
          draggable
          pauseOnHover
          theme="light"
        />
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
