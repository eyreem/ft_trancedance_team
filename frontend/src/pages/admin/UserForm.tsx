import { useState } from 'react';
import { Alert, Button, Card, ConfirmDialog, Input, Select } from '../../components';
import { userFormText } from '../../i18n/admin/userForm';
import { useLanguage } from '../../i18n/useLanguage';
import AdminLayout, { type PageProps } from './AdminLayout';
import type { AdminUser, UserInput } from './adminData';
import { apiRequest } from './adminApi';

type UserFormProps = PageProps & {
  user?: AdminUser;
  onBack?: () => void;
  onActivity?: () => void;
  onSave?: (values: UserInput) => void | Promise<void>;
  onDelete?: (id: string) => void | Promise<void>;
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
    ...page
  } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = userFormText[language];
  const [values, setValues] = useState<UserInput>({
    name: user?.name ?? '',
    email: user?.email ?? '',
    role: user?.role ?? 'student',
    status: user?.status ?? 'pending',
    password: '',
  });
  const [confirmation, setConfirmation] = useState<'save' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const accessChanged = user
    ? values.role !== user.role || values.status !== user.status
    : values.role === 'admin';
  const valid = Boolean(values.name.trim() && values.email.trim() && (user || (values.password ?? '').length >= 8));
  const statusOptions = user ? {
    pending: ['pending', 'approved', 'rejected'],
    approved: ['approved', 'suspended'],
    suspended: ['suspended', 'approved'],
    rejected: ['rejected'],
  } as const : undefined;
  const availableStatuses = user && statusOptions ? statusOptions[user.status] : ['pending'] as const;

  async function save()
  {
    if (busy || !valid) return;
    setBusy(true);
    setActionError('');
    try {
      if (onSave) await onSave(values);
      else {
        const body = {
          name: values.name.trim(), email: values.email.trim(), role: values.role.toUpperCase(),
          ...(values.password ? { password: values.password } : {}),
        };
        await apiRequest(user ? `admin/users/${user.id}` : 'admin/users', {
          method: user ? 'PATCH' : 'POST', body: JSON.stringify(body),
        });
        if (user && values.status !== user.status) {
          const action = values.status === 'approved' && user.status === 'suspended' ? 'reactivate'
            : values.status === 'approved' ? 'approve' : values.status === 'rejected' ? 'reject' : 'suspend';
          await apiRequest(`admin/users/${user.id}/${action}`, { method: 'PATCH' });
        }
      }
      setConfirmation(null);
      onBack?.();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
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
    if (confirmation !== 'delete') return;
    setBusy(true);
    setActionError('');
    try {
      if (onDelete) await onDelete(user.id);
      else await apiRequest(`admin/users/${user.id}`, { method: 'DELETE' });
      setConfirmation(null);
      onBack?.();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : text.actionError);
    } finally {
      setBusy(false);
    }
  }

  let confirmationTitle = text.confirmChange;
  if (confirmation === 'delete') confirmationTitle = text.deleteUser;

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
      <div className="row g-3">
        <div className="col-12 col-lg-8">
          <Card>
            <h2 className="h5">{text.userDetails}</h2>
            <form
              onSubmit={(event) =>
              {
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
                      {availableStatuses.map((status) => (
                        <option key={status} value={status}>
                          {text[status]}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <Input
                  id="user-password"
                  label={text.password}
                  type="password"
                  required={!user}
                  minLength={8}
                  maxLength={72}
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
                    disabled={busy}
                    onClick={() =>
                    {
                      setValues({ ...values, status: 'suspended' });
                          setConfirmation('save');
                    }}
                  >
                    {text.suspendAccount}
                  </Button>
                )}
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() =>
                  {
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
        confirmLabel={text.confirm}
        cancelLabel={text.cancel}
        closeLabel={text.close}
      >
        <p>{user?.name}</p>
        {actionError && (
          <Alert variant="danger" role="alert">
            {actionError}
          </Alert>
        )}
      </ConfirmDialog>
    </AdminLayout>
  );
}
