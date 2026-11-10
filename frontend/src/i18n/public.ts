import type { OverviewLanguage as PublicLanguage } from './overview';

export type { OverviewLanguage as PublicLanguage } from './overview';

type LegalSection = {
  title: string;
  body: string;
};

type PublicText = {
  campusSpaces: string;
  rooms: string;
  signIn: string;
  requestAccess: string;
  privacy: string;
  terms: string;
  draftBadge: string;
  draftNotice: string;
  homeEyebrow: string;
  homeTitleLead: string;
  homeTitleAccent: string;
  homeDescription: string;
  exploreRooms: string;
  heroImageAlt: string;
  heroImageLabel: string;
  stepsEyebrow: string;
  stepsTitle: string;
  steps: { title: string; body: string }[];
  privacyTitle: string;
  privacySubtitle: string;
  privacySections: LegalSection[];
  privacyDraft: string;
  termsTitle: string;
  termsSubtitle: string;
  termsSections: LegalSection[];
  termsDraft: string;
  footerNote: string;
  language: string;
};

const en: PublicText = {
  campusSpaces: 'Campus spaces',
  rooms: 'Rooms',
  signIn: 'Sign in',
  requestAccess: 'Request access',
  privacy: 'Privacy Policy',
  terms: 'Terms of Service',
  draftBadge: 'Design draft · awaiting team approval',
  draftNotice: 'This draft is for UI review only. It is not legally approved and does not confirm current data-handling or campus policy.',
  homeEyebrow: 'Your campus, your space',
  homeTitleLead: 'Find your space.',
  homeTitleAccent: 'Focus on what matters.',
  homeDescription: "Quiet study rooms and inspiring meeting spaces. See what's free and reserve a one-hour session in a few clicks.",
  exploreRooms: 'Explore campus rooms',
  heroImageAlt: 'Bright campus meeting room with a large table and chairs',
  heroImageLabel: 'Meeting Room B',
  stepsEyebrow: 'Simple from the start',
  stepsTitle: 'More studying. Less scheduling.',
  steps: [
    { title: 'Find a room', body: 'Browse spaces by size, type or equipment.' },
    { title: 'Pick an hour', body: 'Choose an available one-hour slot.' },
    { title: "You're booked", body: 'Get confirmation and manage your plans.' },
  ],
  privacyTitle: 'Your privacy at BookIt',
  privacySubtitle: 'Understand the draft information practices proposed for campus room reservations.',
  privacySections: [
    {
      title: 'Information we use',
      body: 'Draft proposal: BookIt would use account information such as your name, email, access role and approval status; reservation details such as selected room and time; and limited activity records needed to operate, protect and audit the service.',
    },
    {
      title: 'Why we use it',
      body: 'The proposed purposes are to verify campus eligibility, prevent conflicting reservations, inform you about changes, secure accounts, respond to support requests and produce room-usage statistics.',
    },
    {
      title: 'Access and retention',
      body: 'The draft anticipates that authorized administrators would access information necessary for campus operations. Retention rules have not been approved and must be documented before release.',
    },
    {
      title: 'Your choices',
      body: 'The draft proposes ways to review reservations and account information and to request correction, account closure or information about data handling. The team must still define and publish the support channel.',
    },
  ],
  privacyDraft: 'DESIGN DRAFT · The project team must complete and verify the real privacy policy, retention rules, operator identity and contact details before deployment.',
  termsTitle: 'Using BookIt responsibly',
  termsSubtitle: 'Draft rules for fair room reservations across the campus.',
  termsSections: [
    {
      title: 'Who can book',
      body: 'Draft proposal: visitors may browse public room details. Only students with approved accounts would reserve a space. Account access would be personal and subject to campus verification.',
    },
    {
      title: 'Reservations',
      body: 'The proposed UI supports 60-minute reservations, rooms bookable across 24 hourly slots unless unavailable or disabled, booking up to 14 days ahead, and no more than two upcoming confirmed reservations. These rules still require team approval and backend enforcement.',
    },
    {
      title: 'Changes and cancellations',
      body: 'The draft allows cancellation before a reservation begins. It also proposes that campus administrators may close a room for maintenance and clearly handle affected reservations and notifications where relevant.',
    },
    {
      title: 'Respect the spaces',
      body: 'The proposed expectations are to arrive on time, follow posted room guidance, protect facilities and leave spaces ready for the next student. Any access restriction process still needs an approved campus policy.',
    },
  ],
  termsDraft: 'DESIGN DRAFT · The team must finalize and approve these terms, campus policies, operator identity and contact information before release.',
  footerNote: 'Public UI preview · no real account or session',
  language: 'Language',
};

