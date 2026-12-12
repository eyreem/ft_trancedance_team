import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Brand } from '../../components';
import { languageLabels, type Language } from '../../i18n/languages';
import { publicText } from '../../i18n/public';

/* Header, footer and shared pieces for the public, sign-in and account status pages. */

const languageOptions: { value: Language; code: string; name: string }[] = [
  { value: 'en', code: 'EN', name: 'English' },
  { value: 'fr', code: 'FR', name: 'Français' },
  { value: 'ar', code: 'AR', name: 'العربية' },
];

type LanguageSwitcherProps = {
  language: Language;
  onChange?: (language: Language) => void;
};

/* Segmented control on wide screens, globe pill backed by a native select on phones. */
export function LanguageSwitcher({ language, onChange }: LanguageSwitcherProps) {
  const label = languageLabels[language];
  const current = languageOptions.find((option) => option.value === language) ?? languageOptions[0];

  return (
    <>
      <div className="site-language" role="group" aria-label={label}>
        {languageOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            className="site-language-option"
            lang={option.value}
            aria-pressed={language === option.value}
            disabled={!onChange}
            onClick={() => onChange?.(option.value)}
          >
            {option.code}
            <span className="visually-hidden"> {option.name}</span>
          </button>
        ))}
      </div>
      <div className="site-language-compact">
        <i className="bi bi-globe" aria-hidden="true" />
        <span aria-hidden="true">{current.code}</span>
        <select
          name="language"
          value={language}
          aria-label={label}
          disabled={!onChange}
          onChange={(event) => onChange?.(event.target.value as Language)}
        >
          {languageOptions.map((option) => (
            <option key={option.value} value={option.value} lang={option.value}>{option.name}</option>
          ))}
        </select>
      </div>
    </>
  );
}

type SiteMenu = {
  open: boolean;
  onToggle: () => void;
  openLabel: string;
  closeLabel: string;
  drawerId: string;
  drawer: ReactNode;
};

type SiteHeaderProps = {
  brandHref: string;
  nav?: ReactNode;
  actions: ReactNode;
  menu?: SiteMenu;
  /** Pins the header to the top of the viewport; a divider appears once the page scrolls. */
  sticky?: boolean;
};

export function SiteHeader({ brandHref, nav, actions, menu, sticky = false }: SiteHeaderProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!sticky) return;
    const update = () => setScrolled(window.scrollY > 0);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [sticky]);

  const className = ['site-header', menu && 'has-menu', sticky && 'is-sticky', sticky && scrolled && 'is-scrolled']
    .filter(Boolean)
    .join(' ');

  return (
    <header className={className}>
      <div className="site-container site-header-inner">
        <Brand href={brandHref} />
        {nav}
        <div className="site-header-actions">
          {actions}
          {menu && (
            <button
              type="button"
              className="site-menu-toggle"
              aria-expanded={menu.open}
              aria-controls={menu.drawerId}
              aria-label={menu.open ? menu.closeLabel : menu.openLabel}
              onClick={menu.onToggle}
            >
              <i className={menu.open ? 'bi bi-x' : 'bi bi-list'} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {menu && (
        <div id={menu.drawerId} className="site-drawer" hidden={!menu.open}>
          <div className="site-container site-drawer-inner">{menu.drawer}</div>
        </div>
      )}
    </header>
  );
}

type SiteFooterProps = {
  language: Language;
  current?: 'privacy' | 'terms';
};

export function SiteFooter({ language, current }: SiteFooterProps) {
  const text = publicText[language];

  return (
    <footer className="site-footer">
      <div className="site-container site-footer-inner">
        <span>{text.footerBrand}</span>
        <nav aria-label={text.legalNavigation}>
          <Link to="/privacy" aria-current={current === 'privacy' ? 'page' : undefined}>{text.privacy}</Link>
          <Link to="/terms" aria-current={current === 'terms' ? 'page' : undefined}>{text.terms}</Link>
        </nav>
      </div>
    </footer>
  );
}

type SiteCalloutProps = {
  tone: 'danger' | 'info';
  title: string;
  children: ReactNode;
  id?: string;
  role?: 'alert' | 'status';
};

export function SiteCallout({ tone, title, children, id, role }: SiteCalloutProps) {
  return (
    <div id={id} role={role} className={`site-callout site-callout-${tone}`}>
      <i className={tone === 'danger' ? 'bi bi-exclamation-circle' : 'bi bi-info-circle'} aria-hidden="true" />
      <div>
        <p className="site-callout-title">{title}</p>
        <p className="site-callout-text">{children}</p>
      </div>
    </div>
  );
}
