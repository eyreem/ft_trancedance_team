import type { ReactNode } from 'react';
import { Brand, Button, ThemeToggle } from '../../components';
import { publicText, type PublicLanguage } from '../../i18n/public';

type PublicLayoutProps = {
  language: PublicLanguage;
  onLanguageChange?: (language: PublicLanguage) => void;
  activePage: 'home' | 'privacy' | 'terms';
  children: ReactNode;
};

export default function PublicLayout(properties: PublicLayoutProps) {
  const { language, onLanguageChange, activePage, children } = properties;
  const text = publicText[language];

  return (
    <div className="public-layout" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <a className="skip-link" href="#public-main" onClick={(event) => { event.preventDefault(); document.getElementById('public-main')?.focus(); }}>
        {language === 'fr' ? 'Aller au contenu' : language === 'ar' ? 'انتقل إلى المحتوى' : 'Skip to content'}
      </a>
      <header className="public-header">
        <div className="public-header-inner">
          <div className="public-brand-group">
            <Brand href="#home" />
            <span>{text.campusSpaces}</span>
          </div>
          <nav className="public-primary-nav" aria-label={text.campusSpaces}>
            <a href="#rooms">{text.rooms}</a>
          </nav>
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
            <a className="btn btn-outline-secondary" href="#auth/login">{text.signIn}</a>
            <a className="btn btn-primary" href="#auth/register">{text.requestAccess}</a>
          </div>
        </div>
      </header>
      <main id="public-main" className="public-main" tabIndex={-1}>{children}</main>
      <footer className="public-footer">
        <span>BookIt Campus</span>
        <nav aria-label={`${text.privacy} / ${text.terms}`}>
          <a href="#privacy" aria-current={activePage === 'privacy' ? 'page' : undefined}>{text.privacy}</a>
          <a href="#terms" aria-current={activePage === 'terms' ? 'page' : undefined}>{text.terms}</a>
        </nav>
        <span>{text.footerNote}</span>
      </footer>
    </div>
  );
}
