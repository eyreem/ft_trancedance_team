import meetingRoomImage from '../../assets/rooms/meeting-room.jpg';
import studyRoomImage from '../../assets/rooms/study-room.jpg';
import type {
  LocalizedText,
  RoomAvailabilityByDate,
  StudentActivityData,
  StudentNotification,
  StudentReservation,
  StudentRoom,
} from './studentTypes';

function localized(en: string, fr: string, ar: string): LocalizedText {
  return { en, fr, ar };
}

export const previewStudentRooms: StudentRoom[] = [
  {
    id: 'r1',
    name: localized('Study Room A', 'Salle d’étude A', 'قاعة الدراسة أ'),
    location: localized('Building A · Level 1', 'Bâtiment A · Niveau 1', 'المبنى أ · الطابق الأول'),
    capacity: 4,
    type: 'study',
    active: true,
    equipment: ['wifi', 'whiteboard'],
    availableSlotsToday: 19,
    image: studyRoomImage,
    description: localized(
      'Work individually or collaborate in a distraction-free setting. Please leave the space tidy for the next student.',
      'Travaillez seul ou en groupe dans un espace sans distractions. Merci de laisser la salle propre pour la personne suivante.',
      'اعمل بشكل فردي أو تعاوني في مساحة هادئة خالية من المشتتات. يُرجى ترك القاعة مرتبة للطالب التالي.',
    ),
    files: [
      {
        id: 'study-room-guide',
        name: localized('Room guide (PDF)', 'Guide de la salle (PDF)', 'دليل القاعة (PDF)'),
      },
    ],
  },
  {
    id: 'r2',
    name: localized('Meeting Room B', 'Salle de réunion B', 'قاعة الاجتماعات ب'),
    location: localized('Building A · Level 2', 'Bâtiment A · Niveau 2', 'المبنى أ · الطابق الثاني'),
    capacity: 8,
    type: 'meeting',
    active: true,
    equipment: ['wifi', 'display'],
    availableSlotsToday: 16,
    image: meetingRoomImage,
    description: localized(
      'A flexible collaboration room for project meetings, presentations, and group planning.',
      'Une salle modulable pour les réunions de projet, les présentations et la planification en groupe.',
      'قاعة مرنة للتعاون واجتماعات المشاريع والعروض والتخطيط الجماعي.',
    ),
  },
  {
    id: 'r3',
    name: localized('Study Room C', 'Salle d’étude C', 'قاعة الدراسة ج'),
    location: localized('Library · Ground floor', 'Bibliothèque · Rez-de-chaussée', 'المكتبة · الطابق الأرضي'),
    capacity: 6,
    type: 'study',
    active: true,
    equipment: ['quiet', 'whiteboard'],
    availableSlotsToday: 18,
    image: studyRoomImage,
    description: localized(
      'A quiet library space for focused study and small-group problem solving.',
      'Un espace calme de la bibliothèque pour l’étude et le travail en petit groupe.',
      'مساحة هادئة في المكتبة للدراسة المركزة والعمل ضمن مجموعة صغيرة.',
    ),
  },
  {
    id: 'r4',
    name: localized('Meeting Room D', 'Salle de réunion D', 'قاعة الاجتماعات د'),
    location: localized('Building B · Level 1', 'Bâtiment B · Niveau 1', 'المبنى ب · الطابق الأول'),
    capacity: 10,
    type: 'meeting',
    active: true,
    equipment: ['conferenceScreen'],
    availableSlotsToday: 13,
    image: meetingRoomImage,
    description: localized(
      'A larger meeting room designed for workshops and connected presentations.',
      'Une grande salle conçue pour les ateliers et les présentations connectées.',
      'قاعة اجتماعات كبيرة مصممة للورشات والعروض المتصلة.',
    ),
  },
  {
    id: 'r5',
    name: localized('Focus Room E', 'Salle calme E', 'قاعة التركيز هـ'),
    location: localized('Library · Level 1', 'Bibliothèque · Niveau 1', 'المكتبة · الطابق الأول'),
    capacity: 2,
    type: 'study',
    active: true,
    equipment: ['quiet', 'power'],
    availableSlotsToday: 21,
    image: studyRoomImage,
    description: localized(
      'A compact, calm room for individual reading, writing, and deep work.',
      'Une petite salle calme pour la lecture, l’écriture et le travail individuel.',
      'قاعة صغيرة وهادئة للقراءة والكتابة والعمل الفردي المركّز.',
    ),
  },
  {
    id: 'r6',
    name: localized('Project Room F', 'Salle de projet F', 'قاعة المشاريع و'),
    location: localized('Building C · Level 2', 'Bâtiment C · Niveau 2', 'المبنى ج · الطابق الثاني'),
    capacity: 6,
    type: 'meeting',
    active: true,
    equipment: ['whiteboard', 'wifi'],
    availableSlotsToday: 15,
    image: meetingRoomImage,
    description: localized(
      'A practical project room with space to map ideas and work through decisions together.',
      'Une salle de projet pratique pour organiser les idées et décider ensemble.',
      'قاعة عملية للمشاريع وتنظيم الأفكار واتخاذ القرارات بشكل جماعي.',
    ),
  },
  {
    id: 'r7',
    name: localized('Quiet Room G', 'Salle silencieuse G', 'القاعة الهادئة ز'),
    location: localized('Library · Level 2', 'Bibliothèque · Niveau 2', 'المكتبة · الطابق الثاني'),
    capacity: 3,
    type: 'study',
    active: true,
    equipment: ['quiet', 'power', 'wifi'],
    availableSlotsToday: 20,
    image: studyRoomImage,
    description: localized(
      'A low-noise study room with power and Wi-Fi for longer focused sessions.',
      'Une salle silencieuse avec prises et Wi-Fi pour les longues séances de concentration.',
      'قاعة دراسة منخفضة الضوضاء مع الكهرباء والواي فاي للجلسات الطويلة.',
    ),
  },
  {
    id: 'r8',
    name: localized('Collaboration Room H', 'Salle collaborative H', 'قاعة التعاون ح'),
    location: localized('Building C · Level 1', 'Bâtiment C · Niveau 1', 'المبنى ج · الطابق الأول'),
    capacity: 12,
    type: 'meeting',
    active: false,
    equipment: ['display', 'whiteboard', 'wifi'],
    availableSlotsToday: 0,
    image: meetingRoomImage,
    description: localized(
      'A collaboration room for team sessions. This room is currently unavailable for booking.',
      'Une salle collaborative pour les équipes. Elle est actuellement indisponible à la réservation.',
      'قاعة تعاون لجلسات الفريق. القاعة غير متاحة للحجز حالياً.',
    ),
  },
];

