import { useState } from 'react';
import { AlertCircle, History } from 'lucide-react';
import { useApiList } from '@/hooks/useApiList';
import Dialog from '@/components/common/Dialog';
import EmptyState from '@/components/common/EmptyState';
import AppButton from '@/components/common/AppButton';
import Pagination from '@/components/common/Pagination';
import { TableSkeleton } from '@/components/common/Skeletons';
import { listProductMovements } from './stockApi';
import MovementsTable from './MovementsTable';

// Every change to one product's stock, newest first.
export default function ProductHistoryDialog({ product, onClose }) {
  const [page, setPage] = useState(1);
  const list = useApiList(listProductMovements, { productId: product.id, page, limit: 10 });

  return (
    <Dialog
      title={`Stock history: ${product.name}`}
      description={`${product.sku}. In stock now: ${product.stock} ${product.unit}.`}
      onClose={onClose}
      size="lg"
    >
      {!list.data && list.loading && <TableSkeleton rows={4} columns={5} />}

      {list.error && (
        <EmptyState
          as="p"
          icon={AlertCircle}
          title="Could not load the history"
          description={list.error}
          action={<AppButton onClick={list.reload}>Try again</AppButton>}
        />
      )}

      {list.data && !list.error && list.data.items.length === 0 && (
        <EmptyState
          as="p"
          icon={History}
          title="No stock changes yet"
          description="Every time stock goes up or down, it is listed here."
        />
      )}

      {list.data && !list.error && list.data.items.length > 0 && (
        <div aria-busy={list.loading} className={list.loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <MovementsTable rows={list.data.items} unit={product.unit} />
          <Pagination pagination={list.data.pagination} onPageChange={setPage} />
        </div>
      )}

      <div className="mt-5 flex justify-end">
        <AppButton variant="secondary" onClick={onClose} data-autofocus>
          Close
        </AppButton>
      </div>
    </Dialog>
  );
}
