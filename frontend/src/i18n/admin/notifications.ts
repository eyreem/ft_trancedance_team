const en = {
  count: 'Count: {count}',
  delete: 'Delete',
  actionError: 'The action failed. Please try again.',
  markAllRead: 'Mark all as read',
  markRead: 'Mark as read',
  noNotifications: 'No notifications here.',
  notifications: 'Notifications',
  unread: 'Unread',
  showMore: 'Show more',
};

type NotificationsText = typeof en;

const fr: NotificationsText = {
  count: 'Nombre : {count}',
  delete: 'Supprimer',
  actionError: 'Échec de l’action. Veuillez réessayer.',
  markAllRead: 'Tout marquer comme lu',
  markRead: 'Marquer comme lue',
  noNotifications: 'Aucune notification ici.',
  notifications: 'Notifications',
  unread: 'Non lues',
  showMore: 'Voir plus',
};

const ar: NotificationsText = {
  count: 'العدد: {count}',
  delete: 'حذف',
  actionError: 'تعذر تنفيذ العملية. حاول مجدداً.',
  markAllRead: 'تحديد الكل كمقروء',
  markRead: 'تحديد كمقروء',
  noNotifications: 'لا توجد إشعارات هنا.',
  notifications: 'الإشعارات',
  unread: 'غير مقروءة',
  showMore: 'عرض المزيد',
};

export const notificationsText = { en, fr, ar };
