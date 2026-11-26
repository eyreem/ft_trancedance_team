import type { ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { logout, type ApiUser } from '../../api/auth';
import { ApiError } from '../../api/http';
import { Alert, Button, Spinner } from '../../components';
import { useApiQuery } from '../../hooks/useApiQuery';
import { apiErrorText } from '../../i18n/apiErrors';
import { studentText } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import AccountStatus, { type AccountStatusKind } from '../auth/AccountStatus';
import { StudentSession } from './StudentSession';

const blocked: Partial<Record<ApiUser['status'], AccountStatusKind>> = {
  PENDING: 'pending', SUSPENDED: 'suspended', REJECTED: 'rejected',
};

export default function RequireStudent({ children }: { children: ReactNode }) {
  const session = useApiQuery<ApiUser>('auth/me');
  const navigate = useNavigate();
  const { language } = useLanguage();
  const text = studentText[language];
  const user = session.data;

  if (session.error instanceof ApiError && session.error.status === 401) {
    return <Navigate to="/#auth/login" replace />;
  }
  if (session.error) {
    return <Alert variant="danger" role="alert">
      {apiErrorText(session.error, language)}
      <Button onClick={session.reload}>{text.retry}</Button>
    </Alert>;
  }
  if (!user) return <Spinner label={text.loading} />;
  const kind = blocked[user.status];
  if (kind) return <AccountStatus kind={kind} loading={session.loading} onCheckStatus={session.reload} />;
  if (user.role === 'ADMIN') return <Navigate to="/admin/overview" replace />;

  async function signOut() {
    await logout();
    navigate('/#auth/login', { replace: true });
  }

  return <StudentSession.Provider key={user.id} value={{ user, signOut, refresh: session.reload }}>
    {children}
  </StudentSession.Provider>;
}
