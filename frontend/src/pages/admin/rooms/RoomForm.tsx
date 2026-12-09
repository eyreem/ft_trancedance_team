import { Button, Card, Checkbox, Input, ProgressBar, Select, StatusBadge } from '../../../components';
import { type AdminRoom } from '../../../api/admin/rooms';
import { apiUrl } from '../../../api/http';
import { deleteRoomText } from '../../../i18n/admin/deleteRoom';
import { roomFormText } from '../../../i18n/admin/roomForm';
import AdminLayout, { type PageProps } from '../AdminLayout';
import Dropzone from '../ui/Dropzone';
import DeleteRoomDialog from './DeleteRoomDialog';
import { useRoomForm, type RoomFormProps } from './useRoomForm';
import { useRoomRecord } from './useRooms';

const equipmentIcons: Record<string, string> = {
  whiteboard: 'easel',
  wifi: 'wifi',
  power: 'plug',
  screen: 'display',
  projector: 'projector',
};

export default function RoomForm({ language }: PageProps) {
  const { roomId, api, record } = useRoomRecord();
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
  const form = useRoomForm(properties);
  const { text, language, room } = form;

  return (
    <AdminLayout
      language={language}
      back
      activePage="rooms"
      title={room ? `${text.editRoom}: ${room.name}` : text.addRoom}
      description={text.roomsDescription}
      actionError={form.actionError}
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
                disabled={form.busy}
                onClick={() => form.navigate(`/admin/rooms/${room.id}/disable`)}
              >
                {room.active ? text.disableRoom : text.enableRoom}
              </Button>
              <Button variant="outline-danger" disabled={form.busy} onClick={() => form.setDeleting(true)}>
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
            void form.save();
          }}
        >
          <fieldset disabled={form.busy} className="admin-form">
            <div className="admin-photo">
              <img src={form.image} alt={text.photo} />
              <Dropzone
                key={form.mediaKey.image}
                id="room-photo"
                label={text.photo}
                accept=".png,.jpg,.jpeg"
                maxSizeMB={10}
                disabled={form.busy}
                onFileChange={form.selectPhoto}
                helpText={text.photoHint}
                errorMessages={{
                  type: text.photoType,
                  size: text.fileTooLarge,
                }}
              />
              {(form.photo || form.media.imageUrl) && (
                <Button variant="outline-danger" onClick={() => form.removeMedia('image')}>
                  {text.deletePhoto}
                </Button>
              )}
            </div>
            <section className="border rounded p-3">
              <Dropzone
                key={form.mediaKey.pdf}
                id="room-pdf"
                label={text.instructions}
                accept=".pdf"
                maxSizeMB={10}
                disabled={form.busy}
                onFileChange={form.selectPdf}
                helpText={text.pdfHint}
                errorMessages={{ type: text.pdfType, size: text.fileTooLarge }}
              />
              {(form.pdfPreview || form.media.pdfUrl) && (
                <div className="d-flex flex-wrap align-items-center gap-2 mt-2">
                  <a
                    className="btn btn-outline-secondary"
                    href={form.pdfPreview || apiUrl(form.media.pdfUrl!)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {text.preview}: <bdi>{form.pdf?.name || form.media.pdfName}</bdi>
                  </a>
                  <Button variant="outline-danger" onClick={() => form.removeMedia('pdf')}>
                    {text.deletePdf}
                  </Button>
                </div>
              )}
            </section>
            <div className="admin-fields">
              <Input
                id="room-name"
                invalid={form.isMissing('room-name')}
                label={text.name}
                required
                maxLength={120}
                value={form.name}
                onChange={(event) => form.setName(event.target.value)}
              />
              <Select
                id="room-type"
                label={text.type}
                value={form.type}
                onChange={(event) => form.setType(event.target.value as AdminRoom['type'])}
              >
                <option value="study">{text.study}</option>
                <option value="meeting">{text.meeting}</option>
              </Select>
              <Input
                id="room-location"
                invalid={form.isMissing('room-location')}
                label={text.location}
                required
                maxLength={200}
                value={form.location}
                onChange={(event) => form.setLocation(event.target.value)}
              />
              <Input
                id="room-capacity"
                invalid={form.isMissing('room-capacity')}
                label={text.capacity}
                type="number"
                min={1}
                max={1000}
                step={1}
                required
                value={form.capacity}
                onChange={(event) => form.setCapacity(event.target.value)}
              />
            </div>
            <fieldset className="border rounded p-3">
              <legend className="float-none w-auto px-2 fs-6 fw-semibold">{text.availableHours}</legend>
              <div className="row row-cols-2 row-cols-sm-3 row-cols-md-4 row-cols-xl-6 g-2">
                {Array.from({ length: 24 }, (_, hour) => (
                  <div className="col" key={hour}>
                    <Button
                      variant={form.availableHours.includes(hour) ? 'primary' : 'outline-secondary'}
                      className="w-100 px-1 rounded-2"
                      aria-pressed={form.availableHours.includes(hour)}
                      onClick={() => form.toggleHour(hour)}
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
            <fieldset className="admin-equipment">
              <legend>{text.equipment}</legend>
              <div className="admin-chips">
                {form.options.map((item, index) => (
                  <Checkbox
                    key={item}
                    id={`equipment-${index}`}
                    label={
                      <>
                        <i className={`bi bi-${equipmentIcons[item] ?? 'plus-square'}`} aria-hidden="true" />
                        {form.equipmentLabels[item] || item}
                      </>
                    }
                    checked={form.equipment.includes(item)}
                    onChange={(event) => form.toggleEquipment(item, event.target.checked)}
                  />
                ))}
              </div>
              <div className="admin-add">
                <Input
                  id="extra-equipment"
                  label={text.extraEquipment}
                  value={form.newEquipment}
                  maxLength={50}
                  onChange={(event) => form.setNewEquipment(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' || !form.newEquipment.trim() || form.equipment.length >= 20) return;
                    event.preventDefault();
                    form.addEquipment();
                  }}
                />
                <Button
                  variant="outline-secondary"
                  disabled={!form.newEquipment.trim() || form.equipment.length >= 20}
                  onClick={form.addEquipment}
                >
                  {text.addEquipment}
                </Button>
              </div>
            </fieldset>
            {form.showMissing && form.missing.length > 0 && (
              <p className="bookit-field-error" role="alert">
                {text.missingFields} {form.missing.map((field) => field.label).join(language === 'ar' ? '، ' : ', ')}
              </p>
            )}
            {form.uploading && <ProgressBar label={text.uploading} value={form.progress} />}
            <div className="admin-form-actions">
              <Button type="submit" loading={form.busy}>
                {text.save}
              </Button>
              <Button variant="outline-secondary" disabled={form.busy} onClick={form.onBack}>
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
          open={form.deleting}
          onClose={() => form.setDeleting(false)}
          onDeleted={form.onBack}
        />
      )}
    </AdminLayout>
  );
}
