import { Button } from '../../../components/index';
import { adminLayoutText } from '../../../language/translations/admin/adminLayout';
import type { Language } from '../../../language/languages';
import { errorText } from '../adminHelpers';

type LoadErrorProps = {
  language: Language;
  error: string;
  onRetry?: () => void;
};

export default function LoadError({ language, error, onRetry }: LoadErrorProps) {
  const text = adminLayoutText[language];

  return (
    <div className="card card-body admin-failure d-flex flex-column align-items-center gap-1 py-5 px-4 text-center" role="alert">
      <span className="bookit-tile border-0 bg-danger-subtle text-danger-emphasis"><i className="bi bi-exclamation-circle" aria-hidden="true" /></span>
      <h2>{text.loadError}</h2>
      <p>{errorText(error, language)}</p>
      {onRetry && <Button onClick={onRetry}>{text.retry}</Button>}
    </div>
  );
}
