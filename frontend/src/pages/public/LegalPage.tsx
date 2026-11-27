import { Alert } from '../../components';
import { publicText, type PublicLanguage } from '../../i18n/public';
import { useLanguage } from '../../i18n/useLanguage';
import PublicLayout from './PublicLayout';

type LegalPageProps = {
  kind: 'privacy' | 'terms';
  language?: PublicLanguage;
  onLanguageChange?: (language: PublicLanguage) => void;
};

export default function LegalPage(properties: LegalPageProps) {
  const { language, setLanguage } = useLanguage(properties.language, properties.onLanguageChange);
  const text = publicText[language];
  const title = properties.kind === 'privacy' ? text.privacy : text.terms;

  return (
    <PublicLayout language={language} onLanguageChange={setLanguage} activePage={properties.kind}>
      <article className="public-legal">
        <header className="public-legal-heading"><h1>{title}</h1></header>
        <Alert variant="warning">{text.legalPending}</Alert>
      </article>
    </PublicLayout>
  );
}
