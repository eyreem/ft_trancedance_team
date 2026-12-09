import { StatusBadge } from '../../../components';
import { Link } from 'react-router';
import type { AdminRoom } from '../../../api/admin/rooms';
import { apiUrl } from '../../../api/http';
import meetingImage from '../../../assets/rooms/meeting-room.jpg';
import studyImage from '../../../assets/rooms/study-room.jpg';
import { roomsText } from '../../../i18n/admin/rooms';

type RoomRowProps = { room: AdminRoom; text: (typeof roomsText)['en']; number: Intl.NumberFormat };

export default function RoomRow({ room, text, number }: RoomRowProps) {
  return (
    <tr role="row">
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
            <Link className="admin-row-link" to={`/admin/rooms/${room.id}/edit`}>
              <bdi>{room.name}</bdi>
            </Link>
            <small>
              <bdi>{room.location}</bdi>
            </small>
          </span>
        </div>
      </td>
      <td role="cell" className="is-number" data-label={text.capacity}>
        {number.format(room.capacity)}
      </td>
      <td role="cell" data-label={text.type}>
        {text[room.type]}
      </td>
      <td role="cell" data-label={text.status}>
        <StatusBadge tone={room.active ? 'success' : 'secondary'}>
          {room.active ? text.active : text.disabled}
        </StatusBadge>
      </td>
      <td role="cell" className="is-actions" data-label={text.actions}>
        <div className="admin-row-actions">
          <Link className="btn btn-soft" to={`/admin/rooms/${room.id}/edit`}>
            <i className="bi bi-pencil" aria-hidden="true" />
            {text.edit}
          </Link>
          <Link className={room.active ? 'btn btn-outline-danger' : 'btn btn-outline-secondary'} to={`/admin/rooms/${room.id}/disable`}>
            {room.active ? text.disableRoom : text.enableRoom}
          </Link>
        </div>
      </td>
    </tr>
  );
}
