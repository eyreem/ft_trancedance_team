import type { ApiNotification } from '../../api/student';
import type { Language } from '../languages';

export const studentNotificationLabels = {
  en: {
    title: 'Notifications',
    unread: 'Notifications (unread)',
    close: 'Close notifications',
    loading: 'Loading notifications…',
    empty: 'No notifications yet.',
    markRead: 'Mark as read',
    markAllRead: 'Mark all as read',
    actionError: 'Some notifications could not be updated. Try again.',
  },
  fr: {
    title: 'Notifications',
    unread: 'Notifications (non lues)',
    close: 'Fermer les notifications',
    loading: 'Chargement des notifications…',
    empty: 'Aucune notification.',
    markRead: 'Marquer comme lu',
    markAllRead: 'Tout marquer comme lu',
    actionError: 'Certaines notifications n’ont pas pu être mises à jour. Réessayez.',
  },
  ar: {
    title: 'الإشعارات',
    unread: 'الإشعارات (غير مقروءة)',
    close: 'إغلاق الإشعارات',
    loading: 'جارٍ تحميل الإشعارات…',
    empty: 'لا توجد إشعارات بعد.',
    markRead: 'تعليم كمقروء',
    markAllRead: 'تعليم الكل كمقروء',
    actionError: 'تعذر تحديث بعض الإشعارات. حاول مجددًا.',
  },
};

const notificationTitles: Record<'en' | 'fr' | 'ar', Record<string, string>> = {
  en: {
    'booking.confirmed': 'Booking confirmed',
    'student.cancelled_late': 'Cancelled within 30 minutes: new bookings are blocked on that day.',
    'application.created': 'New account request',
    'account.created': 'Account created',
    'account.updated': 'Account updated',
    'account.approved': 'Account approved',
    'account.rejected': 'Account rejected',
    'account.suspended': 'Account suspended',
    'account.reactivated': 'Account reactivated',
    'account.deleted': 'Account deleted',
    'booking.cancelled': 'Booking cancelled',
    'room.created': 'Room created',
    'room.updated': 'Room updated',
    'room.disabled': 'Room disabled',
    'room.deleted': 'Room deleted',
    'rooms.imported': 'Rooms imported',
    'room-file.created': 'Room file uploaded',
    'room-file.updated': 'Room file replaced',
    'room-file.deleted': 'Room file deleted',
    'api-key.created': 'API key created',
    'api-key.revoked': 'API key revoked',
    'booking.limits_updated': 'Booking limits changed',
    'admin.cancelled': 'Cancelled by the campus team',
    'student.cancelled': 'Cancelled by the student',
  },
  fr: {
    'booking.confirmed': 'Réservation confirmée',
    'student.cancelled_late': 'Annulation dans les 30 dernières minutes : toute nouvelle réservation est bloquée ce jour.',
    'application.created': 'Nouvelle demande de compte',
    'account.created': 'Compte créé',
    'account.updated': 'Compte modifié',
    'account.approved': 'Compte approuvé',
    'account.rejected': 'Compte refusé',
    'account.suspended': 'Compte suspendu',
    'account.reactivated': 'Compte réactivé',
    'account.deleted': 'Compte supprimé',
    'booking.cancelled': 'Réservation annulée',
    'room.created': 'Salle créée',
    'room.updated': 'Salle modifiée',
    'room.disabled': 'Salle désactivée',
    'room.deleted': 'Salle supprimée',
    'rooms.imported': 'Salles importées',
    'room-file.created': 'Fichier ajouté à la salle',
    'room-file.updated': 'Fichier de salle remplacé',
    'room-file.deleted': 'Fichier de salle supprimé',
    'api-key.created': 'Clé API créée',
    'api-key.revoked': 'Clé API révoquée',
    'booking.limits_updated': 'Limites de réservation modifiées',
    'admin.cancelled': 'Annulée par l’équipe du campus',
    'student.cancelled': 'Annulée par l’étudiant',
  },
  ar: {
    'booking.confirmed': 'تم تأكيد الحجز',
    'student.cancelled_late': 'إلغاء خلال آخر 30 دقيقة: يمنع الحجز مجدداً في ذلك اليوم.',
    'application.created': 'طلب حساب جديد',
    'account.created': 'تم إنشاء حساب',
    'account.updated': 'تم تعديل حساب',
    'account.approved': 'تم قبول الحساب',
    'account.rejected': 'تم رفض الحساب',
    'account.suspended': 'تم إيقاف الحساب',
    'account.reactivated': 'تمت إعادة تفعيل الحساب',
    'account.deleted': 'تم حذف الحساب',
    'booking.cancelled': 'تم إلغاء الحجز',
    'room.created': 'تمت إضافة غرفة',
    'room.updated': 'تم تعديل الغرفة',
    'room.disabled': 'تم تعطيل الغرفة',
    'room.deleted': 'تم حذف الغرفة',
    'rooms.imported': 'تم استيراد الغرف',
    'room-file.created': 'تم رفع ملف للغرفة',
    'room-file.updated': 'تم استبدال ملف الغرفة',
    'room-file.deleted': 'تم حذف ملف الغرفة',
    'api-key.created': 'تم إنشاء مفتاح API',
    'api-key.revoked': 'تم إلغاء مفتاح API',
    'booking.limits_updated': 'تم تغيير حدود الحجز',
    'admin.cancelled': 'ألغاه فريق إدارة الحرم',
    'student.cancelled': 'ألغاه الطالب',
  },
};

export function notificationText(item: ApiNotification, language: Language) {
  const labels = notificationTitles[language];
  const data = item.data;
  const type = item.type.replace(/^user\./, 'account.');
  const title = labels[type] || { en: 'Notification', fr: 'Notification', ar: 'إشعار' }[language];
  const reason = data.reason ? labels[data.reason] : '';
  const total = data.count ?? data.cancelledCount;
  const count = total === undefined ? '' : { en: 'Count: ', fr: 'Nombre : ', ar: 'العدد: ' }[language]
    + new Intl.NumberFormat(language).format(total);
  const interval = data.startsAt && data.endsAt ? new Intl.DateTimeFormat(language, {
    timeZone: 'Africa/Casablanca', dateStyle: 'medium', timeStyle: 'short',
  }).formatRange(new Date(data.startsAt), new Date(data.endsAt)) : '';
  const limits = data.daily === undefined ? '' : {
    en: `Per room type · per day: ${data.daily} · per week: ${data.weekly}`,
    fr: `Par type de salle · par jour : ${data.daily} · par semaine : ${data.weekly}`,
    ar: `لكل نوع من الغرف · في اليوم: ${data.daily} · في الأسبوع: ${data.weekly}`,
  }[language];
  const message = [data.userName, data.roomName, data.fileName, data.keyName, interval, reason, count, limits]
    .filter(Boolean).join(' · ');
  return { title, message };
}
