import { useId, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatINR } from '@/lib/utils';
import { formatBucket, formatBucketLong, formatCompactINR } from '@/lib/chartFormat';
import DataTable from '@/components/common/DataTable';

// A money-over-time chart with a table view of the same numbers.
//   <TrendChart title="Sales, last 7 days" data={rows} series={[{ key: 'revenue', label: 'Sales', color: 'var(--series-1)' }]} type="bar" />
// - one series: no legend (the title names it). Two or more: a legend, and the
//   lines also differ in dash style, so colour is never the only clue.
// - "View as table" shows the same figures as a real table (also the screen
//   reader route; the chart itself is hidden from assistive tech).
export default function TrendChart({ title, data, series, type = 'line', height = 280 }) {
  const [asTable, setAsTable] = useState(false);
  const headingId = useId();
  const tickStyle = { fill: 'var(--muted-foreground)', fontSize: 12 };
  const hasData = data.some((row) => series.some((s) => row[s.key] > 0));

  const columns = [
    { key: 'date', header: 'Date', cell: (row) => formatBucketLong(row.date) },
    ...series.map((s) => ({ key: s.key, header: s.label, align: 'right', className: 'tabular', cell: (row) => formatINR(row[s.key]) })),
  ];

  const tooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="rounded-md border bg-card px-3 py-2 text-sm shadow-card">
        <p className="font-medium">{formatBucketLong(label)}</p>
        {payload.map((item) => (
          <p key={item.dataKey} className="tabular flex items-center gap-2">
            <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} />
            <span className="text-muted-foreground">{item.name}:</span> {formatINR(item.value)}
          </p>
        ))}
      </div>
    );
  };

  const common = {
    data,
    margin: { top: 8, right: 8, bottom: 0, left: 0 },
  };
  const axes = (
    <>
      <CartesianGrid stroke="var(--border)" vertical={false} />
      <XAxis dataKey="date" tickFormatter={formatBucket} tick={tickStyle} tickLine={false} axisLine={{ stroke: 'var(--border)' }} minTickGap={24} />
      <YAxis tickFormatter={formatCompactINR} tick={tickStyle} tickLine={false} axisLine={false} width={56} />
      <Tooltip content={tooltip} cursor={{ stroke: 'var(--border)', fill: 'var(--muted)', fillOpacity: 0.5 }} />
      {series.length > 1 && <Legend wrapperStyle={{ fontSize: 13, color: 'var(--foreground)' }} />}
    </>
  );

  return (
    <section aria-labelledby={headingId} className="rounded-xl border bg-card p-5 shadow-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="font-heading text-lg font-bold">
          {title}
        </h2>
        <button
          type="button"
          aria-pressed={asTable}
          onClick={() => setAsTable((value) => !value)}
          className="inline-flex min-h-11 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted"
        >
          {asTable ? 'View as chart' : 'View as table'}
        </button>
      </div>

      {asTable ? (
        <div className="max-h-80 overflow-y-auto">
          <DataTable caption={title} columns={columns} rows={data} getRowKey={(row) => row.date} minWidth="20rem" />
        </div>
      ) : !hasData ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No sales in this period yet.</p>
      ) : (
        <div aria-hidden="true" style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            {type === 'bar' ? (
              <BarChart {...common}>
                {axes}
                {series.map((s) => (
                  <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={36} />
                ))}
              </BarChart>
            ) : (
              <LineChart {...common}>
                {axes}
                {series.map((s, index) => (
                  <Line
                    key={s.key}
                    dataKey={s.key}
                    name={s.label}
                    type="monotone"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeDasharray={index === 0 ? undefined : '6 4'}
                    dot={data.length <= 31 ? { r: 3, strokeWidth: 2, fill: 'var(--card)' } : false}
                    activeDot={{ r: 5 }}
                  />
                ))}
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
