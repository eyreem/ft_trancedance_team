import { useState } from 'react';
import { Alert, BarChart, Button, Card, FileUpload, Icon, ProgressBar } from '../components';
import { previewBookings } from './data';

export default function WorkspaceTools() {
  const [selectedDay, setSelectedDay] = useState(0);
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState(0);
  const [fileInputKey, setFileInputKey] = useState(0);

  function chooseFiles(selected: File[]) {
    setFiles(selected);
    setProgress(0);
  }

  function resetFiles() {
    setFiles([]);
    setProgress(0);
    setFileInputKey((value) => value + 1);
  }

  return (
    <>
      <section id="reports" className="mb-4">
        <h2>Reports</h2>
        <Card>
          <BarChart
            title="Weekly bookings"
            items={previewBookings}
            selectedIndex={selectedDay}
            onSelect={setSelectedDay}
          />
          <p className="small mt-3 mb-0" role="status">
            {previewBookings[selectedDay].label}: {previewBookings[selectedDay].value} bookings
          </p>
        </Card>
      </section>

      <section id="files" className="mb-4">
        <h2>Files</h2>
        <Card>
          <FileUpload
            key={fileInputKey}
            id="workspace-files"
            label="Room files"
            accept=".png,.jpg,.jpeg,.pdf"
            maxSizeMB={10}
            multiple
            onFilesChange={chooseFiles}
            helpText="JPG, PNG or PDF · Maximum 10 MB per file."
          />
          <p className="small text-secondary mt-3">
            Local preview only. Files are not sent to a server.
          </p>
          {files.length > 0 && (
            <ul className="small">
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`}>
                  <Icon name="file" /> {file.name}
                </li>
              ))}
            </ul>
          )}
          <ProgressBar value={progress} label="Preview progress" />
          <div className="d-flex flex-wrap gap-2 mt-3">
            <Button
              disabled={!files.length || progress === 100}
              onClick={() => setProgress((value) => Math.min(100, value + 25))}
            >
              <Icon name="plus" /> Advance preview
            </Button>
            <Button variant="secondary" onClick={resetFiles}>
              Reset files
            </Button>
          </div>
          {progress === 100 && (
            <div className="mt-3">
              <Alert variant="success">Preview complete. No files were uploaded.</Alert>
            </div>
          )}
        </Card>
      </section>
    </>
  );
}
