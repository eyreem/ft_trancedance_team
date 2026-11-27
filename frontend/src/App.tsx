import { useContext, useEffect, useRef } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { login, register } from './api/auth';
import { signalSessionChange } from './api/http';
import { Alert, Button, Spinner } from './components';
import { apiErrorText } from './i18n/apiErrors';
import { studentText } from './i18n/student';
import { useLanguage } from './i18n/useLanguage';
import AdminRoutes from './pages/admin/AdminRoutes';
import AccountStatus from './pages/auth/AccountStatus';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Home from './pages/public/Home';
import LegalPage from './pages/public/LegalPage';
import RequireStudent from './pages/student/RequireStudent';
import StudentWorkspace from './pages/student/StudentWorkspace';
import { accountError, accountStatus, StudentSession, useStudentSession } from './pages/student/StudentSession';
import type { StudentPage } from './pages/student/studentTypes';

function studentPage(hash: string): StudentPage | undefined {
  const room = /^rooms\/([^/]+)$/.exec(hash);
  const receipt = /^booking\/success(?:\/([^/]+))?$/.exec(hash);
  try {
    if (room) return { area: 'student', section: 'rooms', roomId: decodeURIComponent(room[1]) };
    if (receipt) return { area: 'booking', page: 'success', bookingId: receipt[1] && decodeURIComponent(receipt[1]) };
  } catch {
    return;
  }
  if (hash === 'booking/review') return { area: 'booking', page: 'review' };
  if (hash === 'rooms' || hash === 'bookings' || hash === 'notifications' || hash === 'activity') {
    return { area: 'student', section: hash };
  }
}

export default function App() {
  const session = useStudentSession();
  return <StudentSession.Provider value={session}><Routes /></StudentSession.Provider>;
}

function Routes() {
  const session = useContext(StudentSession)!;
  const { language } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const hash = location.hash.slice(1);
  const adminPath = location.pathname === '/admin' || location.pathname.startsWith('/admin/');
  const wasInAdmin = useRef(adminPath);
  useEffect(() => {
    if (wasInAdmin.current && !adminPath && hash === 'auth/login') signalSessionChange(true);
    wasInAdmin.current = adminPath;
  }, [adminPath, hash]);

  if (adminPath) return <AdminSessionBoundary />;
  if (hash === 'admin' || hash.startsWith('admin/')) return <Navigate to={'/' + hash} replace />;

  const student = studentPage(hash);
  if (student) return <RequireStudent><StudentWorkspace page={student} /></RequireStudent>;

  if (!hash || hash === 'home') return <Home />;
  if (hash === 'privacy' || hash === 'terms') return <LegalPage kind={hash} />;
  if (hash === 'legal/privacy' || hash === 'legal/terms') {
    return <LegalPage kind={hash === 'legal/privacy' ? 'privacy' : 'terms'} />;
  }
  if (hash === 'auth/login') {
    return <Login onSubmit={async (values) => {
      try {
        const user = await login(values);
        const kind = accountStatus(user);
        if (kind) navigate('/#account/' + kind, { state: { accountStatus: kind } });
        else navigate(user.role === 'ADMIN' ? '/admin/overview' : '/#rooms');
      } catch (error) {
        const kind = accountError(error);
        if (!kind) throw error;
        navigate('/#account/' + kind, { state: { accountStatus: kind } });
      }
    }} />;
  }
  if (hash === 'auth/register') {
    return <Register onSubmit={async (values) => {
      const user = await register(values);
      if (!user?.id || user.role !== 'STUDENT' || user.status !== 'PENDING') {
        throw new Error('Unexpected registration response');
      }
      navigate('/#account/pending', { state: { accountStatus: 'pending' } });
    }} />;
  }
  if (hash === 'account/pending' || hash === 'account/rejected' || hash === 'account/suspended') {
    const known = accountStatus(session.user) ?? accountError(session.error);
    if (known) return <AccountStatus kind={known} />;
    if (session.checking) return <Spinner label={studentText[language].loadingSession} />;
    const reported = location.state?.accountStatus;
    if ((reported === 'pending' || reported === 'rejected' || reported === 'suspended') && hash === 'account/' + reported) {
      return <AccountStatus kind={reported} />;
    }
    return <Navigate to="/#auth/login" replace />;
  }
  return <AccountStatus kind={hash === 'access-denied' ? 'forbidden' : 'notFound'} />;
}

function AdminSessionBoundary() {
  const session = useContext(StudentSession)!;
  const { language } = useLanguage();
  const text = studentText[language];
  const user = session.user;
  const status = accountStatus(user) ?? accountError(session.error);

  if (session.checking && !user) return <Spinner label={text.loadingSession} />;
  if (status) return <AccountStatus kind={status} />;
  if (session.error) return <Alert variant="danger" role="alert">
    {apiErrorText(session.error, language)}
    <Button onClick={session.refresh}>{text.retrySession}</Button>
  </Alert>;
  if (!user) return <Navigate to="/#auth/login" replace />;
  if (user.role !== 'ADMIN') return <Navigate to="/#rooms" replace />;

  return <>
    {session.checking && <Spinner label={text.loadingSession} />}
    <div key={user.id} hidden={session.checking} inert={session.checking}><AdminRoutes /></div>
  </>;
}
