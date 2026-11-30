import Card from '../components/Card';
import PageHeader from '../components/PageHeader';

export default function Calculator() {
  return (
    <section className="space-y-6 sm:space-y-8">
      <PageHeader title="Calculator" />
      <Card className="min-h-44">
        <p className="text-sm text-ink-muted">Calculator — coming soon.</p>
      </Card>
    </section>
  );
}
