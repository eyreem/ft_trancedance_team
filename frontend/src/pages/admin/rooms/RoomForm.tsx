import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button, Card, Input, ProgressBar, Select, StatusBadge } from '../../../components';
import { createRoom, removeRoomMedia, roomPath, updateRoom, uploadRoomMedia, type AdminRoom, type RoomInput } from '../../../api/admin/rooms';
import { apiUrl } from '../../../api/http';
import { deleteRoomText } from '../../../i18n/admin/deleteRoom';
import { roomFormText } from '../../../i18n/admin/roomForm';
import type { Language } from '../../../i18n/languages';
import { errorCode } from '../adminHelpers';
import ContentPage, { type PageProps } from '../ContentPage';
import FileInput from '../ui/FileInput';
import { useAdminData } from '../useAdminData';
import DeleteRoomDialog from './DeleteRoomDialog';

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

  const [photo, setPhoto] = useState<File>();
  const [photoPreview, setPhotoPreview] = useState('');
  const [pdf, setPdf] = useState<File>();
  const [pdfPreview, setPdfPreview] = useState('');
  const [savedMedia, setSavedMedia] = useState({ imageUrl: room?.imageUrl, pdfUrl: room?.pdfUrl, pdfName: room?.pdfName });
  const [fileInputKeys, setFileInputKeys] = useState({ image: 0, pdf: 0 }); // a new key empties a FileInput
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [savedRoomId, setSavedRoomId] = useState(room?.id); // set after the room is created, so a second Save updates it
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [showMissingFields, setShowMissingFields] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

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

  const photoUrl = photoPreview || (savedMedia.imageUrl ? apiUrl(savedMedia.imageUrl) : '');
  const pdfUrl = pdfPreview || (savedMedia.pdfUrl ? apiUrl(savedMedia.pdfUrl) : '');

  const capacityNumber = Number(capacity);
  const isCapacityValid = Number.isSafeInteger(capacityNumber) && capacityNumber > 0 && capacityNumber <= 1000;
  const missingFields = [
    { id: 'room-name', label: text.name, isFilled: Boolean(name.trim()) },
    { id: 'room-location', label: text.location, isFilled: Boolean(location.trim()) },
    { id: 'room-capacity', label: `${text.capacity} (1–1000)`, isFilled: isCapacityValid },
  ].filter((field) => !field.isFilled);
  const isFieldMissing = (id: string) => showMissingFields && missingFields.some((field) => field.id === id);

  function selectPhoto(file: File | undefined) {
    setPhoto(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : '');
  }

  function selectPdf(file: File | undefined) {
    setPdf(file);
    setPdfPreview(file ? URL.createObjectURL(file) : '');
  }

  async function removeMedia(kind: 'image' | 'pdf') {
    setIsBusy(true);
    setActionError('');
    try {
      const hasSelection = kind === 'image' ? Boolean(photo) : Boolean(pdf);
      const isSaved = kind === 'image' ? savedMedia.imageUrl : savedMedia.pdfUrl;
      if (!hasSelection && savedRoomId && isSaved) await removeRoomMedia(savedRoomId, kind);
      if (kind === 'image') {
        selectPhoto(undefined);
        if (!hasSelection) setSavedMedia({ ...savedMedia, imageUrl: null });
      } else {
        selectPdf(undefined);
        if (!hasSelection) setSavedMedia({ ...savedMedia, pdfUrl: null, pdfName: null });
      }
      setFileInputKeys({ ...fileInputKeys, [kind]: fileInputKeys[kind] + 1 });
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

  async function save() {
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
      if (photo) {
        setIsUploading(true);
        setUploadProgress(0);
        await uploadRoomMedia(savedRoom.id, 'image', photo, setUploadProgress);
        setSavedMedia((current) => ({ ...current, imageUrl: `/rooms/${savedRoom.id}/media/image` }));
        setPhoto(undefined);
      }
      if (pdf) {
        setIsUploading(true);
        setUploadProgress(0);
        await uploadRoomMedia(savedRoom.id, 'pdf', pdf, setUploadProgress);
        setPdf(undefined);
      }
      goBack();
    } catch (error) {
      setActionError(isRoomSaved ? text.photoUploadError : errorCode(error, text.actionError));
    } finally {
      setIsBusy(false);
      setIsUploading(false);
    }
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
        {room && (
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
        )}
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <fieldset disabled={isBusy} className="admin-form d-grid gap-4">
            <div className="row row-cols-1 row-cols-lg-2 g-3">
              <section className="col">
                <div className="border rounded p-3 h-100">
                  <FileInput
                    key={fileInputKeys.image}
                    id="room-photo"
                    label={text.photo}
                    accept=".png,.jpg,.jpeg"
                    maxSizeMB={10}
                    disabled={isBusy}
                    onFileChange={selectPhoto}
                    helpText={text.photoHint}
                    errorMessages={{ type: text.photoType, size: text.fileTooLarge }}
                  />
                  {photoUrl && (
                    <div className="d-flex flex-wrap gap-2 mt-3">
                      <a className="btn btn-outline-secondary" href={photoUrl} target="_blank" rel="noopener noreferrer">
                        {text.preview}
                      </a>
                      <Button variant="outline-danger" onClick={() => removeMedia('image')}>
                        {text.deletePhoto}
                      </Button>
                    </div>
                  )}
                </div>
              </section>
              <section className="col">
                <div className="border rounded p-3 h-100">
                  <FileInput
                    key={fileInputKeys.pdf}
                    id="room-pdf"
                    label={text.instructions}
                    accept=".pdf"
                    maxSizeMB={10}
                    disabled={isBusy}
                    onFileChange={selectPdf}
                    helpText={text.pdfHint}
                    errorMessages={{ type: text.pdfType, size: text.fileTooLarge }}
                  />
                  {!pdf && savedMedia.pdfName && <p className="form-text text-break mb-0">{savedMedia.pdfName}</p>}
                  {pdfUrl && (
                    <div className="d-flex flex-wrap gap-2 mt-3">
                      <a className="btn btn-outline-secondary" href={pdfUrl} target="_blank" rel="noopener noreferrer">
                        {text.preview}
                      </a>
                      <Button variant="outline-danger" onClick={() => removeMedia('pdf')}>
                        {text.deletePdf}
                      </Button>
                    </div>
                  )}
                </div>
              </section>
            </div>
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
            </fieldset>
            {showMissingFields && missingFields.length > 0 && (
              <p className="bookit-field-error" role="alert">
                {text.missingFields} {missingFields.map((field) => field.label).join(language === 'ar' ? '، ' : ', ')}
              </p>
            )}
            {isUploading && <ProgressBar label={text.uploading} value={uploadProgress} />}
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
