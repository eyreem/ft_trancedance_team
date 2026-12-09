import { canOpenManagementPage, managementHome, roomAndBookingManagers } from './permissions';

import { useContext } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';

import { accountError, accountStatus, SessionContext, useSession } from './Session';

import { login, register } from './api/auth';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import AccountStatus from './pages/auth/AccountStatus';
import type { LoginValues, RegistrationValues } from './pages/auth/authTypes';

import RequireStudent from './pages/student/RequireStudent';
import StudentWorkspace from './pages/student/StudentWorkspace';
import type { StudentPage } from './pages/student/studentTypes';

import AdminRoutes from './pages/admin/AdminRoutes';

import Home from './pages/public/Home';
import LegalPage from './pages/public/LegalPage';

import { Alert, Button, Spinner } from './components';
import { apiErrorText } from './i18n/apiErrors';
import { studentText } from './i18n/student';
import { useLanguage } from './i18n/useLanguage';


export default function App() {
  const session = useSession();
  return (
    <SessionContext.Provider value={session}>
      <AppRoutes />
    </SessionContext.Provider>
  );
}


function AppRoutes() {
  const session = useContext(SessionContext)!;
  const { language } = useLanguage();

  const location = useLocation();
  const navigate = useNavigate();
  const hash = location.hash.slice(1);

  const adminPath = location.pathname === '/admin' || location.pathname.startsWith('/admin/');

  async function handleLogin(values: LoginValues) {
    try {
      const user = await login(values);
      const status = accountStatus(user);
      if (status) {
        navigate('/#account/' + status, { state: { accountStatus: status } });
      } else if (roomAndBookingManagers.includes(user.role)) {
        navigate(managementHome(user.role));
      } else {
        navigate('/#rooms');                        
      }
    } catch (error) {
      const status = accountError(error);
      if (!status) throw error;
      navigate('/#account/' + status, { state: { accountStatus: status } });
    }
  }

  async function handleRegister(values: RegistrationValues) {
    await register(values);
    navigate('/#account/pending', { state: { accountStatus: 'pending' } });
  }

  if (adminPath) return <RequireManagement />;

  const student = getStudentPage(hash);
  if (student) return <RequireStudent><StudentWorkspace page={student} /></RequireStudent>;

  if (!hash || hash === 'home') return <Home />;
  if (hash === 'privacy' || hash === 'terms') return <LegalPage kind={hash} />;

  if (hash === 'auth/login') return <Login onSubmit={handleLogin} />;
  if (hash === 'auth/register') return <Register onSubmit={handleRegister} />;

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

  return <AccountStatus kind="notFound" />;
}


function getStudentPage(hash: string): StudentPage | undefined {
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

function RequireManagement() {
  const { pathname } = useLocation();
  const session = useContext(SessionContext)!;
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
  if (!roomAndBookingManagers.includes(user.role)) return <Navigate to="/#rooms" replace />;
  if (!canOpenManagementPage(user.role, pathname)) return <Navigate to={managementHome(user.role)} replace />;

  return <>
    {session.checking && <Spinner label={text.loadingSession} />}
    <div key={user.id} hidden={session.checking} inert={session.checking}><AdminRoutes /></div>
  </>;
}
