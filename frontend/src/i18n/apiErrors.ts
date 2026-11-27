import { ApiError } from '../api/http';
import type { Language } from './languages';

const messages: Record<string, Record<Language, string>> = {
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
  ROOM_INACTIVE: { en: 'This room is no longer accepting bookings.', fr: 'Cette salle n’accepte plus de réservations.', ar: 'هذه القاعة لم تعد تقبل الحجوزات.' },
  BOOKING_ALREADY_STARTED: { en: 'This reservation has already started.', fr: 'Cette réservation a déjà commencé.', ar: 'لقد بدأ هذا الحجز بالفعل.' },
};

export function apiErrorText(error: unknown, language: Language, fallback = messages.generic[language]) {
  return (error instanceof ApiError && error.code && messages[error.code]?.[language]) || fallback;
}
