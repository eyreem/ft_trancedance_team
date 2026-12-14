import type { Language as PublicLanguage } from '../languages';

export type { Language as PublicLanguage } from '../languages';

type PublicText = {
  skipToContent: string;
  homeNavigation: string;
  home: string;
  stepsTitle: string;
  spacesNav: string;
  studyRoomSample: string;
  meetingRoomSample: string;
  openMenu: string;
  closeMenu: string;
  signIn: string;
  createAccount: string;
  adminDashboard: string;
  manageRooms: string;
  myRooms: string;
  homeEyebrow: string;
  homeTitleLead: string;
  homeTitleAccent: string;
  homeDescription: string;
  exploreSpaces: string;
  steps: { title: string; body: string }[];
  spacesTitle: string;
  spaces: { title: string; body: string }[];
  explore: string;
  footerBrand: string;
  legalNavigation: string;
  privacy: string;
  terms: string;
};

const en: PublicText = {
  skipToContent: 'Skip to content',
  homeNavigation: 'Homepage sections',
  home: 'Start',
  stepsTitle: 'Getting started',
  spacesNav: 'Rooms',
  studyRoomSample: 'Study Room A',
  meetingRoomSample: 'Meeting Room A',
  openMenu: 'Open menu',
  closeMenu: 'Close menu',
  signIn: 'Log in',
  createAccount: 'Join BookIt',
  adminDashboard: 'Admin dashboard',
  manageRooms: 'Manage rooms',
  myRooms: 'My rooms',
  homeEyebrow: 'Room to think',
  homeTitleLead: 'Find your focus.',
  homeTitleAccent: 'Make it happen.',
  homeDescription: 'Book a campus room for focused study, shared ideas, and everything you’re working toward.',
  exploreSpaces: 'Browse rooms',
  steps: [
    { title: 'Set up your access', body: 'Send your details. The campus team will review your access request.' },
    { title: 'Choose your room', body: 'Find a campus room that suits the way you want to work.' },
    { title: 'Make time for it', body: 'Pick an open time, then make the room yours with a booking.' },
    { title: 'Keep plans in sync', body: 'Check your upcoming bookings or cancel when plans change.' },
  ],
  spacesTitle: 'A place for what’s next',
  spaces: [
    { title: 'Room to collaborate', body: 'Bring your team together for discussions and presentations.' },
    { title: 'Room to concentrate', body: 'Settle into focused work, on your own or with a small group.' },
  ],
  explore: 'View rooms',
  footerBrand: 'BookIt · Campus rooms',
  legalNavigation: 'Legal information',
  privacy: 'Privacy notice',
  terms: 'Terms of use',
};

const fr: PublicText = {
  skipToContent: 'Aller au contenu',
  homeNavigation: 'Sections de la page d’accueil',
  home: 'Accueil',
  stepsTitle: 'Pour commencer',
  spacesNav: 'Salles',
  studyRoomSample: 'Salle d’étude A',
  meetingRoomSample: 'Salle de réunion A',
  openMenu: 'Ouvrir le menu',
  closeMenu: 'Fermer le menu',
  signIn: 'Se connecter',
  createAccount: 'Rejoindre BookIt',
  adminDashboard: 'Tableau de bord administrateur',
  manageRooms: 'Gérer les salles',
  myRooms: 'Mes salles',
  homeEyebrow: 'De la place pour réfléchir',
  homeTitleLead: 'Concentrez-vous.',
  homeTitleAccent: 'Passez à l’action.',
  homeDescription: 'Réservez une salle du campus pour étudier au calme, partager vos idées et avancer vers vos objectifs.',
  exploreSpaces: 'Voir les salles',
  steps: [
    { title: 'Demandez votre accès', body: 'Envoyez vos informations. L’équipe du campus examinera votre demande.' },
    { title: 'Choisissez votre salle', body: 'Trouvez une salle du campus adaptée à votre façon de travailler.' },
    { title: 'Réservez votre créneau', body: 'Choisissez un horaire libre, puis réservez la salle.' },
    { title: 'Gardez le fil', body: 'Consultez vos prochaines réservations ou annulez-les si vos plans changent.' },
  ],
  spacesTitle: 'Un espace pour la suite',
  spaces: [
    { title: 'Pour collaborer', body: 'Réunissez votre équipe pour échanger et présenter vos idées.' },
    { title: 'Pour vous concentrer', body: 'Travaillez au calme, seul ou en petit groupe.' },
  ],
  explore: 'Voir les salles',
  footerBrand: 'BookIt · Salles du campus',
  legalNavigation: 'Informations légales',
  privacy: 'Avis de confidentialité',
  terms: 'Conditions d’utilisation',
};

const ar: PublicText = {
  skipToContent: 'انتقل إلى المحتوى',
  homeNavigation: 'أقسام الصفحة الرئيسية',
  home: 'البداية',
  stepsTitle: 'خطوات البدء',
  spacesNav: 'القاعات',
  studyRoomSample: 'قاعة الدراسة أ',
  meetingRoomSample: 'قاعة الاجتماعات أ',
  openMenu: 'فتح القائمة',
  closeMenu: 'إغلاق القائمة',
  signIn: 'تسجيل الدخول',
  createAccount: 'انضم إلى BookIt',
  adminDashboard: 'لوحة تحكم المسؤول',
  manageRooms: 'إدارة الغرف',
  myRooms: 'قاعاتي',
  homeEyebrow: 'مساحة للتفكير',
  homeTitleLead: 'جِد تركيزك.',
  homeTitleAccent: 'وحقّق هدفك.',
  homeDescription: 'احجز قاعة في الحرم للدراسة بتركيز وتبادل الأفكار والعمل على كل ما تسعى إليه.',
  exploreSpaces: 'تصفّح القاعات',
  steps: [
    { title: 'اطلب الوصول', body: 'أرسل بياناتك، وسيراجع فريق الحرم طلبك.' },
    { title: 'اختر قاعتك', body: 'اعثر على قاعة في الحرم تناسب طريقة عملك.' },
    { title: 'خصّص وقتاً لها', body: 'اختر موعداً متاحاً، ثم احجز القاعة باسمك.' },
    { title: 'ابقَ على اطلاع', body: 'راجع حجوزاتك القادمة أو ألغِها إذا تغيّرت خططك.' },
  ],
  spacesTitle: 'مكان لخطوتك القادمة',
  spaces: [
    { title: 'مساحة للتعاون', body: 'اجمع فريقك للنقاش والعروض التقديمية.' },
    { title: 'مساحة للتركيز', body: 'اعمل بتركيز، بمفردك أو مع مجموعة صغيرة.' },
  ],
  explore: 'تصفّح القاعات',
  footerBrand: 'BookIt · قاعات الحرم',
  legalNavigation: 'معلومات قانونية',
  privacy: 'إشعار الخصوصية',
  terms: 'أحكام الاستخدام',
};

export const publicText: Record<PublicLanguage, PublicText> = { en, fr, ar };
