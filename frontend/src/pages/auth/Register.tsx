import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { register } from '../../api/auth';
import { ApiError } from '../../api/http';
import { Button, Checkbox, Input } from '../../components';
import { apiErrorText } from '../../language/translations/apiErrors';
import { authText } from '../../language/translations/auth';
import { useLanguage } from '../../language/useLanguage';
import { SiteCallout } from '../public/SiteChrome';
import AuthLayout from './AuthLayout';
import PasswordInput from '../../components/PasswordInput';
import {
  passwordChecks,
  validateRegistration,
  type PasswordRule,
  type RegistrationErrors,
  type RegistrationFormValues,
} from '../../auth/authValidation';

const fieldIds: Record<keyof RegistrationFormValues, string> = {
  fullName: 'register-full-name',
  email: 'register-email',
  password: 'register-password',
  confirmPassword: 'register-confirm-password',
  acceptedTerms: 'register-terms',
};

export default function Register() {
  const navigate = useNavigate();
  const { language, setLanguage } = useLanguage();
  const text = authText[language];
  const [values, setValues] = useState<RegistrationFormValues>({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
  });
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [busy, setBusy] = useState(false);
  const [submissionError, setSubmissionError] = useState<unknown>();
  const [emailRejected, setEmailRejected] = useState(false);
  const checks = passwordChecks(values.password);
  const rules: { key: PasswordRule; label: string }[] = [
    { key: 'length', label: text.ruleLength },
    { key: 'lowercase', label: text.ruleLowercase },
    { key: 'uppercase', label: text.ruleUppercase },
    { key: 'number', label: text.ruleNumber },
    { key: 'special', label: text.ruleSpecial },
  ];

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
    const firstInvalid = (Object.keys(fieldIds) as (keyof RegistrationFormValues)[]).find((field) => next[field]);
    if (firstInvalid) document.getElementById(fieldIds[firstInvalid])?.focus();
    return !firstInvalid;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !validate()) return;
    setBusy(true);
    setSubmissionError(undefined);
    setEmailRejected(false);
    try {
      await register({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
        acceptedTerms: true,
      });
      navigate('/account/pending', { state: { accountStatus: 'pending' } });
    } catch (failure) {
      setSubmissionError(failure);
      setEmailRejected(failure instanceof ApiError && failure.code === 'EMAIL_ALREADY_EXISTS');
    } finally {
      setBusy(false);
    }
  }

  const duplicateEmail = submissionError instanceof ApiError && submissionError.code === 'EMAIL_ALREADY_EXISTS';
  const errorMessage = (duplicateEmail ? text.emailTaken : submissionError ? apiErrorText(submissionError, language) : undefined);

  const termsLabel = text.termsAcceptance
    .split(/({terms}|{privacy})/)
    .map<ReactNode>((part) => {
      if (part === '{terms}') return <Link key="terms" to="/terms">{text.terms}</Link>;
      if (part === '{privacy}') return <Link key="privacy" to="/privacy">{text.privacy}</Link>;
      return part;
    });

  return (
    <AuthLayout language={language} onLanguageChange={setLanguage} wide>
      <div className="auth-heading">
        <h1>{text.registerTitle}</h1>
        <p>{text.registerHint}</p>
      </div>

      {errorMessage && (
        <SiteCallout tone="danger" role="alert" id="register-error" title={text.errorTitle}>
          {errorMessage}
        </SiteCallout>
      )}

      <form className="auth-form" noValidate onSubmit={submit}>
        <fieldset disabled={busy}>
          <div className="auth-fields">
            <div className="auth-field-name">
              <Input
                id={fieldIds.fullName}
                dir="auto"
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
            </div>
            <div className="auth-field-email">
              <Input
                id={fieldIds.email}
                type="email"
                dir="ltr"
                label={text.email}
                value={values.email}
                error={errors.email}
                invalid={emailRejected}
                aria-describedby={emailRejected ? 'register-error' : undefined}
                required
                maxLength={254}
                autoComplete="email"
                inputMode="email"
                onChange={(event) => {
                  setValues({ ...values, email: event.target.value });
                  setErrors({ ...errors, email: undefined });
                  setEmailRejected(false);
                }}
              />
            </div>
            <div className="auth-field-password">
              <PasswordInput
                id={fieldIds.password}
                showPassword={text.showPassword}
                hidePassword={text.hidePassword}
                label={text.password}
                value={values.password}
                error={errors.password}
                aria-describedby="register-password-rules"
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                onChange={(event) => {
                  setValues({ ...values, password: event.target.value });
                  setErrors({ ...errors, password: undefined, confirmPassword: undefined });
                }}
              />
            </div>
            <ul id="register-password-rules" className="auth-rules" aria-label={text.passwordRules}>
              {rules.map((rule) => (
                <li key={rule.key} className={checks[rule.key] ? 'is-met' : undefined}>
                  <i className={checks[rule.key] ? 'bi bi-check-circle' : 'bi bi-circle'} aria-hidden="true" />
                  <span>
                    {rule.label}
                    <span className="visually-hidden">, {checks[rule.key] ? text.ruleMet : text.ruleUnmet}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="auth-field-confirm">
              <PasswordInput
                id={fieldIds.confirmPassword}
                showPassword={text.showPassword}
                hidePassword={text.hidePassword}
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
            </div>
          </div>

          <div className="auth-consent">
            <Checkbox
              id={fieldIds.acceptedTerms}
              label={termsLabel}
              checked={values.acceptedTerms}
              required
              aria-invalid={errors.acceptedTerms ? true : undefined}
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

          <SiteCallout tone="info" title={text.approvalTitle}>{text.approvalHint}</SiteCallout>

          <Button className="w-100" type="submit" loading={busy}>
            {busy ? text.registerLoading : text.registerSubmit}
          </Button>
        </fieldset>
      </form>

      <p className="auth-switch">
        {text.alreadyRegistered} <Link to="/auth/login">{text.goToLogin}</Link>
      </p>
    </AuthLayout>
  );
}
