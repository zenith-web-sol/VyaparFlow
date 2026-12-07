import { CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { t } from '@/lib/i18n';

// Words + icon, never colour alone.
const STATUS = {
  completed: { label: 'Completed', icon: CheckCircle2, className: 'bg-success/15 text-foreground' },
  cancelled: { label: 'Cancelled', icon: XCircle, className: 'bg-muted text-foreground' },
};

export default function OrderStatusBadge({ status }) {
  const { label, icon: Icon, className } = STATUS[status] ?? STATUS.completed;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', className)}>
      <Icon size={13} aria-hidden="true" />
      {t(label)}
    </span>
  );
}
