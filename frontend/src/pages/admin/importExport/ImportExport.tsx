import { Alert, Button, Card, StatusBadge, Table } from '../../../components';
import { Link } from 'react-router';
import AdminLayout, { type PageProps } from '../AdminLayout';
import Dropzone from '../ui/Dropzone';
import { useImportExport } from './useImportExport';

export default function ImportExport({ language }: PageProps) {
  const page = useImportExport(language);
  const { text } = page;

  const steps = [
    { icon: 'cloud-arrow-up', label: text.uploadCsvStep },
    { icon: 'list-check', label: text.validateStep },
    { icon: 'check-lg', label: text.importResult },
  ];
  const currentStep = page.success ? 2 : page.rows.length > 0 ? 1 : 0;
  const progress = (
    <ol className="admin-steps" role="list">
      {steps.map((step, index) => {
        const finished = index < currentStep || page.success;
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

  if (page.success) {
    let successMessage = text.importedCount;
    if (page.importedCount === 1) successMessage = text.importedOne;
    successMessage = successMessage.replace('{count}', new Intl.NumberFormat(language).format(page.importedCount));

    return (
      <AdminLayout language={language} activePage="importExport" title={text.importComplete} actionError={page.actionError}>
        {progress}
        <Card>
          <div className="bookit-empty">
            <span className="bookit-tile is-success">
              <i className="bi bi-check-lg" aria-hidden="true" />
            </span>
            <h2>{successMessage}</h2>
            <p className="bookit-empty-text">
              <bdi>{page.file?.name}</bdi>
            </p>
            <div className="admin-form-actions is-centered">
              <Link className="btn btn-primary" to="/admin/rooms">
                {text.viewRooms}
              </Link>
              <Button variant="outline-secondary" onClick={page.resetImport}>
                {text.importAnother}
              </Button>
            </div>
          </div>
          <div className="admin-card-footer is-centered">
            <Button variant="outline-secondary" disabled={page.busy} onClick={() => page.exportData('csv')}>
              <i className="bi bi-download" aria-hidden="true" />
              {text.exportCsv}
            </Button>
            <Button variant="outline-secondary" disabled={page.busy} onClick={() => page.exportData('json')}>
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
      actionError={page.actionError}
    >
      {progress}
      <Card>
        <div className="admin-form">
          <Dropzone
            id="import-file"
            label={text.uploadCsv}
            accept=".csv"
            maxSizeMB={1}
            disabled={page.reading || page.busy}
            helpText={text.csvHelp}
            errorMessages={{
              type: text.invalidFile,
              size: text.fileTooLarge.replace('{size}', new Intl.NumberFormat(language).format(1)),
            }}
            onFileChange={page.selectFile}
          />
          <div className="admin-form-actions">
            <Button disabled={!page.file || page.busy} loading={page.reading} onClick={page.validate}>
              {text.validate}
            </Button>
            <Button variant="outline-secondary" onClick={page.downloadTemplate}>
              <i className="bi bi-filetype-csv" aria-hidden="true" />
              {text.template}
            </Button>
          </div>
          {page.error && (
            <Alert variant="danger" role="alert">
              {text[page.error]}
            </Alert>
          )}
        </div>
      </Card>
      {page.rows.length > 0 && (
        <Card flush title={text.validation}>
          <div className="admin-card-note">
            <Alert variant={page.valid ? 'success' : 'danger'} role={page.valid ? 'status' : 'alert'}>
              {page.valid ? text.importReady : text.importBlocked}
            </Alert>
          </div>
          <Table caption={text.validation} columns={[{ label: text.row, className: 'is-number' }, { label: text.name }, { label: text.capacity, className: 'is-number' }, { label: text.type }, { label: text.location }, { label: text.validation }]}>
            {page.rows.map((row) => (
              <tr key={row.row} role="row">
                <td role="cell" className="is-number" data-label={text.row}>
                  {row.row}
                </td>
                <td role="cell" data-label={text.name}>
                  <strong>
                    <bdi>{row.name || '—'}</bdi>
                  </strong>
                </td>
                <td role="cell" className="is-number" data-label={text.capacity}>
                  {row.capacity || '—'}
                </td>
                <td role="cell" data-label={text.type}>
                  {row.type || '—'}
                </td>
                <td role="cell" data-label={text.location}>
                  <bdi>{row.location || '—'}</bdi>
                </td>
                <td role="cell" data-label={text.validation}>
                  {row.issues.length ? (
                    <ul className="admin-issues" role="list">
                      {row.issues.map((issue) => (
                        <li key={issue}>{text[issue]}</li>
                      ))}
                    </ul>
                  ) : (
                    <StatusBadge tone="success">{text.valid}</StatusBadge>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          <div className="admin-card-footer">
            <Button disabled={!page.valid} loading={page.busy} onClick={page.importRooms}>
              {text.importRooms}
            </Button>
            {!page.valid && (
              <Button variant="outline-secondary" onClick={page.exportErrors}>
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
            <Button variant="outline-secondary" disabled={page.busy} onClick={() => page.exportData('csv')}>
              <i className="bi bi-download" aria-hidden="true" />
              {text.exportCsv}
            </Button>
            <Button variant="outline-secondary" disabled={page.busy} onClick={() => page.exportData('json')}>
              <i className="bi bi-download" aria-hidden="true" />
              {text.exportJson}
            </Button>
          </div>
        }
      />
    </AdminLayout>
  );
}
