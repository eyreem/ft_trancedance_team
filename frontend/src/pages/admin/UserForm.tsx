import { useNavigate, useParams } from 'react-router';
import { useContext, useState } from 'react';
import { Alert, Button, Card, ConfirmDialog, Input, Select } from '../../components';
import { userFormText } from '../../i18n/admin/userForm';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import type { AdminUser, UserInput } from './adminData';
import { apiRequest, useAdminData, toAdminUser, type ApiUser } from './adminApi';
import { SessionContext } from '../../Session';

type UserFormProps = PageProps & {
  user?: AdminUser;
};

export default function UserForm() {
  const { userId } = useParams();
  const { language, setLanguage } = useLanguage();
  const api = useAdminData<{ users: ApiUser[] }>(userId ? 'admin/users' : '');
  const record = api.data?.users.find((item) => item.id === userId);
  if (userId && (api.error || !record)) {
    return (
      <AdminLayout
        activePage="users"
        language={language}
        onLanguageChange={setLanguage}
        title={userFormText[language].editUser}
        loading={api.loading && !api.data}
        error={api.loading && !api.data ? undefined : api.error || '404'}
        onRetry={api.reload}>
        {null}
      </AdminLayout>
    );
  }
  return (
    <UserFormContent
      key={userId ?? 'new'}
      user={record ? toAdminUser(record) : undefined}
      language={language}
      onLanguageChange={setLanguage}
    />
  );
}

function UserFormContent(properties: UserFormProps) {
  const {
    language,
    onLanguageChange,
    user,
  } = properties;
  const navigate = useNavigate();
  const onBack = () => navigate('/admin/users');
  const session = useContext(SessionContext);
  const onActivity = () => navigate(`/admin/users/${user?.id}/activity`);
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

  return (
    <AdminLayout
      activePage="users"
      language={language}
      onLanguageChange={onLanguageChange}
      title={user ? text.editUser : text.createUser}
      description={text.usersDescription}
      actionError={actionError}
    >
      <div className="row g-3">
        <div className="col-12 col-lg-8">
          <Card>
            <h2 className="h5">{text.userDetails}</h2>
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
              <fieldset disabled={busy} className="d-grid gap-3">
                <div className="row g-3">
                  <div className="col-sm-6">
                    <Input
                      id="user-name"
                      label={text.name}
                      required
                      maxLength={120}
                      value={values.name}
                      onChange={(event) => setValues({ ...values, name: event.target.value })}
                    />
                  </div>
                  <div className="col-sm-6">
                    <Input
                      id="user-email"
                      label={text.email}
                      type="email"
                      required
                      maxLength={254}
                      value={values.email}
                      onChange={(event) => setValues({ ...values, email: event.target.value })}
                    />
                  </div>
                </div>
                <div className="row g-3">
                  <div className="col-sm-6">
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
                  <div className="col-sm-6">
                    <p className="form-label mb-0">{text.status}</p>
                    <p className="form-control-plaintext mb-0">
                      {text[user?.status ?? 'approved']}
                    </p>
                  </div>
                </div>
                <Input
                  id="user-password"
                  label={user ? text.newPassword : text.password}
                  type="password"
                  required={!user}
                  maxLength={72}
                  error={password && !validPassword ? text.passwordHint : undefined}
                  autoComplete="new-password"
                  hint={user ? text.passwordOptional : text.passwordHint}
                  value={values.password}
                  onChange={(event) => setValues({ ...values, password: event.target.value })}
                />
                <Alert variant="warning">{text.permissionWarning}</Alert>
                <div className="d-flex flex-wrap gap-2">
                  <Button type="submit" loading={busy} disabled={!valid}>
                    {text.save}
                  </Button>
                  <Button variant="outline-secondary" disabled={busy} onClick={onBack}>
                    {text.cancel}
                  </Button>
                </div>
              </fieldset>
            </form>
          </Card>
        </div>
        <div className="col-12 col-lg-4">
          <Card>
            <h2 className="h5">{text.userActions}</h2>
            {primaryAdmin && <p className="small text-secondary">{text.primaryAdminHint}</p>}
            {user ? (
              <div className="d-grid gap-2">
                <Button
                  variant="outline-secondary"
                  disabled={busy}
                  onClick={onActivity}
                >
                  {text.viewActivity}
                </Button>
                {!ownAccount && !primaryAdmin && user.status === 'approved' && (
                  <Button
                    variant="outline-secondary"
                    disabled={busy}
                    onClick={() => {
                      setConfirmation('suspend');
                    }}
                  >
                    {text.suspendAccount}
                  </Button>
                )}
                {!ownAccount && user.status === 'suspended' && (
                  <Button
                    variant="outline-secondary"
                    disabled={busy}
                    onClick={() => setConfirmation('reactivate')}
                  >
                    {text.reactivateAccount}
                  </Button>
                )}
                {!ownAccount && !primaryAdmin && (
                  <Button
                    variant="danger"
                    disabled={busy}
                    onClick={() => setConfirmation('delete')}
                  >
                    {text.deleteUser}
                  </Button>
                )}
              </div>
            ) : (
              <p className="mb-0">{text.accountHint}</p>
            )}
          </Card>
        </div>
      </div>
      <ConfirmDialog
        open={confirmation !== null}
        title={confirmationTitle}
        onCancel={() => setConfirmation(null)}
        onConfirm={confirm}
        busy={busy}
        confirmLabel={text.confirm}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>{user?.name}</p>
        {confirmation === 'delete' && <p>{text.deleteHint}</p>}
        {confirmation === 'suspend' && <p>{text.suspendHint}</p>}
        {actionError && (
          <Alert variant="danger" role="alert">
            {actionError}
          </Alert>
        )}
      </ConfirmDialog>
    </AdminLayout>
  );
}
