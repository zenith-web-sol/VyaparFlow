import { ChevronLeft, ChevronRight } from 'lucide-react';
import AppButton from './AppButton';
import { t } from '@/lib/i18n';

// "Showing 1 to 20 of 57" plus Previous / Next. `pagination` is exactly what the
// API returns: { page, limit, total, pages }.
export default function Pagination({ pagination, onPageChange }) {
  const { page, limit, total, pages } = pagination;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p aria-live="polite" className="text-sm text-muted-foreground">
        Showing {from} to {to} of {total}
      </p>
      {pages > 1 && (
        <nav aria-label={t('Pagination')} className="flex items-center gap-2">
          <AppButton variant="secondary" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
            <ChevronLeft size={16} aria-hidden="true" />
            {t('Previous')}
          </AppButton>
          <span className="px-1 text-sm">
            Page {page} of {pages}
          </span>
          <AppButton variant="secondary" onClick={() => onPageChange(page + 1)} disabled={page >= pages}>
            {t('Next')}
            <ChevronRight size={16} aria-hidden="true" />
          </AppButton>
        </nav>
      )}
    </div>
  );
}
