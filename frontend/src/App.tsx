import BaseComponents from './preview/BaseComponents';
import CombinedExample from './preview/CombinedExample';
import DataComponents from './preview/DataComponents';

export default function App() {
  return (
    <main className="container py-4">
      <header className="mb-4">
        <h1>Shared components</h1>
        <p className="text-secondary">
          15 components · individual examples first, combined example last.
        </p>

      </header>

      <BaseComponents />
      <DataComponents />

      <section id="combined-example" aria-labelledby="combined-title" className="mt-5">
        <h2 id="combined-title" className="mb-4">
          Combined example
        </h2>
        <CombinedExample />
      </section>
    </main>
  );
}
