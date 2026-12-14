import { Card } from '../../components';
import { legalText } from '../../language/translations/legal';
import { publicText } from '../../language/translations/public';
import { useLanguage } from '../../language/useLanguage';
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
      </article>
    </PublicLayout>
  );
}
