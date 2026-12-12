import { apiUrl, statusOf, webClientHeaders } from '../http';
import type { ApiRoom } from '../student';
import { apiRequest } from './request';

export type AdminRoom = ApiRoom;

export type RoomInput = Pick<AdminRoom, 'name' | 'location' | 'capacity' | 'type' | 'active'> & {
  availableHours?: number[];
};

export const roomsPath = 'rooms';
export const roomPath = (id: string) => `rooms/${encodeURIComponent(id)}`;

export function createRoom(values: RoomInput) {
  return apiRequest<AdminRoom>(roomsPath, { method: 'POST', body: JSON.stringify(values) });
}

export function updateRoom(id: string, values: Partial<RoomInput>) {
  return apiRequest<AdminRoom>(roomPath(id), { method: 'PATCH', body: JSON.stringify(values) });
}

export const disableRoom = (id: string) => apiRequest(roomPath(id), { method: 'DELETE' });
export const enableRoom = (id: string) => updateRoom(id, { active: true });
export const deleteRoom = (id: string) => apiRequest(roomPath(id) + '/permanent', { method: 'DELETE' });
export const removeRoomMedia = (id: string, kind: 'image' | 'pdf') => apiRequest(roomPath(id) + '/media/' + kind, { method: 'DELETE' });

export function importRooms(values: RoomInput[]) {
  return apiRequest('rooms/import', { method: 'POST', body: JSON.stringify({ rooms: values }) });
}

export async function exportRooms(format: 'csv' | 'json') {
  const response = await fetch(apiUrl(`rooms/export?format=${format}`), { headers: webClientHeaders });
  if (statusOf(response) >= 400) throw new Error(String(statusOf(response)));
  return response.text();
}

export function uploadRoomMedia(roomId: string, kind: 'image' | 'pdf', file: File, onProgress: (value: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const upload = new XMLHttpRequest();
    upload.open('POST', apiUrl(roomPath(roomId) + `/media/${kind}`));
    upload.responseType = 'json';
    upload.setRequestHeader('X-BookIt-Client', webClientHeaders['X-BookIt-Client']);
    upload.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    upload.onload = () => {
      const status = Number(upload.getResponseHeader('X-BookIt-Status')) || upload.status;
      if (status >= 200 && status < 300) resolve();
      else reject(new Error(upload.response?.code || String(status)));
    };
    upload.onerror = () => reject(new Error('Failed to fetch'));
    const form = new FormData();
    form.append('file', file);
    upload.send(form);
  });
}
