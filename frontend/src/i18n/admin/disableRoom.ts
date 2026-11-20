const en = {
  actionError: 'The action failed. Please try again.',
  affectedBookings: 'Affected reservations',
  cancel: 'Go back',
  cancelBookings: 'Cancel existing reservations',
  confirm: 'Confirm',
  disableHint: 'Disabling blocks new bookings. Choose how to handle existing reservations.',
  disableRoom: 'Disable room',
  enableRoom: 'Enable room',
  keepBookings: 'Keep existing reservations',
  noAffectedBookings: 'No upcoming reservations for this room.',
  reason: 'Reason',
  reservations: 'Reservations',
  roomsDescription: 'Keep room details accurate and availability trustworthy.',
};

type DisableRoomText = typeof en;

const fr: DisableRoomText = {
  actionError: 'Échec de l’action. Veuillez réessayer.',
  affectedBookings: 'Réservations concernées',
  cancel: 'Retour',
  cancelBookings: 'Annuler les réservations existantes',
  confirm: 'Confirmer',
  disableHint: 'La désactivation bloque les nouvelles réservations. Choisissez le traitement des réservations existantes.',
  disableRoom: 'Désactiver la salle',
  enableRoom: 'Activer la salle',
  keepBookings: 'Conserver les réservations existantes',
  noAffectedBookings: 'Aucune réservation à venir pour cette salle.',
  reason: 'Motif',
  reservations: 'Réservations',
  roomsDescription: 'Gérez les informations, la disponibilité et les fichiers des salles.',
};

const ar: DisableRoomText = {
  actionError: 'تعذر تنفيذ العملية. حاول مجدداً.',
  affectedBookings: 'الحجوزات المتأثرة',
  cancel: 'رجوع',
  cancelBookings: 'إلغاء الحجوزات الحالية',
  confirm: 'تأكيد',
  disableHint: 'التعطيل يمنع الحجوزات الجديدة. اختر طريقة التعامل مع الحجوزات الحالية.',
  disableRoom: 'تعطيل الغرفة',
  enableRoom: 'تفعيل الغرفة',
  keepBookings: 'الاحتفاظ بالحجوزات الحالية',
  noAffectedBookings: 'لا توجد حجوزات قادمة لهذه الغرفة.',
  reason: 'السبب',
  reservations: 'الحجوزات',
  roomsDescription: 'إدارة معلومات الغرف وتوفرها وملفاتها.',
};

export const disableRoomText = { en, fr, ar };
