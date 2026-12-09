import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button, Checkbox, Input, Select, ProgressBar } from '../../components';
import { apiUrl } from '../../api/http';
import studyImage from '../../assets/rooms/study-room.jpg';
import meetingImage from '../../assets/rooms/meeting-room.jpg';
import { deleteRoomText } from '../../i18n/admin/deleteRoom';
import { roomFormText } from '../../i18n/admin/roomForm';
import { apiRequest, useAdminData, uploadRoomMedia } from './adminApi';
import type { AdminRoom, RoomInput } from './adminData';
import AdminLayout, { type PageProps } from './AdminLayout';
import DeleteRoomDialog from './DeleteRoomDialog';
import Dropzone from './ui/Dropzone';
import Card from '../../components/Card';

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
  const [availableHours, setAvailableHours] = useState<number[]>(
    room?.availableHours ?? Array.from({ length: 24 }, (_, hour) => hour),
  );
  const [newEquipment, setNewEquipment] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [actionError, setActionError] = useState('');
  const [savedId, setSavedId] = useState(room?.id);
  const [photo, setPhoto] = useState<File>();
  const [photoPreview, setPhotoPreview] = useState('');
  const [pdf, setPdf] = useState<File>();
  const [pdfPreview, setPdfPreview] = useState('');
  const [media, setMedia] = useState({ imageUrl: room?.imageUrl, pdfUrl: room?.pdfUrl, pdfName: room?.pdfName });
  const [mediaKey, setMediaKey] = useState({ image: 0, pdf: 0 });
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);
  useEffect(() => {
    return () => {
      if (pdfPreview) URL.revokeObjectURL(pdfPreview);
    };
  }, [pdfPreview]);

  let image = type === 'study' ? studyImage : meetingImage;
  if (media.imageUrl) image = apiUrl(media.imageUrl);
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
  function selectPdf(file: File | undefined) {
    setPdf(file);
    setPdfPreview(file ? URL.createObjectURL(file) : '');
  }

  async function removeMedia(kind: 'image' | 'pdf') {
    setBusy(true);
    setActionError('');
    try {
      const exists = kind === 'image' ? media.imageUrl : media.pdfUrl;
      if (savedId && exists) await apiRequest(`rooms/${savedId}/media/${kind}`, { method: 'DELETE' });
      if (kind === 'image') {
        selectPhoto(undefined);
        setMedia({ ...media, imageUrl: null });
      } else {
        selectPdf(undefined);
        setMedia({ ...media, pdfUrl: null, pdfName: null });
      }
      setMediaKey((value) => ({ ...value, [kind]: value[kind] + 1 }));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  function toggleHour(hour: number) {
    if (availableHours.includes(hour)) {
      setAvailableHours(availableHours.filter((value) => value !== hour));
    } else {
      setAvailableHours([...availableHours, hour].sort((a, b) => a - b));
    }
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
      availableHours,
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
        setUploading(true);
        setProgress(0);
        await uploadRoomMedia(saved.id, 'image', photo, setProgress);
        setMedia((current) => ({ ...current, imageUrl: `/rooms/${saved.id}/media/image` }));
        setPhoto(undefined);
      }

      if (pdf) {
        setUploading(true);
        setProgress(0);
        await uploadRoomMedia(saved.id, 'pdf', pdf, setProgress);
        setPdf(undefined);
      }
      onBack();
    } catch (error) {
      let message = text.actionError;
      if (error instanceof Error) message = error.message;
      if (roomSaved) message = text.photoUploadError;
      setActionError(message);
    } finally {
      setBusy(false);
      setUploading(false);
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
      <Card
        title={text.roomInformation}
        action={room && (
          <span className={`badge bookit-status text-bg-${room.active ? 'success' : 'secondary'}`}>
            {room.active ? text.active : text.disabled}
          </span>
        )}
      >
        {room && (
          <section className="border-bottom mb-4 pb-4">
            <h3 className="h6">{text.roomActions}</h3>
            <div className="d-flex flex-wrap gap-2">
              <Button
                variant={room.active ? 'outline-danger' : 'outline-secondary'}
                disabled={busy}
                onClick={() => navigate(`/admin/rooms/${room.id}/disable`)}
              >
                {room.active ? text.disableRoom : text.enableRoom}
              </Button>
              <Button variant="outline-danger" disabled={busy} onClick={() => setDeleting(true)}>
                <i className="bi bi-trash3" aria-hidden="true" />
                {deleteRoomText[language].deleteRoom}
              </Button>
            </div>
          </section>
        )}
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
                key={mediaKey.image}
                id="room-photo"
                label={text.photo}
                accept=".png,.jpg,.jpeg"
                maxSizeMB={10}
                disabled={busy}
                onFileChange={selectPhoto}
                helpText={text.photoHint}
                errorMessages={{
                  type: text.photoType,
                  size: text.fileTooLarge,
                }}
              />
              {(photo || media.imageUrl) && (
                <Button variant="outline-danger" onClick={() => removeMedia('image')}>{text.deletePhoto}</Button>
              )}
            </div>
            <section className="border rounded p-3">
              <Dropzone
                key={mediaKey.pdf}
                id="room-pdf"
                label={text.instructions}
                accept=".pdf"
                maxSizeMB={10}
                disabled={busy}
                onFileChange={selectPdf}
                helpText={text.pdfHint}
                errorMessages={{ type: text.pdfType, size: text.fileTooLarge }}
              />
              {(pdfPreview || media.pdfUrl) && (
                <div className="d-flex flex-wrap align-items-center gap-2 mt-2">
                  <a className="btn btn-outline-secondary" href={pdfPreview || apiUrl(media.pdfUrl!)} target="_blank" rel="noopener noreferrer">
                    {text.preview}: <bdi>{pdf?.name || media.pdfName}</bdi>
                  </a>
                  <Button variant="outline-danger" onClick={() => removeMedia('pdf')}>{text.deletePdf}</Button>
                </div>
              )}
            </section>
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
            <fieldset className="border rounded p-3">
              <legend className="float-none w-auto px-2 fs-6 fw-semibold">{text.availableHours}</legend>
              <div className="row row-cols-2 row-cols-sm-3 row-cols-md-4 row-cols-xl-6 g-2">
                {Array.from({ length: 24 }, (_, hour) => (
                  <div className="col" key={hour}>
                    <Button
                      variant={availableHours.includes(hour) ? 'primary' : 'outline-secondary'}
                      className="w-100 px-1 rounded-2"
                      aria-pressed={availableHours.includes(hour)}
                      onClick={() => toggleHour(hour)}
                    >
                      <bdi dir="ltr" className="small text-nowrap">{String(hour).padStart(2, '0')}:00–{String((hour + 1) % 24).padStart(2, '0')}:00</bdi>
                    </Button>
                  </div>
                ))}
              </div>
              <p className="form-text mt-3 mb-0">{text.hoursHint}</p>
              <p className="form-text mb-0">{text.slotHint}</p>
            </fieldset>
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
              <p className="bookit-field-error" role="alert">
                {text.missingFields} {missing.map((field) => field.label).join(language === 'ar' ? '، ' : ', ')}
              </p>
            )}
            {uploading && <ProgressBar label={text.uploading} value={progress} />}
            <div className="admin-form-actions">
              <Button type="submit" loading={busy}>{text.save}</Button>
              <Button variant="outline-secondary" disabled={busy} onClick={onBack}>{text.cancel}</Button>
            </div>
          </fieldset>
        </form>
      </Card>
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
