import { collectPages, type ApiRoom } from '../../api/student';
import { needsSessionRevalidation } from '../../api/http';
import { useApiQuery } from '../../hooks/useApiQuery';
import { roomDuration } from './studentAvailability';
import { formatDuration } from './bookingHelpers';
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
import type { RoomEquipment, RoomType, StudentPageProps, StudentRoom } from './studentTypes';

type RoomCatalogProps = StudentPageProps & {
  onSelectRoom?: (room: StudentRoom) => void;
};

const pageSize = 6;

const loadRooms = (path: string, options: RequestInit) => collectPages<ApiRoom>(path, options);

export default function RoomCatalog(properties: RoomCatalogProps) {
  const { language: providedLanguage, onLanguageChange, onNavigate, onSelectRoom } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = studentText[language];
  const equipmentLabels = equipmentText[language];
  const number = new Intl.NumberFormat(locales[language]);
  const [query, setQuery] = useState('');
  const [roomType, setRoomType] = useState<RoomType | ''>('');
  const [capacity, setCapacity] = useState('');
  const [equipment, setEquipment] = useState('');
  const [sort, setSort] = useState<'name' | 'capacity'>('name');
  const [page, setPage] = useState(1);

  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  if (roomType) params.set('type', roomType);
  if (capacity) params.set('minCapacity', capacity);
  params.set('sort', sort);
  params.set('order', sort === 'capacity' ? 'desc' : 'asc');
  const session = useContext(StudentSession);
  const roomQuery = useApiQuery('rooms/search?' + params, loadRooms, session?.revision);
  const source = useMemo(() => (roomQuery.data ?? []).map((room) => toStudentRoom(room)), [roomQuery.data]);
  const refresh = session?.refresh;
  useEffect(() => {
    if (needsSessionRevalidation(roomQuery.error)) refresh?.();
  }, [roomQuery.error, refresh]);
  const { loading, reload: onRetry } = roomQuery;
  const error = roomQuery.error;
  const equipmentOptions = Array.from(new Set([...Object.keys(equipmentLabels),
    ...source.flatMap((room) => room.equipment), ...(equipment ? [equipment] : [])]));
  const filtered = equipment ? source.filter((room) => room.equipment.includes(equipment)) : source;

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
          {!loading && !error && <strong>{text.catalogueCount.replace('{count}', number.format(filtered.length))}</strong>}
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
              <option value="name">{text.sortName}</option>
              <option value="capacity">{text.sortCapacity}</option>
            </Select>
          </div>
        </div>

        {loading ? (
          <Card>
            <Spinner label={text.loading} />
          </Card>
        ) : error ? (
          <Alert variant="danger" role="alert">
            <h2 className="h6">{text.errorTitle}</h2>
            <p>{text.errorDescription}</p>
            {onRetry && <Button onClick={onRetry}>{text.retry}</Button>}
          </Alert>
        ) : visibleRooms.length === 0 ? (
          <Card>
            <EmptyState
              title={hasFilters ? text.noRooms : text.emptyCatalogue}
              description={hasFilters ? text.noRoomsHint : undefined}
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
        <h2>{room.name[language]}</h2>
        <p className="student-room-location">{room.location[language]}</p>
        <p className="student-room-features">
          {text.people.replace('{count}', number.format(room.capacity))}
          {room.equipment.map((item) => ` · ${Object.hasOwn(equipmentLabels, item) ? equipmentLabels[item as RoomEquipment] : item}`)}
        </p>
        <div className="student-room-card-footer">
          <span>{room.type === 'study' ? text.studyRoom : text.meetingRoom} · {formatDuration(roomDuration(room.type), language)}</span>
          <Button variant="link" disabled={!room.active} onClick={() => onSelect?.(room)}>
            {text.inspectAvailability}
            <i className="bi bi-arrow-right" style={{ fontSize: 14 }} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
