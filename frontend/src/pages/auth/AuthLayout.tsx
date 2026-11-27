import type { ReactNode } from 'react';
import { languageLabels } from '../../i18n/languages';
import { Brand, Button, ThemeToggle } from '../../components';
import meetingRoomImage from '../../assets/rooms/meeting-room.jpg';
import { authText, type AuthLanguage } from '../../i18n/auth';

type AuthLayoutProps = {
  language: AuthLanguage;
  onLanguageChange?: (language: AuthLanguage) => void;
  children: ReactNode;
};

export default function AuthLayout(properties: AuthLayoutProps) {
  const { language, onLanguageChange, children } = properties;
  const text = authText[language];

  return (
    <main className="auth-layout" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <aside
        className="auth-visual"
        style={{ backgroundImage: `linear-gradient(var(--color-photo-overlay-start), var(--color-photo-overlay-end)), url(${meetingRoomImage})` }}
      >
        <Brand href="#home" />
        <div>
          <p className="eyebrow">{text.campusSpaces}</p>
          <h2>{text.makeRoom}</h2>
          <p>{text.makeRoomHint}</p>
        </div>
      </aside>

      <section className="auth-panel">
        <div className="auth-mobile-brand">
          <Brand href="#home" />
        </div>
        <div className="auth-language-switch d-flex align-items-center gap-2">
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
        <div className="auth-content">{children}</div>
        <footer className="auth-footer">
          <a href="#privacy">{text.privacy}</a>
          <span aria-hidden="true">·</span>
          <a href="#terms">{text.terms}</a>
        </footer>
      </section>
    </main>
  );
}
