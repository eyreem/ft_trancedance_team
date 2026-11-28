import { useState, type ComponentProps } from 'react';
import { Input } from '../../components';

type PasswordInputProps = Omit<ComponentProps<typeof Input>, 'type'> & {
  showPassword: string;
  hidePassword: string;
};

export default function PasswordInput({ showPassword, hidePassword, ...input }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="auth-password">
      <Input {...input} type={visible ? 'text' : 'password'} dir="ltr" />
      <button
        className="auth-password-toggle"
        type="button"
        aria-label={`${visible ? hidePassword : showPassword} (${input.label})`}
        aria-controls={input.id}
        onClick={() => setVisible(!visible)}
      >
        <i className={visible ? 'bi bi-eye-slash' : 'bi bi-eye'} aria-hidden="true" />
      </button>
    </div>
  );
}
