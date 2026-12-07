import { Check } from 'lucide-react';

// These four steps ARE a sequence (stock comes in, gets sold, gets billed, gets
// reviewed), which is why they are numbered.
const STAGES = [
  {
    title: 'Stock in',
    text: 'Record what you buy from suppliers and receive it into stock. Every product has a SKU, a category, a buying and a selling price, and a minimum level that raises a low-stock alert.',
    points: ['Purchase orders and receiving', 'Stock adjustments with a recorded reason', 'Full movement history for each product'],
  },
  {
    title: 'Sell',
    text: "Build an order with several products for a saved customer or a walk-in. Prices, tax and totals are worked out on the server, and stock is reduced safely, so two orders can't sell the same last bag.",
    points: ['Pay in full, part-pay or sell on credit, with a credit limit per customer', 'Walk-in sales are paid in full at the counter', 'Cancelling an order puts the stock back'],
  },
  {
    title: 'Bill',
    text: 'Turn any order into a numbered PDF invoice with your business details, the customer, each item, the tax and the total, including the amount in words.',
    points: ['Tax rates you set yourself, per product', 'Invoice numbers in order, with no gaps', 'Paid, part paid or on credit shown on the bill'],
  },
  {
    title: 'Review',
    text: 'See sales and profit side by side, your best-selling products, how walk-in and regular customers compare, and what your stock is worth. Sales and profit are always shown separately.',
    points: ['Daily and monthly views, or any dates you pick', 'Who owes you, and whom you owe', 'An activity log of who did what, and when'],
  },
];

const TEAM_POINTS = [
  {
    title: 'One workspace per business',
    text: "Every record is tied to your business on the server. Other businesses can't see your data.",
  },
  {
    title: 'Owners and staff',
    text: 'Owners control everything. Staff get limited access that the server enforces, and important actions are logged.',
  },
  {
    title: 'Alerts as they happen',
    text: 'Low stock and new orders show up in the app straight away, with no page refresh.',
  },
];

export default function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 border-t py-20 sm:py-28">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">From the shelf to the ledger</h2>
          <p className="mt-4 max-w-md text-muted-foreground">
            Four steps cover most days at a wholesale counter. VyaparFlow connects each one to the next, so a sale
            updates your stock, your bill and your numbers.
          </p>
        </div>

        <ol className="divide-y border-y">
          {STAGES.map((stage, index) => (
            <li key={stage.title} className="grid gap-3 py-8 sm:grid-cols-[3.5rem_1fr]">
              <span className="tabular font-heading text-3xl font-extrabold text-primary" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3 className="text-xl font-bold">{stage.title}</h3>
                <p className="mt-2 max-w-prose text-muted-foreground">{stage.text}</p>
                <ul className="mt-4 space-y-2 text-sm">
                  {stage.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="mx-auto mt-20 grid max-w-6xl gap-8 px-4 sm:grid-cols-3 sm:px-6">
        {TEAM_POINTS.map((point) => (
          <div key={point.title} className="border-t pt-5">
            <h3 className="font-bold">{point.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{point.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
