import { useState } from 'react';
import { Alert, Button, Card, Input, Select, Table } from '../../components';
import { roomsText } from '../../i18n/admin/rooms';
import { locales } from '../../i18n/languages';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import { downloadCsv, downloadJson } from './adminHelpers';
import type { AdminRoom } from './adminData';
import { useAdminData } from './adminApi';

type RoomsProps = PageProps & {
  rooms?: AdminRoom[];
  onCreate?: () => void;
  onImport?: () => void;
  onEdit?: (room: AdminRoom) => void;
  onFiles?: (room: AdminRoom) => void;
  onAvailability?: (room: AdminRoom) => void;
};

export default function Rooms(properties: RoomsProps = {})
{
  const {
    language: providedLanguage,
    onLanguageChange,
    rooms,
    onCreate,
    onImport,
    onEdit,
    onFiles,
    onAvailability,
    ...page
  } = properties;

  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = roomsText[language];
  const number = new Intl.NumberFormat(locales[language]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const searchText = query.trim().toLocaleLowerCase(language);
  const api = useAdminData<AdminRoom[]>(rooms === undefined ? 'rooms' : '');
  const roomList = rooms ?? api.data ?? [];

  const rows = roomList.filter((room) =>
  {
    const roomText = `${room.name} ${room.location}`.toLocaleLowerCase(language);
    const matchesSearch = roomText.includes(searchText);
    const matchesType = type === '' || room.type === type;
    const matchesStatus = status === '' || room.active === (status === 'active');

    return matchesSearch && matchesType && matchesStatus;
  });

  return (
    <AdminLayout
      activePage="rooms"
      {...page}
      language={language}
      onLanguageChange={setLanguage}
      title={text.rooms}
      description={text.roomsDescription}
      preview={false}
      loading={page.loading || api.loading}
      error={page.error || api.error}
      onRetry={api.reload}
      actions={
        <Button disabled={!onCreate} onClick={onCreate}>
          {text.addRoom}
        </Button>
      }
    >
      <Card className="filters-card">
        <div className="row g-3">
          <div className="col-12 col-lg-6">
            <Input
              id="rooms-search"
              type="search"
              label={text.search}
              placeholder={`${text.name} / ${text.location}`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="col-12 col-md-6 col-lg-3">
            <Select
              id="rooms-status"
              label={text.status}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">{text.allStatuses}</option>
              <option value="active">{text.active}</option>
              <option value="disabled">{text.disabled}</option>
            </Select>
          </div>
          <div className="col-12 col-md-6 col-lg-3">
            <Select
              id="rooms-type"
              label={text.type}
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              <option value="">{text.allTypes}</option>
              <option value="study">{text.study}</option>
              <option value="meeting">{text.meeting}</option>
            </Select>
          </div>
        </div>
      </Card>
      <Card>
        <Table
          caption={text.rooms}
          rows={rows}
          getRowKey={(room) => room.id}
          emptyMessage={text.noResults}
          columns={[
            {
              key: 'name',
              header: text.name,
              render: (room) => (
                <strong>
                  <bdi>{room.name}</bdi>
                </strong>
              ),
            },
            {
              key: 'location',
              header: text.location,
              render: (room) => room.location,
            },
            {
              key: 'capacity',
              header: text.capacity,
              render: (room) => number.format(room.capacity),
            },
            {
              key: 'type',
              header: text.type,
              render: (room) => text[room.type],
            },
            {
              key: 'status',
              header: text.status,
              render: (room) => (
                <span className={`badge text-bg-${room.active ? 'success' : 'secondary'}`}>
                  {room.active ? text.active : text.disabled}
                </span>
              ),
            },
            {
              key: 'actions',
              header: text.actions,
              render: (room) => (
                <div className="d-flex flex-wrap gap-2">
                  <Button variant="link" disabled={!onEdit} onClick={() => onEdit?.(room)}>
                    {text.edit}
                  </Button>
                  <Button variant="link" disabled={!onFiles} onClick={() => onFiles?.(room)}>
                    {text.files}
                  </Button>
                  <Button
                    variant="link"
                    disabled={!onAvailability}
                    onClick={() => onAvailability?.(room)}
                  >
                    {room.active ? text.disableRoom : text.enableRoom}
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </Card>
      <div className="d-flex flex-wrap gap-2 mt-3">
        <Button variant="outline-secondary" disabled={!onImport} onClick={onImport}>
          <i className="bi bi-upload" style={{ fontSize: 14 }} aria-hidden="true" />
          {text.importRooms}
        </Button>
        {/* API M4: GET /rooms/export?format=csv or json; backend currently exports all rooms. */}
        <Button
          variant="outline-secondary"
          disabled={!rows.length}
          onClick={() =>
            downloadCsv(
              'bookit-rooms.csv',
              ['name', 'capacity', 'type', 'location'],
              rows.map((room) => [room.name, room.capacity, room.type, room.location]),
            )
          }
        >
          {text.exportCsv}
        </Button>
        <Button
          variant="outline-secondary"
          disabled={!rows.length}
          onClick={() => downloadJson('bookit-rooms.json', rows)}
        >
          {text.exportJson}
        </Button>
      </div>
      <div className="mt-3">
        <Alert variant="warning">{text.disableHint}</Alert>
      </div>
    </AdminLayout>
  );
}
