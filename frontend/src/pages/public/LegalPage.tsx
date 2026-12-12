import { legalText } from '../../i18n/legal';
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
  const sections = legalText[language][properties.kind];

  return (
    <PublicLayout language={language} onLanguageChange={setLanguage} activePage={properties.kind}>
      <article className="site-container legal-page ">
        <h1>{title}</h1>
        {sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
        ))}
      </article>
    </PublicLayout>
  );
}
