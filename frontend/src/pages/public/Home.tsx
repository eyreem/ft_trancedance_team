import meetingRoomImage from '../../assets/rooms/meeting-room.jpg';
import { publicText, type PublicLanguage } from '../../i18n/public';
import { useLanguage } from '../../i18n/useLanguage';
import PublicLayout from './PublicLayout';

type HomeProps = {
  language?: PublicLanguage;
  onLanguageChange?: (language: PublicLanguage) => void;
};

export default function Home(properties: HomeProps = {}) {
  const { language, setLanguage } = useLanguage(properties.language, properties.onLanguageChange);
  const text = publicText[language];

  return (
    <PublicLayout language={language} onLanguageChange={setLanguage} activePage="home">
      <section className="public-home">
        <div className="public-hero">
          <div className="public-hero-copy">
            <p className="eyebrow">{text.homeEyebrow}</p>
            <h1>
              <span>{text.homeTitleLead}</span>
              <span>{text.homeTitleAccent}</span>
            </h1>
            <p>{text.homeDescription}</p>
            <div className="public-hero-actions">
              <a className="btn btn-primary" href="#rooms">{text.exploreRooms}</a>
              <a className="btn btn-outline-secondary" href="#auth/register">{text.requestAccess}</a>
            </div>
          </div>
          <figure className="public-hero-image">
            <img src={meetingRoomImage} alt={text.heroImageAlt} />
            <figcaption>{text.heroImageLabel}</figcaption>
          </figure>
        </div>

        <section className="public-steps" aria-labelledby="public-steps-title">
          <header>
            <p className="eyebrow">{text.stepsEyebrow}</p>
            <h2 id="public-steps-title">{text.stepsTitle}</h2>
          </header>
          <ol>
            {text.steps.map((step, index) => (
              <li key={step.title}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>
      </section>
    </PublicLayout>
  );
}
