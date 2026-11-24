import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  FileUpload,
  ProgressBar,
  Table,
} from '../../components';
import { roomFilesText } from '../../i18n/admin/roomFiles';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import type { AdminRoom, RoomFile } from './adminData';
import { apiRequest, useAdminData } from './adminApi';

type RoomFilesProps = PageProps & {
  room: AdminRoom;
  files?: RoomFile[];
  onBack?: () => void;
  onUpload?: (
    files: File[],
    onProgress: (percent: number) => void,
    signal: AbortSignal,
  ) => void | Promise<void>;
  onDelete?: (file: RoomFile) => void | Promise<void>;
};

function safeUrl(url?: string)
{
  if (!url) return undefined;
  try {
    const parsed = new URL(url, window.location.origin);
    if (['https:', 'http:', 'blob:'].includes(parsed.protocol)) return parsed.href;
    return undefined;
  } catch {
    return undefined;
  }
}

export default function RoomFiles(properties: RoomFilesProps)
{
  const {
    language: providedLanguage,
    onLanguageChange,
    room,
    files,
    onBack,
    onUpload,
    onDelete,
    ...page
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = roomFilesText[language];
  const [selected, setSelected] = useState<File[]>([]);
  const [inputKey, setInputKey] = useState(0);
  const [progress, setProgress] = useState(0);
  const [deleting, setDeleting] = useState<RoomFile | null>(null);
  const controller = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const api = useAdminData<RoomFile[]>(files === undefined ? `rooms/${room.id}/files` : '');
  const rows = files ?? (api.data ?? []).map((file) => ({
    ...file, url: `/campus-api/rooms/${room.id}/files/${file.id}`,
  }));
  useEffect(() => () => controller.current?.abort(), []);

  function uploadFile(file: File, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open('POST', `/campus-api/rooms/${room.id}/files`);
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 100));
      };
      request.onload = () => {
        if (request.status >= 200 && request.status < 300) resolve();
        else reject(new Error(String(request.status)));
      };
      request.onerror = () => reject(new Error('network'));
      request.onabort = () => reject(new Error('aborted'));
      const abort = () => request.abort();
      signal.addEventListener('abort', abort, { once: true });
      request.onloadend = () => signal.removeEventListener('abort', abort);
      const form = new FormData();
      form.append('file', file);
      request.send(form);
    });
  }

  async function upload()
  {
    if (busy || selected.length === 0) return;
    const uploadController = new AbortController();
    controller.current = uploadController;
    setBusy(true);
    setActionError('');
    setProgress(0);
    try {
      if (onUpload) await onUpload(selected, setProgress, uploadController.signal);
      else await uploadFile(selected[0], uploadController.signal);
      if (!uploadController.signal.aborted) {
        setSelected([]);
        setInputKey((value) => value + 1);
        setProgress(100);
      }
    } catch {
      if (!uploadController.signal.aborted) setActionError(text.actionError);
    } finally {
      api.reload();
      controller.current = null;
      setBusy(false);
    }
  }

  async function remove()
  {
    if (busy || !deleting) return;
    setBusy(true);
    setActionError('');
    try {
      if (onDelete) await onDelete(deleting);
      else await apiRequest(`rooms/${room.id}/files/${deleting.id}`, { method: 'DELETE' });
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
      activePage="rooms"
      {...page}
      preview={false}
      loading={page.loading || api.loading}
      error={page.error || api.error}
      onRetry={api.reload}
      language={language}
      onLanguageChange={setLanguage}
      title={`${text.files} / ${room.name}`}
      description={text.filesDescription}
      actionError={actionError}
      actions={
        <Button variant="outline-secondary" disabled={!onBack || busy} onClick={onBack}>
          {text.cancel}
        </Button>
      }
    >
      <Card>
        <FileUpload
          key={inputKey}
          id="room-files"
          label={text.chooseFiles}
          accept=".png,.jpg,.jpeg,.pdf"
          maxSizeMB={10}
          disabled={busy}
          onFilesChange={setSelected}
          helpText={text.fileHelp}
          errorMessages={{
            type: text.fileError,
            size: text.fileTooLarge.replace('{size}', new Intl.NumberFormat(language).format(10)),
          }}
        />
        <div className="d-flex gap-2 flex-wrap mt-3">
          <Button
            disabled={busy || selected.length === 0}
            loading={busy && !deleting}
            onClick={upload}
          >
            {text.upload}
          </Button>
          {busy && !deleting && (
            <Button variant="outline-secondary" onClick={() => controller.current?.abort()}>
              {text.cancelUpload}
            </Button>
          )}
        </div>
        {selected.length > 0 && (
          <ul className="small mt-3">
            {selected.map((file, index) => (
              <li key={`${file.name}-${index}`}>{file.name}</li>
            ))}
          </ul>
        )}
        {busy && !deleting && (
          <div className="mt-3">
            <ProgressBar label={text.uploading} value={progress} />
          </div>
        )}
      </Card>
      <div className="mt-3">
        <Card>
          <Table
            caption={text.files}
            rows={rows}
            getRowKey={(file) => file.id}
            emptyMessage={text.noFiles}
            columns={[
              { key: 'name', header: text.fileName, render: (file) => file.name },
              { key: 'type', header: text.fileType, render: (file) => file.type },
              {
                key: 'size',
                header: text.size,
                render: (file) =>
                  `${new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(file.size / 1024)} KB`,
              },
              {
                key: 'actions',
                header: text.actions,
                render: (file) => (
                  <div className="d-flex flex-wrap gap-2">
                    {safeUrl(file.url) && (
                      <a
                        className="btn btn-outline-secondary"
                        href={safeUrl(file.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {text.previewFile}
                      </a>
                    )}
                    <Button
                      variant="danger"
                      disabled={busy}
                      onClick={() => setDeleting(file)}
                    >
                      {text.delete}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      </div>
      <ConfirmDialog
        open={deleting !== null}
        title={text.delete}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
        busy={busy}
        confirmLabel={text.delete}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>{deleting?.name}</p>
        {actionError && (
          <Alert variant="danger" role="alert">
            {actionError}
          </Alert>
        )}
      </ConfirmDialog>
    </AdminLayout>
  );
}
