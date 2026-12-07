import { BellRing } from 'lucide-react';

// A page from a wholesaler's day book, written by hand: three sales, a "paid" stamp
// and the day's total. Everything is sample data and the sums are right:
//   40 x 392 = 15,680   12 x 2,420 = 29,040   10 x 2,340 = 23,400   total 68,120
// The markup is the FINISHED page. The hero's timeline writes it in from nothing, so
// with reduced motion (or before scripts load) the whole page is already there.
const ROWS = [
  { who: 'Gupta General Store', what: '40 bags atta', amount: '15,680' },
  { who: 'Verma Provision', what: '12 tins mustard oil', amount: '29,040' },
  { who: 'Singh Supermart', what: '10 bags sugar', amount: '23,400', paid: true },
];

export default function HeroLedger() {
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  return (
    <div data-ledger="tilt" className="relative mx-auto w-full max-w-md [perspective:1200px]">
      <div
        data-ledger="card"
        role="group"
        aria-label="Sample day book page with invented data: three sales from today, the last one marked paid, and a total of 68,120 rupees."
        className="ledger-paper relative overflow-hidden rounded-md border border-field-border/60 shadow-card"
      >
        {/* the red margin line every khata has */}
        <span aria-hidden="true" className="absolute inset-y-0 left-9 w-px bg-danger/50" />

        <header className="flex items-end justify-between border-b border-field-border/50 py-3 pl-14 pr-5 font-hand text-2xl">
          <span data-ledger="write">Aaj ka hisaab</span>
          <span data-ledger="write" className="text-lg opacity-70">{today}</span>
        </header>

        <ul className="font-hand text-[1.4rem] leading-none">
          {ROWS.map((row) => (
            <li key={row.who} data-ledger="row" className="relative flex h-14 items-center justify-between gap-3 border-b border-primary/15 pl-14 pr-5">
              <span data-ledger="write" className="min-w-0">
                <span className="block truncate">{row.who}</span>
                <span className="block truncate text-base opacity-70">{row.what}</span>
              </span>
              <span data-ledger="write" className="shrink-0">₹ {row.amount}</span>
              {row.paid && (
                <>
                  <span className="sr-only">(paid)</span>
                  <span
                    aria-hidden="true"
                    data-ledger="stamp"
                    className="absolute right-20 top-1/2 -translate-y-1/2 -rotate-12 rounded border-2 border-success px-2.5 py-0.5 font-heading text-sm font-extrabold tracking-[0.2em] text-success"
                  >
                    PAID
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>

        <footer className="flex items-center justify-between py-4 pl-14 pr-5 font-hand text-2xl">
          <span data-ledger="write">Aaj ka total</span>
          <span data-ledger="write" className="relative">
            ₹ 68,120
            <svg aria-hidden="true" viewBox="0 0 120 12" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full text-primary">
              <path data-ledger="underline" d="M2 4 C 30 1, 70 7, 118 3 M6 10 C 40 7, 80 11, 114 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
        </footer>
      </div>

      <div
        data-ledger="alert"
        className="absolute -bottom-6 -left-2 flex max-w-[16rem] items-start gap-3 rounded-lg border bg-card px-4 py-3 text-sm shadow-card sm:-left-8"
      >
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning">
          <BellRing size={16} aria-hidden="true" />
        </span>
        <span>
          <span className="block font-semibold">Mustard oil is running low</span>
          <span className="block text-muted-foreground">6 tins left. Time to reorder.</span>
        </span>
      </div>
    </div>
  );
}
