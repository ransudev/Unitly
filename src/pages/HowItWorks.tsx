import Card from '../components/Card';
import PageHeader from '../components/PageHeader';

export default function HowItWorks() {
  return (
    <section className="space-y-6 sm:space-y-8">
      <PageHeader title="How QPI Works" />
      <Card className="min-h-44">
        <p className="text-sm text-ink-muted">Explanation — coming soon.</p>
      </Card>
    </section>
  );
}
