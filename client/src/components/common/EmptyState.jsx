import { cn } from '@/lib/utils';

// Shown when a list or page has nothing in it yet. Say what is missing and what
// to do about it. `as` sets the heading level to fit the page outline.
export default function EmptyState({ icon: Icon, title, description, action, as: Heading = 'h2', className }) {
  return (
    <div className={cn('flex flex-col items-center rounded-xl border border-dashed px-6 py-12 text-center', className)}>
      {Icon && (
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Icon size={22} aria-hidden="true" />
        </span>
      )}
      <Heading className="font-heading text-lg font-bold">{title}</Heading>
      {description && <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
