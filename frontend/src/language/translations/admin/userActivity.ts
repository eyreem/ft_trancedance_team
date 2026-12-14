const en = {
  activity: 'Activity',
  activityDescription: 'This week, Monday to Sunday: the same figures this user sees.',
};

type UserActivityText = typeof en;

const fr: UserActivityText = {
  activity: 'Activité',
  activityDescription: 'Cette semaine, du lundi au dimanche : les mêmes chiffres que voit cet utilisateur.',
};

const ar: UserActivityText = {
  activity: 'النشاط',
  activityDescription: 'هذا الأسبوع، من الاثنين إلى الأحد: نفس الأرقام التي يراها هذا المستخدم.',
};

export const userActivityText = { en, fr, ar };
