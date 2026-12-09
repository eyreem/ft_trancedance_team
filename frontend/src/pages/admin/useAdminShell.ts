import { useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import type { Language } from '../../i18n/languages';
import { managementHome } from '../../permissions';
import { SessionContext } from '../../Session';
import { adminNavigation } from './adminNavigation';

export function useAdminShell(language: Language) {
  const text = adminLayoutText[language];
  const session = useContext(SessionContext);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const main = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  const role = session!.user!.role;
  const home = managementHome(role);
  const items = adminNavigation(language, role);
  const current = items.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  const name = session?.user?.name || session?.user?.email || text.administrator;

  useEffect(() => {
    window.scrollTo(0, 0);
    menu.current?.close();

    if (document.activeElement === document.body) main.current?.focus({ preventScroll: true });
  }, [pathname, search]);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  async function logout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await session!.signOut();
      navigate('/#auth/login', { replace: true });
    } catch {
      menu.current?.close();
      setLogoutError(text.loadError);
    } finally {
      setLoggingOut(false);
    }
  }

  return {
    text,
    pathname,
    main,
    menu,
    scrolled,
    loggingOut,
    logoutError,
    role,
    home,
    items,
    current,
    name,
    logout,
  };
}
