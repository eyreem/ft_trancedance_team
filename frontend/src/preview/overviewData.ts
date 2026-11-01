import { overviewText, type OverviewLanguage } from '../i18n/overview';
import type { OverviewData } from '../pages/admin/Overview';

export function getOverviewPreviewData(language: OverviewLanguage): OverviewData {
  const text = overviewText[language];
  return {
    date: '2026-10-31T12:00:00Z',
    todayBookings: 24,
    activeRooms: 6,
    maintenanceRooms: 1,
    approvedStudents: 128,
    approvedThisWeek: 12,
    pendingApplications: 3,
    dailyBookings: [12, 18, 22, 16, 19, 13, 10].map((value, index) => ({
      date: new Date(Date.UTC(2026, 9, 26 + index, 12)).toISOString(),
      value,
    })),
    sessions: [
      {
        id: 'preview-1',
        room: text.meetingRoom,
        student: 'Adam R.',
        startsAt: '2026-10-31T13:00:00Z',
        endsAt: '2026-10-31T14:00:00Z',
      },
      {
        id: 'preview-2',
        room: text.studyRoomC,
        student: 'Salma A.',
        startsAt: '2026-10-31T17:00:00Z',
        endsAt: '2026-10-31T18:00:00Z',
      },
      {
        id: 'preview-3',
        room: text.studyRoomA,
        student: 'Meryem L.',
        startsAt: '2026-10-31T22:00:00Z',
        endsAt: '2026-11-01T00:00:00Z',
      },
    ],
  };
}
