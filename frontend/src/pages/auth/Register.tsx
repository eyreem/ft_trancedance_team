import { useState, type FormEvent, type ReactNode } from 'react';
import { Alert, Button, Checkbox, Input, Spinner } from '../../components';
import { authText } from '../../i18n/auth';
import { useLanguage } from '../../i18n/useLanguage';
import AuthLayout from './AuthLayout';
import type { AuthPageProps, RegistrationValues } from './authTypes';
import {
  validateRegistration,
  type RegistrationErrors,
  type RegistrationFormValues,
} from './authValidation';

type RegisterProps = AuthPageProps & {
  onSubmit?: (values: RegistrationValues) => void | Promise<void>;
};

export default function Register(properties: RegisterProps = {}) {
  const { language: providedLanguage, onLanguageChange, onSubmit, loading = false, error } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = authText[language];
  const [values, setValues] = useState<RegistrationFormValues>({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
  });
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const [previewSubmitted, setPreviewSubmitted] = useState(false);
  const busy = loading || submitting;

  function validate() {
    const next = validateRegistration(values, {
      required: text.fieldRequired,
      email: text.emailInvalid,
      passwordRule: text.passwordRuleError,
      passwordMismatch: text.passwordMismatch,
      terms: text.termsRequired,
    });
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !validate()) return;
    setSubmitting(true);
    setSubmissionError('');
    setPreviewSubmitted(false);
    try {
      if (onSubmit) {
        await onSubmit({
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          password: values.password,
          acceptedTerms: true,
        });
      } else {
        setPreviewSubmitted(true);
      }
    } catch {
      setSubmissionError(text.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  }

  const termsLabel = text.termsAcceptance
    .split(/({terms}|{privacy})/)
    .map<ReactNode>((part) => {
      if (part === '{terms}') return <a key="terms" href="#terms">{text.terms}</a>;
      if (part === '{privacy}') return <a key="privacy" href="#privacy">{text.privacy}</a>;
      return part;
    });

  return (
    <AuthLayout language={language} onLanguageChange={setLanguage}>
      <div className="auth-heading">
        <p className="eyebrow">{text.authPreview}</p>
        <h1>{text.getAccess}</h1>
        <p>{text.getAccessHint}</p>
      </div>

      {(error || submissionError) && (
        <Alert variant="danger" role="alert">
          <strong>{text.submissionErrorTitle}</strong>
          <p>{error || submissionError}</p>
        </Alert>
      )}
      {previewSubmitted && <Alert variant="info" role="status">{text.previewRequestResult}</Alert>}

      <form className="auth-form auth-register-form" noValidate onSubmit={submit}>
        <fieldset disabled={busy}>
          <Input
            id="register-full-name"
            label={text.fullName}
            value={values.fullName}
            error={errors.fullName}
            required
            autoComplete="name"
            onChange={(event) => {
              setValues({ ...values, fullName: event.target.value });
              setErrors({ ...errors, fullName: undefined });
            }}
          />
          <Input
            id="register-email"
            type="email"
            label={text.email}
            value={values.email}
            error={errors.email}
            required
            autoComplete="email"
            inputMode="email"
            onChange={(event) => {
              setValues({ ...values, email: event.target.value });
              setErrors({ ...errors, email: undefined });
            }}
          />
          <Input
            id="register-password"
            type="password"
            label={text.password}
            value={values.password}
            error={errors.password}
            hint={text.passwordRule}
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            onChange={(event) => {
              setValues({ ...values, password: event.target.value });
              setErrors({ ...errors, password: undefined, confirmPassword: undefined });
            }}
          />
          <Input
            id="register-confirm-password"
            type="password"
            label={text.confirmPassword}
            value={values.confirmPassword}
            error={errors.confirmPassword}
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            onChange={(event) => {
              setValues({ ...values, confirmPassword: event.target.value });
              setErrors({ ...errors, confirmPassword: undefined });
            }}
          />
          <div className="auth-terms">
            <Checkbox
              id="register-terms"
              label={termsLabel}
              checked={values.acceptedTerms}
              required
              aria-invalid={Boolean(errors.acceptedTerms)}
              aria-describedby={errors.acceptedTerms ? 'register-terms-error' : undefined}
              onChange={(event) => {
                setValues({ ...values, acceptedTerms: event.target.checked });
                setErrors({ ...errors, acceptedTerms: undefined });
              }}
            />
            {errors.acceptedTerms && (
              <div id="register-terms-error" className="auth-inline-error" role="alert">
                {errors.acceptedTerms}
              </div>
            )}
          </div>
          <Button className="auth-submit" type="submit" loading={busy}>
            {busy ? text.loadingRegister : text.requestAccess}
          </Button>
        </fieldset>
      </form>

      <p className="auth-switch">
        {text.alreadyRegistered} <a href="#auth/login">{text.goToLogin}</a>
      </p>
      {loading && <Spinner label={text.loadingRegister} />}
    </AuthLayout>
  );
}
