import { formatDateTime } from '@/lib/utils';
import DataTable from '@/components/common/DataTable';
import { movementLabel } from './stockLabels';

// The stock ledger as a table. Used by the product history window and by the
// Stock history page. The sign (+ or -) and a hidden word carry the meaning, so
// it does not depend on colour.
export default function MovementsTable({ rows, showProduct = false, unit }) {
  const columns = [
    { key: 'date', header: 'Date', className: 'whitespace-nowrap', cell: (row) => formatDateTime(row.createdAt) },
    ...(showProduct
      ? [
          {
            key: 'product',
            header: 'Product',
            cell: (row) => (
              <>
                <p className="font-medium">{row.product?.name ?? 'Deleted product'}</p>
                <p className="text-xs text-muted-foreground">{row.product?.sku}</p>
              </>
            ),
          },
        ]
      : []),
    {
      key: 'change',
      header: 'Change',
      align: 'right',
      className: 'tabular whitespace-nowrap',
      cell: (row) => {
        const up = row.quantityChange > 0;
        const rowUnit = unit ?? row.product?.unit ?? '';
        return (
          <span className={up ? 'font-semibold text-success' : 'font-semibold text-danger'}>
            <span className="sr-only">{up ? 'Added ' : 'Removed '}</span>
            {up ? '+' : '-'}
            {Math.abs(row.quantityChange)} {rowUnit}
          </span>
        );
      },
    },
    { key: 'balance', header: 'Stock after', align: 'right', className: 'tabular whitespace-nowrap', cell: (row) => row.stockAfter },
    { key: 'reason', header: 'Reason', cell: (row) => movementLabel(row) },
    { key: 'by', header: 'By', cell: (row) => row.createdBy?.name ?? '-' },
    {
      key: 'note',
      header: 'Note',
      className: 'max-w-[16rem] text-muted-foreground',
      cell: (row) => row.note ?? '',
    },
  ];

  return (
    <DataTable
      caption="Stock history"
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.id}
      minWidth={showProduct ? '52rem' : '44rem'}
    />
  );
}
