import type { Language } from '../languages';

/** One titled block of a legal page: a heading and its paragraphs. */
type LegalSection = { title: string; paragraphs: string[] };
type LegalText = { privacy: LegalSection[]; terms: LegalSection[] };

const en: LegalText = {
  privacy: [
    {
      title: 'What we collect',
      paragraphs: [
        'Your name, campus email, role and account status, and a hash of your password (we never store the password itself).',
        'Your bookings, notifications and, for staff, API keys (stored as hashes) and the room photos or documents you upload.',
        'A session cookie named sid that keeps you signed in, plus technical counters used for rate limiting and monitoring.',
      ],
    },
    {
      title: 'Why we use it',
      paragraphs: [
        'Only to run BookIt Campus: to sign you in, to show and check room availability, to apply the booking rules and to send you notifications about your bookings.',
        'We do not sell your data or share it with advertisers.',
      ],
    },
    {
      title: 'How long we keep it',
      paragraphs: [
        'A session lasts 7 days unless you sign out earlier.',
        'When an account is deleted, its sessions and notifications are deleted too. Past bookings are kept for room history, but they are no longer linked to the person.',
      ],
    },
    {
      title: 'Your rights',
      paragraphs: [
        'You can see your bookings and notifications in your space at any time. To correct or delete your account, contact the campus administrator.',
      ],
    },
  ],
  terms: [
    {
      title: 'Your account',
      paragraphs: [
        'Accounts are for campus students and staff. A new account must be approved by the administrator before it can book rooms.',
        'Keep your password private. You are responsible for what is done with your account.',
      ],
    },
    {
      title: 'Booking rules',
      paragraphs: [
        'A meeting room booking lasts 1 hour; a study room booking lasts 4 hours and reserves one seat.',
        'The administration limits how many times per day and per week you can book each room type. Your remaining bookings are shown when you book.',
        'Cancel early: cancelling less than 30 minutes before the start blocks all new bookings for that day.',
      ],
    },
    {
      title: 'Acceptable use',
      paragraphs: [
        'Use rooms for study and campus work, leave them clean and free them on time.',
        'Do not try to bypass the limits, overload the service or access other people’s data.',
        'API keys must stay secret and be used only for the scopes they were given.',
      ],
    },
    {
      title: 'Suspension',
      paragraphs: [
        'The administrator can suspend an account or cancel bookings that break these rules.',
      ],
    },
  ],
};

const fr: LegalText = {
  privacy: [
    {
      title: 'Ce que nous collectons',
      paragraphs: [
        'Votre nom, votre e-mail du campus, votre rôle et le statut de votre compte, ainsi qu’une empreinte de votre mot de passe (le mot de passe lui-même n’est jamais stocké).',
        'Vos réservations, vos notifications et, pour l’équipe, les clés API (stockées sous forme d’empreinte) et les photos ou documents de salles importés.',
        'Un cookie de session nommé sid qui vous garde connecté, ainsi que des compteurs techniques pour la limitation de débit et la supervision.',
      ],
    },
    {
      title: 'Pourquoi nous les utilisons',
      paragraphs: [
        'Uniquement pour faire fonctionner BookIt Campus : vous connecter, afficher et vérifier la disponibilité des salles, appliquer les règles de réservation et vous notifier.',
        'Nous ne vendons pas vos données et ne les partageons pas avec des annonceurs.',
      ],
    },
    {
      title: 'Durée de conservation',
      paragraphs: [
        'Une session dure 7 jours, sauf si vous vous déconnectez avant.',
        'Quand un compte est supprimé, ses sessions et notifications le sont aussi. Les anciennes réservations restent pour l’historique des salles, mais ne sont plus liées à la personne.',
      ],
    },
    {
      title: 'Vos droits',
      paragraphs: [
        'Vous pouvez consulter vos réservations et notifications à tout moment dans votre espace. Pour corriger ou supprimer votre compte, contactez l’administrateur du campus.',
      ],
    },
  ],
  terms: [
    {
      title: 'Votre compte',
      paragraphs: [
        'Les comptes sont réservés aux étudiants et au personnel du campus. Un nouveau compte doit être approuvé par l’administrateur avant de pouvoir réserver.',
        'Gardez votre mot de passe secret. Vous êtes responsable de l’usage de votre compte.',
      ],
    },
    {
      title: 'Règles de réservation',
      paragraphs: [
        'Une réservation de salle de réunion dure 1 heure ; une réservation de salle d’étude dure 4 heures et réserve une place.',
        'L’administration limite le nombre de réservations par jour et par semaine pour chaque type de salle. Vos réservations restantes sont affichées lors de la réservation.',
        'Annulez tôt : une annulation moins de 30 minutes avant le début bloque toute nouvelle réservation pour la journée.',
      ],
    },
    {
      title: 'Bon usage',
      paragraphs: [
        'Utilisez les salles pour étudier et travailler, laissez-les propres et libérez-les à l’heure.',
        'N’essayez pas de contourner les limites, de surcharger le service ou d’accéder aux données des autres.',
        'Les clés API doivent rester secrètes et servir uniquement aux droits accordés.',
      ],
    },
    {
      title: 'Suspension',
      paragraphs: [
        'L’administrateur peut suspendre un compte ou annuler les réservations qui ne respectent pas ces règles.',
      ],
    },
  ],
};