export const previewRoomAvailability: Record<string, RoomAvailabilityByDate> = {
  r1: {
    '2026-10-26': { bookedHours: [1, 7, 10, 14, 19] },
    '2026-10-27': { bookedHours: [], noAvailability: true },
  },
  r2: { '2026-10-26': { bookedHours: [0, 1, 8, 9, 12, 13, 18, 19] } },
  r3: { '2026-10-26': { bookedHours: [7, 10, 14, 19] } },
  r4: { '2026-10-26': { bookedHours: [8, 9, 10, 11, 13, 14, 15, 18, 19, 20, 21] } },
  r5: { '2026-10-26': { bookedHours: [9, 13, 17] } },
  r6: { '2026-10-26': { bookedHours: [0, 6, 7, 12, 13, 18, 19, 20, 21] } },
  r7: { '2026-10-26': { bookedHours: [4, 12, 16, 23] } },
  r8: { '2026-10-26': { bookedHours: [], noAvailability: true } },
};

export const previewClock = '2026-10-25T12:00:00';

export const previewStudentReservations: StudentReservation[] = [
  {
    id: 'preview-upcoming-1',
    reference: 'BK-1025',
    room: previewStudentRooms[1],
    startsAt: '2026-10-26T15:00:00',
    endsAt: '2026-10-26T16:00:00',
    timezone: 'Africa/Casablanca',
    status: 'confirmed',
  },
  {
    id: 'preview-past-1',
    reference: 'BK-1018',
    room: previewStudentRooms[2],
    startsAt: '2026-10-23T10:00:00',
    endsAt: '2026-10-23T11:00:00',
    timezone: 'Africa/Casablanca',
    status: 'completed',
  },
  {
    id: 'preview-cancelled-1',
    reference: 'BK-1012',
    room: previewStudentRooms[3],
    startsAt: '2026-10-24T14:00:00',
    endsAt: '2026-10-24T15:00:00',
    timezone: 'Africa/Casablanca',
    status: 'cancelled',
  },
];

export const previewStudentNotifications: StudentNotification[] = [
  {
    id: 'student-notification-1',
    kind: 'bookingConfirmed',
    createdAt: '2026-10-25T11:58:00',
    read: false,
    room: previewStudentRooms[1],
    reference: 'BK-1025',
    startsAt: '2026-10-26T15:00:00',
    endsAt: '2026-10-26T16:00:00',
    destination: { type: 'bookings' },
  },
  {
    id: 'student-notification-2',
    kind: 'roomUpdated',
    createdAt: '2026-10-25T10:00:00',
    read: false,
    room: previewStudentRooms[1],
    destination: { type: 'room', roomId: 'r2' },
  },
  {
    id: 'student-notification-3',
    kind: 'bookingCancelled',
    createdAt: '2026-10-24T15:00:00',
    read: true,
    room: previewStudentRooms[3],
    reference: 'BK-1012',
    startsAt: '2026-10-24T14:00:00',
    endsAt: '2026-10-24T15:00:00',
    destination: { type: 'bookings' },
  },
  {
    id: 'student-notification-4',
    kind: 'accountApproved',
    createdAt: '2026-10-23T09:00:00',
    read: true,
    destination: { type: 'rooms' },
  },
];

export const previewStudentActivity: StudentActivityData = {
  completedSessions: 8,
  reservedHours: 8,
  pastBookings: 9,
  cancelledPastBookings: 1,
  sessionsOverTime: [
    { label: localized('Week 1', 'Semaine 1', 'الأسبوع 1'), value: 1 },
    { label: localized('Week 2', 'Semaine 2', 'الأسبوع 2'), value: 2 },
    { label: localized('Week 3', 'Semaine 3', 'الأسبوع 3'), value: 2 },
    { label: localized('Week 4', 'Semaine 4', 'الأسبوع 4'), value: 3 },
  ],
  preferredRoomTypes: [
    { type: 'study', count: 6 },
    { type: 'meeting', count: 2 },
  ],
  recentActivity: [
    {
      id: 'activity-1',
      kind: 'booked',
      occurredAt: '2026-10-25T11:58:00',
      room: previewStudentRooms[0],
    },
    {
      id: 'activity-2',
      kind: 'completed',
      occurredAt: '2026-10-24T16:00:00',
      room: previewStudentRooms[1],
    },
    {
      id: 'activity-3',
      kind: 'cancelled',
      occurredAt: '2026-10-23T14:00:00',
      room: previewStudentRooms[3],
    },
  ],
};

export const emptyStudentActivity: StudentActivityData = {
  completedSessions: 0,
  reservedHours: 0,
  pastBookings: 0,
  cancelledPastBookings: 0,
  sessionsOverTime: [],
  preferredRoomTypes: [],
  recentActivity: [],
};
