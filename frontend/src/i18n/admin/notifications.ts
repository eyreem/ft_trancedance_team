const en = {
  actionError: 'The action failed. Please try again.',
  markAllRead: 'Mark all as read',
  noNotifications: 'No notifications here.',
  notifications: 'Notifications',
};

type NotificationsText = typeof en;

const fr: NotificationsText = {
  actionError: 'Échec de l’action. Veuillez réessayer.',
  markAllRead: 'Tout marquer comme lu',
  noNotifications: 'Aucune notification ici.',
  notifications: 'Notifications',
};

const ar: NotificationsText = {
  actionError: 'تعذر تنفيذ العملية. حاول مجدداً.',
  markAllRead: 'تحديد الكل كمقروء',
  noNotifications: 'لا توجد إشعارات هنا.',
  notifications: 'الإشعارات',
};

export const notificationsText = { en, fr, ar };
