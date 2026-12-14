import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Alert, Button, Card, Input, ProgressBar, Select, StatusBadge } from '../../../components';
import { createRoom, removeRoomMedia, roomPath, updateRoom, uploadRoomMedia, type AdminRoom, type RoomInput } from '../../../api/admin/rooms';
import { apiUrl } from '../../../api/http';
import { deleteRoomText } from '../../../language/translations/admin/deleteRoom';
import { roomFormText } from '../../../language/translations/admin/roomForm';
import type { Language } from '../../../language/languages';
import { errorCode } from '../adminHelpers';
import ContentPage, { type PageProps } from '../components/ContentPage';
import FileInput from '../components/FileInput';
import { useAdminData } from '../useAdminData';
import DeleteRoomDialog from './DeleteRoomDialog';

type MediaKind = 'image' | 'pdf';

export default function RoomForm({ language }: PageProps) {
  const { roomId } = useParams();
  const roomRequest = useAdminData<AdminRoom>(roomId ? roomPath(roomId) : '');
  const room = roomRequest.data;

  if (roomId && !room) {
    return (
      <ContentPage
        language={language}
        back
        activePage="rooms"
        title={roomFormText[language].editRoom}
        loading={roomRequest.isFirstLoad}
        error={roomRequest.error || '404'}
        onRetry={roomRequest.reload}
      />
    );
  }
  return <RoomFormContent key={roomId ?? 'new'} room={room} language={language} />;
}

