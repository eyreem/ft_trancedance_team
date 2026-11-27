import { apiErrorText } from '../../i18n/apiErrors';
import { useState, type FormEvent } from 'react';
import { Alert, Button, Input, Spinner } from '../../components';
import { authText } from '../../i18n/auth';
import { useLanguage } from '../../i18n/useLanguage';
import AuthLayout from './AuthLayout';
import type { AuthPageProps, LoginValues } from './authTypes';
import { validateLogin, type LoginErrors } from './authValidation';

type LoginProps = AuthPageProps & {
  onSubmit?: (values: LoginValues) => void | Promise<void>;
};

export default function Login(properties: LoginProps = {}) {
  const { language: providedLanguage, onLanguageChange, onSubmit, loading = false, error } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = authText[language];
  const [values, setValues] = useState<LoginValues>({ email: '', password: '' });
  const [errors, setErrors] = useState<LoginErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<unknown>();
  const [previewSubmitted, setPreviewSubmitted] = useState(false);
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
    setPreviewSubmitted(false);
    try {
      if (onSubmit) {
        await onSubmit({ email: values.email.trim(), password: values.password });
      } else {
        setPreviewSubmitted(true);
      }
    } catch (error) {
      setSubmissionError(error);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout language={language} onLanguageChange={setLanguage}>
      <div className="auth-heading">
        <p className="eyebrow">{text.welcome}</p>
        <h1>{text.loginTitle}</h1>
        <p>{text.loginHint}</p>
      </div>

      {!onSubmit && <div className="auth-preview-label">{text.authPreview}</div>}
      {(error || Boolean(submissionError)) && (
        <Alert variant="danger" role="alert">
          <strong>{onSubmit ? text.liveErrorTitle : text.submissionErrorTitle}</strong>
          <p>{error || apiErrorText(submissionError, language)}</p>
        </Alert>
      )}
      {previewSubmitted && <Alert variant="info" role="status">{text.loginPreviewResult}</Alert>}

      <form className="auth-form" noValidate onSubmit={submit}>
        <fieldset disabled={busy}>
          <Input
            id="login-email"
            type="email"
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
          <Input
            id="login-password"
            type="password"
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
            {busy ? (onSubmit ? text.liveLoadingLogin : text.loadingLogin) : text.goToLogin}
          </Button>
        </fieldset>
      </form>

      <p className="auth-switch">
        {text.newToBookIt} <a href="#auth/register">{text.goToRegister}</a>
      </p>
      {loading && <Spinner label={(onSubmit ? text.liveLoadingLogin : text.loadingLogin)} />}
    </AuthLayout>
  );
}
