import { cn, formatINR } from '@/lib/utils';

// "Owes Rs 1,250.50" or "No dues". The words carry the meaning, colour only helps.
export default function BalanceText({ customer }) {
  const owes = customer.balance > 0;
  const overLimit = customer.creditLimit != null && customer.balance > customer.creditLimit;
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-2">
      <span className={cn('tabular', owes ? 'font-semibold text-danger' : 'text-muted-foreground')}>
        {owes ? `Owes ${formatINR(customer.balance)}` : 'No dues'}
      </span>
      {overLimit && <span className="rounded-full bg-danger/15 px-2 py-0.5 text-xs font-semibold text-danger">Over limit</span>}
    </span>
  );
}