const fr: PublicText = {
  ...en,
  campusSpaces: 'Espaces du campus',
  rooms: 'Salles',
  signIn: 'Se connecter',
  requestAccess: 'Demander un accès',
  privacy: 'Politique de confidentialité',
  terms: "Conditions d'utilisation",
  draftBadge: "Maquette · en attente de l'approbation de l'équipe",
  draftNotice: "Ce projet sert uniquement à l'évaluation de l'interface. Il n'est pas approuvé juridiquement et ne confirme aucune pratique actuelle de traitement des données ni politique du campus.",
  homeEyebrow: 'Votre campus, votre espace',
  homeTitleLead: 'Trouvez votre espace.',
  homeTitleAccent: "Concentrez-vous sur l'essentiel.",
  homeDescription: "Des salles d'étude calmes et des espaces de réunion inspirants. Consultez les disponibilités et réservez une heure en quelques clics.",
  exploreRooms: 'Explorer les salles du campus',
  heroImageAlt: 'Salle de réunion lumineuse avec une grande table et des chaises',
  heroImageLabel: 'Salle de réunion B',
  stepsEyebrow: 'Simple dès le départ',
  stepsTitle: "Plus d'étude. Moins de planification.",
  steps: [
    { title: 'Trouvez une salle', body: "Parcourez les espaces par taille, type ou équipement." },
    { title: 'Choisissez une heure', body: "Sélectionnez un créneau disponible d'une heure." },
    { title: 'Votre réservation est prête', body: 'Recevez la confirmation et gérez vos projets.' },
  ],
  privacyTitle: 'Votre vie privée sur BookIt',
  privacySubtitle: "Découvrez le projet de pratiques d'information proposé pour la réservation des salles.",
  privacySections: [
    { title: 'Informations utilisées', body: "Projet : BookIt utiliserait les informations du compte, comme le nom, l'e-mail, le rôle d'accès et le statut d'approbation, les détails de réservation, ainsi que les activités limitées nécessaires au fonctionnement, à la protection et à l'audit du service." },
    { title: 'Pourquoi les utiliser', body: "Les finalités proposées sont de vérifier l'éligibilité, éviter les conflits, informer des changements, sécuriser les comptes, répondre aux demandes d'assistance et produire des statistiques d'utilisation des salles." },
    { title: 'Accès et conservation', body: "Le projet prévoit que les administrateurs autorisés accèdent aux informations nécessaires aux opérations du campus. Les règles de conservation ne sont pas approuvées et doivent être documentées avant la mise en service." },
    { title: 'Vos choix', body: "Le projet propose de consulter les réservations et les informations du compte, et de demander une correction, une fermeture de compte ou des informations sur les données. L'équipe doit encore définir et publier le canal d'assistance." },
  ],
  privacyDraft: "MAQUETTE · L'équipe doit compléter et vérifier la politique réelle, les règles de conservation, l'identité de l'opérateur et les coordonnées avant le déploiement.",
  termsTitle: 'Utiliser BookIt de façon responsable',
  termsSubtitle: 'Projet de règles pour des réservations équitables sur le campus.',
  termsSections: [
    { title: 'Qui peut réserver', body: "Projet : les visiteurs pourraient consulter les salles publiques. Seuls les étudiants disposant d'un compte approuvé réserveraient un espace. L'accès serait personnel et soumis à la vérification du campus." },
    { title: 'Réservations', body: "L'interface proposée prend en charge des réservations de 60 minutes, 24 créneaux horaires sauf indisponibilité, jusqu'à 14 jours à l'avance et deux réservations confirmées à venir au maximum. Ces règles doivent encore être approuvées et appliquées par le backend." },
    { title: 'Modifications et annulations', body: "Le projet permettrait d'annuler avant le début. Il propose aussi que les administrateurs puissent fermer une salle pour maintenance et traiter clairement les réservations et notifications concernées." },
    { title: 'Respect des espaces', body: "Les attentes proposées sont d'arriver à l'heure, de suivre les consignes, de protéger les équipements et de laisser l'espace prêt. Toute restriction d'accès nécessite encore une politique approuvée." },
  ],
  termsDraft: "MAQUETTE · L'équipe doit finaliser et approuver les conditions, les politiques du campus, l'identité de l'opérateur et les coordonnées avant la mise en service.",
  footerNote: 'Aperçu public · aucun compte ni aucune session réelle',
  language: 'Langue',
};

