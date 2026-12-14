import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Skeleton } from '../components/ui/Skeleton';
import { ProtectedRoute, PublicOnlyRoute } from './ProtectedRoute';

const LoginPage = lazy(() =>
  import('../features/auth/LoginPage').then((m) => ({
    default: m.LoginPage,
  }))
);
const RegisterPage = lazy(() =>
  import('../features/auth/RegisterPage').then((m) => ({
    default: m.RegisterPage,
  }))
);
const DashboardPage = lazy(() =>
  import('../features/dashboard/DashboardPage').then((m) => ({
    default: m.DashboardPage,
  }))
);
const TopicsPage = lazy(() =>
  import('../features/topics/TopicsPage').then((m) => ({
    default: m.TopicsPage,
  }))
);
const PipelinePage = lazy(() =>
  import('../features/pipeline/PipelinePage').then((m) => ({
    default: m.PipelinePage,
  }))
);
const ContentWorkspacePage = lazy(() =>
  import('../features/briefs/ContentWorkspacePage').then((m) => ({
    default: m.ContentWorkspacePage,
  }))
);
const CategoriesPage = lazy(() =>
  import('../features/categories/CategoriesPage').then((m) => ({
    default: m.CategoriesPage,
  }))
);
const SettingsPage = lazy(() =>
  import('../features/settings/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  }))
);

function RouteFallback() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading page">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}

export function Router() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route
            path="/login"
            element={
              <Suspense fallback={<RouteFallback />}>
                <LoginPage />
              </Suspense>
            }
          />
          <Route
            path="/register"
            element={
              <Suspense fallback={<RouteFallback />}>
                <RegisterPage />
              </Suspense>
            }
          />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route
              path="/"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <DashboardPage />
                </Suspense>
              }
            />
            <Route
              path="/topics"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <TopicsPage />
                </Suspense>
              }
            />
            <Route
              path="/pipeline"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <PipelinePage />
                </Suspense>
              }
            />
            <Route
              path="/pipeline/:id"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <ContentWorkspacePage />
                </Suspense>
              }
            />
            <Route
              path="/categories"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <CategoriesPage />
                </Suspense>
              }
            />
            <Route
              path="/settings"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SettingsPage />
                </Suspense>
              }
            />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
