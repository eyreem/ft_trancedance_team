import { Card } from '../../components';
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
<<<<<<< HEAD
      <article className="site-container legal-page ">
        <h1>{title}</h1>
        {sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
        ))}
=======
      <article className="site-container py-4 py-md-5">
        <h1 className="mb-4">{title}</h1>
        <div className="row row-cols-1 row-cols-lg-2 g-3">
          {sections.map((section) => (
            <div className="col" key={section.title}>
              <Card title={section.title} className="h-100">
                {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </Card>
            </div>
          ))}
        </div>
>>>>>>> origin
      </article>
    </PublicLayout>
  );
}
