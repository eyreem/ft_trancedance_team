import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router';
import Spinner from './components/Spinner';
import { useLanguage } from './language/useLanguage';
import { SessionContext, useSession } from './auth/Session';
import RequireManagement from './pages/admin/RequireManagement';
import AccountStatus from './pages/auth/AccountStatus';
import AccountStatusRoute from './pages/auth/AccountStatusRoute';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Home from './pages/public/Home';
import RequireStudent from './pages/student/RequireStudent';

const AdminRoutes = lazy(() => import('./pages/admin/AdminRoutes'));
const LegalPage = lazy(() => import('./pages/public/LegalPage'));
const ApiDemo = lazy(() => import('./pages/public/ApiDemo'));
const StudentWorkspace = lazy(() => import('./pages/student/StudentWorkspace'));

const loadingLabel = { en: 'Loading page…', fr: 'Chargement de la page…', ar: 'جارٍ تحميل الصفحة…' };

function RouteLoading() {
  const { language } = useLanguage();
  return <Spinner label={loadingLabel[language]} />;
}

export default function App() {
  const session = useSession();
  const loading = <RouteLoading />;

  return (
    <SessionContext.Provider value={session}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/home" element={<Home />} />
        <Route element={<Suspense fallback={loading}><Outlet /></Suspense>}>
          <Route path="/privacy" element={<LegalPage kind="privacy" />} />
          <Route path="/terms" element={<LegalPage kind="terms" />} />
          <Route path="/api-demo" element={<ApiDemo />} />
        </Route>
        <Route path="/auth/login" element={<Login />} />
        <Route path="/auth/register" element={<Register />} />
        <Route path="/account/pending" element={<AccountStatusRoute kind="pending" />} />
        <Route path="/account/rejected" element={<AccountStatusRoute kind="rejected" />} />
        <Route path="/account/suspended" element={<AccountStatusRoute kind="suspended" />} />

        <Route element={<Suspense fallback={loading}><RequireStudent /></Suspense>}>
          <Route path="/rooms/:roomId?" element={<StudentWorkspace page="rooms" />} />
          <Route path="/bookings" element={<StudentWorkspace page="bookings" />} />
          <Route path="/notifications" element={<Navigate to="/bookings" replace />} />
          <Route path="/activity" element={<StudentWorkspace page="activity" />} />
          <Route path="/booking/review" element={<StudentWorkspace page="review" />} />
          <Route path="/booking/success/:bookingId?" element={<StudentWorkspace page="success" />} />
        </Route>

        <Route path="/admin/*" element={
          <RequireManagement><Suspense fallback={loading}><AdminRoutes /></Suspense></RequireManagement>
        } />
        <Route path="*" element={<AccountStatus kind="notFound" />} />
      </Routes>
    </SessionContext.Provider>
  );
}
