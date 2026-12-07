import { cn } from '@/lib/utils';

// One table for the whole app. Describe the columns, pass the rows:
//
//   const columns = [
//     { key: 'name', header: 'Name', cell: (row) => row.name },
//     { key: 'price', header: 'Price', align: 'right', cell: (row) => formatINR(row.price) },
//   ];
//   <DataTable caption="Products" columns={columns} rows={rows} getRowKey={(row) => row.id} />
//
// Accessibility: a real <table> with a caption and column headers. On narrow
// screens it scrolls sideways, and the scroll area can be reached by keyboard.
export default function DataTable({ columns, rows, getRowKey, caption, minWidth = '36rem', rowClassName }) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="overflow-x-auto rounded-xl border bg-card shadow-card"
    >
      <table className="w-full text-sm" style={{ minWidth }}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b bg-muted/50 text-start">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn('px-4 py-3 font-semibold', column.align === 'right' && 'text-end', column.headerClassName)}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={getRowKey(row)} className={rowClassName?.(row)}>
              {columns.map((column) => (
                <td key={column.key} className={cn('px-4 py-3', column.align === 'right' && 'text-end', column.className)}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
