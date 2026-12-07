import { managementHome, roomAndBookingManagers } from '../../permissions';
import { useContext, type ReactNode } from 'react';
import { Navigate } from 'react-router';
import { Alert, Button, Spinner } from '../../components';
import { apiErrorText } from '../../i18n/apiErrors';
import { studentText } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import AccountStatus from '../auth/AccountStatus';
import { accountError, accountStatus, SessionContext } from '../../Session';

export default function RequireStudent({ children }: { children: ReactNode }) {
  const session = useContext(SessionContext)!;
  const { language } = useLanguage();
  const text = studentText[language];
  const user = session.user;
  const kind = accountStatus(user) ?? accountError(session.error);

  if (session.checking && !user) return <Spinner label={text.loading} />;
  if (kind) return <AccountStatus kind={kind} />;
  if (session.error) {
    return <Alert variant="danger" role="alert">
      {apiErrorText(session.error, language)}
      <Button onClick={session.refresh}>{text.retry}</Button>
    </Alert>;
  }
  if (!user) return <Navigate to="/#auth/login" replace />;
  if (user.status !== 'APPROVED') return <AccountStatus kind="forbidden" />;
  if (roomAndBookingManagers.includes(user.role)) return <Navigate to={managementHome(user.role)} replace />;

  return <>
    {session.checking && <Spinner label={text.loading} />}
    <div key={user.id} hidden={session.checking} inert={session.checking}>{children}</div>
  </>;
}
