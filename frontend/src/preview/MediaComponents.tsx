import { useState } from 'react';
import {
  Avatar,
  BarChart,
  Brand,
  Button,
  Card,
  Checkbox,
  FileUpload,
  Icon,
  Input,
  ProgressBar,
} from '../components';
import { previewBookings, previewIcons } from './data';

export default function MediaComponents() {
  const [brandMessage, setBrandMessage] = useState('');
  const [avatarName, setAvatarName] = useState('Meryem L.');
  const [progress, setProgress] = useState(65);
  const [selectedDay, setSelectedDay] = useState(0);
  const [emptyChart, setEmptyChart] = useState(false);
  const [files, setFiles] = useState<File[]>([]);

  return (
    <div id="last-batch" className="row g-4 mb-4">
      <div className="col-12">
        <Card>
          <h2>Icon</h2>
          <div className="d-flex flex-wrap gap-4">
            {previewIcons.map((name) => (
              <span key={name} className="d-grid gap-2 text-center">
                <span>
                  <Icon name={name} size={24} />
                </span>
                <small>{name}</small>
              </span>
            ))}
          </div>
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>Brand</h2>
          <Brand
            href="#last-batch"
            onNavigate={() => setBrandMessage('Brand navigation clicked.')}
          />
          {brandMessage && (
            <p className="small mt-3 mb-0" role="status">
              {brandMessage}
            </p>
          )}
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>Avatar</h2>
          <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
            <Avatar name={avatarName} size={56} />
            <Avatar name="Adam R." />
            <Avatar name="" />
          </div>
          <Input
            id="single-avatar-name"
            label="Avatar name"
            value={avatarName}
            onChange={(event) => setAvatarName(event.target.value)}
          />
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>ProgressBar</h2>
          <ProgressBar label="Example progress" value={progress} />
          <div className="d-flex flex-wrap gap-2 mt-3">
            <Button
              variant="secondary"
              onClick={() => setProgress((value) => Math.max(0, value - 10))}
            >
              Decrease
            </Button>
            <Button onClick={() => setProgress((value) => Math.min(100, value + 10))}>
              Increase
            </Button>
            <Button variant="link" onClick={() => setProgress(0)}>
              Reset
            </Button>
          </div>
        </Card>
      </div>

      <div className="col-12 col-md-6">
        <Card className="h-100">
          <h2>FileUpload</h2>
          <FileUpload
            id="single-files"
            label="Choose preview files"
            accept=".png,.jpg,.jpeg,.pdf"
            maxSizeMB={2}
            multiple
            onFilesChange={setFiles}
            helpText="JPG, PNG or PDF · Maximum 2 MB per file."
          />
          <p className="small text-secondary mt-3 mb-0">Selection only. No files are uploaded.</p>
          {files.length > 0 && (
            <ul className="small mt-2 mb-0">
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`}>{file.name}</li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="col-12">
        <Card>
          <h2>BarChart</h2>
          <div className="mb-3">
            <Checkbox
              id="single-empty-chart"
              label="Show empty chart"
              checked={emptyChart}
              onChange={(event) => setEmptyChart(event.target.checked)}
            />
          </div>
          <BarChart
            title="Weekly bookings"
            items={emptyChart ? [] : previewBookings}
            selectedIndex={selectedDay}
            onSelect={setSelectedDay}
            emptyMessage="No bookings to display."
          />
          {!emptyChart && (
            <p className="small text-secondary mt-3 mb-0" role="status">
              Selected: {previewBookings[selectedDay].label} · {previewBookings[selectedDay].value}{' '}
              bookings
            </p>
          )}
        </Card>
      </div>

      <div className="col-12">
        <h2>AppLayout</h2>
        <p>
          <a href="?preview=layout" target="_blank" rel="noopener noreferrer">
            Open layout preview
          </a>
        </p>
        <iframe
          title="AppLayout preview"
          src="?preview=layout"
          height="620"
          className="w-100 border rounded-3"
          loading="lazy"
        />
      </div>
    </div>
  );
}
