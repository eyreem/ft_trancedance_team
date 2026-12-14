import { useState } from 'react';
import { Alert, Button, Card, ConfirmDialog, EmptyState, Input, Select, Table, TableCell, TableRow } from '../../components';
import { apiUrl, statusOf, webClientHeaders } from '../../api/http';
import { apiDemoText } from '../../language/translations/apiDemo';
import { apiErrorMessage } from '../../language/translations/apiErrors';
import { useLanguage } from '../../language/useLanguage';
import PublicLayout from './PublicLayout';

type PublicRoom = {
  id: string;
  name: string;
  type: 'study' | 'meeting';
  capacity: number;
  location: string;
  availableHours: number[];
};

type RoomForm = {
  id?: string;
  name: string;
  type: 'study' | 'meeting';
  capacity: string;
  location: string;
  availableHours: number[];
};

const emptyForm: RoomForm = { name: '', type: 'study', capacity: '4', location: '', availableHours: [] };

export default function ApiDemo() {
  const { language, setLanguage } = useLanguage();
  const text = apiDemoText[language];

  const [key, setKey] = useState('');
  const [rooms, setRooms] = useState<PublicRoom[]>();
  const [form, setForm] = useState<RoomForm>();
  const [roomToDisable, setRoomToDisable] = useState<PublicRoom>();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const [requests, setRequests] = useState<string[]>([]);

  async function send<T>(method: string, path: string, body?: object): Promise<T | undefined> {
    setIsBusy(true);
    setError('');
    try {
      const response = await fetch(apiUrl(`api/public/${path}`), {
        method,
        credentials: 'omit', // no login cookie: the API key is the only identity
        cache: 'no-store',
        headers: { ...webClientHeaders, Authorization: `Bearer ${key.trim()}`, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
      });
      const status = statusOf(response);
      setRequests((previous) => [`${method} /api/public/${path} → ${status}`, ...previous].slice(0, 5));
      const data = await response.json();
      if (status < 400) return data;
      const details = data.details?.map((item: { message: string }) => item.message).join(' · ');
      setError(status === 403 ? text.noScope : details || apiErrorMessage(data.code, language) || text.failed);
    } catch {
      setError(text.failed);
    } finally {
      setIsBusy(false);
    }
  }

  async function loadRooms() {
    const data = await send<{ rooms: PublicRoom[] }>('GET', 'rooms');
    setRooms(data?.rooms);
  }

  async function openRoom(id: string) {
    const room = await send<PublicRoom>('GET', `rooms/${id}`);
    if (room) setForm({ ...room, capacity: String(room.capacity) });
  }

  async function saveRoom() {
    if (!form) return;
    const room = {
      name: form.name,
      type: form.type,
      capacity: Number(form.capacity),
      location: form.location,
    };
    const saved = form.id
      ? await send('PUT', `rooms/${form.id}`, { ...room, availableHours: form.availableHours, active: true })
      : await send('POST', 'rooms', room);
    if (!saved) return;
    setForm(undefined);
    await loadRooms();
  }

  async function disableRoom() {
    if (!roomToDisable) return;
    const disabled = await send('DELETE', `rooms/${roomToDisable.id}`);
    if (!disabled) return;
    setRoomToDisable(undefined);
    setForm(undefined);
    await loadRooms();
  }

  return (
    <PublicLayout language={language} onLanguageChange={setLanguage} activePage="apiDemo">
      <div className="site-container d-grid gap-4 py-5">
        <header>
          <h1>{text.title}</h1>
          <p className="text-body-secondary mb-0">{text.description}</p>
        </header>

        <Card>
          <form
            className="d-grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void loadRooms();
            }}
          >
            <Input
              id="demo-key"
              type="password"
              autoComplete="off"
              label={text.key}
              hint={text.keyHint}
              required
              value={key}
              onChange={(event) => {
                setKey(event.target.value);
                setRooms(undefined);
                setForm(undefined);
              }}
            />
            <div>
              <Button type="submit" loading={isBusy}>{text.connect}</Button>
            </div>
          </form>
        </Card>

        {error && !roomToDisable && <Alert variant="danger" role="alert">{error}</Alert>}

        {form && (
          <Card title={form.id ? form.name : text.add}>
            <form
              className="d-grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                void saveRoom();
              }}
            >
              <Input id="demo-name" label={text.name} required maxLength={120} value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })} />
              <Select id="demo-type" label={text.type} value={form.type}
                onChange={(event) => setForm({ ...form, type: event.target.value as RoomForm['type'] })}>
                <option value="study">{text.study}</option>
                <option value="meeting">{text.meeting}</option>
              </Select>
              <Input id="demo-capacity" label={text.capacity} type="number" required min={1} max={1000} value={form.capacity}
                onChange={(event) => setForm({ ...form, capacity: event.target.value })} />
              <Input id="demo-location" label={text.location} required maxLength={200} value={form.location}
                onChange={(event) => setForm({ ...form, location: event.target.value })} />
              <div className="d-flex flex-wrap gap-3">
                <Button type="submit" loading={isBusy}>{text.save}</Button>
                <Button variant="outline-secondary" disabled={isBusy} onClick={() => setForm(undefined)}>{text.cancel}</Button>
              </div>
            </form>
          </Card>
        )}

        {rooms && (
          <Card
            flush
            title={text.rooms}
            action={<Button disabled={isBusy} onClick={() => setForm(emptyForm)}>{text.add}</Button>}
          >
            {rooms.length === 0 ? (
              <EmptyState icon="door-closed" title={text.noRooms} />
            ) : (
              <Table caption={text.rooms} columns={[text.name, text.type, text.capacity, text.actions]}>
                {rooms.map((room) => (
                  <TableRow key={room.id}>
                    <TableCell label={text.name} kind="main">
                      <strong><bdi>{room.name}</bdi></strong> · <bdi>{room.location}</bdi>
                    </TableCell>
                    <TableCell label={text.type}>{text[room.type]}</TableCell>
                    <TableCell label={text.capacity}>{room.capacity}</TableCell>
                    <TableCell label={text.actions} kind="actions">
                      <div className="d-flex flex-wrap gap-2">
                        <Button variant="soft" disabled={isBusy} onClick={() => void openRoom(room.id)}>{text.open}</Button>
                        <Button variant="outline-danger" disabled={isBusy} onClick={() => { setError(''); setRoomToDisable(room); }}>
                          {text.disable}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </Table>
            )}
          </Card>
        )}

        {requests.length > 0 && (
          <Card title={text.requests}>
            <pre className="mb-0" dir="ltr">{requests.join('\n')}</pre>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={roomToDisable !== undefined}
        title={`${text.disable}: ${roomToDisable?.name ?? ''}`}
        onCancel={() => setRoomToDisable(undefined)}
        onConfirm={() => void disableRoom()}
        busy={isBusy}
        error={error}
        confirmLabel={text.disable}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>{text.disableHint}</p>
      </ConfirmDialog>
    </PublicLayout>
  );
}
