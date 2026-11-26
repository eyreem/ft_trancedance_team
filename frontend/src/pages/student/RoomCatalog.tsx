import { collectPages, availabilityPath, type ApiRoom, type Availability } from '../../api/student';
import { isSessionError, request } from '../../api/http';
import { useApiQuery } from '../../hooks/useApiQuery';
import { campusDate } from './studentAvailability';
import { toStudentRoom } from './studentAdapters';
import { useContext, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Spinner,
} from '../../components';
import { locales } from '../../i18n/languages';
import { equipmentText, studentText } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import { StudentSession } from './StudentSession';
import { previewStudentRooms } from './studentData';
import type { RoomEquipment, RoomType, StudentPageProps, StudentRoom } from './studentTypes';

type RoomCatalogProps = StudentPageProps & {
  rooms?: StudentRoom[];
  live?: boolean;
  onSelectRoom?: (room: StudentRoom) => void;
};

const pageSize = 6;

const loadRooms = (path: string, options: RequestInit) => collectPages<ApiRoom>(path, options);

async function loadAvailabilityCounts(path: string, options: RequestInit) {
  const { ids, date }: { ids: string[]; date: string } = JSON.parse(path);
  const counts: Record<string, number> = {};
  const queue = [...ids];
  await Promise.all(Array.from({ length: Math.min(6, queue.length) }, async () => {
    while (queue.length) {
      const id = queue.pop()!;
      const result = await request<Availability>(availabilityPath(id, date), options);
      counts[id] = result.slots.filter((slot) => slot.available).length;
    }
  }));
  return counts;
}

export default function RoomCatalog(properties: RoomCatalogProps = {}) {
  const {
    language: providedLanguage,
    onLanguageChange,
    onNavigate,
    rooms,
    onSelectRoom,
    loading: suppliedLoading = false,
    error: suppliedError,
    onRetry: suppliedRetry,
    live = false,
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = studentText[language];
  const equipmentLabels = equipmentText[language];
  const number = new Intl.NumberFormat(locales[language]);
  const preview = properties.preview ?? (!live && rooms === undefined);
  const [query, setQuery] = useState('');
  const [roomType, setRoomType] = useState<RoomType | ''>('');
  const [capacity, setCapacity] = useState('');
  const [equipment, setEquipment] = useState('');
  const [sort, setSort] = useState<'availability' | 'name' | 'capacity'>('availability');
  const [page, setPage] = useState(1);

  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  if (roomType) params.set('type', roomType);
  if (capacity) params.set('minCapacity', capacity);
  const roomQuery = useApiQuery(live ? 'rooms/search?' + params : '', loadRooms);
  const source = useMemo(() => {
    if (live) return (roomQuery.data ?? []).map((room) => toStudentRoom(room));
    return rooms ?? previewStudentRooms;
  }, [live, roomQuery.data, rooms]);

  const candidates = equipment ? source.filter((room) => room.equipment.includes(equipment)) : source;
  const counts = useApiQuery(
    live && sort === 'availability' && candidates.length
      ? JSON.stringify({ ids: candidates.map((room) => room.id), date: campusDate() })
      : '',
    loadAvailabilityCounts,
  );
  const refresh = useContext(StudentSession)?.refresh;
  useEffect(() => {
    if (isSessionError(roomQuery.error) || isSessionError(counts.error)) refresh?.();
  }, [roomQuery.error, counts.error, refresh]);
  const loading = suppliedLoading || roomQuery.loading || counts.loading;
  const error = suppliedError || ((roomQuery.error || counts.error) ? text.errorDescription : undefined);
  const onRetry = suppliedRetry ?? (live ? () => {
    roomQuery.reload();
    counts.reload();
  } : undefined);
  const equipmentOptions = Array.from(new Set([...Object.keys(equipmentLabels), ...source.flatMap((room) => room.equipment)]));

  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase(locales[language]);
    const minimumCapacity = Number(capacity) || 0;
    return source
      .filter((room) => {
        const searchable = `${room.name[language]} ${room.location[language]}`.toLocaleLowerCase(
          locales[language],
        );
        return (
          (live || searchable.includes(search)) &&
          (!roomType || room.type === roomType) &&
          room.capacity >= minimumCapacity &&
          (!equipment || room.equipment.includes(equipment))
        );
      })
      .sort((first, second) => {
        if (sort === 'name') {
          return first.name[language].localeCompare(second.name[language], locales[language]);
        }
        if (sort === 'capacity') {
          return second.capacity - first.capacity;
        }
        const count = (room: StudentRoom) => counts.data?.[room.id] ?? room.availableSlotsToday ?? 0;
        return count(second) - count(first);
      });
  }, [capacity, counts.data, equipment, language, live, query, roomType, sort, source]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleRooms = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const hasFilters = Boolean(query || roomType || capacity || equipment);

  function updateFilter(update: () => void) {
    update();
    setPage(1);
  }

  function resetFilters() {
    setQuery('');
    setRoomType('');
    setCapacity('');
    setEquipment('');
    setPage(1);
  }

  return (
    <StudentLayout
      activePage="rooms"
      language={language}
      onLanguageChange={setLanguage}
      onNavigate={onNavigate}
      unreadNotifications={properties.unreadNotifications}
      preview={preview}
    >
      <section className="student-catalog" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <header className="student-page-header">
          <p className="eyebrow">{text.campusSpaces}</p>
          <h1>{text.findRoom}</h1>
          <p>{text.subtitle}</p>
        </header>

        <Card className="student-filter-card">
          <div className="student-filter-grid">
            <div className="student-search-field">
              <i className="bi bi-search" aria-hidden="true" />
              <Input
                id="student-room-search"
                type="search"
                maxLength={120}
                label={text.searchLabel}
                placeholder={text.search}
                value={query}
                onChange={(event) => updateFilter(() => setQuery(event.target.value))}
              />
            </div>
            <Select
              id="student-room-type"
              label={text.filters}
              value={roomType}
              onChange={(event) =>
                updateFilter(() => setRoomType(event.target.value as RoomType | ''))
              }
            >
              <option value="">{text.allRoomTypes}</option>
              <option value="study">{text.studyRoom}</option>
              <option value="meeting">{text.meetingRoom}</option>
            </Select>
            <Select
              id="student-room-capacity"
              label={text.capacity}
              value={capacity}
              onChange={(event) => updateFilter(() => setCapacity(event.target.value))}
            >
              <option value="">{text.allCapacities}</option>
              {[2, 4, 6, 8, 10].map((value) => (
                <option key={value} value={value}>
                  {number.format(value)}+
                </option>
              ))}
            </Select>
            <Select
              id="student-room-equipment"
              label={text.equipment}
              value={equipment}
              onChange={(event) =>
                updateFilter(() => setEquipment(event.target.value))
              }
            >
              <option value="">{text.allEquipment}</option>
              {equipmentOptions.map((value) => (
                <option key={value} value={value}>
                  {Object.hasOwn(equipmentLabels, value) ? equipmentLabels[value as RoomEquipment] : value}
                </option>
              ))}
            </Select>
          </div>
        </Card>

        <div className="student-catalog-toolbar">
          <strong>{text.availableRooms.replace('{count}', number.format(filtered.length))}</strong>
          <div className="student-sort-control">
            <Select
              id="student-room-sort"
              label={text.sort}
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as typeof sort);
                setPage(1);
              }}
            >
              <option value="availability">{text.availability}</option>
              <option value="name">{text.sortName}</option>
              <option value="capacity">{text.sortCapacity}</option>
            </Select>
          </div>
        </div>

        {preview && (
          <Alert variant="info">
            <strong>{text.preview}.</strong> {text.previewHint}
          </Alert>
        )}

        {loading ? (
          <Card>
            <Spinner label={text.loading} />
          </Card>
        ) : error ? (
          <Alert variant="danger" role="alert">
            <h2 className="h6">{text.errorTitle}</h2>
            <p>{error || text.errorDescription}</p>
            {onRetry && <Button onClick={onRetry}>{text.retry}</Button>}
          </Alert>
        ) : visibleRooms.length === 0 ? (
          <Card>
            <EmptyState
              title={text.noRooms}
              description={text.noRoomsHint}
              action={
                hasFilters ? <Button onClick={resetFilters}>{text.resetFilters}</Button> : undefined
              }
            />
          </Card>
        ) : (
          <div className="student-room-grid">
            {visibleRooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                language={language}
                onSelect={onSelectRoom}
              />
            ))}
          </div>
        )}

        {!loading && !error && totalPages > 1 && (
          <nav className="student-pagination" aria-label={text.page}>
            <Button
              variant="outline-secondary"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              {text.previous}
            </Button>
            <span>
              {text.page
                .replace('{current}', number.format(currentPage))
                .replace('{total}', number.format(totalPages))}
            </span>
            <Button
              variant="outline-secondary"
              disabled={currentPage === totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              {text.next}
            </Button>
          </nav>
        )}
      </section>
    </StudentLayout>
  );
}

