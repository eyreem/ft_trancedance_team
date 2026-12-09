import { useContext, useState } from 'react';
import { useParams } from 'react-router';
import { roomPath, roomsPath, type AdminRoom } from '../../../api/admin/rooms';
import { roomsText } from '../../../i18n/admin/rooms';
import type { Language } from '../../../i18n/languages';
import { locales } from '../../../i18n/languages';
import { canOpenManagementPage } from '../../../permissions';
import { SessionContext } from '../../../Session';
import { downloadCsv, downloadJson, roomCsvColumns } from '../adminHelpers';
import { useAdminData } from '../useAdminData';

export function useRooms(language: Language) {
  const text = roomsText[language];
  const role = useContext(SessionContext)!.user!.role;
  const canTransfer = canOpenManagementPage(role, '/admin/importExport');
  const number = new Intl.NumberFormat(locales[language]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const searchText = query.trim().toLocaleLowerCase(language);
  const api = useAdminData<AdminRoom[]>(roomsPath);
  const roomList = api.data ?? [];

  const rows = roomList.filter((room) => {
    const roomText = `${room.name} ${room.location}`.toLocaleLowerCase(language);
    const matchesSearch = roomText.includes(searchText);
    const matchesType = type === '' || room.type === type;
    const matchesStatus = status === '' || room.active === (status === 'active');

    return matchesSearch && matchesType && matchesStatus;
  });

  const hasFilters = Boolean(query || status || type);

  function clearFilters() {
    setQuery('');
    setStatus('');
    setType('');
  }

  const exportCsv = () =>
    downloadCsv(
      'bookit-rooms.csv',
      roomCsvColumns,
      rows.map((room) => [
        room.id,
        room.name,
        room.type,
        room.capacity,
        room.location,
        room.active,
        JSON.stringify(room.equipment),
        JSON.stringify(room.availableHours),
      ]),
    );

  const exportJson = () =>
    downloadJson(
      'bookit-rooms.json',
      rows.map((room) => ({
        id: room.id,
        name: room.name,
        type: room.type,
        capacity: room.capacity,
        location: room.location,
        active: room.active,
        equipment: room.equipment,
        availableHours: room.availableHours,
      })),
    );

  return {
    exportCsv,
    exportJson,
    text,
    canTransfer,
    number,
    query,
    setQuery,
    status,
    setStatus,
    type,
    setType,
    api,
    rows,
    hasFilters,
    clearFilters,
  };
}

export function useRoomRecord() {
  const { roomId } = useParams();
  const api = useAdminData<AdminRoom>(roomId ? roomPath(roomId) : '');
  return { roomId, api, record: api.data };
}
