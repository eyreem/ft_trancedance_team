import { useState } from 'react';
import { Alert, Button, Card, FileUpload, Table } from '../../components';
import { adminText } from '../../i18n/admin';
import AdminLayout, { type PageProps } from './AdminLayout';
import {
  useAdminLanguage,
  validateRoomsCsv,
  type CheckedRoom,
  downloadCsv,
  downloadJson,
} from './adminHelpers';
import { previewRooms } from './adminData';
import type { AdminRoom, RoomInput } from './adminData';

type Props = PageProps & {
  rooms?: AdminRoom[];
  onImport?: (rooms: RoomInput[]) => void | Promise<void>;
  onViewRooms?: () => void;
};

export default function ImportExport(properties: Props = {}) {
  const {
    language: providedLanguage,
    onLanguageChange,
    rooms,
    onImport,
    onViewRooms,
    ...page
  } = properties;

  const { language, setLanguage } = useAdminLanguage(providedLanguage, onLanguageChange);
  const text = adminText[language];
  const source = rooms ?? previewRooms;
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<CheckedRoom[]>([]);
  const [error, setError] = useState<
    '' | 'csvLimit' | 'invalidFile' | 'invalidCsv' | 'duplicateRoom'
  >('');
  const [success, setSuccess] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const valid = rows.length > 0 && rows.every((row) => row.issues.length === 0);
  const headers = ['name', 'capacity', 'type', 'location'];

  async function validate() {
    if (!file || reading) {
      return;
    }
    setReading(true);
    setError('');
    setSuccess(false);
    setRows([]);
    try {
      if (!file.name.toLowerCase().endsWith('.csv')) {
        throw new Error('invalidFile');
      }
      if (file.size > 1024 * 1024) {
        throw new Error('csvLimit');
      }
      setRows(validateRoomsCsv(await file.text(), source));
    } catch (caught) {
      const key = caught instanceof Error ? caught.message : '';
      if (key === 'csvLimit') {
        setError('csvLimit');
      } else if (key === 'invalidFile') {
        setError('invalidFile');
      } else {
        setError('invalidCsv');
      }
    } finally {
      setReading(false);
    }
  }

  async function importRooms() {
    if (busy || !onImport || !valid) {
      return;
    }
    const existingNames = new Set(source.map((room) => room.name.trim().toLowerCase()));
    if (rows.some((row) => existingNames.has(row.name.toLowerCase()))) {
      setError('duplicateRoom');
      return;
    }
    const values = rows.flatMap((row) => (row.value ? [row.value] : []));
    setBusy(true);
    setActionError('');
    try {
      await onImport(values);
      setImportedCount(values.length);
      setSuccess(true);
      setRows([]);
    } catch {
      setActionError(text.actionError);
    } finally {
      setBusy(false);
    }
  }

  function exportErrors() {
    downloadCsv(
      'bookit-import-errors.csv',
      ['row', 'name', 'errors'],
      rows
        .filter((row) => row.issues.length > 0)
        .map((row) => [row.row, row.name, row.issues.map((issue) => text[issue]).join('; ')]),
    );
  }

  if (success) {
    return (
      <AdminLayout
        activePage="importExport"
        {...page}
        language={language}
        onLanguageChange={setLanguage}
        title={text.importComplete}
        preview={page.preview ?? rooms === undefined}
      >
        <div className="text-center">
          <Card>
            <span className="text-brand d-inline-flex my-3">
              <i className="bi bi-check-lg" style={{ fontSize: 25 }} aria-hidden="true" />
            </span>
            <p className="eyebrow">{text.importComplete}</p>
            <h2>
              {(importedCount === 1 ? text.importedOne : text.importedCount).replace(
                '{count}',
                new Intl.NumberFormat(language).format(importedCount),
              )}
            </h2>
            <p className="small text-secondary">{file?.name}</p>
            <div className="d-flex justify-content-center flex-wrap gap-2 mt-4">
              <Button disabled={!onViewRooms} onClick={onViewRooms}>
                {text.viewRooms}
              </Button>
              <Button
                variant="outline-secondary"
                onClick={() => {
                  setSuccess(false);
                  setFile(null);
                  setError('');
                }}
              >
                {text.importAnother}
              </Button>
            </div>
            <div className="d-flex justify-content-center gap-2 mt-4">
              <Button
                variant="outline-secondary"
                onClick={() =>
                  downloadCsv(
                    'bookit-rooms.csv',
                    headers,
                    source.map((room) => [room.name, room.capacity, room.type, room.location]),
                  )
                }
              >
                {text.exportCsv}
              </Button>
              <Button variant="outline-secondary" onClick={() => downloadJson('bookit-rooms.json', source)}>
                {text.exportJson}
              </Button>
            </div>
          </Card>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      activePage="importExport"
      {...page}
      language={language}
      onLanguageChange={setLanguage}
      title={text.importExport}
      description={text.importDescription}
      preview={page.preview ?? rooms === undefined}
      actionError={actionError}
    >
      <ol className="d-flex flex-wrap gap-4 list-unstyled mb-4" aria-label={text.importResult}>
        <li aria-current={!rows.length ? 'step' : undefined}>1 · {text.uploadCsvStep}</li>
        <li aria-current={rows.length ? 'step' : undefined}>2 · {text.validateStep}</li>
        <li>3 · {text.importResult}</li>
      </ol>
      <Card>
        <FileUpload
          id="import-file"
          label={text.uploadCsv}
          accept=".csv"
          maxSizeMB={1}
          disabled={reading || busy}
          helpText={text.csvHelp}
          errorMessages={{
            type: text.invalidFile,
            size: text.fileTooLarge.replace('{size}', new Intl.NumberFormat(language).format(1)),
          }}
          onFilesChange={(files) => {
            setFile(files[0] ?? null);
            setRows([]);
            setError('');
            setSuccess(false);
          }}
        />
        <div className="d-flex flex-wrap gap-2 mt-3">
          <Button disabled={!file || busy} loading={reading} onClick={validate}>
            {text.validate}
          </Button>
          <Button
            variant="outline-secondary"
            onClick={() =>
              downloadCsv('bookit-room-template.csv', headers, [
                ['New study room', 4, 'study', 'Building A'],
              ])
            }
          >
            {text.template}
          </Button>
        </div>
      </Card>
      <div className="mt-3">
        {error && <Alert variant="danger" role="alert">{text[error]}</Alert>}
        {success && <Alert variant="success" role="status">{text.importSuccess}</Alert>}
        {rows.length > 0 && (
          <Card>
            <Alert variant={valid ? 'success' : 'danger'} role="status">
              {valid ? text.importReady : text.importBlocked}
            </Alert>
            <Table
              caption={text.validation}
              rows={rows}
              getRowKey={(row) => row.row}
              columns={[
                {
                  key: 'row',
                  header: text.row,
                  render: (row) => row.row,
                },
                {
                  key: 'name',
                  header: text.name,
                  render: (row) => row.name,
                },
                {
                  key: 'capacity',
                  header: text.capacity,
                  render: (row) => row.capacity,
                },
                {
                  key: 'type',
                  header: text.type,
                  render: (row) => row.type,
                },
                {
                  key: 'location',
                  header: text.location,
                  render: (row) => row.location,
                },
                {
                  key: 'issues',
                  header: text.validation,
                  render: (row) =>
                    row.issues.length ? (
                      <ul className="mb-0">
                        {row.issues.map((issue) => (
                          <li key={issue}>{text[issue]}</li>
                        ))}
                      </ul>
                    ) : (
                      text.valid
                    ),
                },
              ]}
            />
            <div className="mt-3">
              <div className="d-flex flex-wrap gap-2">
                <Button disabled={!valid || !onImport} loading={busy} onClick={importRooms}>
                  {text.importRooms}
                </Button>
                {!valid && (
                  <Button variant="outline-secondary" onClick={exportErrors}>
                    {text.downloadErrors}
                  </Button>
                )}
              </div>
            </div>
          </Card>
        )}
      </div>
      <div className="mt-3">
        <Card>
          <h2 className="h5">{text.exportRooms}</h2>
          <div className="d-flex flex-wrap gap-2">
            <Button
              variant="outline-secondary"
              disabled={source.length === 0}
              onClick={() =>
                downloadCsv(
                  'bookit-rooms.csv',
                  headers,
                  source.map((room) => [room.name, room.capacity, room.type, room.location]),
                )
              }
            >
              {text.exportCsv}
            </Button>
            <Button
              variant="outline-secondary"
              disabled={source.length === 0}
              onClick={() => downloadJson('bookit-rooms.json', source)}
            >
              {text.exportJson}
            </Button>
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
}
