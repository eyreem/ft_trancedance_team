import { useContext, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Alert, Avatar, Button, Input, Select } from '../../components';
import { userFormText } from '../../i18n/admin/userForm';
import { authText } from '../../i18n/auth';
import { SessionContext } from '../../Session';
import PasswordInput from '../auth/PasswordInput';
import { apiRequest, useAdminData, toAdminUser, type ApiUser } from './adminApi';
import type { AdminUser, UserInput } from './adminData';
import AdminLayout, { type PageProps } from './AdminLayout';
import Dialog from './ui/Dialog';
import Panel from './ui/Panel';

type UserFormProps = PageProps & {
  user?: AdminUser;
};

const statusTones = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  suspended: 'danger',
} as const;

export default function UserForm({ language }: PageProps) {
  const { userId } = useParams();
  const api = useAdminData<{ users: ApiUser[] }>(userId ? 'admin/users' : '');
  const record = api.data?.users.find((item) => item.id === userId);
  if (userId && (api.error || !record)) {
    return (
      <AdminLayout
        language={language}
        back
        activePage="users"
        title={userFormText[language].editUser}
        loading={api.loading && !api.data}
        error={api.loading && !api.data ? undefined : api.error || '404'}
        onRetry={api.reload}
      />
    );
  }
  return (
    <UserFormContent
      key={userId ?? 'new'}
      user={record ? toAdminUser(record) : undefined}
      language={language}
    />
  );
}

