import { useState, type ReactNode } from 'react';
import {
  Alert,
  AppLayout,
  Avatar,
  BarChart,
  Brand,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  FileUpload,
  Icon,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
  Sidebar,
  Spinner,
  StatCard,
  StatusBadge,
  Table,
  Textarea,
  type IconName,
  type NavigationItem,
  type StatusVariant,
} from '../components';

const componentNames = [
  'Button',
  'Input',
  'Select',
  'Textarea',
  'Checkbox',
  'Card',
  'StatusBadge',
  'Alert',
  'PageHeader',
  'StatCard',
  'Spinner',
  'EmptyState',
  'Table',
  'Modal',
  'ConfirmDialog',
  'Icon',
  'Brand',
  'Avatar',
  'ProgressBar',
  'FileUpload',
  'BarChart',
  'Sidebar',
  'AppLayout',
];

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
const iconNames: IconName[] = [
  'overview',
  'applications',
  'rooms',
  'reservations',
  'people',
  'reports',
  'imports',
  'key',
  'bell',
  'menu',
  'arrow',
  'download',
  'file',
  'check',
  'plus',
  'search',
];
const users = [
  { id: 'u1', name: 'Meryem', role: 'Admin', status: 'Approved' as const },
  { id: 'u2', name: 'Adam', role: 'Student', status: 'Pending' as const },
  { id: 'u3', name: 'Sara', role: 'Student', status: 'Approved' as const },
];
const bookings = [
  { label: 'Mon', value: 8 },
  { label: 'Tue', value: 12 },
  { label: 'Wed', value: 6 },
  { label: 'Thu', value: 15 },
  { label: 'Fri', value: 10 },
];
const navigation: NavigationItem[] = [
  {
    label: 'Overview',
    href: '#overview',
    icon: <Icon name="overview" />,
    mobile: true,
  },
  {
    label: 'Applications',
    href: '#applications',
    icon: <Icon name="applications" />,
    badge: 3,
    mobile: true,
  },
  {
    label: 'Users',
    href: '#users',
    icon: <Icon name="people" />,
    mobile: true,
  },
  {
    label: 'Rooms',
    href: '#rooms',
    icon: <Icon name="rooms" />,
    mobile: true,
  },
];

function ComponentExample(properties: {
  name: string;
  description: string;
  props: string[];
  code: string;
  children: ReactNode;
}) {
  const { name, description, props, code, children } = properties;

  return (
    <section id={`component-${name}`} aria-labelledby={`title-${name}`} className="mb-4">
      <Card>
        <h2 id={`title-${name}`} className="h4">
          {name}
        </h2>
        <p>{description}</p>
        <p className="fw-semibold mb-2">Props: chno n9der nmerer lih?</p>
        <ul className="small text-secondary">
          {props.map((prop) => (
            <li key={prop}>{prop}</li>
          ))}
        </ul>
        <div className="border-top pt-3">{children}</div>
        <details className="mt-3">
          <summary>Code dyal l'example</summary>
          <pre className="border rounded p-3 mt-2 overflow-auto" dir="ltr">
            <code>{code}</code>
          </pre>
        </details>
      </Card>
    </section>
  );
}

