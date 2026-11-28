import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import campusIllustration from '../../assets/campus-hero.png';
import { Brand, Button, ThemeToggle } from '../../components';
import { authText, type AuthLanguage } from '../../i18n/auth';
import { languageLabels } from '../../i18n/languages';

type AuthLayoutProps = {
  language: AuthLanguage;
  onLanguageChange?: (language: AuthLanguage) => void;
  children: ReactNode;
};

export default function AuthLayout(properties: AuthLayoutProps) {
  const { language, onLanguageChange, children } = properties;
  const text = authText[language];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="auth-layout" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <header className="auth-header">
        <div className="auth-brand-group">
          <Brand href="/#home" />
          <span>{text.campusSpaces}</span>
        </div>
        <div className="auth-header-actions">
          <Link className="auth-home-link" to="/#home">{text.backToHome}</Link>
          <ThemeToggle language={language} />
          <div className="language-switch" role="group" aria-label={languageLabels[language]}>
            {(['en', 'fr', 'ar'] as const).map((value) => (
              <Button
                key={value}
                variant={language === value ? 'primary' : 'outline-secondary'}
                lang={value}
                aria-pressed={language === value}
                disabled={!onLanguageChange}
                onClick={() => onLanguageChange?.(value)}
              >
                {value.toUpperCase()}
              </Button>
            ))}
          </div>
        </div>
      </header>

      <main className="auth-main">
        <div className="auth-panel">
          <div className="auth-content">{children}</div>
        </div>
        <aside className="auth-visual">
          <p className="auth-visual-label">{text.campusSpaces}</p>
          <h2>{text.makeRoom}</h2>
          <p className="auth-visual-description">{text.makeRoomHint}</p>
          <img src={campusIllustration} alt="" width={1568} height={1003} />
        </aside>
      </main>

      <footer className="auth-footer">
        <span>BookIt Campus</span>
        <nav aria-label={`${text.privacy} / ${text.terms}`}>
          <a href="#privacy">{text.privacy}</a>
          <a href="#terms">{text.terms}</a>
        </nav>
      </footer>
    </div>
  );
}
