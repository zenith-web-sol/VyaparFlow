import { BellRing } from 'lucide-react';

// A sample order, drawn like the bill a wholesaler hands over the counter.
// Every figure is invented sample data and the arithmetic is consistent:
//   12 x 1,850 = 22,200 | 6 x 2,100 = 12,600 | 5 x 3,300 = 16,500
//   subtotal 51,300 - 5% discount 2,565 = total 48,735
// The markup shows the FINISHED state. The hero's GSAP timeline plays it in from
// nothing, so with reduced motion (or before scripts load) everything is visible.
const LINES = [
  { name: 'Basmati Rice 25 kg', detail: '12 bags × ₹1,850', amount: '₹22,200', before: 20, after: 8 },
  { name: 'Sunflower Oil 15 L', detail: '6 tins × ₹2,100', amount: '₹12,600', before: 41, after: 35 },
  { name: 'Toor Dal 30 kg', detail: '5 bags × ₹3,300', amount: '₹16,500', before: 60, after: 55 },
];

export default function SampleBill() {
  return (
    <div className="relative">
      <div
        data-bill="card"
        role="img"
        aria-label="Illustration with sample data: an order for Gupta Stores with three items. Placing it reduces stock, calculates a total of 48,735 rupees, and raises a low-stock alert for Basmati Rice."
        className="rounded-xl border bg-card shadow-card"
      >
        <div className="flex items-start justify-between gap-4 border-b border-dashed px-5 py-4">
          <div>
            <p className="text-xs text-muted-foreground">Sample order</p>
            <p className="font-heading text-lg font-bold">Order #1043</p>
            <p className="text-sm text-muted-foreground">Gupta Stores</p>
          </div>
          <span className="rounded-full bg-warning/15 px-2.5 py-1 text-xs font-semibold text-warning">
            Processing
          </span>
        </div>

        <ul className="divide-y divide-dashed">
          {LINES.map((line) => (
            <li key={line.name} data-bill="row" className="px-5 py-3 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium">{line.name}</span>
                <span className="tabular font-medium">{line.amount}</span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span className="tabular">{line.detail}</span>
                <span data-bill="delta" className="tabular">
                  Stock {line.before} → <span className="font-semibold text-foreground">{line.after}</span>
                </span>
              </div>
            </li>
          ))}
        </ul>

        <dl className="space-y-1.5 border-t border-dashed px-5 py-4 text-sm">
          <div data-bill="total" className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="tabular">₹51,300</dd>
          </div>
          <div data-bill="total" className="flex justify-between">
            <dt className="text-muted-foreground">Discount (5%)</dt>
            <dd className="tabular">−₹2,565</dd>
          </div>
          <div data-bill="total" className="flex items-baseline justify-between border-t pt-2">
            <dt className="font-semibold">Total</dt>
            <dd className="tabular font-heading text-xl font-extrabold">₹48,735</dd>
          </div>
        </dl>
      </div>

      <div
        data-bill="toast"
        aria-hidden="true"
        className="mt-3 flex items-start gap-3 rounded-lg border bg-card p-3 text-sm shadow-card lg:absolute lg:-bottom-10 lg:-left-12 lg:mt-0 lg:w-72"
      >
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-warning/15 text-warning">
          <BellRing size={16} />
        </span>
        <p>
          <span className="font-semibold">Low stock</span>
          <span className="block text-muted-foreground">Basmati Rice 25 kg: 8 left (minimum 20)</span>
        </p>
      </div>
    </div>
  );
}
