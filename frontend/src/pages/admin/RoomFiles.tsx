import { apiErrorMessage } from '../../i18n/apiErrors';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { Button, ProgressBar } from '../../components';
import { roomFilesText } from '../../i18n/admin/roomFiles';
import { apiRequest, useAdminData } from './adminApi';
import type { AdminRoom, RoomFile } from './adminData';
import AdminLayout, { type PageProps } from './AdminLayout';
import ConfirmDialog from '../../components/ConfirmDialog';
import Dropzone from './ui/Dropzone';
import EmptyState from '../../components/EmptyState';
import Card from '../../components/Card';

type RoomFilesProps = PageProps & {
  room: AdminRoom;
};

export default function RoomFiles({ language }: PageProps) {
  const { roomId } = useParams();
  const api = useAdminData<AdminRoom>(roomId ? `rooms/${roomId}` : '');
  const record = api.data;
  if (api.error || !record) {
    return (
      <AdminLayout
        language={language}
        back
        activePage="rooms"
        title={roomFilesText[language].files}
        loading={api.loading && !api.data}
        error={api.loading && !api.data ? undefined : api.error || '404'}
        onRetry={api.reload}
      />
    );
  }
  return <RoomFilesContent key={roomId ?? 'new'} room={record} language={language} />;
}

function RoomFilesContent(properties: RoomFilesProps) {
  const { language, room } = properties;
  const text = roomFilesText[language];
  const [selected, setSelected] = useState<File>();
  const [inputKey, setInputKey] = useState(0);
  const [progress, setProgress] = useState(0);
  const [deleting, setDeleting] = useState<RoomFile | null>(null);
  const uploadRequest = useRef<XMLHttpRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const api = useAdminData<RoomFile[]>(`rooms/${room.id}/files`);
  const rows = api.data ?? [];
  useEffect(() => () => uploadRequest.current?.abort(), []);

  function upload() {
    if (busy || !selected) return;
    setBusy(true);
    setActionError('');
    setProgress(0);
    const request = new XMLHttpRequest();
    uploadRequest.current = request;
    request.open('POST', `/campus-api/rooms/${room.id}/files`);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 100));
    };
    request.onload = () => {
      if (request.status < 200 || request.status >= 300) {
        setActionError(text.actionError);
        return;
      }
      setSelected(undefined);
      setInputKey((value) => value + 1);
      setProgress(100);
    };
    request.onerror = () => setActionError(text.actionError);
    request.onloadend = () => {
      api.reload();
      uploadRequest.current = null;
      setBusy(false);
    };
    const form = new FormData();
    form.append('file', selected);
    request.send(form);
  }

  async function remove() {
    if (busy || !deleting) return;
    setBusy(true);
    setActionError('');
    try {
      await apiRequest(`rooms/${room.id}/files/${deleting.id}`, { method: 'DELETE' });
      api.reload();
      setDeleting(null);

    } catch {
      setActionError(text.actionError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      language={language}
      back
      activePage="rooms"
      loading={api.loading && !api.data}
      error={api.error}
      onRetry={api.reload}
      title={`${text.files} / ${room.name}`}
      description={text.filesDescription}
      actionError={actionError}
    >
      <Card>
        <div className="admin-form">
          <Dropzone
            key={inputKey}
            id="room-files"
            label={text.chooseFiles}
            accept=".png,.jpg,.jpeg,.pdf"
            maxSizeMB={10}
            disabled={busy}
            onFileChange={setSelected}
            helpText={text.fileHelp}
            errorMessages={{
              type: text.fileError,
              size: text.fileTooLarge.replace('{size}', new Intl.NumberFormat(language).format(10)),
            }}
          />
          {busy && !deleting && <ProgressBar label={text.uploading} value={progress} />}
          <div className="admin-form-actions">
            <Button
              disabled={busy || !selected}
              loading={busy && !deleting}
              onClick={upload}
            >
              {text.upload}
            </Button>
            {busy && !deleting && (
              <Button variant="outline-secondary" onClick={() => uploadRequest.current?.abort()}>
                {text.cancelUpload}
              </Button>
            )}
          </div>
        </div>
      </Card>
      <Card flush>
        {rows.length === 0 ? (
          <EmptyState icon="folder2-open" title={text.noFiles} />
        ) : (
          <div className="bookit-table-wrap">
            <table className="bookit-table" role="table">
              <caption className="visually-hidden">{text.files}</caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col" className="is-main">{text.fileName}</th>
                  <th role="columnheader" scope="col">{text.fileType}</th>
                  <th role="columnheader" scope="col" className="is-number">{text.size}</th>
                  <th role="columnheader" scope="col" className="is-actions">{text.actions}</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {rows.map((file) => (
                  <tr key={file.id} role="row">
                    <td role="cell" className="is-main" data-label={text.fileName}>
                      <div className="admin-person">
                        <span className="bookit-tile">
                          <i
                            className={file.type.startsWith('image/') ? 'bi bi-image' : 'bi bi-file-earmark-pdf'}
                            aria-hidden="true"
                          />
                        </span>
                        <span><strong><bdi>{file.name}</bdi></strong></span>
                      </div>
                    </td>
                    <td role="cell" data-label={text.fileType}><bdi dir="ltr">{file.type}</bdi></td>
                    <td role="cell" className="is-number" data-label={text.size}>{`${new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(file.size / 1024)} KB`}</td>
                    <td role="cell" className="is-actions" data-label={text.actions}>
                      <div className="admin-row-actions">
                        <a
                          className="btn btn-soft"
                          href={`/campus-api/rooms/${room.id}/files/${file.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
                          {text.previewFile}
                        </a>
                        <Button
                          variant="outline-danger"
                          disabled={busy}
                          onClick={() => setDeleting(file)}
                        >
                          <i className="bi bi-trash3" aria-hidden="true" />
                          {text.delete}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <ConfirmDialog
        open={deleting !== null}
        title={text.delete}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
        busy={busy}
        error={apiErrorMessage(actionError, language) || actionError}
        confirmLabel={text.delete}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p><strong><bdi>{deleting?.name}</bdi></strong></p>
      </ConfirmDialog>
    </AdminLayout>
  );
}
