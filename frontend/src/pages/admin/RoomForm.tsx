import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button, Checkbox, Input, Select, Spinner } from '../../components';
import { apiUrl } from '../../api/http';
import type { Availability } from '../../api/student';
import studyImage from '../../assets/rooms/study-room.jpg';
import meetingImage from '../../assets/rooms/meeting-room.jpg';
import { deleteRoomText } from '../../i18n/admin/deleteRoom';
import { roomFilesText } from '../../i18n/admin/roomFiles';
import { roomFormText } from '../../i18n/admin/roomForm';
import { campusDate, campusMonday, addDays } from '../student/studentAvailability';
import { apiRequest, useAdminData } from './adminApi';
import type { AdminRoom, RoomInput } from './adminData';
import AdminLayout, { type PageProps } from './AdminLayout';
import DeleteRoomDialog from './DeleteRoomDialog';
import Dropzone from './ui/Dropzone';
import Panel from './ui/Panel';

type RoomFormProps = PageProps & {
  room?: AdminRoom;
};
const equipmentIcons: Record<string, string> = {
  whiteboard: 'easel',
  wifi: 'wifi',
  power: 'plug',
  screen: 'display',
  projector: 'projector',
};

const equipmentAliases: Record<string, string> = {
  'Wi-Fi': 'wifi',
  'Power sockets': 'power',
  Whiteboard: 'whiteboard',
  Screen: 'screen',
  Projector: 'projector',
};

export default function RoomForm({ language }: PageProps) {
  const { roomId } = useParams();
  const api = useAdminData<AdminRoom>(roomId ? `rooms/${roomId}` : '');
  const record = api.data;
  if (roomId && (api.error || !record)) {
    return (
      <AdminLayout
        language={language}
        back
        activePage="rooms"
        title={roomFormText[language].editRoom}
        loading={api.loading && !api.data}
        error={api.loading && !api.data ? undefined : api.error || '404'}
        onRetry={api.reload}
      />
    );
  }
  return <RoomFormContent key={roomId ?? 'new'} room={record} language={language} />;
}