type RoomCardProps = {
  room: StudentRoom;
  language: keyof typeof studentText;
  onSelect?: (room: StudentRoom) => void;
};

function RoomCard(properties: RoomCardProps) {
  const { room, language, onSelect } = properties;
  const text = studentText[language];
  const equipmentLabels = equipmentText[language];
  const number = new Intl.NumberFormat(locales[language]);

  return (
    <Card className="student-room-card">
      {room.image ? (
        <img src={room.image} alt="" className="student-room-image" />
      ) : (
        <div className="student-room-image-fallback" aria-hidden="true">
          <i className="bi bi-door-closed" style={{ fontSize: 32 }} aria-hidden="true" />
        </div>
      )}
      <div className="student-room-card-content">
        <span className={`badge text-bg-${room.active ? 'success' : 'secondary'}`}>
          {room.active ? text.active : text.unavailable}
        </span>
        <h2>{room.name[language]}</h2>
        <p className="student-room-location">{room.location[language]}</p>
        <p className="student-room-features">
          {text.people.replace('{count}', number.format(room.capacity))}
          {room.equipment.map((item) => ` · ${Object.hasOwn(equipmentLabels, item) ? equipmentLabels[item as RoomEquipment] : item}`)}
        </p>
        <div className="student-room-card-footer">
          <span>{room.type === 'study' ? text.studyRoom : text.meetingRoom}</span>
          <Button variant="link" disabled={!room.active} onClick={() => onSelect?.(room)}>
            <span className="student-desktop-action">{text.chooseTime}</span>
            <span className="student-mobile-action">{text.viewHours}</span>
            <i className="bi bi-arrow-right" style={{ fontSize: 14 }} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
