import { useState } from 'react';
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
} from '../components';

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

export default function BaseComponents() {
  const [name, setName] = useState('Meryem');
  const [role, setRole] = useState('student');
  const [description, setDescription] = useState('');
  const [approved, setApproved] = useState(false);
  const [lastButton, setLastButton] = useState('');

  return (
    <div id="base-components" className="row g-4 mb-4">
      <div className="col-12">
        <Card>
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
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>Input</h2>
          <Input
            id="single-name"
            label="Full name"
            placeholder="Enter a name"
            hint="Clear the name to see the error state."
            value={name}
            error={name.trim() ? undefined : 'Enter a name.'}
            onChange={(event) => setName(event.target.value)}
          />
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>Select</h2>
          <Select
            id="single-role"
            label="Role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            <option value="student">Student</option>
            <option value="admin">Administrator</option>
          </Select>
          <p className="small text-secondary mt-2 mb-0">Selected: {role}</p>
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>Textarea</h2>
          <Textarea
            id="single-description"
            label="Description"
            placeholder="Write a short description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <p className="small text-secondary mt-2 mb-0">Characters: {description.length}</p>
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>Checkbox</h2>
          <Checkbox
            id="single-approved"
            label="Approved account"
            checked={approved}
            onChange={(event) => setApproved(event.target.checked)}
          />
          <p className="small text-secondary mt-2 mb-0" role="status">
            {approved ? 'Checked' : 'Unchecked'}
          </p>
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>Card</h2>
          <p lang="en">Book a room on campus.</p>
          <p lang="fr">Réservez une salle sur le campus.</p>
          <p lang="ar" dir="rtl" className="mb-0">
            احجز قاعة داخل الحرم.
          </p>
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>StatusBadge</h2>
          <div className="d-flex flex-wrap gap-2">
            {statuses.map((status) => (
              <StatusBadge key={status} variant={status}>
                {status}
              </StatusBadge>
            ))}
          </div>
        </Card>
      </div>

      <div className="col-12">
        <Card>
          <h2>Alert</h2>
          <Alert variant="info">This is an information message.</Alert>
          <Alert variant="success">The action was successful.</Alert>
          <Alert variant="warning">Check the details before continuing.</Alert>
          <Alert variant="danger">Something went wrong. Try again.</Alert>
        </Card>
      </div>
    </div>
  );
}
