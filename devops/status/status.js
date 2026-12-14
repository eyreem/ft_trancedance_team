const messages = {
  en: {
    pageTitle: 'BookIt System Status', title: 'System status', language: 'Language',
    overall: 'Overall status', services: 'Services', frontend: 'Frontend', backend: 'Backend API',
    database: 'Database', reservations: 'Reservation service', readCheck: 'Read check',
    updated: 'Last updated', waiting: 'Awaiting measurements',
    operational: 'Operational', degraded: 'Degraded', unavailable: 'Unavailable', unknown: 'Unknown',
  },
  fr: {
    pageTitle: 'État du système BookIt', title: 'État du système', language: 'Langue',
    overall: 'État général', services: 'Services', frontend: 'Interface web', backend: 'API du serveur',
    database: 'Base de données', reservations: 'Service de réservation', readCheck: 'Vérification en lecture',
    updated: 'Dernière mise à jour', waiting: 'En attente de mesures',
    operational: 'Opérationnel', degraded: 'Dégradé', unavailable: 'Indisponible', unknown: 'Inconnu',
  },
  ar: {
    pageTitle: 'حالة نظام BookIt', title: 'حالة النظام', language: 'اللغة',
    overall: 'الحالة العامة', services: 'الخدمات', frontend: 'الواجهة', backend: 'واجهة الخادم البرمجية',
    database: 'قاعدة البيانات', reservations: 'خدمة الحجز', readCheck: 'فحص القراءة',
    updated: 'آخر تحديث', waiting: 'في انتظار القياسات',
    operational: 'تعمل', degraded: 'أداء متراجع', unavailable: 'غير متاحة', unknown: 'غير معروفة',
  },
};
const locales = { en: 'en-GB', fr: 'fr-FR', ar: 'ar-MA' };
const states = ['operational', 'degraded', 'unavailable', 'unknown'];
const services = ['frontend', 'backend', 'database', 'reservations'];
// The same key as the application, so the chosen language follows the visitor.
const languageKey = 'bookit-language';
const picker = document.getElementById('language');
let latest;

function savedLanguage() {
  try {
    const value = localStorage.getItem(languageKey);
    return Object.hasOwn(messages, value) ? value : 'en';
  } catch {
    return 'en';
  }
}

function render() {
  const language = picker.value;
  const text = messages[language];
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = text.pageTitle;
  for (const element of document.querySelectorAll('[data-text]')) {
    element.textContent = text[element.dataset.text];
  }
  for (const element of document.querySelectorAll('[data-label]')) {
    element.setAttribute('aria-label', text[element.dataset.label]);
  }
  for (const id of ['overall', ...services]) {
    const element = document.getElementById(id);
    const state = id === 'overall' ? latest?.overall : latest?.services?.[id];
    const value = states.includes(state) ? state : 'unknown';
    element.dataset.state = value;
    // Unchanged text is not rewritten, so screen readers announce only real changes.
    if (element.textContent !== text[value]) element.textContent = text[value];
  }
  const timestamp = document.getElementById('updated');
  timestamp.dateTime = latest?.updatedAt ?? '';
  timestamp.textContent = latest?.updatedAt
    ? new Date(latest.updatedAt).toLocaleString(locales[language])
    : text.waiting;
}

async function refresh() {
  let data;
  try {
    const response = await fetch('/status/data', { signal: AbortSignal.timeout(5000) });
    if (response.ok) data = await response.json();
  } catch {
    // Reset stale values when the status endpoint cannot be reached.
  }
  latest = data;
  render();
  setTimeout(refresh, 15000);
}

picker.value = savedLanguage();
picker.addEventListener('change', () => {
  try {
    localStorage.setItem(languageKey, picker.value);
  } catch {
    // The page still changes language when storage is disabled.
  }
  render();
});
render();
void refresh();
