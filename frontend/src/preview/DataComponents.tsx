import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
  StatCard,
  Table,
} from '../components';
import { previewColumns, previewUsers } from './data';

export default function DataComponents() {
  const [headerMessage, setHeaderMessage] = useState('');
  const [emptyMessage, setEmptyMessage] = useState('');
  const [tableMode, setTableMode] = useState('data');
  const [mobileCards, setMobileCards] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalNote, setModalNote] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');

  function openConfirmation() {
    setAcknowledged(false);
    setBusy(false);
    setConfirmMessage('');
    setConfirmOpen(true);
  }

  function confirmAction() {
    setConfirmOpen(false);
    setConfirmMessage('Action confirmed.');
  }

  return (
    <div id="second-batch" className="row g-4 mb-4">
      <div className="col-12">
        <Card>
          <h2>PageHeader</h2>
          <PageHeader
            title="Campus overview"
            titleAs="h3"
            description="A title, description and optional actions."
            actions={
              <Button onClick={() => setHeaderMessage('Header action clicked.')}>Try action</Button>
            }
          />
          {headerMessage && (
            <p className="small mb-0" role="status">
              {headerMessage}
            </p>
          )}
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>StatCard</h2>
          <div>
            <StatCard label="Today's bookings" value={24} hint="Across all campus rooms" />
          </div>
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>Spinner</h2>
          <Spinner label="Loading reservations…" />
        </Card>
      </div>

      <div className="col-12">
        <Card>
          <h2>EmptyState</h2>
          <EmptyState
            title="No rooms yet"
            description="Use the action slot to show a useful next step."
            action={
              <Button onClick={() => setEmptyMessage('Empty-state action clicked.')}>
                Try action
              </Button>
            }
          />
          {emptyMessage && <Alert variant="info">{emptyMessage}</Alert>}
        </Card>
      </div>

      <div className="col-12">
        <Card>
          <h2>Table</h2>
          <div className="row g-3 align-items-end mb-3">
            <div className="col-12 col-md-6">
              <Select
                id="single-table-mode"
                label="Table state"
                value={tableMode}
                onChange={(event) => setTableMode(event.target.value)}
              >
                <option value="data">With data</option>
                <option value="loading">Loading</option>
                <option value="empty">Empty</option>
              </Select>
            </div>
            <div className="col-12 col-md-6">
              <Checkbox
                id="single-mobile-cards"
                label="Use cards on small screens"
                checked={mobileCards}
                onChange={(event) => setMobileCards(event.target.checked)}
              />
            </div>
          </div>
          <Table
            caption="Preview users"
            columns={previewColumns}
            rows={tableMode === 'empty' ? [] : previewUsers}
            getRowKey={(user) => user.id}
            loading={tableMode === 'loading'}
            loadingLabel="Loading preview users…"
            emptyMessage="No preview users."
            mobileRender={
              mobileCards
                ? (user) => (
                    <Card>
                      <strong>{user.name}</strong>
                      <p className="small mb-0">
                        {user.role} · {user.status}
                      </p>
                    </Card>
                  )
                : undefined
            }
          />
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>Modal</h2>
          <p>A window with content and an optional footer.</p>
          <Button onClick={() => setModalOpen(true)}>Open modal</Button>
          <Modal
            open={modalOpen}
            title="Modal preview"
            onClose={() => setModalOpen(false)}
            footer={
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Close
              </Button>
            }
          >
            <p>Try the close button, Escape or the backdrop.</p>
            <Input
              id="single-modal-note"
              label="Preview note"
              value={modalNote}
              onChange={(event) => setModalNote(event.target.value)}
            />
          </Modal>
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>ConfirmDialog</h2>
          <p>A confirmation with disabled and busy states.</p>
          <Button variant="danger" onClick={openConfirmation}>
            Open confirmation
          </Button>
          {confirmMessage && (
            <p className="small mt-3 mb-0" role="status">
              {confirmMessage}
            </p>
          )}
          <ConfirmDialog
            open={confirmOpen}
            title="Confirm action"
            onCancel={() => setConfirmOpen(false)}
            onConfirm={confirmAction}
            confirmDisabled={!acknowledged}
            busy={busy}
            confirmLabel="Confirm"
            cancelLabel="Cancel"
          >
            <div className="d-grid gap-3">
              <Checkbox
                id="single-confirm-acknowledged"
                label="I understand this action"
                checked={acknowledged}
                onChange={(event) => setAcknowledged(event.target.checked)}
              />
              <Checkbox
                id="single-confirm-busy"
                label="Preview busy state (uncheck to unlock)"
                checked={busy}
                onChange={(event) => setBusy(event.target.checked)}
              />
            </div>
          </ConfirmDialog>
        </Card>
      </div>
    </div>
  );
}
