import { Link } from 'react-router-dom';
import Card from '../components/Card';
import PageHeader from '../components/PageHeader';

export default function Landing() {
  return (
    <section className="space-y-6 sm:space-y-8">
      <PageHeader title="Unitly">A simple QPI calculator for AdDU students.</PageHeader>
      <Card className="min-h-44 space-y-5">
        <p className="text-sm text-ink-muted">Landing page — coming soon.</p>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/calculator"
            className="inline-block rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-white shadow-raise transition-colors hover:bg-brand-hover"
          >
            Open calculator
          </Link>
          <Link
            to="/schedule"
            className="inline-block rounded-full px-5 py-2.5 text-sm font-medium text-brand ring-1 ring-line ring-inset transition-colors hover:bg-surface"
          >
            Make my schedule
          </Link>
        </div>
      </Card>
    </section>
  );
}
