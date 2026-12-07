// SAMPLE CONTENT. These people and businesses are invented for this demo page.
const QUOTES = [
  {
    text: 'We stopped guessing our stock. The low-stock alerts alone saved us from two empty-shelf weekends.',
    name: 'Anita Verma',
    role: 'Owner, Verma General Store',
  },
  {
    text: 'Month-end used to cost me an evening of copying bills into a register. Now the invoice is already there.',
    name: 'Rohit Gupta',
    role: 'Accountant, Gupta Distributors',
  },
  {
    text: 'Staff can create orders, but only I can change prices. That one rule gave me peace of mind.',
    name: 'Meena Singh',
    role: 'Owner, Singh Traders',
  },
];

export default function Testimonials() {
  return (
    <section id="feedback" className="scroll-mt-20 border-t py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">Sample testimonials</h2>
        <p className="mt-4 max-w-xl text-muted-foreground">
          These are made-up examples that show how this section will look. VyaparFlow is a student project and does
          not have customers yet.
        </p>

        <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-0 md:divide-x">
          {QUOTES.map((quote) => (
            <figure key={quote.name} className="flex flex-col justify-between md:px-8 md:first:pl-0 md:last:pr-0">
              <blockquote className="text-lg leading-relaxed">“{quote.text}”</blockquote>
              <figcaption className="mt-6 text-sm">
                <span className="font-semibold">{quote.name}</span>
                <span className="block text-muted-foreground">{quote.role} (sample)</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
