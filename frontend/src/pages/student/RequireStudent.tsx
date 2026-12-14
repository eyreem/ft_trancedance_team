import { useContext } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { accountError, accountStatus, SessionContext } from '../../auth/Session';
import { Alert, Button, Spinner } from '../../components';
import { apiErrorText } from '../../language/translations/apiErrors';
import { studentText } from '../../language/translations/student';
import { useLanguage } from '../../language/useLanguage';
import { managementHome, roomAndBookingManagers } from '../../auth/permissions';
import AccountStatus from '../auth/AccountStatus';

export default function RequireStudent() {
  const { user, checking, error, refresh } = useContext(SessionContext)!;
  const { language } = useLanguage();
  const text = studentText[language];
  const { pathname } = useLocation();
  const status = accountStatus(user) ?? accountError(error);

  if (checking && !user) return <Spinner label={text.loading} />;
  if (status) return <AccountStatus kind={status} />;
  if (error) {
    return <Alert variant="danger" role="alert">
      {apiErrorText(error, language)}
      <Button onClick={refresh}>{text.retry}</Button>
    </Alert>;
  }
  if (!user) return <Navigate to="/auth/login" replace />;
  if (user.status !== 'APPROVED') return <AccountStatus kind="forbidden" />;
  if (roomAndBookingManagers.includes(user.role)) {
    const adminPage = pathname.startsWith('/rooms') ? '/admin/rooms' : managementHome(user.role);
    return <Navigate to={adminPage} replace />;
  }

  return <>
    {checking && <Spinner label={text.loading} />}
    <div key={user.id} hidden={checking} inert={checking}><Outlet /></div>
  </>;
}
