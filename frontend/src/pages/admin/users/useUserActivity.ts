import { userActivityPath } from '../../../api/admin/analytics';
import { bookingsPath, getAllBookings, type ApiBooking } from '../../../api/admin/reservations';
import { type AdminUser } from '../../../api/admin/users';
import { userActivityText } from '../../../i18n/admin/userActivity';
import { locales } from '../../../i18n/languages';
import { useNow } from '../adminHelpers';
import { type PageProps } from '../AdminLayout';
import { useAdminData } from '../useAdminData';

export type UserActivityProps = PageProps & {
  user: AdminUser;
};

export function useUserActivity(properties: UserActivityProps) {
  const { language, user } = properties;
  const text = userActivityText[language];
  const now = useNow();
  const api = useAdminData<ApiBooking[]>(bookingsPath(new URLSearchParams({ userId: user.id })), getAllBookings);
  const activity = useAdminData<{ cancellationRate: number }>(userActivityPath(user.id));
  const bookings = api.data ?? [];
  const number = new Intl.NumberFormat(locales[language]);
  const percent = new Intl.NumberFormat(locales[language], {
    style: 'percent',
    maximumFractionDigits: 1,
  });
  const recent = bookings.filter((booking) => {
    const startsAt = new Date(booking.startsAt).getTime();
    return startsAt >= now - 30 * 86400000 && startsAt <= now;
  });
  const completed = recent.filter((booking) => booking.status === 'confirmed' && Date.parse(booking.endsAt) <= now);
  const upcoming = bookings.filter((booking) => booking.status === 'confirmed' && new Date(booking.startsAt).getTime() > now).length;
  const weeks = Array.from({ length: 4 }, (_, index) => {
    const start = now - (4 - index) * 7 * 86400000;
    const end = start + 7 * 86400000;
    return {
      label: `${text.week} ${number.format(index + 1)}`,
      value: completed.filter((booking) => {
        const time = new Date(booking.startsAt).getTime();
        return time >= start && time < end;
      }).length,
    };
  });
  const used = recent.filter((booking) => booking.status === 'confirmed');
  const preferred = (['study', 'meeting'] as const).map((type) => ({
    label: text[type],
    value: used.filter((booking) => booking.roomType === type).length,
  }));

  const sortedBookings = [...bookings].sort((firstBooking, secondBooking) => secondBooking.startsAt.localeCompare(firstBooking.startsAt));

  const cancellationRate = activity.data?.cancellationRate ?? 0;

  return {
    language,
    user,
    text,
    now,
    api,
    activity,
    bookings,
    number,
    percent,
    completed,
    upcoming,
    weeks,
    used,
    preferred,
    sortedBookings,
    cancellationRate,
  };
}
