import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button, Input, Select } from '../../components';
import { apiUrl } from '../../api/http';
import studyImage from '../../assets/rooms/study-room.jpg';
import meetingImage from '../../assets/rooms/meeting-room.jpg';
import { adminLayoutText } from '../../i18n/admin/adminLayout';
import { roomsText } from '../../i18n/admin/rooms';
import { locales } from '../../i18n/languages';
import { useAdminData } from './adminApi';
import type { AdminRoom } from './adminData';
import { downloadCsv, downloadJson } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import Empty from './ui/Empty';

export default function Rooms({ language }: PageProps) {
  const text = roomsText[language];
  const number = new Intl.NumberFormat(locales[language]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const searchText = query.trim().toLocaleLowerCase(language);
  const api = useAdminData<AdminRoom[]>('rooms');
  const roomList = api.data ?? [];

  const rows = roomList.filter((room) => {
    const roomText = `${room.name} ${room.location}`.toLocaleLowerCase(language);
    const matchesSearch = roomText.includes(searchText);
    const matchesType = type === '' || room.type === type;
    const matchesStatus = status === '' || room.active === (status === 'active');

    return matchesSearch && matchesType && matchesStatus;
  });

  const hasFilters = Boolean(query || status || type);

  function clearFilters() {
    setQuery('');
    setStatus('');
    setType('');
  }

  return (
    <AdminLayout
      language={language}
      activePage="rooms"
      title={text.rooms}
      description={text.roomsDescription}
      loading={api.loading && !api.data}
      error={api.error}
      onRetry={api.reload}
      actions={
        <Link className="btn btn-primary" to="/admin/rooms/new">
          <i className="bi bi-plus-lg" aria-hidden="true" />
          {text.addRoom}
        </Link>
      }
    >
      <section className="admin-panel is-flush">
        <div className="admin-filters">
          <div className="admin-search is-wide">
            <Input
              id="rooms-search"
              type="search"
              label={text.search}
              placeholder={`${text.name} / ${text.location}`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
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
        {rows.length === 0 ? (
          <Empty icon="door-closed" title={text.noResults} action={hasFilters && (
            <Button variant="outline-secondary" onClick={clearFilters}>{adminLayoutText[language].clearFilters}</Button>
          )} />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table" role="table">
              <caption className="visually-hidden">{text.rooms}</caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col" className="is-main">{text.name}</th>
                  <th role="columnheader" scope="col" className="is-number">{text.capacity}</th>
                  <th role="columnheader" scope="col">{text.type}</th>
                  <th role="columnheader" scope="col">{text.status}</th>
                  <th role="columnheader" scope="col" className="is-actions">{text.actions}</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {rows.map((room) => (
                  <tr key={room.id} role="row">
                    <td role="cell" className="is-main" data-label={text.name}>
                      <div className="admin-person">
                        <img
                          className="admin-thumb"
                          src={room.imageUrl ? apiUrl(room.imageUrl) : room.type === 'study' ? studyImage : meetingImage}
                          alt=""
                          width={64}
                          height={48}
                          loading="lazy"
                          decoding="async"
                        />
                        <span>
                          <Link className="admin-row-link" to={`/admin/rooms/${room.id}/edit`}><bdi>{room.name}</bdi></Link>
                          <small><bdi>{room.location}</bdi></small>
                        </span>
                      </div>
                    </td>
                    <td role="cell" className="is-number" data-label={text.capacity}>{number.format(room.capacity)}</td>
                    <td role="cell" data-label={text.type}>{text[room.type]}</td>
                    <td role="cell" data-label={text.status}>
                      <span className={`admin-status is-${room.active ? 'success' : 'neutral'}`}>
                        {room.active ? text.active : text.disabled}
                      </span>
                    </td>
                    <td role="cell" className="is-actions" data-label={text.actions}>
                      <div className="admin-row-actions">
                        <Link className="btn btn-soft" to={`/admin/rooms/${room.id}/edit`}>
                          <i className="bi bi-pencil" aria-hidden="true" />
                          {text.edit}
                        </Link>
                        <Link className="btn btn-soft" to={`/admin/rooms/${room.id}/files`}>
                          <i className="bi bi-paperclip" aria-hidden="true" />
                          {text.files}
                        </Link>
                        <Link
                          className={room.active ? 'btn btn-outline-secondary admin-btn-danger' : 'btn btn-outline-secondary'}
                          to={`/admin/rooms/${room.id}/disable`}
                        >
                          {room.active ? text.disableRoom : text.enableRoom}
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="admin-panel-foot">
          <Link className="btn btn-outline-secondary" to="/admin/importExport">
            <i className="bi bi-upload" aria-hidden="true" />
            {text.importRooms}
          </Link>
          <Button
            variant="outline-secondary"
            disabled={!rows.length}
            onClick={() =>
              downloadCsv(
                'bookit-rooms.csv',
                ['id', 'name', 'type', 'capacity', 'location', 'active', 'equipment'],
                rows.map((room) => [room.id, room.name, room.type, room.capacity, room.location, room.active, JSON.stringify(room.equipment)]),
              )
            }
          >
            <i className="bi bi-download" aria-hidden="true" />
            {text.exportCsv}
          </Button>
          <Button
            variant="outline-secondary"
            disabled={!rows.length}
            onClick={() => downloadJson('bookit-rooms.json', rows.map((room) => ({
              id: room.id, name: room.name, type: room.type, capacity: room.capacity,
              location: room.location, active: room.active, equipment: room.equipment,
            })))}
          >
            <i className="bi bi-download" aria-hidden="true" />
            {text.exportJson}
          </Button>
        </div>
      </section>
      <Alert variant="info">{text.disableHint}</Alert>
    </AdminLayout>
  );
}
