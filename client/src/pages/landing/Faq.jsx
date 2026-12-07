import { useState } from 'react';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

const ITEMS = [
  {
    q: "Is my business's data kept separate from other businesses?",
    a: "Yes. Every business has its own workspace, and every record is tied to that business on the server. One business can't read or change another's data.",
  },
  {
    q: 'Who can do what in my team?',
    a: 'Owners manage everything, including staff accounts and settings. Staff have more limited access. The server checks these roles on every request, so hiding a button is never the only protection.',
  },
  {
    q: 'Can I set my own tax rates?',
    a: "Yes. Tax is configured per business, so VyaparFlow doesn't assume any particular rate. Invoices show the tax and discount breakdown.",
  },
  {
    q: "What stops two orders from selling the same last item?",
    a: "Stock is checked and reduced in a single database operation inside a transaction. If there isn't enough stock, the order is rejected as a whole and nothing changes.",
  },
  {
    q: 'Does it work on my phone?',
    a: 'Yes. Pages adapt to phones, tablets and desktops, and buttons and fields are sized for touch.',
  },
  {
    q: 'Is VyaparFlow a real product, and are these prices real?',
    a: 'VyaparFlow is a student software engineering project. Payments run through Razorpay in test mode, so you can try the whole checkout (UPI, NetBanking, cards) and no real money is taken.',
  },
];

export default function Faq() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section id="faq" className="scroll-mt-20 border-t py-20 sm:py-28">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Questions, answered</h2>
          <p className="mt-4 max-w-md text-muted-foreground">
            The things owners usually ask before they move their records into a new system.
          </p>
        </div>

        <div className="divide-y border-y">
          {ITEMS.map((item, index) => {
            const open = openIndex === index;
            return (
              <div key={item.q}>
                <h3>
                  <button
                    type="button"
                    id={`faq-button-${index}`}
                    aria-expanded={open}
                    aria-controls={`faq-panel-${index}`}
                    onClick={() => setOpenIndex(open ? -1 : index)}
                    className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left font-semibold"
                  >
                    {item.q}
                    <Plus
                      size={20}
                      aria-hidden="true"
                      className={cn('shrink-0 text-muted-foreground transition-transform duration-300', open && 'rotate-45')}
                    />
                  </button>
                </h3>
                <div
                  id={`faq-panel-${index}`}
                  role="region"
                  aria-labelledby={`faq-button-${index}`}
                  aria-hidden={!open}
                  className={cn(
                    'grid transition-[grid-template-rows] duration-300',
                    open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="max-w-prose pb-5 text-muted-foreground">{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
