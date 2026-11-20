import { Alert, Card } from '../../components';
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
  const privacy = properties.kind === 'privacy';
  const title = privacy ? text.privacyTitle : text.termsTitle;
  const subtitle = privacy ? text.privacySubtitle : text.termsSubtitle;
  const sections = privacy ? text.privacySections : text.termsSections;
  const draft = privacy ? text.privacyDraft : text.termsDraft;

  return (
    <PublicLayout language={language} onLanguageChange={setLanguage} activePage={properties.kind}>
      <article className="public-legal">
        <header className="public-legal-heading">
          <span className="public-draft-badge">{text.draftBadge}</span>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </header>
        <Alert variant="warning">{text.draftNotice}</Alert>
        <Card className="public-legal-card">
          {sections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              <p>{section.body}</p>
            </section>
          ))}
          <div className="public-legal-draft" role="note">{draft}</div>
        </Card>
      </article>
    </PublicLayout>
  );
}
