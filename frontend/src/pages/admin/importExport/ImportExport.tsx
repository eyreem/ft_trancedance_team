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

type FileError = '' | 'csvLimit' | 'invalidFile' | 'invalidCsv' | 'duplicateRoom';

export default function ImportExport({ language }: PageProps) {
  const text = importExportText[language];
  const numberFormat = new Intl.NumberFormat(language);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [checkedRows, setCheckedRows] = useState<CheckedRoom[]>([]);
  const [fileError, setFileError] = useState<FileError>('');
  const [isImportDone, setIsImportDone] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [isReading, setIsReading] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [serverErrors, setServerErrors] = useState<ApiError['details']>([]);

  const allRowsValid = checkedRows.length > 0 && checkedRows.every((row) => row.issues.length === 0);
  const currentStep = isImportDone ? 2 : checkedRows.length > 0 ? 1 : 0;

  function chooseFile(file: File | undefined) {
    setSelectedFile(file ?? null);
    setCheckedRows([]);
    setFileError('');
    setServerErrors([]);
    setActionError('');
    setIsImportDone(false);
  }

  async function checkFile() {
    if (!selectedFile || isReading) return;
    setFileError('');
    setServerErrors([]);
    setIsImportDone(false);
    setCheckedRows([]);

    const isJson = selectedFile.name.toLowerCase().endsWith('.json');
    if (!isJson && !selectedFile.name.toLowerCase().endsWith('.csv')) {
      setFileError('invalidFile');
      return;
    }
    if (selectedFile.size > 1024 * 1024) {
      setFileError('csvLimit');
      return;
    }

    setIsReading(true);
    try {
      const validate = isJson ? validateRoomsJson : validateRoomsCsv;
      setCheckedRows(validate(await selectedFile.text()));
    } catch (error) {
      const code = errorCode(error, '');
      setFileError(code === 'csvLimit' || code === 'invalidFile' ? code : 'invalidCsv');
    } finally {
      setIsReading(false);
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
      setIsImportDone(true);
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
    // The server counts records from 1. In a CSV file, line 1 is the header.
    const headerLines = selectedFile?.name.toLowerCase().endsWith('.json') ? 0 : 1;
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

  function chooseAnotherFile() {
    chooseFile(undefined);
  }

  function downloadTemplate() {
    downloadCsv('bookit-room-template.csv', roomCsvColumns, [
      ['', 'New study room', 'study', 4, 'Building A', 'true', '[8,9,10,11,12,13,14,15,16,17,18,19]'],
    ]);
  }

  const steps = [
    { icon: 'cloud-arrow-up', label: text.uploadCsvStep },
    { icon: 'list-check', label: text.validateStep },
    { icon: 'check-lg', label: text.importResult },
  ];
  function showSteps() {
    return (
      <ol className="row row-cols-1 row-cols-sm-3 g-2 list-unstyled p-0 m-0" role="list">
        {steps.map((step, index) => {
          const isFinished = index < currentStep || isImportDone;
          return (
            <li
              key={step.label}
              className="col"
              aria-current={index === currentStep ? 'step' : undefined}
            >
              <span className={`badge rounded-pill me-2 ${isFinished || index === currentStep ? 'bg-primary-subtle text-primary-emphasis' : 'bg-secondary-subtle text-secondary-emphasis'}`}>
                <i className={isFinished ? 'bi bi-check-lg' : `bi bi-${step.icon}`} aria-hidden="true" />
              </span>
              <span>{step.label}</span>
            </li>
          );
        })}
      </ol>
    );
  }

  function showExportButtons() {
    return (
      <>
        <Button variant="outline-secondary" disabled={isBusy} onClick={() => exportAllRooms('csv')}>
          <i className="bi bi-download" aria-hidden="true" />
          {text.exportCsv}
        </Button>
        <Button variant="outline-secondary" disabled={isBusy} onClick={() => exportAllRooms('json')}>
          <i className="bi bi-download" aria-hidden="true" />
          {text.exportJson}
        </Button>
      </>
    );
  }

  function showUpload() {
    return (
      <Card>
        <div className="admin-form d-grid gap-4">
          <FileInput
            id="import-file"
            label={text.uploadCsv}
            accept=".csv,.json"
            maxSizeMB={1}
            disabled={isReading || isBusy}
            helpText={text.csvHelp}
            errorMessages={{
              type: text.invalidFile,
              size: text.fileTooLarge.replace('{size}', numberFormat.format(1)),
            }}
            onFileChange={chooseFile}
          />
          <div className="admin-form-actions d-flex flex-wrap gap-3">
            <Button disabled={!selectedFile || isBusy} loading={isReading} onClick={checkFile}>{text.validate}</Button>
            <Button variant="outline-secondary" onClick={downloadTemplate}>
              <i className="bi bi-filetype-csv" aria-hidden="true" />
              {text.template}
            </Button>
          </div>
          {fileError && <Alert variant="danger" role="alert">{text[fileError]}</Alert>}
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
      <Card flush title={text.validation}>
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

  function showSuccess() {
    const successMessage = (importedCount === 1 ? text.importedOne : text.importedCount)
      .replace('{count}', numberFormat.format(importedCount));

    return (
      <ContentPage language={language} activePage="importExport" title={text.importComplete} actionError={actionError}>
        {showSteps()}
        <Card>
          <div className="bookit-empty d-flex flex-column align-items-center gap-1 py-5 px-4 text-center">
            <span className="bookit-tile border-0 bg-success-subtle text-success-emphasis">
              <i className="bi bi-check-lg" aria-hidden="true" />
            </span>
            <h2>{successMessage}</h2>
            <p className="bookit-empty-text"><bdi>{selectedFile?.name}</bdi></p>
            <div className="admin-form-actions d-flex flex-wrap justify-content-center gap-3">
              <Link className="btn btn-primary" to="/admin/rooms">{text.viewRooms}</Link>
              <Button variant="outline-secondary" onClick={chooseAnotherFile}>{text.importAnother}</Button>
            </div>
          </div>
          <div className="admin-card-footer d-flex flex-wrap align-items-center justify-content-center gap-3 px-3 px-md-4 py-3 border-top">{showExportButtons()}</div>
        </Card>
      </ContentPage>
    );
  }

  if (isImportDone) return showSuccess();

  return (
    <ContentPage
      language={language}
      activePage="importExport"
      title={text.importExport}
      description={text.importDescription}
      actionError={actionError}
    >
      {showSteps()}
      {showUpload()}

      {checkedRows.length > 0 && showCheckResult()}

      <Card
        title={text.exportRooms}
        action={<div className="admin-form-actions d-flex flex-wrap gap-3">{showExportButtons()}</div>}
      />
    </ContentPage>
  );
}
