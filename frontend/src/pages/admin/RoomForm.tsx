import { useNavigate, useParams } from 'react-router';
import { useEffect, useState } from 'react';
import { Button, Card, Checkbox, FileUpload, Input, Select } from '../../components';
import { apiUrl } from '../../api/http';
import studyImage from '../../assets/rooms/study-room.jpg';
import meetingImage from '../../assets/rooms/meeting-room.jpg';
import { roomFormText } from '../../i18n/admin/roomForm';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import type { AdminRoom, RoomInput } from './adminData';
import { apiRequest, useAdminData } from './adminApi';
import type { Availability } from '../../api/student';
import { campusDate, campusMonday, addDays } from '../student/studentAvailability';

type RoomFormProps = PageProps & {
  room?: AdminRoom;
};
const equipmentLabels = {
  whiteboard: 'whiteboard',
  wifi: 'wifi',
  power: 'power',
  screen: 'screen',
  projector: 'projector',
} as const;

const equipmentAliases: Record<string, string> = {
  'Wi-Fi': 'wifi',
  'Power sockets': 'power',
  Whiteboard: 'whiteboard',
  Screen: 'screen',
  Projector: 'projector',
};

export default function RoomForm() {
  const { roomId } = useParams();
  const { language, setLanguage } = useLanguage();
  const api = useAdminData<AdminRoom>(roomId ? `rooms/${roomId}` : '');
  const record = api.data;
  if (roomId && (api.error || !record)) {
    return (
      <AdminLayout
        activePage="rooms"
        language={language}
        onLanguageChange={setLanguage}
        title={roomFormText[language].editRoom}
        loading={api.loading && !api.data}
        error={api.loading && !api.data ? undefined : api.error || '404'}
        onRetry={api.reload}>
        {null}
      </AdminLayout>
    );
  }
  return (
    <RoomFormContent
      key={roomId ?? 'new'}
      room={record}
      language={language}
      onLanguageChange={setLanguage}
    />
  );
}