const ar: PublicText = {
  ...en,
  campusSpaces: 'فضاءات الحرم',
  rooms: 'القاعات',
  signIn: 'تسجيل الدخول',
  requestAccess: 'طلب الوصول',
  privacy: 'سياسة الخصوصية',
  terms: 'شروط الاستخدام',
  draftBadge: 'مسودة تصميم · بانتظار موافقة الفريق',
  draftNotice: 'هذه المسودة لمراجعة الواجهة فقط. لم تُعتمد قانونياً ولا تؤكد ممارسات حالية لمعالجة البيانات أو سياسات الحرم.',
  homeEyebrow: 'حرمك، مساحتك',
  homeTitleLead: 'اعثر على مساحتك.',
  homeTitleAccent: 'وركّز على ما يهم.',
  homeDescription: 'قاعات دراسة هادئة ومساحات اجتماعات ملهمة. اطّلع على المتاح واحجز جلسة لمدة ساعة ببضع نقرات.',
  exploreRooms: 'استكشف قاعات الحرم',
  heroImageAlt: 'قاعة اجتماعات مضيئة تضم طاولة كبيرة وكراسي',
  heroImageLabel: 'قاعة الاجتماعات ب',
  stepsEyebrow: 'بسيط منذ البداية',
  stepsTitle: 'دراسة أكثر. تنظيم أقل.',
  steps: [
    { title: 'اعثر على قاعة', body: 'تصفّح المساحات حسب الحجم أو النوع أو التجهيزات.' },
    { title: 'اختر ساعة', body: 'اختر فترة متاحة مدتها ساعة واحدة.' },
    { title: 'تم الحجز', body: 'احصل على التأكيد وأدر خططك.' },
  ],
  privacyTitle: 'خصوصيتك في BookIt',
  privacySubtitle: 'تعرّف على مسودة ممارسات المعلومات المقترحة لحجوزات قاعات الحرم.',
  privacySections: [
    { title: 'المعلومات المستخدمة', body: 'مقترح أولي: سيستخدم BookIt معلومات الحساب مثل الاسم والبريد الإلكتروني ودور الوصول وحالة الموافقة، وتفاصيل الحجز مثل القاعة والوقت، وسجلات نشاط محدودة لازمة لتشغيل الخدمة وحمايتها وتدقيقها.' },
    { title: 'أسباب الاستخدام', body: 'الأغراض المقترحة هي التحقق من الأهلية ومنع تعارض الحجوزات والإبلاغ عن التغييرات وتأمين الحسابات والاستجابة لطلبات الدعم وإعداد إحصاءات استخدام القاعات.' },
    { title: 'الوصول والاحتفاظ', body: 'تفترض المسودة وصول المسؤولين المخولين إلى المعلومات اللازمة لعمليات الحرم. لم تُعتمد قواعد الاحتفاظ بعد ويجب توثيقها قبل الإطلاق.' },
    { title: 'خياراتك', body: 'تقترح المسودة وسائل لمراجعة الحجوزات ومعلومات الحساب وطلب التصحيح أو إغلاق الحساب أو معلومات عن معالجة البيانات. لا يزال على الفريق تحديد قناة الدعم ونشرها.' },
  ],
  privacyDraft: 'مسودة تصميم · يجب على الفريق استكمال سياسة الخصوصية الفعلية وقواعد الاحتفاظ وهوية المشغّل وبيانات التواصل والتحقق منها قبل النشر.',
  termsTitle: 'استخدام BookIt بمسؤولية',
  termsSubtitle: 'مسودة قواعد لحجوزات عادلة في أنحاء الحرم.',
  termsSections: [
    { title: 'من يمكنه الحجز', body: 'مقترح أولي: يمكن للزوار تصفّح تفاصيل القاعات العامة، ولن يحجز المساحة إلا الطلاب أصحاب الحسابات المعتمدة. سيكون الوصول شخصياً وخاضعاً للتحقق من الحرم.' },
    { title: 'الحجوزات', body: 'تدعم الواجهة المقترحة حجوزات من 60 دقيقة و24 فترة بالساعة ما لم تكن القاعة غير متاحة، والحجز حتى 14 يوماً مقدماً، وبحد أقصى حجزين مؤكدين قادمين. لا تزال هذه القواعد بحاجة إلى موافقة الفريق وتطبيق الخادم.' },
    { title: 'التغييرات والإلغاء', body: 'تتيح المسودة الإلغاء قبل بدء الحجز، وتقترح أن يغلق المسؤولون القاعة للصيانة مع معالجة الحجوزات والإشعارات المتأثرة بوضوح عند الحاجة.' },
    { title: 'احترام المساحات', body: 'التوقعات المقترحة هي الحضور في الوقت واتباع تعليمات القاعة وحماية المرافق وترك المكان جاهزاً للطالب التالي. لا تزال أي قيود وصول بحاجة إلى سياسة حرم معتمدة.' },
  ],
  termsDraft: 'مسودة تصميم · يجب على الفريق إنهاء الشروط وسياسات الحرم وهوية المشغّل وبيانات التواصل واعتمادها قبل الإطلاق.',
  footerNote: 'معاينة عامة · لا يوجد حساب أو جلسة حقيقية',
  language: 'اللغة',
};

export const publicText: Record<PublicLanguage, PublicText> = { en, fr, ar };