function UserFormContent(properties: UserFormProps) {
  const { language, user } = properties;
  const navigate = useNavigate();
  const onBack = () => navigate('/admin/users');
  const session = useContext(SessionContext);
  const text = userFormText[language];
  const [values, setValues] = useState<UserInput>({
    name: user?.name ?? '',
    email: user?.email ?? '',
    role: user?.role ?? 'student',
    password: '',
  });
  const [confirmation, setConfirmation] = useState<
    'save' | 'delete' | 'suspend' | 'reactivate' | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const ownAccount = Boolean(user && user.id === session?.user?.id);
  const primaryAdmin = Boolean(user?.isPrimaryAdmin);
  const accessChanged = user ? values.role !== user.role : values.role === 'admin';
  const password = values.password ?? '';
  const passwordBytes = new TextEncoder().encode(password).length;
  const validPassword =
    passwordBytes >= 8 &&
    passwordBytes <= 72 &&
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/.test(password);
  const valid = Boolean(
    values.name.trim() && values.email.trim() && ((user && !password) || validPassword),
  );

  async function save() {
    if (busy || !valid) return;
    setBusy(true);
    setActionError('');
    try {
      const body = {
        name: values.name.trim(),
        email: values.email.trim(),
        role: values.role.toUpperCase(),
        ...(password ? { password } : {}),
      };
      await apiRequest(user ? `admin/users/${user.id}` : 'admin/users', {
        method: user ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      });
      setConfirmation(null);

      onBack();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (confirmation === 'save') {
      await save();
      return;
    }
    if (busy || !user) return;
    if (!confirmation) return;
    setBusy(true);
    setActionError('');
    try {
      const path =
        confirmation === 'delete'
          ? `admin/users/${user.id}`
          : `admin/users/${user.id}/${confirmation}`;
      await apiRequest(path, { method: confirmation === 'delete' ? 'DELETE' : 'PATCH' });
      setConfirmation(null);

      onBack();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  let confirmationTitle = text.confirmChange;
  if (confirmation === 'delete') confirmationTitle = text.deleteUser;
  if (confirmation === 'suspend') confirmationTitle = text.suspendAccount;
  if (confirmation === 'reactivate') confirmationTitle = text.reactivateAccount;
  const status = user?.status ?? 'approved';

  return (
    <AdminLayout
      language={language}
      back
      activePage="users"
      title={user ? text.editUser : text.createUser}
      description={text.usersDescription}
      actionError={actionError}
    >
      <div className="admin-split is-form">
        <Panel title={text.userDetails}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (accessChanged) {
                setConfirmation('save');
              } else {
                void save();
              }
            }}
          >
            <fieldset disabled={busy} className="admin-form">
              {user && (
                <div className="admin-person">
                  <Avatar name={user.name} size={56} />
                  <span>
                    <strong><bdi>{user.name}</bdi></strong>
                    <small><bdi>{user.email}</bdi></small>
                  </span>
                </div>
              )}
              <div className="admin-fields">
                <Input
                  id="user-name"
                  label={text.name}
                  required
                  maxLength={120}
                  value={values.name}
                  onChange={(event) => setValues({ ...values, name: event.target.value })}
                />
                <Input
                  id="user-email"
                  label={text.email}
                  type="email"
                  required
                  maxLength={254}
                  value={values.email}
                  onChange={(event) => setValues({ ...values, email: event.target.value })}
                />
                <div>
                  <Select
                    disabled={ownAccount || primaryAdmin}
                    id="user-role"
                    label={text.role}
                    value={values.role}
                    onChange={(event) =>
                      setValues({ ...values, role: event.target.value as UserInput['role'] })
                    }
                  >
                    <option value="student">{text.student}</option>
                    <option value="admin" disabled={Boolean(user && user.status !== 'approved')}>
                      {text.admin}
                    </option>
                  </Select>
                  {user && user.status !== 'approved' && <p className="form-text">{text.approvedRoleHint}</p>}
                </div>
                <div>
                  <p className="form-label">{text.status}</p>
                  <p className="admin-readonly"><span className={`admin-status is-${statusTones[status]}`}>{text[status]}</span></p>
                </div>
                <div className="is-full">
                  <PasswordInput
                    id="user-password"
                    label={user ? text.newPassword : text.password}
                    required={!user}
                    maxLength={72}
                    error={password && !validPassword ? text.passwordHint : undefined}
                    autoComplete="new-password"
                    hint={user ? text.passwordOptional : text.passwordHint}
                    showPassword={authText[language].showPassword}
                    hidePassword={authText[language].hidePassword}
                    value={values.password}
                    onChange={(event) => setValues({ ...values, password: event.target.value })}
                  />
                </div>
              </div>
              {accessChanged && <Alert variant="warning">{text.permissionWarning}</Alert>}
              <div className="admin-form-actions">
                <Button type="submit" loading={busy} disabled={!valid}>{text.save}</Button>
                <Button variant="outline-secondary" disabled={busy} onClick={onBack}>{text.cancel}</Button>
              </div>
            </fieldset>
          </form>
        </Panel>
        <Panel title={text.userActions}>
          {primaryAdmin && <p className="admin-muted">{text.primaryAdminHint}</p>}
          {user ? (
            <div className="admin-stack">
              <Link className="btn btn-outline-secondary" to={`/admin/users/${user.id}/activity`}>
                <i className="bi bi-activity" aria-hidden="true" />
                {text.viewActivity}
              </Link>
              {!ownAccount && !primaryAdmin && user.status === 'approved' && (
                <Button variant="outline-secondary" disabled={busy} onClick={() => setConfirmation('suspend')}>
                  <i className="bi bi-pause-circle" aria-hidden="true" />
                  {text.suspendAccount}
                </Button>
              )}
              {!ownAccount && user.status === 'suspended' && (
                <Button variant="outline-secondary" disabled={busy} onClick={() => setConfirmation('reactivate')}>
                  <i className="bi bi-play-circle" aria-hidden="true" />
                  {text.reactivateAccount}
                </Button>
              )}
              {!ownAccount && !primaryAdmin && (
                <Button
                  variant="outline-secondary"
                  className="admin-btn-danger"
                  disabled={busy}
                  onClick={() => setConfirmation('delete')}
                >
                  <i className="bi bi-trash3" aria-hidden="true" />
                  {text.deleteUser}
                </Button>
              )}
            </div>
          ) : (
            <p className="admin-muted">{text.accountHint}</p>
          )}
        </Panel>
      </div>
      <Dialog
        language={language}
        open={confirmation !== null}
        title={confirmationTitle}
        tone={confirmation === 'delete' || confirmation === 'suspend' ? 'danger' : 'primary'}
        onCancel={() => setConfirmation(null)}
        onConfirm={confirm}
        busy={busy}
        error={actionError}
        confirmLabel={text.confirm}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        {user && <p><strong><bdi>{user.name}</bdi></strong></p>}
        {confirmation === 'delete' && <p>{text.deleteHint}</p>}
        {confirmation === 'suspend' && <p>{text.suspendHint}</p>}
        {confirmation === 'save' && <p>{text.permissionWarning}</p>}
      </Dialog>
    </AdminLayout>
  );
}
