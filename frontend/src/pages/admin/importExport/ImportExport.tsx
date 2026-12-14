import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button, Card, StatusBadge, Table, TableCell, TableRow } from '../../../components';
import { exportRooms, importRooms, type RoomInput } from '../../../api/admin/rooms';
import { ApiError } from '../../../api/http';
import { importExportText } from '../../../language/translations/admin/importExport';
import { errorCode } from '../adminHelpers';
import { downloadCsv, downloadFile, roomCsvColumns, validateRoomsCsv, validateRoomsJson, type CheckedRoom } from '../csvFiles';
import ContentPage, { type PageProps } from '../components/ContentPage';
import FileInput from '../components/FileInput';

type FileError = '' | 'csvLimit' | 'invalidCsv';

export default function ImportExport({ language }: PageProps) {
  const text = importExportText[language];
  const numberFormat = new Intl.NumberFormat(language);

  const [fileName, setFileName] = useState('');
  const [checkedRows, setCheckedRows] = useState<CheckedRoom[]>([]);
  const [fileError, setFileError] = useState<FileError>('');
  const [fileInputKey, setFileInputKey] = useState(0);
  const [importedCount, setImportedCount] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [serverErrors, setServerErrors] = useState<ApiError['details']>([]);

  const allRowsValid = checkedRows.length > 0 && checkedRows.every((row) => row.issues.length === 0);

  async function chooseFile(file: File | undefined) {
    setCheckedRows([]);
    setFileError('');
    setServerErrors([]);
    setActionError('');
    setImportedCount(0);
    if (!file) return;
    setFileName(file.name);
    setIsBusy(true);
    try {
      const validate = file.name.toLowerCase().endsWith('.json') ? validateRoomsJson : validateRoomsCsv;
      setCheckedRows(validate(await file.text()));
    } catch (error) {
      setFileError(errorCode(error, '') === 'csvLimit' ? 'csvLimit' : 'invalidCsv');
    } finally {
      setIsBusy(false);
      setFileInputKey((key) => key + 1);
    }
  }

  async function importValidRooms() {
    if (isBusy || !allRowsValid) return;
    const rooms: RoomInput[] = [];
    for (const row of checkedRows) {
      if (row.value) rooms.push(row.value);
    }
    setIsBusy(true);
    setActionError('');
    setServerErrors([]);
    try {
      await importRooms(rooms);
      setImportedCount(rooms.length);
      setCheckedRows([]);
    } catch (error) {
      const cause = (error as Error).cause;
      if (cause instanceof ApiError && cause.details.length) setServerErrors(cause.details);
      else setActionError(errorCode(error, text.actionError));
    } finally {
      setIsBusy(false);
    }
  }

  async function exportAllRooms(format: 'csv' | 'json') {
    if (isBusy) return;
    setIsBusy(true);
    setActionError('');
    try {
      const content = await exportRooms(format);
      downloadFile(`bookit-rooms.${format}`, content, format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json');
    } catch (error) {
      setActionError(errorCode(error, text.actionError));
    } finally {
      setIsBusy(false);
    }
  }

  function serverErrorText({ field, rule, message }: ApiError['details'][number]) {
    if (rule === 'deleted') return text.deletedRoom.replace('{name}', /^"(.*)" was deleted/.exec(message)?.[1] ?? '');
    const [, record, column = field] = /^rows\[(\d+)\]\.(.+)$/.exec(field) ?? [];
    const reason = text.invalidValue.replace('{field}', column);
    const headerLines = fileName.toLowerCase().endsWith('.json') ? 0 : 1;
    return record ? `${text.row} ${numberFormat.format(Number(record) + headerLines)}: ${reason}` : reason;
  }

  function downloadErrors() {
    const rowsWithIssues = checkedRows.filter((row) => row.issues.length > 0);
    downloadCsv(
      'bookit-import-errors.csv',
      ['row', 'name', 'errors'],
      rowsWithIssues.map((row) => [row.row, row.name, row.issues.map((issue) => text[issue]).join('; ')]),
    );
  }

  function downloadTemplate() {
    downloadCsv('bookit-room-template.csv', roomCsvColumns, [
      ['', 'New study room', 'study', 4, 'Building A', 'true', '[8,9,10,11,12,13,14,15,16,17,18,19]'],
    ]);
  }

  function showUpload() {
    return (
      <Card>
        <div className="admin-form d-grid gap-4">
          <FileInput
            key={fileInputKey}
            id="import-file"
            label={text.uploadCsv}
            accept=".csv,.json"
            maxSizeMB={1}
            disabled={isBusy}
            helpText={text.csvHelp}
            errorMessages={{
              type: text.invalidFile,
              size: text.fileTooLarge.replace('{size}', numberFormat.format(1)),
            }}
            onFileChange={chooseFile}
          />
          <div className="admin-form-actions d-flex flex-wrap gap-3">
            <Button variant="outline-secondary" onClick={downloadTemplate}>
              <i className="bi bi-filetype-csv" aria-hidden="true" />
              {text.template}
            </Button>
          </div>
          {fileError && <Alert variant="danger" role="alert"><bdi>{fileName}</bdi>: {text[fileError]}</Alert>}
        </div>
      </Card>
    );
  }

  function showCheckedRow(row: CheckedRoom) {
    return (
      <TableRow key={row.row}>
        <TableCell label={text.row} kind="number">{row.row}</TableCell>
        <TableCell label={text.name}>
          <strong><bdi>{row.name || '—'}</bdi></strong>
        </TableCell>
        <TableCell label={text.capacity} kind="number">{row.capacity || '—'}</TableCell>
        <TableCell label={text.type}>{row.type || '—'}</TableCell>
        <TableCell label={text.location}>
          <bdi>{row.location || '—'}</bdi>
        </TableCell>
        <TableCell label={text.validation}>
          {row.issues.length ? (
            <ul className="list-unstyled p-0 m-0 small text-danger" role="list">
              {row.issues.map((issue) => <li key={issue}>{text[issue]}</li>)}
            </ul>
          ) : (
            <StatusBadge tone="success">{text.valid}</StatusBadge>
          )}
        </TableCell>
      </TableRow>
    );
  }

  function showCheckResult() {
    return (
      <Card flush title={<>{text.validation} · <bdi>{fileName}</bdi></>}>
        <div className="px-3 px-md-4 pb-3">
          <Alert variant={allRowsValid ? 'success' : 'danger'} role={allRowsValid ? 'status' : 'alert'}>
            {allRowsValid ? text.importReady : text.importBlocked}
          </Alert>
        </div>
        <Table
          caption={text.validation}
          columns={[
            { label: text.row, className: 'is-number' },
            { label: text.name },
            { label: text.capacity, className: 'is-number' },
            { label: text.type },
            { label: text.location },
            { label: text.validation },
          ]}
        >
          {checkedRows.map((row) => showCheckedRow(row))}
        </Table>
        {serverErrors.length > 0 && (
          <div className="px-3 px-md-4 pt-3">
            <Alert variant="danger" role="alert">
              <p className="mb-1">{text.serverRejected}</p>
              <ul className="mb-0">
                {[...new Set(serverErrors.map(serverErrorText))].map((line) => <li key={line}>{line}</li>)}
              </ul>
            </Alert>
          </div>
        )}
        <div className="admin-card-footer d-flex flex-wrap align-items-center gap-3 px-3 px-md-4 py-3 border-top">
          <Button disabled={!allRowsValid} loading={isBusy} onClick={importValidRooms}>{text.importRooms}</Button>
          {!allRowsValid && (
            <Button variant="outline-secondary" onClick={downloadErrors}>
              <i className="bi bi-download" aria-hidden="true" />
              {text.downloadErrors}
            </Button>
          )}
        </div>
      </Card>
    );
  }

  const successMessage = (importedCount === 1 ? text.importedOne : text.importedCount)
    .replace('{count}', numberFormat.format(importedCount));

  return (
    <ContentPage
      language={language}
      activePage="importExport"
      title={text.importExport}
      description={text.importDescription}
      actionError={actionError}
    >
      {importedCount > 0 && (
        <Alert variant="success" role="status">
          {successMessage} <Link className="alert-link" to="/admin/rooms">{text.viewRooms}</Link>
        </Alert>
      )}
      {showUpload()}

      {checkedRows.length > 0 && showCheckResult()}

      <Card
        title={text.exportRooms}
        action={(
          <div className="admin-form-actions d-flex flex-wrap gap-3">
            {(['csv', 'json'] as const).map((format) => (
              <Button key={format} variant="outline-secondary" disabled={isBusy} onClick={() => exportAllRooms(format)}>
                <i className="bi bi-download" aria-hidden="true" />
                {format === 'csv' ? text.exportCsv : text.exportJson}
              </Button>
            ))}
          </div>
        )}
      />
    </ContentPage>
  );
}