function ComponentsCatalogue() {
  const [buttonMessage, setButtonMessage] = useState('Click a button to try it.');
  const [name, setName] = useState('Meryem');
  const [role, setRole] = useState('student');
  const [notes, setNotes] = useState('');
  const [checked, setChecked] = useState(false);
  const [headerMessage, setHeaderMessage] = useState('');
  const [emptyMessage, setEmptyMessage] = useState('');
  const [tableMode, setTableMode] = useState('data');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalNote, setModalNote] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState('');
  const [brandMessage, setBrandMessage] = useState('');
  const [progress, setProgress] = useState(65);
  const [files, setFiles] = useState<File[]>([]);
  const [selectedDay, setSelectedDay] = useState(0);
  const [emptyChart, setEmptyChart] = useState(false);
  const path = window.location.pathname;

  return (
    <main className="container py-4" lang="en" dir="ltr">
      <header className="mb-4">
        <h1>BookIt shared components</h1>
        <p>
          {componentNames.length} components: role, props, live example, w code dyal l'isti3mal.
        </p>
        <p className="small text-secondary">
          Props huma l'information li kanmerro l component. Children howa l'mohtawa bin opening w
          closing tag. OnClick w onChange huma functions kayt3ayto mlli katw9e3 interaction. Les
          exemples hna local: ma kayn la API call la upload l serveur.
        </p>
        <nav aria-label="Component examples" className="d-flex flex-wrap gap-2">
          {componentNames.map((component) => (
            <a
              key={component}
              className="btn btn-outline-secondary btn-sm"
              href={`#component-${component}`}
            >
              {component}
            </a>
          ))}
        </nav>
      </header>

      <ComponentExample
        name="Button"
        description="Bouton dyal action. N9dro nbeddlo style dyalo, ndesactiviwh, wela nweriw fih loading."
        props={[
          'children: texte wela icon li kayban west bouton.',
          'variant: primary (default), secondary, soft, danger, link.',
          'type: button (default), submit, reset. Submit kayseft form.',
          'onClick: function katkhdem mlli nclickiw.',
          'disabled: kaybloqui click. loading: kayzid spinner w kaybloqui click.',
          'className w les props HTML dyal button bhal id, title w aria-label.',
        ]}
        code={
          '<Button variant="primary" onClick={() => setButtonMessage("Saved locally")}>\n  Save\n</Button>\n<Button disabled>Disabled</Button>\n<Button loading>Saving</Button>'
        }
      >
        <div className="d-flex flex-wrap gap-2">
          {buttonVariants.map((variant) => (
            <Button
              key={variant}
              variant={variant}
              onClick={() => setButtonMessage(`Clicked: ${variant}`)}
            >
              {variant}
            </Button>
          ))}
          <Button disabled>Disabled</Button>
          <Button loading>Loading</Button>
        </div>
        <p className="small mt-3 mb-0" role="status">
          {buttonMessage}
        </p>
      </ComponentExample>

      <ComponentExample
        name="Input"
        description="Champ dyal form b label merbot m3ah. Kay9der ybeyen hint w error."
        props={[
          'id w label: daroriyin. Label kaytrbet m3a input b id.',
          'type: text (default), email, password, number, search, date...',
          'value w onChange: bach page tcontroli chno kayn f input.',
          'hint: aide ta7t input. error: message w style dyal erreur.',
          'name: default howa id. Placeholder, required, disabled w ba9i props HTML supported.',
        ]}
        code={
          'const [name, setName] = useState("Meryem");\n\n<Input\n  id="name"\n  label="Full name"\n  value={name}\n  onChange={(event) => setName(event.target.value)}\n  error={name.trim() ? undefined : "Enter a name."}\n/>'
        }
      >
        <Input
          id="showcase-name"
          label="Full name"
          value={name}
          placeholder="Enter a name"
          hint="Mse7 l'ism bach tban erreur."
          error={name.trim() ? undefined : 'Enter a name.'}
          onChange={(event) => setName(event.target.value)}
        />
      </ComponentExample>

      <ComponentExample
        name="Select"
        description="Liste dyal choix. Options kanmerrohom f children."
        props={[
          'id, label, children: daroriyin. Children fihom option elements.',
          'value w onChange: l option selected w kifach nbeddloha.',
          'error: message dyal erreur. name: default howa id.',
          'Kay9bel props HTML dyal select bhal required, disabled, multiple w className.',
        ]}
        code={
          '<Select id="role" label="Role" value={role}\n  onChange={(event) => setRole(event.target.value)}>\n  <option value="student">Student</option>\n  <option value="admin">Admin</option>\n</Select>'
        }
      >
        <Select
          id="showcase-role"
          label="Role"
          value={role}
          onChange={(event) => setRole(event.target.value)}
        >
          <option value="student">Student</option>
          <option value="admin">Admin</option>
        </Select>
        <p className="small mt-2 mb-0">Selected: {role}</p>
      </ComponentExample>

      <ComponentExample
        name="Textarea"
        description="Champ dyal texte twil: description, note, reason..."
        props={[
          'id w label: daroriyin.',
          'value w onChange: bhal Input. Rows: nombre dyal lignes, default 3.',
          'error: message dyal erreur. name: default howa id.',
          'Kay9bel props HTML dyal textarea bhal maxLength, placeholder, required w disabled.',
        ]}
        code={
          '<Textarea id="notes" label="Notes" rows={3}\n  value={notes} onChange={(event) => setNotes(event.target.value)} />'
        }
      >
        <Textarea
          id="showcase-notes"
          label="Notes"
          value={notes}
          maxLength={200}
          onChange={(event) => setNotes(event.target.value)}
        />
        <p className="small mt-2 mb-0">{notes.length} / 200 characters</p>
      </ComponentExample>

      <ComponentExample
        name="Checkbox"
        description="Choix true wela false, bhal verification dyal eligibility."
        props={[
          'id w label: daroriyin. Label y9der ykon texte wela JSX.',
          'checked: true wela false. onChange: nqraw event.target.checked, machi value.',
          'name: default howa id. Disabled, required w className supported.',
          'Type deja checkbox: ma khassnach nmerroh.',
        ]}
        code={
          '<Checkbox id="verified" label="Verified student"\n  checked={checked}\n  onChange={(event) => setChecked(event.target.checked)} />'
        }
      >
        <Checkbox
          id="showcase-checked"
          label="Verified student"
          checked={checked}
          onChange={(event) => setChecked(event.target.checked)}
        />
        <p className="small mt-2 mb-0" role="status">
          Checked: {String(checked)}
        </p>
      </ComponentExample>

      <ComponentExample
        name="Card"
        description="Container li kayjme3 content f bloc. Kayzid card-body bo7do."
        props={[
          'children: content li bghina n7etto west card.',
          'className: bhal h-100 wela card-dark.',
          'Kay9bel props HTML dyal div bhal id, role w onClick.',
        ]}
        code={
          '<Card className="h-100">\n  <h3>Room details</h3>\n  <p>Capacity: 8 students</p>\n</Card>'
        }
      >
        <div className="row g-3">
          <div className="col-12 col-md-6">
            <Card>
              <h3 className="h6">Normal card</h3>
              <p className="mb-0">Room details</p>
            </Card>
          </div>
          <div className="col-12 col-md-6">
            <Card className="card-dark">
              <p className="mb-0">Dark card</p>
            </Card>
          </div>
        </div>
      </ComponentExample>

      <ComponentExample
        name="StatusBadge"
        description="Petit label kaybeyen status b couleur. Ma kaybeddelch status dyal data."
        props={[
          'variant: darori, khaso ykon wa7ed men les statuts li ta7t.',
          'children: texte li ghadi yban, y9der ykon traduit. Variant kayb9a b English b7al Approved.',
        ]}
        code={
          '<StatusBadge variant="Approved">Approved</StatusBadge>\n<StatusBadge variant="Pending">En attente</StatusBadge>'
        }
      >
        <div className="d-flex flex-wrap gap-2">
          {statuses.map((status) => (
            <StatusBadge key={status} variant={status}>
              {status}
            </StatusBadge>
          ))}
        </div>
      </ComponentExample>

      <ComponentExample
        name="Alert"
        description="Message d'information, success, warning wela erreur."
        props={[
          'variant: info (default), success, warning, danger.',
          'children: message wela JSX b title, paragraph, button...',
          'Danger kayst3mel role="alert". Les autres kayst3mlo role="status".',
        ]}
        code={
          '<Alert variant="success">Saved successfully.</Alert>\n<Alert variant="danger">Could not save.</Alert>'
        }
      >
        <Alert variant="info">Information message.</Alert>
        <Alert variant="success">Success message.</Alert>
        <Alert variant="warning">Warning message.</Alert>
        <Alert variant="danger">Error message.</Alert>
      </ComponentExample>

      <ComponentExample
        name="PageHeader"
        description="Titre dyal page, description w place dyal les actions."
        props={[
          'title: darori. Description: facultative.',
          'actions: JSX, bhal Button wela groupe dyal buttons.',
          'titleAs: h1 (default), h2 wela h3. Hna h3 bach page tb9a fiha h1 wa7ed.',
        ]}
        code={
          '<PageHeader title="Campus rooms" description="Manage rooms."\n  actions={<Button onClick={openRoomForm}>Add room</Button>} />'
        }
      >
        <PageHeader
          title="Campus rooms"
          titleAs="h3"
          description="Manage rooms and availability."
          actions={
            <Button onClick={() => setHeaderMessage('Header action clicked.')}>Try action</Button>
          }
        />
        {headerMessage && <p role="status">{headerMessage}</p>}
      </ComponentExample>

      <ComponentExample
        name="StatCard"
        description="Card dyal chiffre important, b label w hint. Katst3mel Card men dakhel."
        props={[
          'label: smiya dyal statistique.',
          'value: number wela string, bhal 24 wela 85%.',
          'hint: explication sghira, facultative.',
        ]}
        code={'<StatCard label="Today bookings" value={24} hint="Across all rooms" />'}
      >
        <StatCard label="Today bookings" value={24} hint="Across all campus rooms" />
      </ComponentExample>

      <ComponentExample
        name="Spinner"
        description="Indicateur belli data mazal katloadi."
        props={[
          'label: texte dyal loading. Default: Loading…',
          'Ma kayjibch data bo7do; page hiya li kat9errer imta twerih.',
        ]}
        code={'<Spinner label="Loading users…" />'}
      >
        <Spinner label="Loading users…" />
      </ComponentExample>

      <ComponentExample
        name="EmptyState"
        description="Content kayban mlli ma kayna ta data wela ta resultat."
        props={[
          'title: darori.',
          'description: texte explicatif, facultatif.',
          'action: JSX, bhal bouton bach nzido room.',
        ]}
        code={
          '<EmptyState title="No rooms yet" description="Add your first room."\n  action={<Button onClick={openRoomForm}>Add room</Button>} />'
        }
      >
        <EmptyState
          title="No rooms yet"
          description="No records in this local example."
          action={
            <Button onClick={() => setEmptyMessage('Empty-state action clicked.')}>
              Try action
            </Button>
          }
        />
        {emptyMessage && <p role="status">{emptyMessage}</p>}
      </ComponentExample>

      <ComponentExample
        name="Table"
        description="Table generique: page kat3tih rows w kifach yrenderi kol colonne."
        props={[
          'caption: smiya accessible dyal table. Columns: key, header w render(row) l kol colonne.',
          'rows: array dyal data. GetRowKey: function katrje3 id unique l kol row.',
          'loading w loadingLabel: bach nweriw Spinner. EmptyMessage: ila rows khawya.',
          'mobileRender: rendu dyal row f telephone. Ila ma 3tinahch, table katb9a scrollable.',
        ]}
        code={
          'const columns = [\n  { key: "name", header: "Name", render: (user) => user.name },\n  { key: "role", header: "Role", render: (user) => user.role },\n];\n\n<Table caption="Users" rows={users} columns={columns}\n  getRowKey={(user) => user.id} emptyMessage="No users found." />'
        }
      >
        <div className="mb-3">
          <Select
            id="showcase-table-mode"
            label="Table state"
            value={tableMode}
            onChange={(event) => setTableMode(event.target.value)}
          >
            <option value="data">With data</option>
            <option value="empty">Empty</option>
            <option value="loading">Loading</option>
          </Select>
        </div>
        <Table
          caption="Example users"
          rows={tableMode === 'empty' ? [] : users}
          getRowKey={(user) => user.id}
          loading={tableMode === 'loading'}
          loadingLabel="Loading example users…"
          emptyMessage="No users found."
          columns={[
            {
              key: 'name',
              header: 'Name',
              render: (user) => user.name,
            },
            {
              key: 'role',
              header: 'Role',
              render: (user) => user.role,
            },
            {
              key: 'status',
              header: 'Status',
              render: (user) => <StatusBadge variant={user.status}>{user.status}</StatusBadge>,
            },
          ]}
          mobileRender={(user) => (
            <Card>
              <strong>{user.name}</strong>
              <p className="mb-0">
                {user.role} · {user.status}
              </p>
            </Card>
          )}
        />
      </ComponentExample>

      <ComponentExample
        name="Modal"
        description="Fenetre fo9 page. Open katcontroli wach hiya ma7lola."
        props={[
          'open, title, children w onClose: daroriyin.',
          'footer: JSX dyal actions ta7t. CloseLabel: smiya accessible dyal bouton X.',
          'busy: kaybloqui les demandes de fermeture. Les champs west modal khas page tdesactivihom ila 7tajat.',
          'Modal kayst3mel dialog HTML: Escape, backdrop w bouton X kaytlbo onClose. Parent khaso ydir open=false.',
        ]}
        code={
          'const [open, setOpen] = useState(false);\n\n<Button onClick={() => setOpen(true)}>Open modal</Button>\n<Modal open={open} title="Room details" onClose={() => setOpen(false)}>\n  <p>Modal content</p>\n</Modal>'
        }
      >
        <Button onClick={() => setModalOpen(true)}>Open modal</Button>
        <Modal
          open={modalOpen}
          title="Modal example"
          onClose={() => setModalOpen(false)}
          footer={
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Close modal
            </Button>
          }
        >
          <Input
            id="showcase-modal-note"
            label="Note"
            value={modalNote}
            onChange={(event) => setModalNote(event.target.value)}
          />
        </Modal>
      </ComponentExample>

      <ComponentExample
        name="ConfirmDialog"
        description="Confirmation 9bel action. Kayst3mel Modal w Button men dakhel."
        props={[
          'open, title, children, onCancel w onConfirm: daroriyin.',
          'confirmLabel, cancelLabel w closeLabel: textes dyal buttons.',
          'confirmDisabled: kaybloqui confirmation. Busy: loading w fermeture bloquee.',
          'OnConfirm ma kayseddch dialog bo7do: parent kaydir open=false mlli action tenja7.',
        ]}
        code={
          '<ConfirmDialog open={confirmOpen} title="Confirm action?"\n  onCancel={() => setConfirmOpen(false)}\n  onConfirm={confirmAction} confirmLabel="Confirm">\n  <p>Check the details before continuing.</p>\n</ConfirmDialog>'
        }
      >
        <Button
          variant="danger"
          onClick={() => {
            setAcknowledged(false);
            setConfirmMessage('');
            setConfirmOpen(true);
          }}
        >
          Open confirmation
        </Button>
        {confirmMessage && (
          <p className="mt-3 mb-0" role="status">
            {confirmMessage}
          </p>
        )}
        <ConfirmDialog
          open={confirmOpen}
          title="Confirm local example?"
          confirmLabel="Confirm"
          cancelLabel="Cancel"
          confirmDisabled={!acknowledged}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            setConfirmMessage('Confirmed locally. No server data changed.');
          }}
        >
          <Checkbox
            id="showcase-confirm-check"
            label="I checked the details"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
          />
        </ConfirmDialog>
      </ComponentExample>

      <ComponentExample
        name="Icon"
        description="SVG icons dyal projet. Ma kay7tajch library dyal icons."
        props={[
          'name: darori; khaso ykon men les noms li ta7t.',
          'size: taille b pixels, default 18.',
          'Icon decorative: ila bouton fih ghir icon, khas Button ykon 3ndo aria-label.',
        ]}
        code={
          '<Icon name="plus" size={20} />\n<Button aria-label="Search"><Icon name="search" /></Button>'
        }
      >
        <div className="d-flex flex-wrap gap-4">
          {iconNames.map((icon) => (
            <span key={icon} className="d-grid gap-2 text-center">
              <span>
                <Icon name={icon} size={24} />
              </span>
              <small>{icon}</small>
            </span>
          ))}
        </div>
      </ComponentExample>

      <ComponentExample
        name="Brand"
        description="Logo BookIt b lien. Kanst3mloh f header w sidebar."
        props={[
          'href: destination dyal lien. Default: /.',
          'onNavigate: callback facultatif bach router ycontrole navigation. Click normal kaytintercepta ila callback kayn.',
        ]}
        code={'<Brand href="#overview" onNavigate={() => setPage("overview")} />'}
      >
        <Brand href="#component-Brand" onNavigate={() => setBrandMessage('BookIt link clicked.')} />
        {brandMessage && (
          <p className="mt-2 mb-0" role="status">
            {brandMessage}
          </p>
        )}
      </ComponentExample>

      <ComponentExample
        name="Avatar"
        description="Photo wela initials dyal user. Ila photo ma khdematch, initials kayb9aw."
        props={[
          'name: darori; kanstkherjo menno initials w smiya accessible.',
          'src: URL dyal image, facultatif.',
          'size: taille b pixels, default 36. Ila name khawi, kayban ?.',
        ]}
        code={
          '<Avatar name="Meryem L." size={56} />\n<Avatar name="Adam R." src="/images/adam.jpg" />'
        }
      >
        <div className="d-flex flex-wrap align-items-center gap-3">
          <Avatar name="Meryem L." size={56} />
          <Avatar name="Adam R." />
          <Avatar name="" />
        </div>
      </ComponentExample>

      <ComponentExample
        name="ProgressBar"
        description="Pourcentage dyal progression. Component kayaffichi valeur; ma kay7sebch upload bo7do."
        props={[
          'value: number bin 0 w 100. Les valeurs kharej had range kayt7eddo.',
          'label: darori, kaychre7 chno kayt9adem.',
          'showValue: true par defaut; false bach nkhbiw texte dyal pourcentage.',
        ]}
        code={
          '<ProgressBar label="Import progress" value={65} />\n<ProgressBar label="Import progress" value={65} showValue={false} />'
        }
      >
        <ProgressBar label="Example progress" value={progress} />
        <label className="form-label mt-3" htmlFor="showcase-progress">
          Change progress
        </label>
        <input
          id="showcase-progress"
          className="form-range"
          type="range"
          min="0"
          max="100"
          value={progress}
          onChange={(event) => setProgress(Number(event.target.value))}
        />
      </ComponentExample>

      <ComponentExample
        name="FileUpload"
        description="Selection w validation dyal files f navigateur. Ma kayseft ta fichier l backend."
        props={[
          'id, label w onFilesChange: daroriyin. Callback kaywselha File[].',
          'accept: extensions wela MIME types. Default: .png,.jpg,.jpeg,.pdf.',
          'maxSizeMB: limite l kol fichier, default 5 MB. Multiple: false par defaut.',
          'disabled: kaybloqui selection. HelpText: aide ta7t champ.',
          'errorMessages: object fih type w size bach nterjmo les erreurs.',
          'Ila fichier invalide, selection katresetta w callback kaywselha array khawya.',
        ]}
        code={
          'const [files, setFiles] = useState<File[]>([]);\n\n<FileUpload id="room-files" label="Room files"\n  accept=".png,.jpg,.pdf" maxSizeMB={2} multiple\n  onFilesChange={setFiles} />'
        }
      >
        <FileUpload
          id="showcase-files"
          label="Choose example files"
          accept=".png,.jpg,.pdf"
          maxSizeMB={2}
          multiple
          onFilesChange={setFiles}
          helpText="PNG, JPG or PDF. Maximum 2 MB per file. Selection only."
        />
        <p className="small mt-3 mb-0" role="status">
          Selected files: {files.length}
        </p>
        {files.length > 0 && (
          <ul className="small mt-2">
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`}>{file.name}</li>
            ))}
          </ul>
        )}
      </ComponentExample>

      <ComponentExample
        name="BarChart"
        description="Graphique b colonnes, mersoum b SVG bla chart library."
        props={[
          'title w items: daroriyin. Items: array dyal { label, value }.',
          'emptyMessage: message ila items khawya. FormatValue: function bach nformatiw chiffres.',
          'highlightIndex: colonne highlighted. Badge: petit texte f titre.',
          'selectedIndex w onSelect: bach graphique yweli interactif. onSelect kaywselha index.',
        ]}
        code={
          'const [selectedDay, setSelectedDay] = useState(0);\nconst items = [{ label: "Mon", value: 8 }, { label: "Tue", value: 12 }];\n\n<BarChart title="Weekly bookings" items={items}\n  selectedIndex={selectedDay} onSelect={setSelectedDay} />'
        }
      >
        <div className="mb-3">
          <Checkbox
            id="showcase-empty-chart"
            label="Show empty chart"
            checked={emptyChart}
            onChange={(event) => setEmptyChart(event.target.checked)}
          />
        </div>
        <BarChart
          title="Weekly bookings"
          items={emptyChart ? [] : bookings}
          selectedIndex={selectedDay}
          onSelect={setSelectedDay}
          badge="Demo"
          emptyMessage="No bookings to display."
        />
        {!emptyChart && (
          <p className="small mt-3 mb-0" role="status">
            Selected: {bookings[selectedDay].label} · {bookings[selectedDay].value} bookings
          </p>
        )}
      </ComponentExample>

      <ComponentExample
        name="Sidebar"
        description="Navigation li f janb. AppLayout kayst3mel had component men dakhel."
        props={[
          'items: array dyal liens. Kol item fih label, href, w icon facultatif.',
          'Item y9der ykon fih group (workspace/tools), badge (number) w mobile (boolean). Mobile kayst3mlo AppLayout.',
          'activeHref: lien li khaso yban active. HomeHref: destination dyal Brand.',
          'onLinkClick(event, href): page/router kay9errer chno yw9e3 mlli nclickiw. OnHome: action dyal Brand.',
          'labels: workspace w timezone daroriyin; tools w connection facultatifin.',
        ]}
        code={
          '<Sidebar items={navigation} activeHref={activeHref}\n  homeHref="#overview" onHome={() => setActiveHref("#overview")}\n  onLinkClick={(event, href) => {\n    event.preventDefault();\n    setActiveHref(href);\n  }}\n  labels={{ workspace: "Workspace", timezone: "Campus timezone" }} />'
        }
      >
        <p className="small">Clicki 3la liens bach tchofi active state.</p>
        <iframe
          title="Sidebar live example"
          src={`${path}?showcase=sidebar`}
          height="460"
          className="w-100 border rounded"
          loading="lazy"
        />
      </ComponentExample>

      <ComponentExample
        name="AppLayout"
        description="Structure kamla: header, Sidebar, main, footer w navigation dyal mobile. Content dyal page kayji f children."
        props={[
          'children w navigation: daroriyin. Navigation katst3mel nafs structure dyal items f Sidebar.',
          'activeHref: section actuelle. HeaderActions: JSX bhal language buttons wela Avatar.',
          'breadcrumb: texte wela JSX dyal chemin. Direction: ltr (default) wela rtl.',
          'onSelect(href): callback bach nrebto navigation m3a router. Bla callback, liens kaykhdmo b href dyalhom.',
          'labels: textes dyal skip, menu, workspace, timezone w footer; tools, connection w more facultatifin.',
        ]}
        code={
          '<AppLayout navigation={navigation} activeHref={activeHref}\n  onSelect={setActiveHref} breadcrumb="Campus / Overview"\n  headerActions={<Avatar name="Admin" />}>\n  <PageHeader title="Overview" />\n  <Card>Page content</Card>\n</AppLayout>'
        }
      >
        <p className="small">
          Jereb liens w LTR/RTL. F telephone, jereb menu. Had demo ma katbeddel ta admin page.
        </p>
        <a href={`${path}?showcase=layout`} target="_blank" rel="noopener noreferrer">
          Open full layout example
        </a>
        <iframe
          title="AppLayout live example"
          src={`${path}?showcase=layout`}
          height="700"
          className="w-100 border rounded mt-3"
          loading="lazy"
        />
      </ComponentExample>
    </main>
  );
}

function SidebarExample() {
  const [activeHref, setActiveHref] = useState('#overview');
  return (
    <div className="card-dark" lang="en" dir="ltr">
      <Sidebar
        items={navigation}
        activeHref={activeHref}
        homeHref="#overview"
        onHome={() => setActiveHref('#overview')}
        onLinkClick={(event, href) => {
          event.preventDefault();
          setActiveHref(href);
        }}
        labels={{
          workspace: 'Workspace',
          timezone: 'Campus timezone',
          connection: 'Local example',
        }}
      />
    </div>
  );
}

function LayoutExample() {
  const [activeHref, setActiveHref] = useState('#overview');
  const [direction, setDirection] = useState<'ltr' | 'rtl'>('ltr');
  const title = navigation.find((item) => item.href === activeHref)?.label ?? 'Overview';
  return (
    <AppLayout
      navigation={navigation}
      activeHref={activeHref}
      onSelect={setActiveHref}
      direction={direction}
      breadcrumb={`Campus / ${title}`}
      headerActions={
        <>
          <Button
            variant="secondary"
            onClick={() => setDirection(direction === 'ltr' ? 'rtl' : 'ltr')}
          >
            {direction === 'ltr' ? 'Switch to RTL' : 'Switch to LTR'}
          </Button>
          <Avatar name="Admin" />
        </>
      }
    >
      <section id={activeHref.slice(1)}>
        <PageHeader
          title={title}
          description="Shared layout example. Navigation changes this local title."
        />
        <Card>
          <p className="mb-0">Content dyal {title} kayji hna f children dyal AppLayout.</p>
        </Card>
      </section>
    </AppLayout>
  );
}

export default function ComponentsShowcase() {
  const mode = new URLSearchParams(window.location.search).get('showcase');
  if (mode === 'sidebar') {
    return <SidebarExample />;
  }
  if (mode === 'layout') {
    return <LayoutExample />;
  }
  return <ComponentsCatalogue />;
}
