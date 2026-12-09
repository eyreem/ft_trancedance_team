import { useState } from 'react';
import { exportRooms, importRooms as saveImportedRooms, type RoomInput } from '../../../api/admin/rooms';
import { importExportText } from '../../../i18n/admin/importExport';
import type { Language } from '../../../i18n/languages';
import { downloadCsv, downloadFile, errorMessage, roomCsvColumns, validateRoomsCsv, type CheckedRoom } from '../adminHelpers';

export function useImportExport(language: Language) {
  const text = importExportText[language];
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<CheckedRoom[]>([]);
  const [error, setError] = useState<'' | 'csvLimit' | 'invalidFile' | 'invalidCsv' | 'duplicateRoom'>('');
  const [success, setSuccess] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const valid = rows.length > 0 && rows.every((row) => row.issues.length === 0);

  // Validation is local: POST /rooms/import saves data, so it is not a validate-only API.
  async function validate() {
    if (!file || reading) return;
    setError('');
    setSuccess(false);
    setRows([]);

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('invalidFile');
      return;
    }

    if (file.size > 1024 * 1024) {
      setError('csvLimit');
      return;
    }

    setReading(true);
    try {
      setRows(validateRoomsCsv(await file.text()));
    } catch (caught) {
      const key = errorMessage(caught, '');
      setError(key === 'csvLimit' || key === 'invalidFile' ? key : 'invalidCsv');
    } finally {
      setReading(false);
    }
  }

  async function importRooms() {
    if (busy || !valid) return;
    const values: RoomInput[] = [];
    for (const row of rows) {
      if (row.value) values.push(row.value);
    }
    setBusy(true);
    setActionError('');
    try {
      await saveImportedRooms(values);
      setImportedCount(values.length);
      setSuccess(true);
      setRows([]);
    } catch (error) {
      setActionError(errorMessage(error, text.actionError));
    } finally {
      setBusy(false);
    }
  }

  async function exportData(format: 'csv' | 'json') {
    if (busy) return;
    setBusy(true);
    setActionError('');
    try {
      const content = await exportRooms(format);
      downloadFile(`bookit-rooms.${format}`, content, format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json');
    } catch (error) {
      setActionError(errorMessage(error, text.actionError));
    } finally {
      setBusy(false);
    }
  }

  function exportErrors() {
    downloadCsv(
      'bookit-import-errors.csv',
      ['row', 'name', 'errors'],
      rows.filter((row) => row.issues.length > 0).map((row) => [row.row, row.name, row.issues.map((issue) => text[issue]).join('; ')]),
    );
  }

  function selectFile(value: File | undefined) {
    setFile(value ?? null);
    setRows([]);
    setError('');
    setSuccess(false);
  }

  function resetImport() {
    setSuccess(false);
    setFile(null);
    setError('');
  }

  function downloadTemplate() {
    downloadCsv('bookit-room-template.csv', roomCsvColumns, [
      ['', 'New study room', 'study', 4, 'Building A', 'true', '["wifi","power"]', '[8,9,10,11,12,13,14,15,16,17,18,19]'],
    ]);
  }

  return {
    selectFile,
    resetImport,
    downloadTemplate,
    text,
    file,
    rows,
    error,
    success,
    importedCount,
    reading,
    busy,
    actionError,
    valid,
    validate,
    importRooms,
    exportData,
    exportErrors,
  };
}
