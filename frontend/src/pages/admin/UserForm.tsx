import { useState } from 'react';
import { Alert, Button, Card, ConfirmDialog, Input, Select } from '../../components';
import { userFormText } from '../../i18n/admin/userForm';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import type { AdminUser, UserInput } from './adminData';

type UserFormProps = PageProps & {
  user?: AdminUser;
  onBack?: () => void;
  onActivity?: () => void;
  onSave?: (values: UserInput, reason: string) => void | Promise<void>;
  onDelete?: (id: string, reason: string) => void | Promise<void>;
  onResetPassword?: (id: string) => void | Promise<void>;
};

export default function UserForm(properties: UserFormProps = {})
{
  const {
    language: providedLanguage,
    onLanguageChange,
    user,
    onBack,
    onActivity,
    onSave,
    onDelete,
    onResetPassword,
    ...page
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = userFormText[language];
  const [values, setValues] = useState<UserInput>({
    name: user?.name ?? '',
    email: user?.email ?? '',
    role: user?.role ?? 'student',
    status: user?.status ?? 'pending',
  });
  const [confirmation, setConfirmation] = useState<'save' | 'delete' | 'reset' | null>(null);
  const [reason, setReason] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const accessChanged = user
    ? values.role !== user.role || values.status !== user.status
    : values.role === 'admin';
  const valid = Boolean(values.name.trim() && values.email.trim());

  async function save()
  {
    if (busy || !onSave || !valid || (accessChanged && !reason.trim())) return;
    setBusy(true);
    setActionError('');
    try {
      // API M3: POST /admin/users to create; PATCH /admin/users/:id to edit.
      // Create requires email/password/role; name is not supported by the current backend.
      // Change status separately: PATCH /admin/users/:id/status with { status }.
      await onSave(
        { ...values, name: values.name.trim(), email: values.email.trim() },
        reason.trim(),
      );
      setConfirmation(null);
      onBack?.();
    } catch {
      setActionError(text.actionError);
    } finally {
      setBusy(false);
    }
  }

  async function confirm()
  {
    if (confirmation === 'save') {
      await save();
      return;
    }
    if (busy || !user) return;
    const canDelete = confirmation === 'delete' && onDelete && reason.trim();
    const canReset = confirmation === 'reset' && onResetPassword;
    if (!canDelete && !canReset) return;
    setBusy(true);
    setActionError('');
    try {
      if (canDelete) {
        // API M3: DELETE /admin/users/:id; deletion reason is not stored currently.
        await onDelete(user.id, reason.trim());
        setConfirmation(null);
        onBack?.();
      } else if (canReset) {
        // API missing (M3): password reset; no endpoint is implemented yet.
        await onResetPassword(user.id);
        setResetSent(true);
        setConfirmation(null);
      }
    } catch {
      setActionError(text.actionError);
    } finally {
      setBusy(false);
    }
  }

  let confirmationTitle = text.confirmChange;
  if (confirmation === 'delete') confirmationTitle = text.deleteUser;
  else if (confirmation === 'reset') confirmationTitle = text.resetPassword;

  return (
    <AdminLayout
      activePage="users"
      {...page}
      language={language}
      onLanguageChange={setLanguage}
      title={user ? text.editUser : text.createUser}
      description={text.usersDescription}
      actionError={actionError}
    >
      {resetSent && (
        <Alert variant="success" role="status">
          {text.requestSent}
        </Alert>
      )}
      <div className="row g-3">
        <div className="col-12 col-lg-8">
          <Card>
            <h2 className="h5">{text.userDetails}</h2>
            <form
              onSubmit={(event) =>
              {
                event.preventDefault();
                if (accessChanged) {
                  setReason('');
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
                      id="user-role"
                      label={text.role}
                      value={values.role}
                      onChange={(event) =>
                        setValues({ ...values, role: event.target.value as UserInput['role'] })
                      }
                    >
                      <option value="student">{text.student}</option>
                      <option value="admin">{text.admin}</option>
                    </Select>
                  </div>
                  <div className="col-sm-6">
                    <Select
                      id="user-status"
                      label={text.status}
                      value={values.status}
                      onChange={(event) =>
                        setValues({ ...values, status: event.target.value as UserInput['status'] })
                      }
                    >
                      {(['pending', 'approved', 'rejected', 'suspended'] as const).map((status) => (
                        <option key={status} value={status}>
                          {text[status]}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <Alert variant="warning">{text.permissionWarning}</Alert>
                <div className="d-flex flex-wrap gap-2">
                  <Button type="submit" loading={busy} disabled={!onSave || !valid}>
                    {text.save}
                  </Button>
                  <Button variant="outline-secondary" disabled={!onBack || busy} onClick={onBack}>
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
            {user ? (
              <div className="d-grid gap-2">
                <Button
                  variant="outline-secondary"
                  disabled={!onActivity || busy}
                  onClick={onActivity}
                >
                  {text.viewActivity}
                </Button>
                {user.status !== 'suspended' && (
                  <Button
                    variant="outline-secondary"
                    disabled={!onSave || busy}
                    onClick={() =>
                    {
                      setValues({ ...values, status: 'suspended' });
                      setReason('');
                      setConfirmation('save');
                    }}
                  >
                    {text.suspendAccount}
                  </Button>
                )}
                <Button
                  variant="outline-secondary"
                  disabled={!onResetPassword || busy}
                  onClick={() => setConfirmation('reset')}
                >
                  {text.resetPassword}
                </Button>
                <Button
                  variant="danger"
                  disabled={!onDelete || busy}
                  onClick={() =>
                  {
                    setReason('');
                    setConfirmation('delete');
                  }}
                >
                  {text.deleteUser}
                </Button>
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
        confirmDisabled={confirmation !== 'reset' && !reason.trim()}
        confirmLabel={text.confirm}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>{user?.name}</p>
        {confirmation !== 'reset' && (
          <Input
            id="user-change-reason"
            label={text.reason}
            value={reason}
            required
            onChange={(event) => setReason(event.target.value)}
          />
        )}
        {actionError && (
          <Alert variant="danger" role="alert">
            {actionError}
          </Alert>
        )}
      </ConfirmDialog>
    </AdminLayout>
  );
}