function RoomFormContent(properties: RoomFormProps) {
  const {
    language,
    onLanguageChange,
    room,
  } = properties;
  const navigate = useNavigate();
  const onBack = () => navigate('/admin/rooms');
  const onFiles = () => navigate(`/admin/rooms/${room?.id}/files`);
  const onAvailability = () => navigate(`/admin/rooms/${room?.id}/disable`);
  const text = roomFormText[language];
  const [name, setName] = useState(room?.name ?? '');
  const [location, setLocation] = useState(room?.location ?? '');
  const [capacity, setCapacity] = useState(String(room?.capacity ?? 4));
  const [type, setType] = useState<AdminRoom['type']>(room?.type ?? 'study');
  const [equipment, setEquipment] = useState<string[]>(() =>
    (room?.equipment ?? []).map((item) => equipmentAliases[item] ?? item),
  );
  const [newEquipment, setNewEquipment] = useState('');
  const [busy, setBusy] = useState(false);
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
  const valid =
    name.trim() &&
    location.trim() &&
    Number.isSafeInteger(roomCapacity) &&
    roomCapacity > 0 &&
    roomCapacity <= 1000 &&
    equipment.includes('wifi') &&
    equipment.includes('power');
  const options = [...new Set([...Object.keys(equipmentLabels), ...equipment])];

  function selectPhoto(files: File[]) {
    const file = files[0];
    setPhoto(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : '');
  }
  function addEquipment() {
    const item = newEquipment.trim();
    if (item && !equipment.includes(item)) setEquipment([...equipment, item]);
    setNewEquipment('');
  }

  async function save() {
    if (busy || !valid) return;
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
      activePage="rooms"
      language={language}
      onLanguageChange={onLanguageChange}
      title={room ? `${text.editRoom}: ${room.name}` : text.addRoom}
      description={text.roomsDescription}
      actionError={actionError}
    >
      <div className="row g-3">
        <div className="col-12 col-lg-8">
          <Card>
            <h2 className="h5 mb-4">{text.roomInformation}</h2>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <fieldset disabled={busy} className="d-grid gap-3">
                <div>
                  <div className="ratio ratio-16x9 mb-3">
                    <img src={image} alt={text.photo} className="rounded object-fit-cover" />
                  </div>
                  <FileUpload
                    id="room-photo"
                    label={text.photo}
                    accept=".png,.jpg,.jpeg"
                    maxSizeMB={10}
                    disabled={busy}
                    onFilesChange={selectPhoto}
                    helpText={text.photoHint}
                  />
                </div>
                <div className="row g-3">
                  <div className="col-sm-6">
                    <Input
                      id="room-name"
                      label={text.name}
                      required
                      maxLength={120}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </div>
                  <div className="col-sm-6">
                    <Select
                      id="room-type"
                      label={text.type}
                      value={type}
                      onChange={(event) => setType(event.target.value as AdminRoom['type'])}
                    >
                      <option value="study">{text.study}</option>
                      <option value="meeting">{text.meeting}</option>
                    </Select>
                  </div>
                  <div className="col-sm-6">
                    <Input
                      id="room-location"
                      label={text.location}
                      required
                      maxLength={200}
                      value={location}
                      onChange={(event) => setLocation(event.target.value)}
                    />
                  </div>
                  <div className="col-sm-6">
                    <Input
                      id="room-capacity"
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
                </div>
                <fieldset>
                  <legend className="fs-6">{text.equipment}</legend>
                  <p className="small text-secondary">{text.requiredEquipment}</p>
                  <div className="equipment-options">
                    {options.map((item, index) => (
                      <div className="equipment-option" key={item}>
                        <Checkbox
                          id={`equipment-${index}`}
                          label={
                            item in equipmentLabels
                              ? text[equipmentLabels[item as keyof typeof equipmentLabels]]
                              : item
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
                      </div>
                    ))}
                  </div>
                  <div className="d-flex align-items-end gap-2 mt-3">
                    <Input
                      id="extra-equipment"
                      label={text.extraEquipment}
                      value={newEquipment}
                      maxLength={50}
                      onChange={(event) => setNewEquipment(event.target.value)}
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
                <div className="d-flex flex-wrap gap-2">
                  <Button type="submit" loading={busy} disabled={!valid}>
                    {text.save}
                  </Button>
                  <Button variant="outline-secondary" disabled={busy} onClick={onBack}>
                    {text.cancel}
                  </Button>
                </div>
              </fieldset>
            </form>
          </Card>
        </div>
        <div className="col-12 col-lg-4 d-grid align-content-start gap-3">
          {room && (
            <Card>
              <h2 className="h5">{text.availability}</h2>
              <span className={`badge text-bg-${room.active ? 'success' : 'secondary'}`}>
                {room.active ? text.active : text.disabled}
              </span>
              <p className="small text-secondary mt-2">{text.slotHint}</p>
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
              {availability.loading && <p role="status">{text.loadingAvailability}</p>}
              {availability.error && <p className="text-danger">{text.actionError}</p>}
              {availability.data && (
                <ul className="list-unstyled small my-3">
                  {availability.data.slots.length === 0 && <li>{text.noSessions}</li>}
                  {availability.data.slots.map((slot) => (
                    <li key={slot.startsAt} className="d-flex justify-content-between gap-2 py-1">
                      <bdi>
                        {slot.localStart.slice(11, 16)} – {slot.localEnd.slice(11, 16)}
                      </bdi>
                      <span>
                        {text.placesLeft.replace('{count}', String(slot.remainingPlaces))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Button
                variant="soft"
                className="w-100"
                disabled={busy}
                onClick={onAvailability}
              >
                {room.active ? text.disableRoom : text.enableRoom}
              </Button>
            </Card>
          )}
          <Card>
            <h2 className="h5">{text.files}</h2>
            <Button
              className="w-100"
              variant="outline-secondary"
              disabled={!room || busy}
              onClick={onFiles}
            >
              {text.manageFiles}
            </Button>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}
