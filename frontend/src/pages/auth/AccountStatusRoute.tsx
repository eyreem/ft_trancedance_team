import { useContext } from 'react';
import { Navigate, useLocation } from 'react-router';
import { accountError, accountStatus, SessionContext } from '../../auth/Session';
import { Spinner } from '../../components';
import { studentText } from '../../language/translations/student';
import { useLanguage } from '../../language/useLanguage';
import AccountStatus from './AccountStatus';

type AccountStatusRouteProps = {
  kind: 'pending' | 'rejected' | 'suspended';
};

export default function AccountStatusRoute({ kind }: AccountStatusRouteProps) {
  const { user, error, checking } = useContext(SessionContext)!;
  const { state } = useLocation();
  const { language } = useLanguage();
  const status = accountStatus(user) ?? accountError(error);

  if (status) return <AccountStatus kind={status} />;
  if (checking) return <Spinner label={studentText[language].loadingSession} />;
  if (state?.accountStatus === kind) return <AccountStatus kind={kind} />;
  return <Navigate to="/auth/login" replace />;
}
