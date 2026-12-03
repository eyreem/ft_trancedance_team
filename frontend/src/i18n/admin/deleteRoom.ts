const en = {
  actionError: 'The action failed. Please try again.',
  cancel: 'Go back',
  close: 'Close dialog',
  deleteHint:
    'This cannot be undone. The room and its files will be deleted. A running session must finish first. Future bookings will be cancelled, students will be notified, and booking history will be kept.',
  deleteRoom: 'Delete room',
};

type DeleteRoomText = typeof en;

const fr: DeleteRoomText = {
  actionError: 'Échec de l’action. Veuillez réessayer.',
  cancel: 'Retour',
  close: 'Fermer la fenêtre',
  deleteHint:
    'Cette action est définitive. La salle et ses fichiers seront supprimés. Une séance en cours doit se terminer. Les réservations futures seront annulées, les étudiants seront avertis et l’historique sera conservé.',
  deleteRoom: 'Supprimer la salle',
};

const ar: DeleteRoomText = {
  actionError: 'تعذر تنفيذ العملية. حاول مجدداً.',
  cancel: 'رجوع',
  close: 'إغلاق النافذة',
  deleteHint:
    'لا يمكن التراجع عن هذا الإجراء. ستحذف الغرفة وملفاتها. يجب انتظار نهاية الجلسة الجارية. ستلغى الحجوزات المستقبلية مع إشعار الطلبة والاحتفاظ بتاريخ الحجوزات.',
  deleteRoom: 'حذف الغرفة',
};

export const deleteRoomText = { en, fr, ar };
