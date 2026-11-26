import { apiErrorText } from '../../i18n/apiErrors';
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

type RegisterProps = Omit<AuthPageProps, 'preview'> & (
  | { preview: true; onSubmit?: never }
  | { preview?: false; onSubmit: (values: RegistrationValues) => Promise<void> }
);

export default function Register(properties: RegisterProps) {
  const { language: providedLanguage, onLanguageChange, loading = false, error, preview } = properties;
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
  const [submissionError, setSubmissionError] = useState<unknown>();
  const [previewSubmitted, setPreviewSubmitted] = useState(false);
  const busy = loading || submitting;

  function validate() {
    const next = validateRegistration(values, {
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
    if (busy || !validate()) return;
    setSubmitting(true);
    setSubmissionError(undefined);
    setPreviewSubmitted(false);
    try {
      if (properties.preview) {
        setPreviewSubmitted(true);
      } else {
        await properties.onSubmit({
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          password: values.password,
          acceptedTerms: true,
        });
      }
    } catch (error) {
      setSubmissionError(error);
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
        <p className="eyebrow">{preview ? text.authPreview : text.accountAccess}</p>
        <h1>{text.getAccess}</h1>
        <p>{text.getAccessHint}</p>
      </div>

      {(error || Boolean(submissionError)) && (
        <Alert variant="danger" role="alert">
          <strong>{preview ? text.submissionErrorTitle : text.liveErrorTitle}</strong>
          <p>{error || apiErrorText(submissionError, language)}</p>
        </Alert>
      )}
      {preview && previewSubmitted && <Alert variant="info" role="status">{text.previewRequestResult}</Alert>}

      <form className="auth-form auth-register-form" noValidate onSubmit={submit}>
        <fieldset disabled={busy}>
          <Input
            id="register-full-name"
            label={text.fullName}
            value={values.fullName}
            error={errors.fullName}
            required
            maxLength={120}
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
            maxLength={254}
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
            maxLength={72}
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
            maxLength={72}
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
            {busy ? (preview ? text.loadingRegister : text.liveLoadingRegister) : text.requestAccess}
          </Button>
        </fieldset>
      </form>

      <p className="auth-switch">
        {text.alreadyRegistered} <a href="#auth/login">{text.goToLogin}</a>
      </p>
      {loading && <Spinner label={preview ? text.loadingRegister : text.liveLoadingRegister} />}
    </AuthLayout>
  );
}
