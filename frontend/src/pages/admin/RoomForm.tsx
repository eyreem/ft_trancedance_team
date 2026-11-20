import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  Input,
  Select,
  Textarea,
} from '../../components';
import { roomFormText } from '../../i18n/admin/roomForm';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import type { AdminRoom, RoomInput } from './adminData';

type RoomFormProps = PageProps & {
  room?: AdminRoom;
  onBack?: () => void;
  onSave?: (values: RoomInput) => void | Promise<void>;
  onFiles?: () => void;
  onAvailability?: () => void;
  onDelete?: (room: AdminRoom, reason: string) => void | Promise<void>;
};
const equipmentLabels = {
  Whiteboard: 'whiteboard',
  'Wi-Fi': 'wifi',
  'Power sockets': 'power',
  Screen: 'screen',
  Projector: 'projector',
} as const;

export default function RoomForm(properties: RoomFormProps = {})
{
  const {
    language: providedLanguage,
    onLanguageChange,
    room,
    onBack,
    onSave,
    onFiles,
    onAvailability,
    onDelete,
    ...page
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = roomFormText[language];
  const [name, setName] = useState(room?.name ?? '');
  const [location, setLocation] = useState(room?.location ?? '');
  const [capacity, setCapacity] = useState(String(room?.capacity ?? 4));
  const [type, setType] = useState<AdminRoom['type']>(room?.type ?? 'study');
  const [equipment, setEquipment] = useState<string[]>(room?.equipment ?? []);
  const [description, setDescription] = useState(room?.description ?? '');
  const [deleting, setDeleting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const valid =
    name.trim() &&
    location.trim() &&
    Number.isSafeInteger(Number(capacity)) &&
    Number(capacity) > 0;
  const options = [...new Set([...Object.keys(equipmentLabels), ...equipment])];

  async function save()
  {
    if (busy || !onSave || !valid) return;
    const values: RoomInput = {
      name: name.trim(),
      location: location.trim(),
      capacity: Number(capacity),
      type,
      equipment,
      description: description.trim(),
      active: room?.active ?? true,
      image: room?.image,
    };
    setBusy(true);
    setActionError('');
    try {
      // API M4: POST /rooms to create; PATCH /rooms/:id to edit.
      // Send name/type/capacity/location/active/equipment; description/image are not supported.
      await onSave(values);
      onBack?.();
    } catch {
      setActionError(text.actionError);
    } finally {
      setBusy(false);
    }
  }

  async function remove()
  {
    if (busy || !room || !onDelete || !reason.trim()) return;
    setBusy(true);
    setActionError('');
    try {
      // API M4: DELETE /rooms/:id only disables a room; agree this button's meaning first.
      await onDelete(room, reason.trim());
      setDeleting(false);
      onBack?.();
    } catch {
      setActionError(text.actionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      activePage="rooms"
      {...page}
      language={language}
      onLanguageChange={setLanguage}
      title={room ? `${text.editRoom}: ${room.name}` : text.addRoom}
      description={text.roomsDescription}
      actionError={actionError}
    >
      <div className="row g-3">
        <div className="col-12 col-lg-8">
          <Card>
            <h2 className="h5 mb-4">{text.roomInformation}</h2>
            <form
              onSubmit={(event) =>
              {
                event.preventDefault();
                void save();
              }}
            >
              <fieldset disabled={busy} className="d-grid gap-3">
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
                      step={1}
                      required
                      value={capacity}
                      onChange={(event) => setCapacity(event.target.value)}
                    />
                  </div>
                </div>
                <fieldset>
                  <legend className="fs-6">{text.equipment}</legend>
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
                </fieldset>
                <Textarea
                  id="room-description"
                  label={text.description}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
                <div className="d-flex flex-wrap gap-2">
                  <Button type="submit" loading={busy} disabled={!onSave || !valid}>
                    {text.save}
                  </Button>
                  <Button variant="outline-secondary" disabled={!onBack || busy} onClick={onBack}>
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
              <Button
                variant="soft"
                className="w-100"
                disabled={!onAvailability || busy}
                onClick={onAvailability}
              >
                {room.active ? text.disableRoom : text.enableRoom}
              </Button>
            </Card>
          )}
          <Card>
            <h2 className="h5">{text.files}</h2>
            {room?.image && <img className="room-preview" src={room.image} alt={room.name} />}
            <Button
              className="w-100"
              variant="outline-secondary"
              disabled={!room || !onFiles || busy}
              onClick={onFiles}
            >
              {text.manageFiles}
            </Button>
            {room && (
              <Button
                className="w-100 mt-3"
                variant="danger"
                disabled={!onDelete || busy}
                onClick={() =>
                {
                  setReason('');
                  setDeleting(true);
                }}
              >
                {text.deleteRoom}
              </Button>
            )}
          </Card>
        </div>
      </div>
      <ConfirmDialog
        open={deleting}
        title={text.deleteRoom}
        onCancel={() => setDeleting(false)}
        onConfirm={remove}
        busy={busy}
        confirmDisabled={!reason.trim()}
        confirmLabel={text.delete}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>{room?.name}</p>
        <Alert variant="warning">{text.deleteRoomHint}</Alert>
        <Textarea
          id="delete-room-reason"
          label={text.reason}
          value={reason}
          required
          onChange={(event) => setReason(event.target.value)}
        />
        {actionError && (
          <Alert variant="danger" role="alert">
            {actionError}
          </Alert>
        )}
      </ConfirmDialog>
    </AdminLayout>
  );
}
