import { useContext } from 'react';
import { authText } from '../../i18n/auth';
import { accountError, accountStatus, StudentSession } from '../student/StudentSession';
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

  const session = useContext(StudentSession)!;
  const user = session.user;
  const status = accountStatus(user) ?? accountError(session.error);
  const destination = status ? { href: '#account/' + status, label: authText[language].accountAccess }
    : user?.role === 'ADMIN' ? { href: '/admin/overview', label: text.adminDashboard }
    : user?.status === 'APPROVED' ? { href: '#rooms', label: text.myRooms }
    : { href: '#auth/register', label: text.requestAccess };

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
            {!session.checking && (!session.error || status) && (
              <div className="public-hero-actions">
                <a className="btn btn-primary" href={destination.href}>{destination.label}</a>
              </div>
            )}
          </div>
          <figure className="public-hero-image">
            <img src={meetingRoomImage} alt={text.heroImageAlt} />
          </figure>
        </div>

        <section className="public-steps" aria-labelledby="public-steps-title">
          <header>
            <h2 id="public-steps-title">{text.stepsTitle}</h2>
          </header>
          <ol>
            {text.steps.map((step) => (
              <li key={step.title}>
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
