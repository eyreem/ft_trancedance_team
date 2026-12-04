import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button } from '../../components';
import { importExportText } from '../../assets/importExport';
import { apiRequest, useAdminData, exportRooms } from './adminApi';
import type { AdminRoom, RoomInput } from './adminData';
import { validateRoomsCsv, type CheckedRoom, downloadCsv } from './adminHelpers';
import AdminLayout, { type PageProps } from './AdminLayout';
import Dropzone from './ui/Dropzone';
import Card from '../../components/Card';

export default function ImportExport({ language }: PageProps) {
  const text = importExportText[language];
  const api = useAdminData<AdminRoom[]>('rooms');
  const source = api.data ?? [];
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
  const headers = ['id', 'name', 'type', 'capacity', 'location', 'active', 'equipment', 'availableHours'];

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
      let key = '';
      if (caught instanceof Error) key = caught.message;
      if (key === 'csvLimit') setError('csvLimit');
      else if (key === 'invalidFile') setError('invalidFile');
      else {
        setError('invalidCsv');
      }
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
      await apiRequest('rooms/import', { method: 'POST', body: JSON.stringify({ rooms: values }) });
      api.reload();
      setImportedCount(values.length);
      setSuccess(true);
      setRows([]);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  async function exportData(format: 'csv' | 'json') {
    if (busy) return;
    setBusy(true);
    setActionError('');
    try {
      await exportRooms(format);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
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

  const steps = [
    { icon: 'cloud-arrow-up', label: text.uploadCsvStep },
    { icon: 'list-check', label: text.validateStep },
    { icon: 'check-lg', label: text.importResult },
  ];
  const currentStep = success ? 2 : rows.length > 0 ? 1 : 0;
  const progress = (
    <ol className="admin-steps" role="list">
      {steps.map((step, index) => {
        const finished = index < currentStep || success;
        return (
          <li
            key={step.label}
            className={finished ? 'is-done' : index === currentStep ? 'is-current' : undefined}
            aria-current={index === currentStep ? 'step' : undefined}
          >
            <span className="bookit-tile">
              <i className={finished ? 'bi bi-check-lg' : `bi bi-${step.icon}`} aria-hidden="true" />
            </span>
            <span>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );

  if (success) {
    let successMessage = text.importedCount;
    if (importedCount === 1) successMessage = text.importedOne;
    successMessage = successMessage.replace(
      '{count}',
      new Intl.NumberFormat(language).format(importedCount),
    );

    return (
      <AdminLayout language={language} activePage="importExport" title={text.importComplete} actionError={actionError}>
        {progress}
        <Card>
          <div className="bookit-empty">
            <span className="bookit-tile is-success"><i className="bi bi-check-lg" aria-hidden="true" /></span>
            <h2>{successMessage}</h2>
            <p className="bookit-empty-text"><bdi>{file?.name}</bdi></p>
            <div className="admin-form-actions is-centered">
              <Link className="btn btn-primary" to="/admin/rooms">{text.viewRooms}</Link>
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
          </div>
          <div className="admin-card-footer is-centered">
            <Button variant="outline-secondary" disabled={busy} onClick={() => exportData('csv')}>
              <i className="bi bi-download" aria-hidden="true" />
              {text.exportCsv}
            </Button>
            <Button variant="outline-secondary" disabled={busy} onClick={() => exportData('json')}>
              <i className="bi bi-download" aria-hidden="true" />
              {text.exportJson}
            </Button>
          </div>
        </Card>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      language={language}
      activePage="importExport"
      title={text.importExport}
      description={text.importDescription}
      loading={api.loading && !api.data}
      error={api.error}
      onRetry={api.reload}
      actionError={actionError}
    >
      {progress}
      <Card>
        <div className="admin-form">
          <Dropzone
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
            onFileChange={(file) => {
              setFile(file ?? null);
              setRows([]);
              setError('');
              setSuccess(false);
            }}
          />
          <div className="admin-form-actions">
            <Button disabled={!file || busy} loading={reading} onClick={validate}>
              {text.validate}
            </Button>
            <Button
              variant="outline-secondary"
              onClick={() =>
                downloadCsv('bookit-room-template.csv', headers, [
                  ['', 'New study room', 'study', 4, 'Building A', 'true', '["wifi","power"]', '[8,9,10,11,12,13,14,15,16,17,18,19]'],
                ])
              }
            >
              <i className="bi bi-filetype-csv" aria-hidden="true" />
              {text.template}
            </Button>
          </div>
          {error && <Alert variant="danger" role="alert">{text[error]}</Alert>}
        </div>
      </Card>
      {rows.length > 0 && (
        <Card flush title={text.validation}>
          <div className="admin-card-note">
            <Alert variant={valid ? 'success' : 'danger'} role={valid ? 'status' : 'alert'}>
              {valid ? text.importReady : text.importBlocked}
            </Alert>
          </div>
          <div className="bookit-table-wrap">
            <table className="bookit-table" role="table">
              <caption className="visually-hidden">{text.validation}</caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col" className="is-number">{text.row}</th>
                  <th role="columnheader" scope="col">{text.name}</th>
                  <th role="columnheader" scope="col" className="is-number">{text.capacity}</th>
                  <th role="columnheader" scope="col">{text.type}</th>
                  <th role="columnheader" scope="col">{text.location}</th>
                  <th role="columnheader" scope="col">{text.validation}</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {rows.map((row) => (
                  <tr key={row.row} role="row">
                    <td role="cell" className="is-number" data-label={text.row}>{row.row}</td>
                    <td role="cell" data-label={text.name}><strong><bdi>{row.name || '—'}</bdi></strong></td>
                    <td role="cell" className="is-number" data-label={text.capacity}>{row.capacity || '—'}</td>
                    <td role="cell" data-label={text.type}>{row.type || '—'}</td>
                    <td role="cell" data-label={text.location}><bdi>{row.location || '—'}</bdi></td>
                    <td role="cell" data-label={text.validation}>
                      {row.issues.length ? (
                        <ul className="admin-issues" role="list">
                          {row.issues.map((issue) => (
                            <li key={issue}>{text[issue]}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="badge bookit-status text-bg-success">{text.valid}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-card-footer">
            <Button disabled={!valid} loading={busy} onClick={importRooms}>
              {text.importRooms}
            </Button>
            {!valid && (
              <Button variant="outline-secondary" onClick={exportErrors}>
                <i className="bi bi-download" aria-hidden="true" />
                {text.downloadErrors}
              </Button>
            )}
          </div>
        </Card>
      )}
      <Card
        title={text.exportRooms}
        action={
          <div className="admin-form-actions">
            <Button
              variant="outline-secondary"
              disabled={source.length === 0}
              onClick={() => exportData('csv')}
            >
              <i className="bi bi-download" aria-hidden="true" />
              {text.exportCsv}
            </Button>
            <Button
              variant="outline-secondary"
              disabled={source.length === 0}
              onClick={() => exportData('json')}
            >
              <i className="bi bi-download" aria-hidden="true" />
              {text.exportJson}
            </Button>
          </div>
        }
      >
        {null}
      </Card>
    </AdminLayout>
  );
}
