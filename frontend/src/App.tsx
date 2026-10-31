import BaseComponents from './preview/BaseComponents';
import DataComponents from './preview/DataComponents';
import LayoutPreview from './preview/LayoutPreview';
import MediaComponents from './preview/MediaComponents';
import OverviewPreview from './preview/OverviewPreview';

const preview = new URLSearchParams(window.location.search).get('preview');

export default function App() {
  if (preview === 'layout') return <LayoutPreview />;
  if (preview === 'combined') return <LayoutPreview combined />;
  if (preview !== 'components') return <OverviewPreview />;

  return (
    <main className="container py-4">
      <header className="mb-4">
        <h1>Shared components</h1>
        <p>
          <a href="/">Overview preview</a>
        </p>
        <p className="text-secondary">
          22 components · individual examples first, combined example last.
        </p>
      </header>

      <BaseComponents />
      <DataComponents />
      <MediaComponents />

      <section id="combined-example" aria-labelledby="combined-title" className="mt-5">
        <h2 id="combined-title" className="mb-4">
          Combined example
        </h2>
        <p>
          <a href="?preview=combined" target="_blank" rel="noopener noreferrer">
            Open combined preview
          </a>
        </p>
        <iframe
          title="Combined components preview"
          src="?preview=combined"
          height="1000"
          className="w-100 border rounded-3"
          loading="lazy"
        />
      </section>
    </main>
  );
}
