import { ApiError } from '../api/http';
import type { Language } from './languages';

const messages: Record<string, Record<Language, string>> = {
  ROOM_HOURS_CONFLICT: { en: 'Existing reservations fall outside the selected hours. Finish or cancel them first.', fr: 'Des réservations existantes dépassent ces horaires. Attendez leur fin ou annulez-les.', ar: 'توجد حجوزات خارج التوقيت الجديد. انتظر نهايتها أو ألغها أولاً.' },
  ROOM_CLOSED: { en: 'This hour is not enabled for this room.', fr: 'Ce créneau est en dehors des horaires d’ouverture de la salle.', ar: 'هذا الموعد خارج ساعات فتح الغرفة.' },
  STUDY_SESSION_REQUIRED: {"en": "Choose 08:00–12:00, 12:00–16:00 or 16:00–20:00 for study.", "fr": "Choisissez 08:00–12:00, 12:00–16:00 ou 16:00–20:00 pour étudier.", "ar": "اختر حصة الدراسة: 08:00–12:00 أو 12:00–16:00 أو 16:00–20:00."},
  BOOKING_DAY_BLOCKED: {"en": "Late cancellation prevents new bookings on that campus day. Choose another day.", "fr": "Une annulation tardive bloque les réservations ce jour-là. Choisissez un autre jour.", "ar": "الإلغاء المتأخر يمنع الحجوزات الجديدة في ذلك اليوم. اختر يوماً آخر."},
  ROOM_CAPACITY_CONFLICT: {"en": "Capacity cannot be lower than the number of confirmed students sharing a session.", "fr": "La capacité ne peut pas être inférieure au nombre d’étudiants confirmés dans une séance.", "ar": "لا يمكن تقليل السعة إلى أقل من عدد الطلبة المؤكدين في نفس الحصة."},
  BOOKING_REQUEST_EXISTS: { en: 'You already requested this room and time. Check your pending requests.', fr: 'Vous avez déjà demandé cette salle à cette heure. Consultez vos demandes en attente.', ar: 'سبق أن طلبت هذه الغرفة في نفس الموعد. راجع طلباتك المعلقة.' },
  BOOKING_REQUEST_NOT_PENDING: { en: 'This request has already been reviewed. Refresh the list.', fr: 'Cette demande a déjà été examinée. Actualisez la liste.', ar: 'تمت مراجعة هذا الطلب بالفعل. حدّث القائمة.' },
  PRIMARY_ADMIN_PROTECTED: { en: 'The first administrator is protected from suspension, deletion and demotion.', fr: 'Le premier administrateur est protégé contre la suspension, la suppression et la rétrogradation.', ar: 'المسؤول الأول محمي من الإيقاف والحذف وإزالة دوره.' },
  ADMIN_APPROVAL_REQUIRED: { en: 'Approve or reactivate this account before making it an administrator.', fr: 'Approuvez ou réactivez ce compte avant de le promouvoir.', ar: 'اقبل هذا الحساب أو أعد تفعيله قبل ترقيته إلى مسؤول.' },
  ACTIVE_BOOKING_EXISTS: { en: 'Wait until the current booking finishes before deleting this account.', fr: 'Attendez la fin de la réservation en cours avant de supprimer ce compte.', ar: 'انتظر انتهاء الحجز الجاري قبل حذف هذا الحساب.' },
  STUDENT_IDENTITY_REQUIRED: { en: 'Choose an approved student for this booking API key.', fr: 'Choisissez un étudiant approuvé pour cette clé de réservation.', ar: 'اختر طالباً معتمداً لمفتاح API الخاص بالحجز.' },
  API_KEY_INVALID: { en: 'This API key is invalid or inactive.', fr: 'Cette clé API est invalide ou inactive.', ar: 'مفتاح API غير صالح أو غير نشط.' },
  CONFLICT: { en: 'The data changed. Refresh and try again.', fr: 'Les données ont changé. Actualisez puis réessayez.', ar: 'تغيرت البيانات. حدّث الصفحة وحاول مجدداً.' },
  generic: { en: 'The request failed. Please try again.', fr: 'La demande a échoué. Réessayez.', ar: 'تعذر إتمام الطلب. حاول مجددًا.' },
  UNAUTHENTICATED: { en: 'Please sign in to continue.', fr: 'Connectez-vous pour continuer.', ar: 'سجّل الدخول للمتابعة.' },
  FORBIDDEN: { en: 'Your account cannot perform this action.', fr: 'Votre compte ne peut pas effectuer cette action.', ar: 'لا يستطيع حسابك تنفيذ هذا الإجراء.' },
  ACCOUNT_PENDING: { en: 'Your account is awaiting approval.', fr: 'Votre compte est en attente d’approbation.', ar: 'حسابك بانتظار الموافقة.' },
  ACCOUNT_REJECTED: { en: 'Your access request was declined.', fr: 'Votre demande d’accès a été refusée.', ar: 'رُفض طلب الوصول.' },
  ACCOUNT_SUSPENDED: { en: 'Your account is suspended.', fr: 'Votre compte est suspendu.', ar: 'حسابك موقوف.' },
  NOT_FOUND: { en: 'This item is unavailable or could not be found.', fr: 'Cet élément est indisponible ou introuvable.', ar: 'هذا العنصر غير متاح أو لم يُعثر عليه.' },
  INVALID_CREDENTIALS: { en: 'Incorrect email or password.', fr: 'Adresse e-mail ou mot de passe incorrect.', ar: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' },
  EMAIL_ALREADY_EXISTS: { en: 'This email address is already registered.', fr: 'Cette adresse e-mail est déjà inscrite.', ar: 'هذا البريد الإلكتروني مسجل بالفعل.' },
  RATE_LIMIT_EXCEEDED: { en: 'Too many attempts. Try again later.', fr: 'Trop de tentatives. Réessayez plus tard.', ar: 'محاولات كثيرة. حاول لاحقًا.' },
  VALIDATION_ERROR: { en: 'Check the information you entered and try again.', fr: 'Vérifiez les informations saisies et réessayez.', ar: 'تحقق من المعلومات المدخلة وحاول مجددًا.' },
  SLOT_UNAVAILABLE: { en: 'This slot is no longer available. Choose another time.', fr: 'Ce créneau n’est plus disponible. Choisissez une autre heure.', ar: 'هذه الفترة لم تعد متاحة. اختر وقتًا آخر.' },
  BOOKING_LIMIT_REACHED: { en: 'Your booking limit has been reached.', fr: 'Vous avez atteint votre limite de réservations.', ar: 'بلغت الحد المسموح به للحجوزات.' },
  ROOM_HAS_ACTIVE_BOOKING: { en: 'A session is running in this room. Wait until it finishes, then delete the room.', fr: 'Une séance est en cours dans cette salle. Attendez sa fin avant de supprimer la salle.', ar: 'توجد جلسة جارية في هذه الغرفة. انتظر نهايتها ثم احذف الغرفة.' },
  ROOM_INACTIVE: { en: 'This room is no longer accepting bookings.', fr: 'Cette salle n’accepte plus de réservations.', ar: 'هذه القاعة لم تعد تقبل الحجوزات.' },
  BOOKING_ALREADY_STARTED: { en: 'This reservation has already started.', fr: 'Cette réservation a déjà commencé.', ar: 'لقد بدأ هذا الحجز بالفعل.' },
  BOOKING_OUTSIDE_WEEK: { en: "Choose a future time in the current campus week.", fr: "Choisissez une heure à venir dans la semaine en cours.", ar: "اختر وقتًا مستقبليًا خلال الأسبوع الحالي للحرم." },
  BOOKING_CROSSES_DAY: { en: "The booking must finish by midnight that day.", fr: "La réservation doit se terminer avant la fin de cette journée.", ar: "يجب أن ينتهي الحجز بحلول منتصف الليل في نفس اليوم." },
  DAILY_BOOKING_LIMIT: { en: "You already booked this room type on that day.", fr: "Vous avez déjà réservé ce type de salle ce jour-là.", ar: "حجزت هذا النوع من الغرف بالفعل في ذلك اليوم." },
  WEEKLY_BOOKING_LIMIT: { en: "You have used the three weekly bookings for this room type.", fr: "Vous avez utilisé les trois réservations hebdomadaires de ce type.", ar: "استخدمت الحجوزات الأسبوعية الثلاثة لهذا النوع من الغرف." },
  STUDENT_BOOKING_OVERLAP: { en: "You already have a booking during this period.", fr: "Vous avez déjà une réservation pendant cette période.", ar: "لديك حجز آخر خلال هذه الفترة." },
  ROOM_TYPE_CONFLICT: { en: "Finish or cancel upcoming bookings before changing the room type.", fr: "Terminez ou annulez les réservations à venir avant de changer le type.", ar: "انتظر انتهاء الحجوزات أو ألغِ المقبلة منها قبل تغيير نوع الغرفة." },
  ROOM_IMPORT_CONFLICT: { en: "Another request created this room. Reload and retry the import.", fr: "Une autre demande a créé cette salle. Rechargez puis réessayez.", ar: "أُنشئت الغرفة في طلب آخر. حدّث القائمة وأعد الاستيراد." },
};

export function apiErrorMessage(code: string, language: Language) {
  const statuses: Record<string, string> = {
    '401': 'UNAUTHENTICATED', '403': 'FORBIDDEN', '404': 'NOT_FOUND',
    '409': 'CONFLICT', '429': 'RATE_LIMIT_EXCEEDED',
  };
  if (/^5\d\d$/.test(code) || ['INTERNAL_SERVER_ERROR', 'Failed to fetch', 'network'].includes(code)) {
    return messages.generic[language];
  }
  return messages[statuses[code] ?? code]?.[language];
}

export function apiErrorText(error: unknown, language: Language, fallback = messages.generic[language]) {
  return (error instanceof ApiError && error.code && messages[error.code]?.[language]) || fallback;
}
