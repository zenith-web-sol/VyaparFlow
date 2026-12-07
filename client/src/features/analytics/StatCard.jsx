import { cn } from '@/lib/utils';

// One headline number. The label says what it is, the hint adds context.
export default function StatCard({ label, value, hint, className }) {
  return (
    <div className={cn('rounded-xl border bg-card p-5 shadow-card', className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="tabular mt-1 font-heading text-2xl font-extrabold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
