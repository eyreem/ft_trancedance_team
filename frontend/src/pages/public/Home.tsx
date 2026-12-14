import { managementHome, roomAndBookingManagers } from '../../auth/permissions';
import { useContext, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import meetingRoomPhoto from '../../assets/rooms/meeting-room.jpg';
import studyRoomPhoto from '../../assets/rooms/study-room.jpg';
import { apiDemoText } from '../../language/translations/apiDemo';
import { authText } from '../../language/translations/auth';
import { bookingText } from '../../language/translations/bookings';
import { locales } from '../../language/languages';
import { publicText, type PublicLanguage } from '../../language/translations/public';
import { studentText } from '../../language/translations/student';
import { useLanguage } from '../../language/useLanguage';
import { accountError, accountStatus, SessionContext } from '../../auth/Session';
import PublicLayout from './PublicLayout';

const stepIcons = ['person-check', 'search', 'calendar-event', 'journal-check'];
const homeSections = ['.home-hero', '.home-steps', '.home-spaces'] as const;
const sectionKeys = ['home', 'how-it-works', 'spaces'] as const;
const spaceVisuals = [
  { icon: 'people', photo: meetingRoomPhoto, width: 978, height: 794 },
  { icon: 'laptop', photo: studyRoomPhoto, width: 914, height: 516 },
];
export default function Home() {
  const { language, setLanguage } = useLanguage();
  const text = publicText[language];
  const { pathname, search, key } = useLocation();
  const section = new URLSearchParams(search).get('section');
  const activeSection = section === 'how-it-works' || section === 'spaces' ? section : 'home';
  const [visibleSection, setVisibleSection] = useState<(typeof sectionKeys)[number]>(activeSection);

  useEffect(() => {
    function updateSection() {
      let current: (typeof sectionKeys)[number] = 'home';
      for (let index = 0; index < homeSections.length; index++) {
        const element = document.querySelector(homeSections[index]);
        if (element && element.getBoundingClientRect().top <= window.innerHeight / 2) {
          current = sectionKeys[index];
        }
      }
      setVisibleSection(current);
      if (window.location.pathname === '/' || window.location.pathname === '/home') {
        const address = current === 'home' ? '/' : '/home?section=' + current;
        window.history.replaceState(window.history.state, '', address);
      }
    }
    window.addEventListener('scroll', updateSection);
    return () => window.removeEventListener('scroll', updateSection);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const footer = document.querySelector<HTMLElement>('.site-footer');
    function resize() {
      if (footer) root.style.setProperty('--home-footer', `${footer.offsetHeight}px`);
    }
    root.classList.add('home-snap');
    resize();
    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      root.classList.remove('home-snap');
      root.style.removeProperty('--home-footer');
    };
  }, [language]);

  useEffect(() => {
    if (pathname === '/' && activeSection === 'home') return;
    const heading = document.getElementById('homepage-' + activeSection);
    heading?.focus({ preventScroll: true });
    if (activeSection === 'home') window.scrollTo(0, 0);
    else (heading?.closest('section') ?? heading)?.scrollIntoView({ block: 'start' });
  }, [activeSection, key, pathname]);

  const session = useContext(SessionContext)!;
  const user = session.user;
  const status = accountStatus(user) ?? accountError(session.error);
  const destination = status ? { href: '/account/' + status, label: authText[language].accountAccess }
    : user && roomAndBookingManagers.includes(user.role) ? { href: managementHome(user.role), label: user.role === 'ADMIN' ? text.adminDashboard : text.manageRooms }
    : user?.status === 'APPROVED' ? { href: '/rooms', label: text.myRooms }
    : { href: '/auth/register', label: text.createAccount };

  return (
    <PublicLayout language={language} onLanguageChange={setLanguage} activePage="home" homeSection={visibleSection}>
      <section className="home-hero" aria-labelledby="homepage-home">
        <div className="site-container home-hero-inner">
          <p className="home-eyebrow">{text.homeEyebrow}</p>
          <h1 id="homepage-home" className="home-hero-title" tabIndex={-1}>
            <span>{text.homeTitleLead}</span>{' '}
            <span className="home-hero-accent">{text.homeTitleAccent}</span>
          </h1>
          <p className="home-hero-lead">{text.homeDescription}</p>
          <div className="home-hero-actions">
            <Link className="btn btn-primary" to="/rooms">{text.exploreSpaces}</Link>
            {!session.checking && (!session.error || status) && destination.href !== '/rooms' && (
              <Link className="btn btn-outline-secondary" to={destination.href}>{destination.label}</Link>
            )}
            <Link className="btn btn-outline-secondary" to="/api-demo">{apiDemoText[language].title}</Link>
          </div>
        </div>
        <HeroHighlights language={language} />
        <Link className="home-scroll-cue" to="/home?section=how-it-works" aria-label={text.stepsTitle}>
          <i className="bi bi-chevron-down" aria-hidden="true" />
        </Link>
      </section>

      <section className="home-steps" aria-labelledby="homepage-how-it-works">
        <div className="site-container home-steps-inner">
          <h2 id="homepage-how-it-works" className="home-section-title" tabIndex={-1}>{text.stepsTitle}</h2>
          <ol className="home-step-list" role="list">
            {text.steps.map((step, index) => (
              <li key={stepIcons[index]} className="home-step">
                <span className="home-step-tile" aria-hidden="true">
                  <i className={`bi bi-${stepIcons[index]}`} />
                  <span className="home-step-number">{(index + 1).toLocaleString(language)}</span>
                </span>
                <div className="home-step-copy">
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <Link className="home-scroll-cue" to="/home?section=spaces" aria-label={text.spacesNav}>
          <i className="bi bi-chevron-down" aria-hidden="true" />
        </Link>
      </section>

      <section className="home-spaces" aria-labelledby="homepage-spaces">
        <div className="site-container">
          <h2 id="homepage-spaces" className="home-section-title" tabIndex={-1}>{text.spacesTitle}</h2>
          <ul className="home-space-list" role="list">
            {text.spaces.map((space, index) => (
              <li key={spaceVisuals[index].icon}>
                <Link className="home-space-card" to="/rooms">
                  <img
                    className="home-space-photo"
                    src={spaceVisuals[index].photo}
                    alt=""
                    width={spaceVisuals[index].width}
                    height={spaceVisuals[index].height}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="home-space-details">
                    <i className={`bi bi-${spaceVisuals[index].icon}`} aria-hidden="true" />
                    <h3>{space.title}</h3>
                    <p>{space.body}</p>
                    <span className="home-space-action">
                      {text.explore}
                      <i className="bi bi-arrow-right" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </PublicLayout>
  );
}


/* Decorative cards around the hero, built from seeded rooms and real app labels.
   Hidden from assistive technology; they float beside the text on wide screens and sit under the buttons otherwise. */
function HeroHighlights({ language }: { language: PublicLanguage }) {
  const text = publicText[language];
  const student = studentText[language];
  const booking = bookingText[language];
  const seats = (count: number) => student.people.replace('{count}', count.toLocaleString(locales[language]));

  return (
    <div className="home-hero-decor" aria-hidden="true">
      <div className="home-float home-float-room">
        <img src={studyRoomPhoto} alt="" width={914} height={516} />
        <span>
          <strong>{text.studyRoomSample}</strong>
          <small><i className="bi bi-people" />{seats(6)}</small>
        </span>
      </div>
      <div className="home-float home-float-slot">
        <span className="home-float-dot" />
        <strong dir="ltr">12:00–16:00</strong>
        <small>{student.available}</small>
      </div>
      <div className="home-float home-float-booking">
        <span className="home-float-icon"><i className="bi bi-check-lg" /></span>
        <span>
          <strong>{text.meetingRoomSample}</strong>
          <small><span className="home-float-status">{booking.confirmed}</span> · {seats(10)}</small>
        </span>
      </div>
    </div>
  );
}
