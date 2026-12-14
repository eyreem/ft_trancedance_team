import { useContext, useState } from 'react';
import { Link } from 'react-router';
import { roomsPath, type AdminRoom } from '../../../api/admin/rooms';
import { apiUrl } from '../../../api/http';
import meetingImage from '../../../assets/rooms/meeting-room.jpg';
import studyImage from '../../../assets/rooms/study-room.jpg';
import { Button, Input, Select, StatusBadge, TableCell, TableRow } from '../../../components';
import { roomsText } from '../../../language/translations/admin/rooms';
import { locales } from '../../../language/languages';
import { canOpenManagementPage } from '../../../auth/permissions';
import { SessionContext } from '../../../auth/Session';
import { downloadCsv, downloadJson, roomCsvColumns } from '../csvFiles';
import type { PageProps } from '../components/ContentPage';
import TablePage from '../components/TablePage';
import { useAdminData } from '../useAdminData';

export default function Rooms({ language }: PageProps) {
  const text = roomsText[language];
  const role = useContext(SessionContext)!.user!.role;
  const canTransfer = canOpenManagementPage(role, '/admin/importExport');
  const number = new Intl.NumberFormat(locales[language]);

  const roomsRequest = useAdminData<AdminRoom[]>(roomsPath);
  const rooms = roomsRequest.data ?? [];

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const searchText = query.trim().toLocaleLowerCase(language);
  const hasFilters = Boolean(query || status || type);

  const filteredRooms = rooms.filter((room) => {
    const roomText = `${room.name} ${room.location}`.toLocaleLowerCase(language);
    const matchesSearch = roomText.includes(searchText);
    const matchesType = type === '' || room.type === type;
    const matchesStatus = status === '' || room.active === (status === 'active');
    return matchesSearch && matchesType && matchesStatus;
  });

  function clearFilters() {
    setQuery('');
    setStatus('');
    setType('');
  }

  function exportCsv() {
    downloadCsv(
      'bookit-rooms.csv',
      roomCsvColumns,
      filteredRooms.map((room) => [
        room.id,
        room.name,
        room.type,
        room.capacity,
        room.location,
        room.active,
        JSON.stringify(room.availableHours),
      ]),
    );
  }

  function exportJson() {
    downloadJson(
      'bookit-rooms.json',
      filteredRooms.map((room) => ({
        id: room.id,
        name: room.name,
        type: room.type,
        capacity: room.capacity,
        location: room.location,
        active: room.active,
        availableHours: room.availableHours,
      })),
    );
  }

  function showAddButton() {
    return (
      <Link className="btn btn-primary" to="/admin/rooms/new">
        <i className="bi bi-plus-lg" aria-hidden="true" />
        {text.addRoom}
      </Link>
    );
  }

  function showFilters() {
    return (
      <>
        <Input
          id="rooms-search"
          type="search"
          label={text.search}
          placeholder={`${text.name} / ${text.location}`}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Select id="rooms-status" label={text.status} value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">{text.allStatuses}</option>
          <option value="active">{text.active}</option>
          <option value="disabled">{text.disabled}</option>
        </Select>
        <Select id="rooms-type" label={text.type} value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">{text.allTypes}</option>
          <option value="study">{text.study}</option>
          <option value="meeting">{text.meeting}</option>
        </Select>
      </>
    );
  }

  function showImportExport() {
    return (
      canTransfer && <>
        <Link className="btn btn-outline-secondary" to="/admin/importExport">
          <i className="bi bi-upload" aria-hidden="true" />
          {text.importRooms}
        </Link>
        <Button variant="outline-secondary" disabled={!filteredRooms.length} onClick={exportCsv}>
          <i className="bi bi-download" aria-hidden="true" />
          {text.exportCsv}
        </Button>
        <Button variant="outline-secondary" disabled={!filteredRooms.length} onClick={exportJson}>
          <i className="bi bi-download" aria-hidden="true" />
          {text.exportJson}
        </Button>
      </>
    );
  }

  return (
    <TablePage
      language={language}
      activePage="rooms"
      title={text.rooms}
      loading={roomsRequest.isFirstLoad}
      error={roomsRequest.error}
      onRetry={roomsRequest.reload}
      actions={showAddButton()}
      filters={showFilters()}
      columns={[text.name, text.capacity, text.type, text.status, text.actions]}
      isEmpty={filteredRooms.length === 0}
      emptyIcon="door-closed"
      emptyTitle={text.noResults}
      onClearFilters={hasFilters ? clearFilters : undefined}
      footer={showImportExport()}
    >
      {filteredRooms.map((room) => (
        <RoomRow key={room.id} room={room} text={text} number={number} />
      ))}
    </TablePage>
  );
}

type RoomRowProps = { room: AdminRoom; text: (typeof roomsText)['en']; number: Intl.NumberFormat };

function RoomRow({ room, text, number }: RoomRowProps) {
  return (
    <TableRow>
      <TableCell label={text.name} kind="main">
        <div className="d-flex align-items-center gap-3 text-break">
          <img
            className="flex-shrink-0 rounded-3 object-fit-cover bg-primary-subtle"
            src={room.imageUrl ? apiUrl(room.imageUrl) : room.type === 'study' ? studyImage : meetingImage}
            alt=""
            width={64}
            height={48}
            loading="lazy"
            decoding="async"
          />
          <span className="d-grid">
            <Link className="fw-bold text-body text-decoration-none" to={`/admin/rooms/${room.id}/edit`}>
              <bdi>{room.name}</bdi>
            </Link>
            <small className="text-body-secondary">
              <bdi>{room.location}</bdi>
            </small>
          </span>
        </div>
      </TableCell>
      <TableCell label={text.capacity} kind="number">
        {number.format(room.capacity)}
      </TableCell>
      <TableCell label={text.type}>
        {text[room.type]}
      </TableCell>
      <TableCell label={text.status}>
        <StatusBadge tone={room.active ? 'success' : 'secondary'}>
          {room.active ? text.active : text.disabled}
        </StatusBadge>
      </TableCell>
      <TableCell label={text.actions} kind="actions">
        <div className="admin-row-actions d-flex gap-2">
          <Link className="btn btn-soft" to={`/admin/rooms/${room.id}/edit`}>
            <i className="bi bi-pencil" aria-hidden="true" />
            {text.edit}
          </Link>
          <Link className={room.active ? 'btn btn-outline-danger' : 'btn btn-outline-secondary'} to={`/admin/rooms/${room.id}/disable`}>
            {room.active ? text.disableRoom : text.enableRoom}
          </Link>
        </div>
      </TableCell>
    </TableRow>
  );
}
