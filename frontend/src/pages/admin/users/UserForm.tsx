import { useContext, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Alert, Avatar, Button, Card, ConfirmDialog, Input, Select, StatusBadge, statusTone } from '../../../components';
import { deleteUser, getUser, reactivateUser, saveUser, suspendUser, type AdminUser, type UserInput } from '../../../api/admin/users';
import { userFormText } from '../../../language/translations/admin/userForm';
import { authText } from '../../../language/translations/auth';
import type { Language } from '../../../language/languages';
import { SessionContext } from '../../../auth/Session';
import PasswordInput from '../../../components/PasswordInput';
import { passwordPattern } from '../../../auth/authValidation';
import { errorCode, errorText } from '../adminHelpers';
import ContentPage, { type PageProps } from '../components/ContentPage';
import { useAdminData } from '../useAdminData';

type Confirmation = 'save' | 'delete' | 'suspend' | 'reactivate';

export default function UserForm({ language }: PageProps) {
  const { userId } = useParams();
  const userRequest = useAdminData<AdminUser>(userId ?? '', getUser);
  const user = userRequest.data;

  if (userId && !user) {
    return (
      <ContentPage
        language={language}
        back
        activePage="users"
        title={userFormText[language].editUser}
        loading={userRequest.isFirstLoad}
        error={userRequest.error || '404'}
        onRetry={userRequest.reload}
      />
    );
  }
  return <UserFormContent key={userId ?? 'new'} user={user} language={language} />;
}

