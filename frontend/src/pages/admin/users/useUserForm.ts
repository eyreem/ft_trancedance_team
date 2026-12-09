import { useContext, useState } from 'react';
import { useNavigate } from 'react-router';
import { deleteUser, reactivateUser, saveUser, suspendUser, type AdminUser, type UserInput } from '../../../api/admin/users';
import { userFormText } from '../../../i18n/admin/userForm';
import { passwordPattern } from '../../auth/authValidation';
import { SessionContext } from '../../../Session';
import { type PageProps } from '../AdminLayout';
import { errorMessage } from '../adminHelpers';

export type UserFormProps = PageProps & {
  user?: AdminUser;
};

export function useUserForm(properties: UserFormProps) {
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
  const [confirmation, setConfirmation] = useState<'save' | 'delete' | 'suspend' | 'reactivate' | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const ownAccount = Boolean(user && user.id === session?.user?.id);
  const primaryAdmin = Boolean(user?.isPrimaryAdmin);
  const accessChanged = user ? values.role !== user.role : values.role !== 'student';
  const password = values.password ?? '';
  const passwordBytes = new TextEncoder().encode(password).length;
  const validPassword = passwordBytes >= 8 && passwordBytes <= 72 && passwordPattern.test(password);
  const valid = Boolean(values.name.trim() && values.email.trim() && (user || validPassword));

  async function save() {
    if (busy || !valid) return;
    setBusy(true);
    setActionError('');
    try {
      await saveUser(values, user?.id);
      setConfirmation(null);

      onBack();
    } catch (error) {
      setActionError(errorMessage(error, text.actionError));
    } finally {
      setBusy(false);
    }
  }

  function submit() {
    if (accessChanged) setConfirmation('save');
    else void save();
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
      if (confirmation === 'delete') await deleteUser(user.id);
      else if (confirmation === 'suspend') await suspendUser(user.id);
      else await reactivateUser(user.id);
      setConfirmation(null);

      onBack();
    } catch (error) {
      setActionError(errorMessage(error, text.actionError));
    } finally {
      setBusy(false);
    }
  }

  let confirmationTitle = text.confirmChange;
  if (confirmation === 'delete') confirmationTitle = text.deleteUser;
  if (confirmation === 'suspend') confirmationTitle = text.suspendAccount;
  if (confirmation === 'reactivate') confirmationTitle = text.reactivateAccount;
  const status = user?.status ?? 'approved';

  return {
    submit,
    language,
    user,
    onBack,
    text,
    values,
    setValues,
    confirmation,
    setConfirmation,
    busy,
    actionError,
    ownAccount,
    primaryAdmin,
    accessChanged,
    password,
    validPassword,
    valid,
    confirm,
    confirmationTitle,
    status,
  };
}
