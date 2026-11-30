const en = {
  actionError: 'The action failed. Please try again.',
  affectedBookings: 'Affected reservations',
  cancel: 'Go back',
  confirm: 'Confirm',
  disableHint: "Disabling preserves ongoing sessions, cancels future requests and bookings, and notifies students.",
  disableRoom: 'Disable room',
  enableRoom: 'Enable room',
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
  confirm: 'Confirmer',
  disableHint: "La désactivation conserve les séances en cours, annule les demandes et réservations futures et avertit les étudiants.",
  disableRoom: 'Désactiver la salle',
  enableRoom: 'Activer la salle',
  noAffectedBookings: 'Aucune réservation à venir pour cette salle.',
  reason: 'Motif',
  reservations: 'Réservations',
  roomsDescription: 'Gérez les informations, la disponibilité et les fichiers des salles.',
};

const ar: DisableRoomText = {
  actionError: 'تعذر تنفيذ العملية. حاول مجدداً.',
  affectedBookings: 'الحجوزات المتأثرة',
  cancel: 'رجوع',
  confirm: 'تأكيد',
  disableHint: "التعطيل يحافظ على الجلسات الجارية ويلغي الطلبات والحجوزات المقبلة مع إشعار الطلبة.",
  disableRoom: 'تعطيل الغرفة',
  enableRoom: 'تفعيل الغرفة',
  noAffectedBookings: 'لا توجد حجوزات قادمة لهذه الغرفة.',
  reason: 'السبب',
  reservations: 'الحجوزات',
  roomsDescription: 'إدارة معلومات الغرف وتوفرها وملفاتها.',
};

export const disableRoomText = { en, fr, ar };