function UserFormContent({ language, user }: { language: Language; user?: AdminUser }) {
  const text = userFormText[language];
  const navigate = useNavigate();
  const loggedInUserId = useContext(SessionContext)?.user?.id;

  const [formValues, setFormValues] = useState<UserInput>({
    name: user?.name ?? '',
    email: user?.email ?? '',
    role: user?.role ?? 'student',
    password: '',
  });
  const [pendingConfirmation, setPendingConfirmation] = useState<Confirmation | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const isOwnAccount = Boolean(user && user.id === loggedInUserId);
  const isPrimaryAdmin = Boolean(user?.isPrimaryAdmin);
  const roleChanged = user ? formValues.role !== user.role : formValues.role !== 'student';
  const password = formValues.password ?? '';
  const passwordBytes = new TextEncoder().encode(password).length;
  const passwordIsValid = passwordBytes >= 8 && passwordBytes <= 72 && passwordPattern.test(password);
  const canSave = Boolean(formValues.name.trim() && formValues.email.trim() && (user || passwordIsValid));
  const status = user?.status ?? 'approved';
  let confirmationTitle = text.confirmChange;
  if (pendingConfirmation === 'delete') confirmationTitle = text.deleteUser;
  if (pendingConfirmation === 'suspend') confirmationTitle = text.suspendAccount;
  if (pendingConfirmation === 'reactivate') confirmationTitle = text.reactivateAccount;

  const goBack = () => navigate('/admin/users');

  function changeName(name: string) {
    setFormValues({ ...formValues, name });
  }

  function changeEmail(email: string) {
    setFormValues({ ...formValues, email });
  }

  function changeRole(role: string) {
    setFormValues({ ...formValues, role: role as UserInput['role'] });
  }

  function changePassword(password: string) {
    setFormValues({ ...formValues, password });
  }

  function askToSuspend() {
    setPendingConfirmation('suspend');
  }

  function askToReactivate() {
    setPendingConfirmation('reactivate');
  }

  function askToDelete() {
    setPendingConfirmation('delete');
  }

  function closeDialog() {
    setPendingConfirmation(null);
  }

  function submitForm(event: FormEvent) {
    event.preventDefault();
    submit();
  }


  async function save() {
    if (isBusy || !canSave) return;
    setIsBusy(true);
    setActionError('');
    try {
      await saveUser(formValues, user?.id);
      setPendingConfirmation(null);
      goBack();
    } catch (error) {
      setActionError(errorCode(error, text.actionError));
    } finally {
      setIsBusy(false);
    }
  }

  function submit() {
    if (roleChanged) setPendingConfirmation('save');
    else void save();
  }

  async function confirmPending() {
    if (pendingConfirmation === 'save') {
      await save();
      return;
    }
    if (isBusy || !user || !pendingConfirmation) return;
    setIsBusy(true);
    setActionError('');
    try {
      if (pendingConfirmation === 'delete') await deleteUser(user.id);
      else if (pendingConfirmation === 'suspend') await suspendUser(user.id);
      else await reactivateUser(user.id);
      setPendingConfirmation(null);
      goBack();
    } catch (error) {
      setActionError(errorCode(error, text.actionError));
    } finally {
      setIsBusy(false);
    }
  }

  function showFields() {
    return (
      <div className="admin-fields">
        <Input
          id="user-name"
          label={text.name}
          required
          maxLength={120}
          value={formValues.name}
          onChange={(event) => changeName(event.target.value)}
        />
        <Input
          id="user-email"
          label={text.email}
          type="email"
          required
          maxLength={254}
          value={formValues.email}
          onChange={(event) => changeEmail(event.target.value)}
        />
        <div>
          <Select
            disabled={isOwnAccount || isPrimaryAdmin}
            id="user-role"
            label={text.role}
            value={formValues.role}
            onChange={(event) => changeRole(event.target.value)}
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
          <p className="admin-readonly d-flex align-items-center m-0">
            <StatusBadge tone={statusTone[status]}>{text[status]}</StatusBadge>
          </p>
        </div>
        {!user && (
          <div className="is-full">
            <PasswordInput
              id="user-password"
              label={text.password}
              required
              maxLength={72}
              error={password && !passwordIsValid ? text.passwordHint : undefined}
              autoComplete="new-password"
              hint={text.passwordHint}
              showPassword={authText[language].showPassword}
              hidePassword={authText[language].hidePassword}
              value={formValues.password}
              onChange={(event) => changePassword(event.target.value)}
            />
          </div>
        )}
      </div>
    );
  }

  function showAccountButtons(user: AdminUser) {
    return (
      <div className="d-flex flex-wrap gap-2 border-top mt-4 pt-4">
        {user.status === 'approved' && (
          <Button variant="outline-secondary" disabled={isBusy} onClick={askToSuspend}>
            <i className="bi bi-pause-circle" aria-hidden="true" />
            {text.suspendAccount}
          </Button>
        )}
        {user.status === 'suspended' && (
          <Button variant="outline-secondary" disabled={isBusy} onClick={askToReactivate}>
            <i className="bi bi-play-circle" aria-hidden="true" />
            {text.reactivateAccount}
          </Button>
        )}
        <Button variant="outline-danger" disabled={isBusy} onClick={askToDelete}>
          <i className="bi bi-trash3" aria-hidden="true" />
          {text.deleteUser}
        </Button>
      </div>
    );
  }

  function showConfirmDialog() {
    return (
      <ConfirmDialog
        open={pendingConfirmation !== null}
        title={confirmationTitle}
        tone={pendingConfirmation === 'delete' || pendingConfirmation === 'suspend' ? 'danger' : 'primary'}
        onCancel={closeDialog}
        onConfirm={confirmPending}
        busy={isBusy}
        error={errorText(actionError, language)}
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
        {pendingConfirmation === 'delete' && <p>{text.deleteHint}</p>}
        {pendingConfirmation === 'suspend' && <p>{text.suspendHint}</p>}
        {pendingConfirmation === 'save' && <p>{text.permissionWarning}</p>}
      </ConfirmDialog>
    );
  }

  return (
    <ContentPage
      language={language}
      back
      activePage="users"
      title={user ? text.editUser : text.createUser}
      actionError={actionError}
    >
      <Card title={text.userDetails}>
        <form
          onSubmit={submitForm}
        >
          <fieldset disabled={isBusy} className="admin-form d-grid gap-4">
            {user && (
              <div className="d-flex align-items-center gap-3 text-break">
                <Avatar name={user.name} size={56} />
                <span className="d-grid">
                  <strong>
                    <bdi>{user.name}</bdi>
                  </strong>
                  <small className="text-body-secondary">
                    <bdi>{user.email}</bdi>
                  </small>
                </span>
              </div>
            )}
            {showFields()}
            {roleChanged && <Alert variant="warning">{text.permissionWarning}</Alert>}
            <div className="admin-form-actions d-flex flex-wrap gap-3">
              <Button type="submit" loading={isBusy} disabled={!canSave}>
                {text.save}
              </Button>
              <Button variant="outline-secondary" disabled={isBusy} onClick={goBack}>
                {text.cancel}
              </Button>
            </div>
          </fieldset>
        </form>
        {user && !isOwnAccount && !isPrimaryAdmin && showAccountButtons(user)}
        {!user && <p className="m-0 small text-body-secondary">{text.accountHint}</p>}
      </Card>
      {showConfirmDialog()}
    </ContentPage>
  );
}