function RoomFormContent(properties: RoomFormProps) {
  const { language, room } = properties;
  const navigate = useNavigate();
  const onBack = () => navigate('/admin/rooms');
  const text = roomFormText[language];
  const equipmentLabels: Record<string, string> = {
    whiteboard: text.whiteboard,
    wifi: text.wifi,
    power: text.power,
    screen: text.screen,
    projector: text.projector,
  };
  const [name, setName] = useState(room?.name ?? '');
  const [location, setLocation] = useState(room?.location ?? '');
  const [capacity, setCapacity] = useState(String(room?.capacity ?? 4));
  const [type, setType] = useState<AdminRoom['type']>(room?.type ?? 'study');
  const [equipment, setEquipment] = useState<string[]>(() =>
    (room?.equipment ?? []).map((item) => equipmentAliases[item] ?? item),
  );
  const [newEquipment, setNewEquipment] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [actionError, setActionError] = useState('');
  const [savedId, setSavedId] = useState(room?.id);
  const [photo, setPhoto] = useState<File>();
  const [photoPreview, setPhotoPreview] = useState('');
  const [availabilityDate, setAvailabilityDate] = useState(() => campusDate());
  const availability = useAdminData<Availability>(
    room ? `rooms/${room.id}/availability?date=${availabilityDate}` : '',
  );
  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  let image = type === 'study' ? studyImage : meetingImage;
  if (room?.imageUrl) image = apiUrl(room.imageUrl);
  if (photoPreview) image = photoPreview;

  const roomCapacity = Number(capacity);
  const options = [...new Set([...Object.keys(equipmentLabels), ...equipment])];
  const capacityValid = Number.isSafeInteger(roomCapacity) && roomCapacity > 0 && roomCapacity <= 1000;
  const missing = [
    { id: 'room-name', label: text.name, ok: Boolean(name.trim()) },
    { id: 'room-location', label: text.location, ok: Boolean(location.trim()) },
    { id: 'room-capacity', label: `${text.capacity} (1–1000)`, ok: capacityValid },
  ].filter((field) => !field.ok);
  const isMissing = (id: string) => showMissing && missing.some((field) => field.id === id);

  function selectPhoto(file: File | undefined) {
    setPhoto(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : '');
  }
  function addEquipment() {
    const item = newEquipment.trim();
    if (item && !equipment.includes(item)) setEquipment([...equipment, item]);
    setNewEquipment('');
  }

  async function save() {
    if (busy) return;
    if (missing.length > 0) {
      setShowMissing(true);
      document.getElementById(missing[0].id)?.focus();
      return;
    }
    const values: RoomInput = {
      name: name.trim(),
      location: location.trim(),
      capacity: roomCapacity,
      type,
      equipment,
      active: room?.active ?? true,
    };
    setBusy(true);
    setActionError('');
    let roomSaved = false;
    try {
      const saved = await apiRequest<AdminRoom>(savedId ? `rooms/${savedId}` : 'rooms', {
        method: savedId ? 'PATCH' : 'POST',
        body: JSON.stringify(values),
      });
      setSavedId(saved.id);
      roomSaved = true;
      if (photo) {
        const form = new FormData();
        form.append('file', photo);
        await apiRequest(`rooms/${saved.id}/files`, { method: 'POST', body: form });
      }

      onBack();
    } catch (error) {
      let message = text.actionError;
      if (error instanceof Error) message = error.message;
      if (roomSaved) message = text.photoUploadError;
      setActionError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      language={language}
      back
      activePage="rooms"
      title={room ? `${text.editRoom}: ${room.name}` : text.addRoom}
      description={text.roomsDescription}
      actionError={actionError}
    >
      <div className="admin-split is-form">
        <Panel title={text.roomInformation}>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <fieldset disabled={busy} className="admin-form">
              <div className="admin-photo">
                <img src={image} alt={text.photo} />
                <Dropzone
                  id="room-photo"
                  label={text.photo}
                  accept=".png,.jpg,.jpeg"
                  maxSizeMB={10}
                  disabled={busy}
                  onFileChange={selectPhoto}
                  helpText={text.photoHint}
                  errorMessages={{
                    type: text.photoType,
                    size: roomFilesText[language].fileTooLarge.replace(
                      '{size}',
                      new Intl.NumberFormat(language).format(10),
                    ),
                  }}
                />
              </div>
              <div className="admin-fields">
                <Input
                  id="room-name"
                  invalid={isMissing('room-name')}
                  label={text.name}
                  required
                  maxLength={120}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
                <Select
                  id="room-type"
                  label={text.type}
                  value={type}
                  onChange={(event) => setType(event.target.value as AdminRoom['type'])}
                >
                  <option value="study">{text.study}</option>
                  <option value="meeting">{text.meeting}</option>
                </Select>
                <Input
                  id="room-location"
                  invalid={isMissing('room-location')}
                  label={text.location}
                  required
                  maxLength={200}
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                />
                <Input
                  id="room-capacity"
                  invalid={isMissing('room-capacity')}
                  label={text.capacity}
                  type="number"
                  min={1}
                  max={1000}
                  step={1}
                  required
                  value={capacity}
                  onChange={(event) => setCapacity(event.target.value)}
                />
              </div>
              <fieldset className="admin-equipment">
                <legend>{text.equipment}</legend>
                <div className="admin-chips">
                  {options.map((item, index) => (
                    <Checkbox
                      key={item}
                      id={`equipment-${index}`}
                      label={
                        <>
                          <i className={`bi bi-${equipmentIcons[item] ?? 'plus-square'}`} aria-hidden="true" />
                          {equipmentLabels[item] || item}
                        </>
                      }
                      checked={equipment.includes(item)}
                      onChange={(event) =>
                        setEquipment(
                          event.target.checked
                            ? [...equipment, item]
                            : equipment.filter((value) => value !== item),
                        )
                      }
                    />
                  ))}
                </div>
                <div className="admin-add">
                  <Input
                    id="extra-equipment"
                    label={text.extraEquipment}
                    value={newEquipment}
                    maxLength={50}
                    onChange={(event) => setNewEquipment(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter' || !newEquipment.trim() || equipment.length >= 20) return;
                      event.preventDefault();
                      addEquipment();
                    }}
                  />
                  <Button
                    variant="outline-secondary"
                    disabled={!newEquipment.trim() || equipment.length >= 20}
                    onClick={addEquipment}
                  >
                    {text.addEquipment}
                  </Button>
                </div>
              </fieldset>
              {showMissing && missing.length > 0 && (
                <p className="admin-field-error" role="alert">
                  {text.missingFields} {missing.map((field) => field.label).join(language === 'ar' ? '، ' : ', ')}
                </p>
              )}
              <div className="admin-form-actions">
                <Button type="submit" loading={busy}>{text.save}</Button>
                <Button variant="outline-secondary" disabled={busy} onClick={onBack}>{text.cancel}</Button>
              </div>
            </fieldset>
          </form>
        </Panel>
        <div className="admin-body">
          {room && (
            <Panel
              title={text.availability}
              action={
                <span className={`admin-status is-${room.active ? 'success' : 'neutral'}`}>{room.active ? text.active : text.disabled}</span>
              }
            >
              <div className="admin-stack">
                <p className="admin-muted">{text.slotHint}</p>
                <Input
                  id="availability-date"
                  label={text.date}
                  type="date"
                  value={availabilityDate}
                  min={campusMonday()}
                  max={addDays(campusMonday(), 6)}
                  onChange={(event) => {
                    if (event.target.value) setAvailabilityDate(event.target.value);
                  }}
                />
                {availability.loading && !availability.data && <Spinner label={text.loadingAvailability} />}
                {availability.error && <p className="admin-field-error" role="alert">{text.actionError}</p>}
                {availability.data && availability.data.slots.length === 0 && (
                  <p className="admin-muted">{text.noSessions}</p>
                )}
                {availability.data && availability.data.slots.length > 0 && (
                  <ul className="admin-slots" role="list">
                    {availability.data.slots.map((slot) => (
                      <li key={slot.startsAt}>
                        <bdi dir="ltr">{slot.localStart.slice(11, 16)} – {slot.localEnd.slice(11, 16)}</bdi>
                        <span>{text.placesLeft.replace('{count}', String(slot.remainingPlaces))}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Button
                  variant="outline-secondary"
                  className={room.active ? 'admin-btn-danger' : ''}
                  disabled={busy}
                  onClick={() => navigate(`/admin/rooms/${room.id}/disable`)}
                >
                  {room.active ? text.disableRoom : text.enableRoom}
                </Button>
                <Button
                  variant="outline-secondary"
                  className="admin-btn-danger"
                  disabled={busy}
                  onClick={() => setDeleting(true)}
                >
                  <i className="bi bi-trash3" aria-hidden="true" />
                  {deleteRoomText[language].deleteRoom}
                </Button>
              </div>
            </Panel>
          )}
          <Panel title={text.files}>
            <div className="admin-stack">
              <p className="admin-muted">{roomFilesText[language].filesDescription}</p>
              {room ? (
                <Link className="btn btn-outline-secondary" to={`/admin/rooms/${room.id}/files`}>
                  <i className="bi bi-paperclip" aria-hidden="true" />
                  {text.manageFiles}
                </Link>
              ) : (
                <Button variant="outline-secondary" disabled>{text.manageFiles}</Button>
              )}
            </div>
          </Panel>
        </div>
      </div>
      {room && (
        <DeleteRoomDialog
          language={language}
          room={room}
          open={deleting}
          onClose={() => setDeleting(false)}
          onDeleted={onBack}
        />
      )}
    </AdminLayout>
  );
}
