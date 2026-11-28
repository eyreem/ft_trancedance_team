import { useContext, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { authText } from '../../i18n/auth';
import { apiErrorText } from '../../i18n/apiErrors';
import { studentText } from '../../i18n/student';
import { accountError, accountStatus, StudentSession } from '../student/StudentSession';
import { Alert, Brand, Button, ThemeToggle } from '../../components';
import { publicText, type PublicLanguage } from '../../i18n/public';

type PublicLayoutProps = {
  language: PublicLanguage;
  onLanguageChange?: (language: PublicLanguage) => void;
  activePage: 'home' | 'privacy' | 'terms';
  homeSection?: 'home' | 'how-it-works' | 'spaces';
  children: ReactNode;
};

export default function PublicLayout(properties: PublicLayoutProps) {
  const { language, onLanguageChange, activePage, homeSection, children } = properties;
  const text = publicText[language];

  const session = useContext(StudentSession)!;
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState<unknown>();
  const user = session.user;
  const status = accountStatus(user) ?? accountError(session.error);
  const student = studentText[language];
  const auth = authText[language];

  async function signOut() {
    setSigningOut(true);
    setLogoutError(undefined);
    try {
      await session.signOut();
    } catch (error) {
      setLogoutError(error);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className={activePage === 'home' ? 'public-layout public-home-layout' : 'public-layout'} lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <a className="skip-link" href="#public-main" onClick={(event) => { event.preventDefault(); document.getElementById('public-main')?.focus(); }}>
        {language === 'fr' ? 'Aller au contenu' : language === 'ar' ? 'انتقل إلى المحتوى' : 'Skip to content'}
      </a>
      <header className="public-header">
        <div className="public-header-inner">
          <div className="public-brand-group">
            <Brand href={activePage === 'home' ? '/#home' : '#home'} />
            <span>{text.campusSpaces}</span>
          </div>
          {activePage === 'home' && (
            <nav className="public-home-nav" aria-label={text.homeNavigation}>
              <Link to="/#home" aria-current={homeSection === 'home' ? 'location' : undefined}>{text.home}</Link>
              <Link to="/?section=how-it-works#home" aria-current={homeSection === 'how-it-works' ? 'location' : undefined}>{text.stepsTitle}</Link>
              <Link to="/?section=spaces#home" aria-current={homeSection === 'spaces' ? 'location' : undefined}>{text.spacesNav}</Link>
            </nav>
          )}
          <div className="public-header-actions">
            <ThemeToggle language={language} />
            <div className="language-switch" role="group" aria-label={text.language}>
              {(['en', 'fr', 'ar'] as const).map((value) => (
                <Button
                  key={value}
                  variant={language === value ? 'primary' : 'outline-secondary'}
                  title={value.toUpperCase()}
                  lang={value}
                  aria-pressed={language === value}
                  disabled={!onLanguageChange}
                  onClick={() => onLanguageChange?.(value)}
                >
                  {value.toUpperCase()}
                </Button>
              ))}
            </div>
            {session.checking ? <span role="status">{student.loadingSession}</span> : status ? (
              <Link className="btn btn-outline-secondary" to={'/#account/' + status}>{auth.accountAccess}</Link>
            ) : session.error ? (
              <Button variant="outline-secondary" onClick={session.refresh}>{student.retrySession}</Button>
            ) : user?.role === 'ADMIN' ? (
              <Link className="btn btn-primary" to="/admin/overview">{text.adminDashboard}</Link>
            ) : user?.status === 'APPROVED' ? (
              <>
                <Link className="btn btn-outline-secondary" to="/#rooms">{text.myRooms}</Link>
                <Link className="btn btn-primary" to="/#bookings">{student.bookings}</Link>
              </>
            ) : (
              <>
                <Link className="btn btn-outline-secondary" to="/#auth/login">{text.signIn}</Link>
                <Link className="btn btn-primary" to="/#auth/register">{activePage === 'home' ? text.createAccount : text.requestAccess}</Link>
              </>
            )}
            {user && !session.checking && (
              <Button variant="outline-secondary" loading={signingOut} onClick={() => void signOut()}>{auth.logout}</Button>
            )}
          </div>
        </div>
      </header>
      <main id="public-main" className="public-main" tabIndex={-1}>
        {Boolean(logoutError) && <Alert variant="danger" role="alert">{apiErrorText(logoutError, language)}</Alert>}
        {children}
      </main>
      <footer className="public-footer">
        <span>BookIt Campus</span>
        <nav aria-label={`${text.privacy} / ${text.terms}`}>
          <a href="#privacy" aria-current={activePage === 'privacy' ? 'page' : undefined}>{text.privacy}</a>
          <a href="#terms" aria-current={activePage === 'terms' ? 'page' : undefined}>{text.terms}</a>
        </nav>
      </footer>
    </div>
  );
}
