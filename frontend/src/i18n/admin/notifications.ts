const en = {
  delete: "Delete",
  accountRequest: 'New account request',
  accountRequestMessage: 'A student account is waiting for review.',
  actionError: 'The action failed. Please try again.',
  all: 'All',
  bookingCancelled: 'Reservation cancelled',
  bookingCancelledMessage: 'A reservation was cancelled.',
  markAllRead: 'Mark all as read',
  markRead: 'Mark as read',
  noNotifications: 'No notifications here.',
  notifications: 'Workspace notifications',
  notificationsDescription: 'Updates requiring an administrator’s attention.',
  roomDisabled: 'Room disabled',
  roomDisabledMessage: 'New bookings are blocked for this room.',
  roomUpdated: 'Room updated',
  roomUpdatedMessage: 'Room information has changed.',
  unread: 'Unread',
};

type NotificationsText = typeof en;

const fr: NotificationsText = {
  delete: "Supprimer",
  accountRequest: 'Nouvelle demande de compte',
  accountRequestMessage: 'Un compte étudiant attend une vérification.',
  actionError: 'Échec de l’action. Veuillez réessayer.',
  all: 'Tous',
  bookingCancelled: 'Réservation annulée',
  bookingCancelledMessage: 'Une réservation a été annulée.',
  markAllRead: 'Tout marquer comme lu',
  markRead: 'Marquer comme lue',
  noNotifications: 'Aucune notification ici.',
  notifications: 'Notifications de l’espace',
  notificationsDescription: 'Mises à jour des comptes, salles et réservations.',
  roomDisabled: 'Salle désactivée',
  roomDisabledMessage: 'Les nouvelles réservations sont bloquées pour cette salle.',
  roomUpdated: 'Salle modifiée',
  roomUpdatedMessage: 'Les informations d’une salle ont changé.',
  unread: 'Non lues',
};

const ar: NotificationsText = {
  delete: "حذف",
  accountRequest: 'طلب حساب جديد',
  accountRequestMessage: 'حساب طالب ينتظر المراجعة.',
  actionError: 'تعذر تنفيذ العملية. حاول مجدداً.',
  all: 'الكل',
  bookingCancelled: 'تم إلغاء حجز',
  bookingCancelledMessage: 'أُلغي أحد الحجوزات.',
  markAllRead: 'تحديد الكل كمقروء',
  markRead: 'تحديد كمقروء',
  noNotifications: 'لا توجد إشعارات هنا.',
  notifications: 'إشعارات مساحة العمل',
  notificationsDescription: 'تحديثات الحسابات والغرف والحجوزات.',
  roomDisabled: 'تم تعطيل غرفة',
  roomDisabledMessage: 'الحجوزات الجديدة ممنوعة لهذه الغرفة.',
  roomUpdated: 'تم تعديل غرفة',
  roomUpdatedMessage: 'تغيرت معلومات إحدى الغرف.',
  unread: 'غير مقروءة',
};

export const notificationsText = { en, fr, ar };
