import { apiErrorText } from '../../i18n/apiErrors';
import { useState, type FormEvent } from 'react';
import { Alert, Button, Input, Spinner } from '../../components';
import { authText } from '../../i18n/auth';
import { useLanguage } from '../../i18n/useLanguage';
import AuthLayout from './AuthLayout';
import PasswordInput from './PasswordInput';
import type { AuthPageProps, LoginValues } from './authTypes';
import { validateLogin, type LoginErrors } from './authValidation';

type LoginProps = AuthPageProps & {
  onSubmit: (values: LoginValues) => void | Promise<void>;
};

export default function Login(properties: LoginProps) {
  const { language: providedLanguage, onLanguageChange, onSubmit, loading = false, error } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = authText[language];
  const [values, setValues] = useState<LoginValues>({ email: '', password: '' });
  const [errors, setErrors] = useState<LoginErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<unknown>();
  const busy = loading || submitting;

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
    return Object.keys(next).length === 0;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !validate()) {
      return;
    }
    setSubmitting(true);
    setSubmissionError(undefined);
    try {
      await onSubmit({ email: values.email.trim(), password: values.password });
    } catch (error) {
      setSubmissionError(error);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout language={language} onLanguageChange={setLanguage}>
      <div className="auth-heading auth-login-heading">
        <h1>{text.loginTitle}</h1>
        <p>{text.loginHint}</p>
      </div>

      {(error || Boolean(submissionError)) && (
        <Alert variant="danger" role="alert">
          <strong>{text.liveErrorTitle}</strong>
          <p>{error || apiErrorText(submissionError, language)}</p>
        </Alert>
      )}

      <form className="auth-form" noValidate onSubmit={submit}>
        <fieldset disabled={busy}>
          <Input
            id="login-email"
            type="email"
            dir="ltr"
            label={text.email}
            value={values.email}
            error={errors.email}
            required
            maxLength={254}
            autoComplete="email"
            inputMode="email"
            onChange={(event) => {
              setValues({ ...values, email: event.target.value });
              setErrors({ ...errors, email: undefined });
            }}
          />
          <PasswordInput
            id="login-password"
            showPassword={text.showPassword}
            hidePassword={text.hidePassword}
            label={text.password}
            value={values.password}
            error={errors.password}
            required
            autoComplete="current-password"
            onChange={(event) => {
              setValues({ ...values, password: event.target.value });
              setErrors({ ...errors, password: undefined });
            }}
          />
          <Button className="auth-submit" type="submit" loading={busy}>
            {busy ? text.liveLoadingLogin : text.goToLogin}
          </Button>
        </fieldset>
      </form>

      <p className="auth-switch">
        {text.newToBookIt} <a href="#auth/register">{text.goToRegister}</a>
      </p>
      {loading && <Spinner label={text.liveLoadingLogin} />}
    </AuthLayout>
  );
}
