import { useContext, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { accountError, accountStatus, SessionContext } from '../../Session';
import { Alert, Button, Spinner } from '../../components';
import { apiErrorText } from '../../i18n/apiErrors';
import { studentText } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import { canOpenManagementPage, managementHome, roomAndBookingManagers } from '../../permissions';
import AccountStatus from '../auth/AccountStatus';

export default function RequireManagement({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { user, checking, error, refresh } = useContext(SessionContext)!;
  const { language } = useLanguage();
  const text = studentText[language];
  const status = accountStatus(user) ?? accountError(error);

  if (checking && !user) return <Spinner label={text.loadingSession} />;
  if (status) return <AccountStatus kind={status} />;
  if (error) {
    return <Alert variant="danger" role="alert">
      {apiErrorText(error, language)}
      <Button onClick={refresh}>{text.retrySession}</Button>
    </Alert>;
  }
  if (!user) return <Navigate to="/auth/login" replace />;
  if (!roomAndBookingManagers.includes(user.role)) return <Navigate to="/rooms" replace />;
  if (!canOpenManagementPage(user.role, pathname)) return <Navigate to={managementHome(user.role)} replace />;

  return <>
    {checking && <Spinner label={text.loadingSession} />}
    <div key={user.id} hidden={checking} inert={checking}>{children}</div>
  </>;
}
