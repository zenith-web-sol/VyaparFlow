import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

// Words + icon, never colour alone.
const STATUS = {
  ordered: { label: 'Ordered', icon: Clock, className: 'bg-warning/15 text-foreground' },
  received: { label: 'Received', icon: CheckCircle2, className: 'bg-success/15 text-foreground' },
  cancelled: { label: 'Cancelled', icon: XCircle, className: 'bg-muted text-foreground' },
};

export default function StatusBadge({ status }) {
  const { label, icon: Icon, className } = STATUS[status] ?? STATUS.ordered;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', className)}>
      <Icon size={13} aria-hidden="true" />
      {label}
    </span>
  );
}
