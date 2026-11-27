import type { Language as PublicLanguage } from './languages';

export type { Language as PublicLanguage } from './languages';

type PublicText = {
  campusSpaces: string;
  adminDashboard: string;
  myRooms: string;
  legalPending: string;
  signIn: string;
  requestAccess: string;
  privacy: string;
  terms: string;
  homeEyebrow: string;
  homeTitleLead: string;
  homeTitleAccent: string;
  homeDescription: string;
  heroImageAlt: string;
  stepsTitle: string;
  steps: { title: string; body: string }[];
  language: string;
};

const en: PublicText = {
  campusSpaces: 'Campus spaces',
  signIn: 'Sign in',
  requestAccess: 'Request access',
  privacy: 'Privacy Policy',
  terms: 'Terms of Service',
  homeEyebrow: 'Your campus, your space',
  homeTitleLead: 'Find your space.',
  homeTitleAccent: 'Focus on what matters.',
  homeDescription: "Find a campus room for the current week. Meeting reservations last one hour and study reservations last four hours.",
  heroImageAlt: 'Bright campus meeting room with a large table and chairs',
  stepsTitle: 'More studying. Less scheduling.',
  steps: [
    { title: 'Find a room', body: 'Browse spaces by size, type or equipment.' },
    { title: 'Pick a time', body: 'Check the campus week for eligible intervals.' },
    { title: "You're booked", body: 'Get confirmation and manage your plans.' },
  ],
  language: 'Language',
  adminDashboard: "Admin dashboard",
  myRooms: "My rooms",
  legalPending: "The team has yet to publish the approved text for this page.",
};

const fr: PublicText = {
  ...en,
  campusSpaces: 'Espaces du campus',
  signIn: 'Se connecter',
  requestAccess: 'Demander un accès',
  privacy: 'Politique de confidentialité',
  terms: "Conditions d'utilisation",
  homeEyebrow: 'Votre campus, votre espace',
  homeTitleLead: 'Trouvez votre espace.',
  homeTitleAccent: "Concentrez-vous sur l'essentiel.",
  homeDescription: "Trouvez une salle sur le campus pour la semaine en cours. Une réservation dure une heure pour une réunion et quatre heures pour une séance d’étude.",
  heroImageAlt: 'Salle de réunion lumineuse avec une grande table et des chaises',
  stepsTitle: "Plus d'étude. Moins de planification.",
  steps: [
    { title: 'Trouvez une salle', body: "Parcourez les espaces par taille, type ou équipement." },
    { title: 'Choisissez un créneau', body: 'Consultez les créneaux autorisés cette semaine.' },
    { title: 'Votre réservation est prête', body: 'Recevez la confirmation et gérez vos projets.' },
  ],
  language: 'Langue',
  adminDashboard: "Tableau de bord administrateur",
  myRooms: "Mes salles",
  legalPending: "L’équipe doit encore publier le texte approuvé pour cette page.",
};

const ar: PublicText = {
  ...en,
  campusSpaces: 'فضاءات الحرم',
  signIn: 'تسجيل الدخول',
  requestAccess: 'طلب الوصول',
  privacy: 'سياسة الخصوصية',
  terms: 'شروط الاستخدام',
  homeEyebrow: 'حرمك، مساحتك',
  homeTitleLead: 'اعثر على مساحتك.',
  homeTitleAccent: 'وركّز على ما يهم.',
  homeDescription: "اعثر على قاعة في الحرم للأسبوع الحالي. تستغرق حجوزات الاجتماعات ساعة واحدة وحجوزات الدراسة أربع ساعات.",
  heroImageAlt: 'قاعة اجتماعات مضيئة تضم طاولة كبيرة وكراسي',
  stepsTitle: 'دراسة أكثر. تنظيم أقل.',
  steps: [
    { title: 'اعثر على قاعة', body: 'تصفّح المساحات حسب الحجم أو النوع أو التجهيزات.' },
    { title: 'اختر وقتًا', body: 'تحقق من الفترات المسموح بها هذا الأسبوع.' },
    { title: 'تم الحجز', body: 'احصل على التأكيد وأدر خططك.' },
  ],
  language: 'اللغة',
  adminDashboard: "لوحة تحكم المسؤول",
  myRooms: "قاعاتي",
  legalPending: "لم ينشر الفريق النص المعتمد لهذه الصفحة بعد.",
};

export const publicText: Record<PublicLanguage, PublicText> = { en, fr, ar };