const ar: LegalText = {
  privacy: [
    {
      title: 'ما الذي نجمعه',
      paragraphs: [
        'اسمك وبريدك الإلكتروني في الحرم ودورك وحالة حسابك، وبصمة مشفّرة لكلمة المرور (لا نخزّن كلمة المرور نفسها أبدًا).',
        'حجوزاتك وإشعاراتك، وبالنسبة للفريق: مفاتيح API (مخزّنة كبصمات) وصور القاعات أو المستندات المرفوعة.',
        'ملف تعريف ارتباط للجلسة باسم sid يبقيك متصلًا، وعدّادات تقنية لتحديد معدّل الطلبات والمراقبة.',
      ],
    },
    {
      title: 'لماذا نستخدمها',
      paragraphs: [
        'فقط لتشغيل BookIt Campus: تسجيل دخولك، وعرض توفر القاعات والتحقق منه، وتطبيق قواعد الحجز، وإرسال الإشعارات الخاصة بحجوزاتك.',
        'لا نبيع بياناتك ولا نشاركها مع المعلنين.',
      ],
    },
    {
      title: 'مدة الاحتفاظ',
      paragraphs: [
        'تدوم الجلسة 7 أيام ما لم تسجّل الخروج قبل ذلك.',
        'عند حذف حساب تُحذف جلساته وإشعاراته أيضًا. تبقى الحجوزات السابقة لسجل القاعات، لكنها لم تعد مرتبطة بالشخص.',
      ],
    },
    {
      title: 'حقوقك',
      paragraphs: [
        'يمكنك الاطلاع على حجوزاتك وإشعاراتك في أي وقت من مساحتك. لتصحيح حسابك أو حذفه، تواصل مع مسؤول الحرم.',
      ],
    },
  ],
  terms: [
    {
      title: 'حسابك',
      paragraphs: [
        'الحسابات مخصّصة لطلبة الحرم وموظفيه. يجب أن يوافق المسؤول على الحساب الجديد قبل أن يتمكن من الحجز.',
        'احتفظ بكلمة المرور سرية. أنت مسؤول عمّا يُفعل بحسابك.',
      ],
    },
    {
      title: 'قواعد الحجز',
      paragraphs: [
        'يدوم حجز قاعة الاجتماعات ساعة واحدة، ويدوم حجز قاعة الدراسة 4 ساعات ويحجز مقعدًا واحدًا.',
        'تحدد الإدارة عدد الحجوزات اليومية والأسبوعية لكل نوع من القاعات، ويظهر لك ما تبقى عند الحجز.',
        'ألغِ مبكرًا: الإلغاء قبل أقل من 30 دقيقة من البداية يمنع أي حجز جديد في ذلك اليوم.',
      ],
    },
    {
      title: 'الاستخدام المقبول',
      paragraphs: [
        'استخدم القاعات للدراسة والعمل، واتركها نظيفة وأخلِها في الوقت المحدد.',
        'لا تحاول تجاوز الحدود أو إثقال الخدمة أو الوصول إلى بيانات الآخرين.',
        'يجب أن تبقى مفاتيح API سرية وأن تُستخدم فقط للصلاحيات الممنوحة لها.',
      ],
    },
    {
      title: 'الإيقاف',
      paragraphs: [
        'يمكن للمسؤول إيقاف حساب أو إلغاء الحجوزات التي تخالف هذه القواعد.',
      ],
    },
  ],
};

export const legalText: Record<Language, LegalText> = { en, fr, ar };
