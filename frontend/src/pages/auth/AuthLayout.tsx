import { Link } from 'react-router';
import { useEffect, type ReactNode } from 'react';
import { authText, type AuthLanguage } from '../../language/translations/auth';
import { LanguageSwitcher } from '../../language/LanguageSwitcher';
import { SiteFooter, SiteHeader } from '../public/SiteChrome';
import ThemeSwitcher from '../../theme/ThemeSwitcher';

type AuthLayoutProps = {
  language: AuthLanguage;
  onLanguageChange?: (language: AuthLanguage) => void;
  wide?: boolean;
  children: ReactNode;
};

export default function AuthLayout(properties: AuthLayoutProps) {
  const { language, onLanguageChange, wide = false, children } = properties;
  const text = authText[language];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="site-layout auth-layout" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <SiteHeader
        brandHref="/home"
        actions={
          <>
            <Link className="site-link site-only-wide" to="/home">{text.backToStart}</Link>
            <ThemeSwitcher language={language} />
            <LanguageSwitcher language={language} onChange={onLanguageChange} />
          </>
        }
      />

      <main className="auth-stage">
        <Link className="site-link auth-back-link site-only-narrow" to="/home">
          <i className="bi bi-arrow-left" aria-hidden="true" />
          {text.backToStart}
        </Link>
        <div className={wide ? 'auth-card auth-card-wide' : 'auth-card'}>{children}</div>
      </main>

      <SiteFooter language={language} />
    </div>
  );
}
