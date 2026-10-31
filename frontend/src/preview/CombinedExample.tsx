import { useState, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  Input,
  Modal,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
  Table,
  Textarea,
  type TableColumn,
} from '../components';
import { previewUsers, type PreviewUser } from './data';

export default function CombinedExample() {
  const [users, setUsers] = useState(previewUsers);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState<PreviewUser['role']>('student');
  const [notes, setNotes] = useState('');
  const [approved, setApproved] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [deleting, setDeleting] = useState<PreviewUser | null>(null);
  const [message, setMessage] = useState('');

  const search = query.trim().toLowerCase();
  const visibleUsers = users.filter((user) => user.name.toLowerCase().includes(search));
  const approvedCount = users.filter((user) => user.status === 'Approved').length;
  const nameError = submitted && !name.trim() ? 'Enter a name.' : undefined;

  function openEditor() {
    setName('');
    setRole('student');
    setNotes('');
    setApproved(false);
    setSubmitted(false);
    setEditorOpen(true);
  }

  function addUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (!name.trim()) return;

    const user: PreviewUser = {
      id: crypto.randomUUID(),
      name: name.trim(),
      role,
      notes,
      status: approved ? 'Approved' : 'Pending',
    };
    setUsers((current) => [...current, user]);
    setQuery('');
    setEditorOpen(false);
    setMessage(`${user.name} was added to the preview.`);
  }

  function deleteUser() {
    if (!deleting) return;
    setUsers((current) => current.filter((user) => user.id !== deleting.id));
    setMessage(`${deleting.name} was removed from the preview.`);
    setDeleting(null);
  }

  const columns: TableColumn<PreviewUser>[] = [
    { key: 'name', header: 'Name', render: (user) => user.name },
    { key: 'role', header: 'Role', render: (user) => user.role },
    {
      key: 'status',
      header: 'Status',
      render: (user) => <StatusBadge variant={user.status}>{user.status}</StatusBadge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (user) => (
        <Button variant="link" onClick={() => setDeleting(user)}>
          Delete
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Campus users"
        titleAs="h3"
        description="A local example combining the components. Refresh resets the data."
        actions={
          <>
            <Button variant="secondary" onClick={() => setLoading(!loading)}>
              {loading ? 'Show results' : 'Show loading'}
            </Button>
            <Button disabled={loading} onClick={openEditor}>
              Add user
            </Button>
          </>
        }
      />

      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6">
          <StatCard label="All users" value={users.length} />
        </div>
        <div className="col-12 col-sm-6">
          <StatCard label="Approved users" value={approvedCount} />
        </div>
      </div>

      {message && <Alert variant="success">{message}</Alert>}

      <Card>
        <div className="mb-3">
          <Input
            id="combined-search"
            type="search"
            label="Search users"
            placeholder="Search by name"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Table
          caption="Combined example users"
          columns={columns}
          rows={visibleUsers}
          getRowKey={(user) => user.id}
          loading={loading}
          loadingLabel="Loading users…"
          emptyMessage="No users match this search."
          mobileRender={(user) => (
            <Card>
              <div className="d-flex flex-wrap justify-content-between gap-2 mb-2">
                <strong>{user.name}</strong>
                <StatusBadge variant={user.status}>{user.status}</StatusBadge>
              </div>
              <p className="small text-secondary">{user.role}</p>
              <Button variant="link" onClick={() => setDeleting(user)}>
                Delete
              </Button>
            </Card>
          )}
        />
      </Card>

      <Modal
        open={editorOpen}
        title="Add preview user"
        onClose={() => setEditorOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="combined-user-form">
              Add user
            </Button>
          </>
        }
      >
        <form id="combined-user-form" className="d-grid gap-3" noValidate onSubmit={addUser}>
          <Input
            id="combined-name"
            label="Full name"
            value={name}
            error={nameError}
            required
            onChange={(event) => setName(event.target.value)}
          />
          <Select
            id="combined-role"
            label="Role"
            value={role}
            onChange={(event) => setRole(event.target.value as PreviewUser['role'])}
          >
            <option value="student">Student</option>
            <option value="admin">Administrator</option>
          </Select>
          <Textarea
            id="combined-notes"
            label="Notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
          <Checkbox
            id="combined-approved"
            label="Approved account"
            checked={approved}
            onChange={(event) => setApproved(event.target.checked)}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete preview user?"
        onCancel={() => setDeleting(null)}
        onConfirm={deleteUser}
        confirmLabel="Delete"
        cancelLabel="Cancel"
      >
        <p>
          Remove <bdi>{deleting?.name}</bdi> from this local example?
        </p>
      </ConfirmDialog>
    </>
  );
}