function RoomFormContent({ language, room }: { language: Language; room?: AdminRoom }) {
  const text = roomFormText[language];
  const navigate = useNavigate();
  const goBack = () => navigate('/admin/rooms');

  const [name, setName] = useState(room?.name ?? '');
  const [location, setLocation] = useState(room?.location ?? '');
  const [capacity, setCapacity] = useState(String(room?.capacity ?? 4));
  const [type, setType] = useState<AdminRoom['type']>(room?.type ?? 'study');
  const [availableHours, setAvailableHours] = useState<number[]>(room?.availableHours ?? Array.from({ length: 24 }, (_, hour) => hour));

  const [selected, setSelected] = useState<{ image?: File; pdf?: File }>({});
  const [previews, setPreviews] = useState({ image: '', pdf: '' });
  const [savedMedia, setSavedMedia] = useState({ image: room?.imageUrl, pdf: room?.pdfUrl, pdfName: room?.pdfName });
  const [fileInputKeys, setFileInputKeys] = useState({ image: 0, pdf: 0 });
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const [savedRoomId, setSavedRoomId] = useState(room?.id);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [showMissingFields, setShowMissingFields] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  useEffect(() => () => URL.revokeObjectURL(previews.image), [previews.image]);
  useEffect(() => () => URL.revokeObjectURL(previews.pdf), [previews.pdf]);

  const capacityNumber = Number(capacity);
  const isCapacityValid = Number.isSafeInteger(capacityNumber) && capacityNumber > 0 && capacityNumber <= 1000;
  const missingFields = [
    { id: 'room-name', label: text.name, isFilled: Boolean(name.trim()) },
    { id: 'room-location', label: text.location, isFilled: Boolean(location.trim()) },
    { id: 'room-capacity', label: `${text.capacity} (1–1000)`, isFilled: isCapacityValid },
  ].filter((field) => !field.isFilled);
  const isFieldMissing = (id: string) => showMissingFields && missingFields.some((field) => field.id === id);
  const lacksStudyHours = type === 'study' && !availableHours.some(
    (hour) => [1, 2, 3].every((offset) => availableHours.includes(hour + offset)),
  );

  function selectFile(kind: MediaKind, file: File | undefined) {
    setSelected((current) => ({ ...current, [kind]: file }));
    setPreviews((current) => ({ ...current, [kind]: file ? URL.createObjectURL(file) : '' }));
  }

  async function removeMedia(kind: MediaKind) {
    setIsBusy(true);
    setActionError('');
    try {
      if (!selected[kind] && savedRoomId) {
        await removeRoomMedia(savedRoomId, kind);
        setSavedMedia((current) => ({ ...current, [kind]: null }));
      }
      selectFile(kind, undefined);
      setFileInputKeys((current) => ({ ...current, [kind]: current[kind] + 1 }));
    } catch (error) {
      setActionError(errorCode(error, text.actionError));
    } finally {
      setIsBusy(false);
    }
  }

  function toggleHour(hour: number) {
    if (availableHours.includes(hour)) {
      setAvailableHours(availableHours.filter((value) => value !== hour));
    } else {
      setAvailableHours([...availableHours, hour].sort((first, second) => first - second));
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (isBusy) return;
    if (missingFields.length > 0) {
      setShowMissingFields(true);
      document.getElementById(missingFields[0].id)?.focus();
      return;
    }
    const values: RoomInput = {
      name: name.trim(),
      location: location.trim(),
      capacity: capacityNumber,
      type,
      active: room?.active ?? true,
      availableHours,
    };
    setIsBusy(true);
    setActionError('');
    let isRoomSaved = false;
    try {
      const savedRoom = savedRoomId ? await updateRoom(savedRoomId, values) : await createRoom(values);
      setSavedRoomId(savedRoom.id);
      isRoomSaved = true;
      for (const kind of ['image', 'pdf'] as const) {
        const file = selected[kind];
        if (!file) continue;
        setUploadProgress(0);
        await uploadRoomMedia(savedRoom.id, kind, file, setUploadProgress);
        setSavedMedia((current) => ({ ...current, [kind]: `/rooms/${savedRoom.id}/media/${kind}` }));
        setSelected((current) => ({ ...current, [kind]: undefined }));
      }
      goBack();
    } catch (error) {
      setActionError(isRoomSaved ? text.photoUploadError : errorCode(error, text.actionError));
    } finally {
      setIsBusy(false);
      setUploadProgress(null);
    }
  }

  function showRoomActions(room: AdminRoom) {
    return (
      <section className="border-bottom mb-4 pb-4">
        <h3 className="h6">{text.roomActions}</h3>
        <div className="d-flex flex-wrap gap-2">
          <Button
            variant={room.active ? 'outline-danger' : 'outline-secondary'}
            disabled={isBusy}
            onClick={() => navigate(`/admin/rooms/${room.id}/disable`)}
          >
            {room.active ? text.disableRoom : text.enableRoom}
          </Button>
          <Button variant="outline-danger" disabled={isBusy} onClick={() => setIsDeleteDialogOpen(true)}>
            <i className="bi bi-trash3" aria-hidden="true" />
            {deleteRoomText[language].deleteRoom}
          </Button>
        </div>
      </section>
    );
  }

  function showMediaBox(kind: MediaKind) {
    const isPhoto = kind === 'image';
    const savedUrl = savedMedia[kind];
    const url = previews[kind] || (savedUrl ? apiUrl(savedUrl) : '');
    return (
      <section className="col">
        <div className="border rounded p-3 h-100">
          <FileInput
            key={fileInputKeys[kind]}
            id={isPhoto ? 'room-photo' : 'room-pdf'}
            label={isPhoto ? text.photo : text.instructions}
            accept={isPhoto ? '.png,.jpg,.jpeg' : '.pdf'}
            maxSizeMB={10}
            disabled={isBusy}
            onFileChange={(file) => selectFile(kind, file)}
            helpText={isPhoto ? text.photoHint : text.pdfHint}
            errorMessages={{ type: isPhoto ? text.photoType : text.pdfType, size: text.fileTooLarge }}
          />
          {!isPhoto && !selected.pdf && savedMedia.pdf && savedMedia.pdfName && (
            <p className="form-text text-break mb-0">{savedMedia.pdfName}</p>
          )}
          {url && (
            <div className="d-flex flex-wrap gap-2 mt-3">
              <a className="btn btn-outline-secondary" href={url} target="_blank" rel="noopener noreferrer">
                {text.preview}
              </a>
              <Button variant="outline-danger" onClick={() => removeMedia(kind)}>
                {isPhoto ? text.deletePhoto : text.deletePdf}
              </Button>
            </div>
          )}
        </div>
      </section>
    );
  }

  function showFields() {
    return (
      <div className="admin-fields">
        <Input
          id="room-name"
          invalid={isFieldMissing('room-name')}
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
          invalid={isFieldMissing('room-location')}
          label={text.location}
          required
          maxLength={200}
          value={location}
          onChange={(event) => setLocation(event.target.value)}
        />
        <Input
          id="room-capacity"
          invalid={isFieldMissing('room-capacity')}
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
    );
  }

  function showHours() {
    return (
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
                <bdi dir="ltr" className="small text-nowrap">
                  {String(hour).padStart(2, '0')}:00–{String((hour + 1) % 24).padStart(2, '0')}:00
                </bdi>
              </Button>
            </div>
          ))}
        </div>
        <p className="form-text mt-3 mb-0">{text.hoursHint}</p>
        <p className="form-text mb-0">{text.slotHint}</p>
        {lacksStudyHours && <Alert variant="warning" role="alert">{text.studyHoursWarning}</Alert>}
      </fieldset>
    );
  }

  return (
    <ContentPage
      language={language}
      back
      activePage="rooms"
      title={room ? `${text.editRoom}: ${room.name}` : text.addRoom}
      actionError={actionError}
    >
      <Card
        title={text.roomInformation}
        action={
          room && (
            <StatusBadge tone={room.active ? 'success' : 'secondary'}>
              {room.active ? text.active : text.disabled}
            </StatusBadge>
          )
        }
      >
        {room && showRoomActions(room)}
        <form
          noValidate
          onSubmit={save}
        >
          <fieldset disabled={isBusy} className="admin-form d-grid gap-4">
            <div className="row row-cols-1 row-cols-lg-2 g-3">
              {showMediaBox('image')}
              {showMediaBox('pdf')}
            </div>
            {showFields()}
            {showHours()}
            {showMissingFields && missingFields.length > 0 && (
              <p className="bookit-field-error" role="alert">
                {text.missingFields} {missingFields.map((field) => field.label).join(language === 'ar' ? '، ' : ', ')}
              </p>
            )}
            {uploadProgress !== null && <ProgressBar label={text.uploading} value={uploadProgress} />}
            <div className="admin-form-actions d-flex flex-wrap gap-3">
              <Button type="submit" loading={isBusy}>
                {text.save}
              </Button>
              <Button variant="outline-secondary" disabled={isBusy} onClick={goBack}>
                {text.cancel}
              </Button>
            </div>
          </fieldset>
        </form>
      </Card>
      {room && (
        <DeleteRoomDialog
          language={language}
          room={room}
          open={isDeleteDialogOpen}
          onClose={() => setIsDeleteDialogOpen(false)}
          onDeleted={goBack}
        />
      )}
    </ContentPage>
  );
}
