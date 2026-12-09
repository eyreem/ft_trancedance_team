import { Alert, Button, Card, EmptyState, Input, Select, Table } from '../../../components';
import { Link } from 'react-router';
import { adminLayoutText } from '../../../i18n/admin/adminLayout';
import AdminLayout, { type PageProps } from '../AdminLayout';
import RoomRow from './RoomRow';
import { useRooms } from './useRooms';

export default function Rooms({ language }: PageProps) {
  const page = useRooms(language);
  const { text } = page;

  return (
    <AdminLayout
      language={language}
      activePage="rooms"
      title={text.rooms}
      description={text.roomsDescription}
      loading={page.api.loading && !page.api.data}
      error={page.api.error}
      onRetry={page.api.reload}
      actions={
        <Link className="btn btn-primary" to="/admin/rooms/new">
          <i className="bi bi-plus-lg" aria-hidden="true" />
          {text.addRoom}
        </Link>
      }
    >
      <Card flush>
        <div className="admin-filters">
          <div className="admin-search is-wide">
            <Input
              id="rooms-search"
              type="search"
              label={text.search}
              placeholder={`${text.name} / ${text.location}`}
              value={page.query}
              onChange={(event) => page.setQuery(event.target.value)}
            />
          </div>
          <Select id="rooms-status" label={text.status} value={page.status} onChange={(event) => page.setStatus(event.target.value)}>
            <option value="">{text.allStatuses}</option>
            <option value="active">{text.active}</option>
            <option value="disabled">{text.disabled}</option>
          </Select>
          <Select id="rooms-type" label={text.type} value={page.type} onChange={(event) => page.setType(event.target.value)}>
            <option value="">{text.allTypes}</option>
            <option value="study">{text.study}</option>
            <option value="meeting">{text.meeting}</option>
          </Select>
        </div>
        {page.rows.length === 0 ? (
          <EmptyState
            icon="door-closed"
            title={text.noResults}
            action={
              page.hasFilters && (
                <Button variant="outline-secondary" onClick={page.clearFilters}>
                  {adminLayoutText[language].clearFilters}
                </Button>
              )
            }
          />
        ) : (
          <Table caption={text.rooms} columns={[text.name, text.capacity, text.type, text.status, text.actions]}>
            {page.rows.map((room) => (
              <RoomRow key={room.id} room={room} text={text} number={page.number} />
            ))}
          </Table>
        )}
        {page.canTransfer && (
          <div className="admin-card-footer">
            <Link className="btn btn-outline-secondary" to="/admin/importExport">
              <i className="bi bi-upload" aria-hidden="true" />
              {text.importRooms}
            </Link>
            <Button variant="outline-secondary" disabled={!page.rows.length} onClick={page.exportCsv}>
              <i className="bi bi-download" aria-hidden="true" />
              {text.exportCsv}
            </Button>
            <Button variant="outline-secondary" disabled={!page.rows.length} onClick={page.exportJson}>
              <i className="bi bi-download" aria-hidden="true" />
              {text.exportJson}
            </Button>
          </div>
        )}
      </Card>
      <Alert variant="info">{text.disableHint}</Alert>
    </AdminLayout>
  );
}
