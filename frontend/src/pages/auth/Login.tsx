import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { accountError, accountStatus } from '../../auth/Session';
import { login } from '../../api/auth';
import { ApiError } from '../../api/http';
import { Button, Input } from '../../components';
import { apiErrorText } from '../../language/translations/apiErrors';
import { authText } from '../../language/translations/auth';
import { useLanguage } from '../../language/useLanguage';
import { managementHome, roomAndBookingManagers } from '../../auth/permissions';
import { SiteCallout } from '../public/SiteChrome';
import AuthLayout from './AuthLayout';
import PasswordInput from '../../components/PasswordInput';
import type { LoginValues } from '../../api/auth';
import { validateLogin, type LoginErrors } from '../../auth/authValidation';

export default function Login() {
  const navigate = useNavigate();
  const { language, setLanguage } = useLanguage();
  const text = authText[language];
  const [values, setValues] = useState<LoginValues>({ email: '', password: '' });
  const [errors, setErrors] = useState<LoginErrors>({});
  const [busy, setBusy] = useState(false);
  const [submissionError, setSubmissionError] = useState<unknown>();
  const [credentialsRejected, setCredentialsRejected] = useState(false);

  function validate() {
    const next = validateLogin(values, {
      required: text.fieldRequired,
      email: text.emailInvalid,
      passwordRule: text.passwordRuleError,
      passwordMismatch: text.passwordMismatch,
      terms: text.termsRequired,
      tooLong: text.passwordTooLong,
    });
    setErrors(next);
    const firstInvalid = (['email', 'password'] as const).find((field) => next[field]);
    if (firstInvalid) document.getElementById(`login-${firstInvalid}`)?.focus();
    return !firstInvalid;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !validate()) return;
    setBusy(true);
    setSubmissionError(undefined);
    setCredentialsRejected(false);
    try {
      const user = await login({ email: values.email.trim(), password: values.password });
      const status = accountStatus(user);
      if (status) {
        navigate(`/account/${status}`, { state: { accountStatus: status } });
        return;
      }
      const destination = roomAndBookingManagers.includes(user.role) ? managementHome(user.role) : '/rooms';
      navigate(destination);
    } catch (failure) {
      const status = accountError(failure);
      if (status) {
        navigate(`/account/${status}`, { state: { accountStatus: status } });
        return;
      }
      setSubmissionError(failure);
      setCredentialsRejected(failure instanceof ApiError && failure.code === 'INVALID_CREDENTIALS');
    } finally {
      setBusy(false);
    }
  }

  const wrongCredentials = submissionError instanceof ApiError && submissionError.code === 'INVALID_CREDENTIALS';
  const errorMessage = (wrongCredentials ? text.invalidCredentials : submissionError ? apiErrorText(submissionError, language) : undefined);

  return (
    <AuthLayout language={language} onLanguageChange={setLanguage}>
      <div className="auth-heading">
        <h1>{text.loginTitle}</h1>
        <p>{text.loginHint}</p>
      </div>

      {errorMessage && (
        <SiteCallout tone="danger" role="alert" id="login-error" title={text.errorTitle}>
          {errorMessage}
        </SiteCallout>
      )}

      <form className="auth-form" noValidate onSubmit={submit}>
        <fieldset disabled={busy}>
          <div className="auth-fields">
            <Input
              id="login-email"
              type="email"
              dir="ltr"
              label={text.email}
              value={values.email}
              error={errors.email}
              invalid={credentialsRejected}
              aria-describedby={credentialsRejected ? 'login-error' : undefined}
              required
              maxLength={254}
              autoComplete="email"
              inputMode="email"
              onChange={(event) => {
                setValues({ ...values, email: event.target.value });
                setErrors({ ...errors, email: undefined });
                setCredentialsRejected(false);
              }}
            />
            <PasswordInput
              id="login-password"
              showPassword={text.showPassword}
              hidePassword={text.hidePassword}
              label={text.password}
              value={values.password}
              error={errors.password}
              invalid={credentialsRejected}
              aria-describedby={credentialsRejected ? 'login-error' : undefined}
              required
              autoComplete="current-password"
              onChange={(event) => {
                setValues({ ...values, password: event.target.value });
                setErrors({ ...errors, password: undefined });
                setCredentialsRejected(false);
              }}
            />
          </div>
          <Button className="w-100" type="submit" loading={busy}>
            {busy ? text.loginLoading : text.loginSubmit}
          </Button>
        </fieldset>
      </form>

      <p className="auth-switch">
        {text.newToBookIt} <Link to="/auth/register">{text.goToRegister}</Link>
      </p>
    </AuthLayout>
  );
}
