import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { AppLayout, FocusLayout } from './components/Layout';
import { Spinner } from './components/ui';
import { AuthProvider, useAuth } from './lib/auth';
import { Register, SignIn, Verify } from './pages/Auth';
import Home from './pages/Home';
import Landing from './pages/Landing';
import NotFound from './pages/NotFound';
import PracticeSetup from './pages/PracticeSetup';

const PracticeRunner = lazy(() => import('./pages/PracticeRunner'));
const Results = lazy(() => import('./pages/Results'));
const History = lazy(() => import('./pages/History'));
const Progress = lazy(() => import('./pages/Progress'));
const TrickyWords = lazy(() => import('./pages/TrickyWords'));
const Settings = lazy(() => import('./pages/Settings'));
const Help = lazy(() => import('./pages/Help'));
const Admin = lazy(() => import('./pages/Admin'));

function Loading() {
  return (
    <div className="grid min-h-[50dvh] place-items-center">
      <Spinner className="size-8 text-honey-600" />
    </div>
  );
}

function RequireUser({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { me, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Loading />;
  if (!me) return <Navigate to="/signin" replace state={{ from: loc.pathname }} />;
  if (admin && me.role !== 'admin') return <Navigate to="/home" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/register" element={<Register />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="/verify" element={<Verify />} />
            <Route element={<RequireUser><AppLayout /></RequireUser>}>
              <Route path="/home" element={<Home />} />
              <Route path="/practice/new" element={<PracticeSetup />} />
              <Route path="/sessions/:id" element={<Results />} />
              <Route path="/history" element={<History />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/tricky-words" element={<TrickyWords />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/help" element={<Help />} />
              <Route path="/admin" element={<RequireUser admin><Admin /></RequireUser>} />
            </Route>
            <Route element={<RequireUser><FocusLayout /></RequireUser>}>
              <Route path="/practice/:id" element={<PracticeRunner />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
