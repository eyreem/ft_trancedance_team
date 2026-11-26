import { ApiError } from '../api/http';
import type { Language } from './languages';

const messages: Record<string, Record<Language, string>> = {
  generic: { en: 'The request failed. Please try again.', fr: 'La demande a échoué. Réessayez.', ar: 'تعذر إتمام الطلب. حاول مجددًا.' },
  INVALID_CREDENTIALS: { en: 'Incorrect email or password.', fr: 'Adresse e-mail ou mot de passe incorrect.', ar: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' },
  EMAIL_ALREADY_EXISTS: { en: 'This email address is already registered.', fr: 'Cette adresse e-mail est déjà inscrite.', ar: 'هذا البريد الإلكتروني مسجل بالفعل.' },
  RATE_LIMIT_EXCEEDED: { en: 'Too many attempts. Try again later.', fr: 'Trop de tentatives. Réessayez plus tard.', ar: 'محاولات كثيرة. حاول لاحقًا.' },
  VALIDATION_ERROR: { en: 'Check the information you entered and try again.', fr: 'Vérifiez les informations saisies et réessayez.', ar: 'تحقق من المعلومات المدخلة وحاول مجددًا.' },
  SLOT_UNAVAILABLE: { en: 'This slot is no longer available. Choose another time.', fr: 'Ce créneau n’est plus disponible. Choisissez une autre heure.', ar: 'هذه الفترة لم تعد متاحة. اختر وقتًا آخر.' },
  BOOKING_LIMIT_REACHED: { en: 'You already have two upcoming reservations.', fr: 'Vous avez déjà deux réservations à venir.', ar: 'لديك بالفعل حجزان قادمان.' },
  ROOM_INACTIVE: { en: 'This room is no longer accepting bookings.', fr: 'Cette salle n’accepte plus de réservations.', ar: 'هذه القاعة لم تعد تقبل الحجوزات.' },
  BOOKING_ALREADY_STARTED: { en: 'This reservation has already started.', fr: 'Cette réservation a déjà commencé.', ar: 'لقد بدأ هذا الحجز بالفعل.' },
};

export function apiErrorText(error: unknown, language: Language, fallback = messages.generic[language]) {
  return (error instanceof ApiError && error.code && messages[error.code]?.[language]) || fallback;
}
