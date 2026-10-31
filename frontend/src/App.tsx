import { useState, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Input,
  Select,
  StatusBadge,
  Textarea,
  type StatusVariant,
} from './components';

const buttonVariants = ['primary', 'secondary', 'soft', 'danger', 'link'] as const;
const statuses: StatusVariant[] = [
  'Approved',
  'Pending',
  'Suspended',
  'Confirmed',
  'Cancelled',
  'Active',
  'Disabled',
  'Completed',
  'Rejected',
];

export default function App() {
  const [name, setName] = useState('Meryem');
  const [role, setRole] = useState('student');
  const [description, setDescription] = useState('');
  const [approved, setApproved] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState('');
  const [lastButton, setLastButton] = useState('');

  const nameError = submitted && !name.trim() ? 'Enter a name.' : undefined;

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);

    if (!name.trim()) {
      setResult('');
      return;
    }

    setResult(`Preview: ${name.trim()} · ${role} · ${approved ? 'Approved' : 'Pending'}`);
  }

  function clearForm() {
    setName('');
    setRole('student');
    setDescription('');
    setApproved(false);
    setSubmitted(false);
    setResult('');
  }

  return (
    <main className="container py-4">
      <header className="mb-4">
        <h1>Shared components</h1>
        <p className="text-secondary mb-0">First batch preview · Cairo for EN, FR and AR.</p>
      </header>

      <Card className="mb-4">
        <h2>Button</h2>
        <div className="d-flex flex-wrap gap-2">
          {buttonVariants.map((variant) => (
            <Button key={variant} variant={variant} onClick={() => setLastButton(variant)}>
              {variant}
            </Button>
          ))}
          <Button disabled>Disabled</Button>
          <Button loading>Loading</Button>
        </div>
        <p className="small text-secondary mt-3 mb-0" role="status">
          {lastButton ? `Clicked: ${lastButton}` : 'Click a button to try it.'}
        </p>
      </Card>

      <div className="row g-4">
        <div className="col-12 col-lg-6">
          <Card>
            <h2>Input, Select, Textarea &amp; Checkbox</h2>
            <form noValidate onSubmit={submitForm} className="d-grid gap-3">
              <Input
                id="demo-name"
                label="Full name"
                placeholder="Enter a name"
                hint="Clear this field and submit to see the error state."
                value={name}
                required
                error={nameError}
                onChange={(event) => setName(event.target.value)}
              />

              <Select
                id="demo-role"
                label="Role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                <option value="student">Student</option>
                <option value="admin">Administrator</option>
              </Select>

              <Textarea
                id="demo-description"
                label="Description"
                placeholder="Write a short description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />

              <Checkbox
                id="demo-approved"
                label="Approved account"
                checked={approved}
                onChange={(event) => setApproved(event.target.checked)}
              />

              <div className="d-flex flex-wrap gap-2">
                <Button type="submit">Test form</Button>
                <Button variant="secondary" onClick={clearForm}>
                  Clear
                </Button>
              </div>

              {result && <Alert variant="success">{result}</Alert>}
            </form>
          </Card>
        </div>

        <div className="col-12 col-lg-6 d-grid gap-4 align-content-start">
          <Card>
            <h2>Card · Cairo</h2>
            <p lang="en">Book a room on campus.</p>
            <p lang="fr">Réservez une salle sur le campus.</p>
            <p lang="ar" dir="rtl" className="mb-0">
              احجز قاعة داخل الحرم.
            </p>
          </Card>

          <Card>
            <h2>StatusBadge</h2>
            <div className="d-flex flex-wrap gap-2">
              {statuses.map((status) => (
                <StatusBadge key={status} variant={status}>
                  {status}
                </StatusBadge>
              ))}
            </div>
          </Card>

          <Card>
            <h2>Alert</h2>
            <Alert variant="info">This is an information message.</Alert>
            <Alert variant="success">The action was successful.</Alert>
            <Alert variant="warning">Check the details before continuing.</Alert>
            <Alert variant="danger">Something went wrong. Try again.</Alert>
          </Card>
        </div>
      </div>
    </main>
  );
}
