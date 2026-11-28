import { useContext, useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import campusIllustration from '../../assets/campus-hero.png';
import { authText } from '../../i18n/auth';
import { publicText, type PublicLanguage } from '../../i18n/public';
import { useLanguage } from '../../i18n/useLanguage';
import { accountError, accountStatus, StudentSession } from '../student/StudentSession';
import PublicLayout from './PublicLayout';

type HomeProps = {
  language?: PublicLanguage;
  onLanguageChange?: (language: PublicLanguage) => void;
};

const stepIcons = ['person-check', 'search', 'calendar-event', 'journal-check'];
const spaceIcons = ['people', 'laptop'];

export default function Home(properties: HomeProps = {}) {
  const { language, setLanguage } = useLanguage(properties.language, properties.onLanguageChange);
  const text = publicText[language];
  const { hash, search, key } = useLocation();
  const section = new URLSearchParams(search).get('section');
  const activeSection = section === 'how-it-works' || section === 'spaces' ? section : 'home';

  useEffect(() => {
    if (!hash && activeSection === 'home') return;
    const heading = document.getElementById('homepage-' + activeSection);
    heading?.focus({ preventScroll: true });
    if (activeSection === 'home') window.scrollTo(0, 0);
    else heading?.scrollIntoView({ block: 'start' });
  }, [activeSection, hash, key]);

  const session = useContext(StudentSession)!;
  const user = session.user;
  const status = accountStatus(user) ?? accountError(session.error);
  const destination = status ? { href: '#account/' + status, label: authText[language].accountAccess }
    : user?.role === 'ADMIN' ? { href: '/admin/overview', label: text.adminDashboard }
    : user?.status === 'APPROVED' ? { href: '#rooms', label: text.myRooms }
    : { href: '#auth/register', label: text.createAccount };

  return (
    <PublicLayout language={language} onLanguageChange={setLanguage} activePage="home" homeSection={activeSection}>
      <div className="public-home">
        <section className="public-hero" aria-labelledby="homepage-home">
          <div className="public-hero-copy">
            <p className="public-hero-label">{text.campusSpaces}</p>
            <h1 id="homepage-home" tabIndex={-1}>
              <span>{text.homeTitleLead}</span>{' '}
              <span>{text.homeTitleAccent}</span>
            </h1>
            <p className="public-hero-description">{text.homeDescription}</p>
            <div className="public-hero-actions">
              <Link className="btn btn-primary" to="/#rooms">{text.exploreSpaces}</Link>
              {!session.checking && (!session.error || status) && destination.href !== '#rooms' && (
                <Link className="btn btn-outline-secondary" to={destination.href}>{destination.label}</Link>
              )}
            </div>
          </div>
          <img className="public-hero-image" src={campusIllustration} alt="" width={1568} height={1003} />
        </section>

        <section className="public-steps" aria-labelledby="homepage-how-it-works">
          <h2 id="homepage-how-it-works" tabIndex={-1}>{text.stepsTitle}</h2>
          <ol role="list">
            {text.steps.map((step, index) => (
              <li key={step.title}>
                <span className="public-step-number" aria-hidden="true">
                  {(index + 1).toLocaleString(language)}
                </span>
                <i className={`bi bi-${stepIcons[index]}`} aria-hidden="true" />
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="public-spaces" aria-labelledby="homepage-spaces">
          <h2 id="homepage-spaces" tabIndex={-1}>{text.spacesTitle}</h2>
          <ul role="list">
            {text.spaces.map((space, index) => (
              <li key={space.title}>
                <Link className="public-space-card" to="/#rooms">
                  <i className={`bi bi-${spaceIcons[index]}`} aria-hidden="true" />
                  <div>
                    <h3>{space.title}</h3>
                    <p>{space.body}</p>
                  </div>
                  <span className="public-space-action">
                    {text.explore} <i className="bi bi-arrow-right" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PublicLayout>
  );
}
