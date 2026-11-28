import type { Language as PublicLanguage } from './languages';

export type { Language as PublicLanguage } from './languages';

type PublicText = {
  campusSpaces: string;
  adminDashboard: string;
  myRooms: string;
  legalPending: string;
  signIn: string;
  requestAccess: string;
  createAccount: string;
  privacy: string;
  terms: string;
  homeNavigation: string;
  home: string;
  homeTitleLead: string;
  homeTitleAccent: string;
  homeDescription: string;
  exploreSpaces: string;
  stepsTitle: string;
  steps: { title: string; body: string }[];
  spacesNav: string;
  spacesTitle: string;
  spaces: { title: string; body: string }[];
  explore: string;
  language: string;
};

const en: PublicText = {
  campusSpaces: 'Campus spaces',
  signIn: 'Sign in',
  requestAccess: 'Request access',
  createAccount: 'Create account',
  privacy: 'Privacy Policy',
  terms: 'Terms of Service',
  homeNavigation: 'Homepage sections',
  home: 'Home',
  homeTitleLead: 'Your campus.',
  homeTitleAccent: 'Your space.',
  homeDescription: 'Find, reserve, and manage campus spaces for your next study session, meeting, or group project.',
  exploreSpaces: 'Explore spaces',
  stepsTitle: 'How it works',
  steps: [
    { title: 'Create an account', body: 'Sign up and wait for the campus team to approve your account.' },
    { title: 'Discover spaces', body: 'Browse campus rooms and find one that fits your needs.' },
    { title: 'Reserve a time', body: 'Choose an available time slot and confirm your booking.' },
    { title: 'Manage bookings', body: 'View your reservations and cancel if your plans change.' },
  ],
  spacesNav: 'Spaces',
  spacesTitle: 'Spaces for every kind of work',
  spaces: [
    { title: 'Meeting rooms', body: 'A quiet space for team meetings and presentations.' },
    { title: 'Study rooms', body: 'Focused spaces for individual or small-group study.' },
  ],
  explore: 'Explore',
  language: 'Language',
  adminDashboard: "Admin dashboard",
  myRooms: "My rooms",
  legalPending: "The team has yet to publish the approved text for this page.",
};

const fr: PublicText = {
  campusSpaces: 'Espaces du campus',
  signIn: 'Se connecter',
  requestAccess: 'Demander un accès',
  createAccount: 'Créer un compte',
  privacy: 'Politique de confidentialité',
  terms: "Conditions d'utilisation",
  homeNavigation: 'Sections de la page d’accueil',
  home: 'Accueil',
  homeTitleLead: 'Votre campus.',
  homeTitleAccent: 'Votre espace.',
  homeDescription: 'Trouvez et réservez une salle sur le campus pour étudier, vous réunir ou travailler en groupe. Gérez vos réservations au même endroit.',
  exploreSpaces: 'Explorer les espaces',
  stepsTitle: 'Comment ça marche',
  steps: [
    { title: 'Créez un compte', body: 'Inscrivez-vous et attendez l’approbation de l’équipe du campus.' },
    { title: 'Découvrez les espaces', body: 'Parcourez les salles du campus et trouvez celle qui vous convient.' },
    { title: 'Réservez un créneau', body: 'Choisissez un créneau disponible et confirmez votre réservation.' },
    { title: 'Gérez vos réservations', body: 'Consultez vos réservations et annulez-les si vos plans changent.' },
  ],
  spacesNav: 'Espaces',
  spacesTitle: 'Des espaces pour chaque façon de travailler',
  spaces: [
    { title: 'Salles de réunion', body: 'Un espace calme pour les réunions d’équipe et les présentations.' },
    { title: 'Salles d’étude', body: 'Des espaces pour étudier seul ou en petit groupe.' },
  ],
  explore: 'Explorer',
  language: 'Langue',
  adminDashboard: "Tableau de bord administrateur",
  myRooms: "Mes salles",
  legalPending: "L’équipe doit encore publier le texte approuvé pour cette page.",
};

const ar: PublicText = {
  campusSpaces: 'فضاءات الحرم',
  signIn: 'تسجيل الدخول',
  requestAccess: 'طلب الوصول',
  createAccount: 'إنشاء حساب',
  privacy: 'سياسة الخصوصية',
  terms: 'شروط الاستخدام',
  homeNavigation: 'أقسام الصفحة الرئيسية',
  home: 'الرئيسية',
  homeTitleLead: 'حرمك.',
  homeTitleAccent: 'مساحتك.',
  homeDescription: 'اعثر على قاعات في الحرم واحجزها للدراسة أو الاجتماعات أو المشاريع الجماعية، وأدر حجوزاتك من مكان واحد.',
  exploreSpaces: 'استكشف المساحات',
  stepsTitle: 'كيف يعمل',
  steps: [
    { title: 'أنشئ حسابًا', body: 'سجّل وانتظر موافقة فريق الحرم على حسابك.' },
    { title: 'اكتشف المساحات', body: 'تصفّح قاعات الحرم واعثر على القاعة التي تناسب احتياجاتك.' },
    { title: 'احجز موعدًا', body: 'اختر فترة متاحة وأكّد حجزك.' },
    { title: 'أدر حجوزاتك', body: 'اطّلع على حجوزاتك وألغها إذا تغيّرت خططك.' },
  ],
  spacesNav: 'المساحات',
  spacesTitle: 'مساحات لكل أساليب العمل',
  spaces: [
    { title: 'قاعات الاجتماعات', body: 'مساحة هادئة لاجتماعات الفريق والعروض التقديمية.' },
    { title: 'قاعات الدراسة', body: 'مساحات تساعدك على التركيز عند الدراسة بمفردك أو في مجموعة صغيرة.' },
  ],
  explore: 'استكشف',
  language: 'اللغة',
  adminDashboard: "لوحة تحكم المسؤول",
  myRooms: "قاعاتي",
  legalPending: "لم ينشر الفريق النص المعتمد لهذه الصفحة بعد.",
};

export const publicText: Record<PublicLanguage, PublicText> = { en, fr, ar };
