import { Alert, Avatar, Button, Card, ConfirmDialog, Input, Select, StatusBadge, statusTone } from '../../../components';
import { type UserInput } from '../../../api/admin/users';
import { userFormText } from '../../../i18n/admin/userForm';
import { apiErrorMessage } from '../../../i18n/apiErrors';
import { authText } from '../../../i18n/auth';
import PasswordInput from '../../auth/PasswordInput';
import AdminLayout, { type PageProps } from '../AdminLayout';
import { useUserForm, type UserFormProps } from './useUserForm';
import { useUserRecord } from './useUsers';


export default function UserForm({ language }: PageProps) {
  const { userId, api, record } = useUserRecord();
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
  return <UserFormContent key={userId ?? 'new'} user={record} language={language} />;
}

function UserFormContent(properties: UserFormProps) {
  const form = useUserForm(properties);
  const { text, language, user } = form;

  return (
    <AdminLayout
      language={language}
      back
      activePage="users"
      title={user ? text.editUser : text.createUser}
      description={text.usersDescription}
      actionError={form.actionError}
    >
      <Card title={text.userDetails}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            form.submit();
          }}
        >
          <fieldset disabled={form.busy} className="admin-form">
            {user && (
              <div className="admin-person">
                <Avatar name={user.name} size={56} />
                <span>
                  <strong>
                    <bdi>{user.name}</bdi>
                  </strong>
                  <small>
                    <bdi>{user.email}</bdi>
                  </small>
                </span>
              </div>
            )}
            <div className="admin-fields">
              <Input
                id="user-name"
                label={text.name}
                required
                maxLength={120}
                value={form.values.name}
                onChange={(event) => form.setValues({ ...form.values, name: event.target.value })}
              />
              <Input
                id="user-email"
                label={text.email}
                type="email"
                required
                maxLength={254}
                value={form.values.email}
                onChange={(event) => form.setValues({ ...form.values, email: event.target.value })}
              />
              <div>
                <Select
                  disabled={form.ownAccount || form.primaryAdmin}
                  id="user-role"
                  label={text.role}
                  value={form.values.role}
                  onChange={(event) => form.setValues({ ...form.values, role: event.target.value as UserInput['role'] })}
                >
                  <option value="student">{text.student}</option>
                  {user?.role === 'admin' && <option value="admin">{text.admin}</option>}
                  <option value="moderator" disabled={Boolean(user && user.status !== 'approved')}>
                    {text.moderator}
                  </option>
                </Select>
                {user && user.status !== 'approved' && <p className="form-text">{text.approvedRoleHint}</p>}
              </div>
              <div>
                <p className="form-label">{text.status}</p>
                <p className="admin-readonly">
                  <StatusBadge tone={statusTone[form.status]}>{text[form.status]}</StatusBadge>
                </p>
              </div>
              {!user && (
                <div className="is-full">
                  <PasswordInput
                    id="user-password"
                    label={text.password}
                    required
                    maxLength={72}
                    error={form.password && !form.validPassword ? text.passwordHint : undefined}
                    autoComplete="new-password"
                    hint={text.passwordHint}
                    showPassword={authText[language].showPassword}
                    hidePassword={authText[language].hidePassword}
                    value={form.values.password}
                    onChange={(event) => form.setValues({ ...form.values, password: event.target.value })}
                  />
                </div>
              )}
            </div>
            {form.accessChanged && <Alert variant="warning">{text.permissionWarning}</Alert>}
            <div className="admin-form-actions">
              <Button type="submit" loading={form.busy} disabled={!form.valid}>
                {text.save}
              </Button>
              <Button variant="outline-secondary" disabled={form.busy} onClick={form.onBack}>
                {text.cancel}
              </Button>
            </div>
          </fieldset>
        </form>
        {user && !form.ownAccount && !form.primaryAdmin && (
          <div className="d-flex flex-wrap gap-2 border-top mt-4 pt-4">
            {user.status === 'approved' && (
              <Button variant="outline-secondary" disabled={form.busy} onClick={() => form.setConfirmation('suspend')}>
                <i className="bi bi-pause-circle" aria-hidden="true" />
                {text.suspendAccount}
              </Button>
            )}
            {user.status === 'suspended' && (
              <Button variant="outline-secondary" disabled={form.busy} onClick={() => form.setConfirmation('reactivate')}>
                <i className="bi bi-play-circle" aria-hidden="true" />
                {text.reactivateAccount}
              </Button>
            )}
            <Button variant="outline-danger" disabled={form.busy} onClick={() => form.setConfirmation('delete')}>
              <i className="bi bi-trash3" aria-hidden="true" />
              {text.deleteUser}
            </Button>
          </div>
        )}
        {!user && <p className="admin-muted">{text.accountHint}</p>}
      </Card>
      <ConfirmDialog
        open={form.confirmation !== null}
        title={form.confirmationTitle}
        tone={form.confirmation === 'delete' || form.confirmation === 'suspend' ? 'danger' : 'primary'}
        onCancel={() => form.setConfirmation(null)}
        onConfirm={form.confirm}
        busy={form.busy}
        error={apiErrorMessage(form.actionError, language) || form.actionError}
        confirmLabel={text.confirm}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        {user && (
          <p>
            <strong>
              <bdi>{user.name}</bdi>
            </strong>
          </p>
        )}
        {form.confirmation === 'delete' && <p>{text.deleteHint}</p>}
        {form.confirmation === 'suspend' && <p>{text.suspendHint}</p>}
        {form.confirmation === 'save' && <p>{text.permissionWarning}</p>}
      </ConfirmDialog>
    </AdminLayout>
  );
}
