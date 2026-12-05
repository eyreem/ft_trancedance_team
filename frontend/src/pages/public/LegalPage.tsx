import { Alert } from '../../components';
import { publicText } from '../../i18n/public';
import { useLanguage } from '../../i18n/useLanguage';
import PublicLayout from './PublicLayout';

type LegalPageProps = {
  kind: 'privacy' | 'terms';
};

export default function LegalPage(properties: LegalPageProps) {
  const { language, setLanguage } = useLanguage();
  const text = publicText[language];
  const title = properties.kind === 'privacy' ? text.privacy : text.terms;

  return (
    <PublicLayout language={language} onLanguageChange={setLanguage} activePage={properties.kind}>
      <article className="site-container legal-page">
        <h1>{title}</h1>
        <Alert variant="warning">{text.legalPending}</Alert>
      </article>
    </PublicLayout>
  );
}
