import { Navigate, useLocation, useNavigate } from 'react-router';
import { login, register } from './api/auth';
import { ApiError } from './api/http';
import AdminRoutes from './pages/admin/AdminRoutes';
import AccountStatus, { type AccountStatusKind } from './pages/auth/AccountStatus';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Home from './pages/public/Home';
import LegalPage from './pages/public/LegalPage';
import StudentPreview, { type StudentPage } from './pages/student/StudentPreview';
import RequireStudent from './pages/student/RequireStudent';
import StudentWorkspace from './pages/student/StudentWorkspace';

const accountErrors: Partial<Record<string, AccountStatusKind>> = {
  ACCOUNT_PENDING: 'pending',
  ACCOUNT_REJECTED: 'rejected',
  ACCOUNT_SUSPENDED: 'suspended',
};

function studentPage(hash: string, preview: boolean): StudentPage | undefined {
  if (hash.startsWith('rooms/')) {
    const id = hash.slice('rooms/'.length);
    try {
      return { area: 'student', section: 'rooms', roomId: decodeURIComponent(id) };
    } catch {
      return { area: 'student', section: 'rooms', roomId: id };
    }
  }
  if (hash === 'booking/review') return { area: 'booking', page: 'review' };
  if (hash === 'booking/success') return { area: 'booking', page: 'success' };
  if (hash === 'rooms' || hash === 'bookings' || hash === 'notifications' || hash === 'activity') {
    return { area: 'student', section: hash };
  }
  if (!preview) return;
  const [section, state] = hash.split('/');
  if (
    (section === 'bookings' && (state === 'loading' || state === 'error' || state === 'cancel-error')) ||
    (section === 'notifications' && (state === 'loading' || state === 'error' || state === 'empty' || state === 'no-unread' || state === 'mark-error')) ||
    (section === 'activity' && (state === 'loading' || state === 'error' || state === 'empty'))
  ) {
    const aliases = { 'cancel-error': 'cancelError', 'mark-error': 'markError', 'no-unread': 'noUnread' } as const;
    return { area: 'student', section, state: state in aliases ? aliases[state as keyof typeof aliases] : state as 'loading' | 'error' | 'empty' };
  }
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const rawHash = location.hash.slice(1);
  const preview = rawHash.startsWith('preview/');
  const hash = preview ? rawHash.slice('preview/'.length) : rawHash;

  if (location.pathname === '/admin' || location.pathname.startsWith('/admin/')) return <AdminRoutes />;
  if (hash === 'admin' || hash.startsWith('admin/')) return <Navigate to={'/' + hash} replace />;

  const student = studentPage(hash, preview);
  if (student) {
    if (preview) return <StudentPreview page={student} />;
    return <RequireStudent><StudentWorkspace page={student} /></RequireStudent>;
  }

  if (!hash || hash === 'home') return <Home />;
  if (hash === 'privacy' || hash === 'terms') return <LegalPage kind={hash} />;
  if (hash === 'legal/privacy' || hash === 'legal/terms') {
    return <LegalPage kind={hash === 'legal/privacy' ? 'privacy' : 'terms'} />;
  }
  if (hash === 'auth/login' || (preview && hash.startsWith('auth/login/'))) {
    return (
      <Login
        loading={preview && hash.endsWith('/loading')}
        error={preview && hash.endsWith('/error') ? 'Preview error: sign-in is unavailable.' : undefined}
        onSubmit={preview ? undefined : async (values) => {
          try {
            const user = await login(values);
            navigate(user.role === 'ADMIN' ? '/admin/overview' : '/#rooms');
          } catch (error) {
            const kind = error instanceof ApiError && error.code ? accountErrors[error.code] : undefined;
            if (!kind) throw error;
            navigate('/#account/' + kind);
          }
        }}
      />
    );
  }
  if (rawHash === 'auth/register') {
    return (
      <Register
        key="register"
        onSubmit={async (values) => {
          const user = await register(values);
          if (!user?.id || user.role !== 'STUDENT' || user.status !== 'PENDING') {
            throw new Error('Unexpected registration response');
          }
          navigate('/#account/pending');
        }}
      />
    );
  }
  if (preview && (hash === 'auth/register' || hash === 'auth/register/loading' || hash === 'auth/register/error')) {
    return (
      <Register
        key={rawHash}
        preview
        loading={hash.endsWith('/loading')}
        error={hash.endsWith('/error') ? 'Preview error: account requests are unavailable.' : undefined}
      />
    );
  }
  if (hash === 'account/pending' || hash === 'account/rejected' || hash === 'account/suspended') {
    return <AccountStatus key={hash} kind={hash === 'account/pending' ? 'pending' : hash === 'account/rejected' ? 'rejected' : 'suspended'} preview={preview} />;
  }
  return <AccountStatus kind={hash === 'access-denied' ? 'forbidden' : 'notFound'} preview={preview} />;
}
