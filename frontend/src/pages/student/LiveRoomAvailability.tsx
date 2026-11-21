import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import type { StudentSection } from './studentTypes';

const labels = {
  en: [
    'Live availability',
    'Date',
    'Reconnecting…',
    'Loading…',
    'Sign in with an approved account.',
    'Could not load availability.',
    'Available',
    'Booked',
    'No slots in this range.',
    'Retry',
  ],
  fr: [
    'Disponibilités en direct',
    'Date',
    'Reconnexion…',
    'Chargement…',
    'Connectez-vous avec un compte approuvé.',
    'Disponibilités indisponibles.',
    'Libre',
    'Réservé',
    'Aucun créneau dans cette période.',
    'Réessayer',
  ],
  ar: [
    'الفترات المتاحة الآن',
    'التاريخ',
    'جارٍ استعادة الاتصال…',
    'جارٍ التحميل…',
    'سجّل الدخول بحساب معتمد.',
    'تعذر تحميل الفترات.',
    'متاحة',
    'محجوزة',
    'لا توجد فترات ضمن هذا النطاق.',
    'إعادة المحاولة',
  ],
};
type Slot = { startsAt: string; localStart: string; available: boolean };

export default function LiveRoomAvailability({
  roomId,
  onNavigate,
}: {
  roomId: string;
  onNavigate: (section: StudentSection | 'admin') => void;
}) {
  const { language, setLanguage } = useLanguage();
  const words = labels[language];
  const [date, setDate] = useState(() =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Casablanca' }).format(
      new Date(),
    ),
  );
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<
    'connecting' | 'loading' | 'ready' | 'denied' | 'error'
  >('connecting');
  const [slots, setSlots] = useState<Slot[]>([]);

  useEffect(() => {
    const socket = io({ withCredentials: true, autoConnect: false });
    let pending: AbortController | undefined;
    function stop(state: 'connecting' | 'denied' | 'error') {
      pending?.abort();
      setSlots([]);
      setState(state);
    }
    async function refresh() {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      setState('loading');
      try {
        const result = await fetch(
          `/campus-api/rooms/${encodeURIComponent(roomId)}/availability?date=${encodeURIComponent(date)}`,
          {
            credentials: 'same-origin',
            cache: 'no-store',
            signal: controller.signal,
          },
        );
        if (!result.ok) {
          stop(
            result.status === 401 || result.status === 403 ? 'denied' : 'error',
          );
          return;
        }
        const body = await result.json();
        if (!controller.signal.aborted) {
          setSlots(body.slots);
          setState('ready');
        }
      } catch {
        if (!controller.signal.aborted) stop('error');
      }
    }
    stop('connecting');
    socket.on('campus.sync', () => {
      socket.timeout(5000).emit('room.watch', roomId, (error: Error | null, result?: {ok:boolean}) => {
        if (!socket.connected) return;
        if (error || !result?.ok) stop('error');
        else void refresh();
      });
    });
    socket.on('availability.changed', refresh);
    socket.on('disconnect', () => stop('connecting'));
    socket.on('connect_error', (error) =>
      stop(error.message === 'UNAUTHENTICATED' ? 'denied' : 'connecting'),
    );
    function offline() {
      socket.disconnect();
      stop('connecting');
    }
    function online() { socket.connect(); }
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    socket.connect();
    return () => {
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
      pending?.abort();
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [roomId, date, retry]);

  return (
    <StudentLayout
      activePage="rooms"
      language={language}
      onLanguageChange={setLanguage}
      onNavigate={onNavigate}
    >
      <section className="container py-4">
        <h1>{words[0]}</h1>
        <label>
          {words[1]}{' '}
          <input
            type="date"
            required
            value={date}
            onChange={(e) => {
              if (e.target.value) setDate(e.target.value);
            }}
          />
        </label>
        {state === 'ready' ? (
          <ul>
            {slots.length === 0 && <li>{words[8]}</li>}
            {slots.map((slot) => (
              <li key={slot.startsAt}>
                <time dateTime={slot.startsAt}>
                  {slot.localStart.slice(11)}
                </time>{' '}
                · {slot.available ? words[6] : words[7]}
              </li>
            ))}
          </ul>
        ) : (
          <p role="status">
            {words[{ connecting: 2, loading: 3, denied: 4, error: 5 }[state]]}
          </p>
        )}
        {(state === 'error' ||
          state === 'denied' ||
          state === 'connecting') && (
          <button onClick={() => setRetry((n) => n + 1)}>{words[9]}</button>
        )}
      </section>
    </StudentLayout>
  );
}
