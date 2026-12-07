import { ShieldCheck, Coins, Boxes, KeyRound, UserCog, ScrollText } from 'lucide-react';

// Everything listed here is implemented and covered by the project's tests.
// A fixed dark panel in both themes, like the call-to-action band at the bottom.
const FACTS = [
  {
    icon: ShieldCheck,
    title: 'Your data stays yours',
    text: 'Every record is tied to your business on the server. Another business cannot read or change it, even by guessing an address.',
  },
  {
    icon: Coins,
    title: 'Money without rounding errors',
    text: 'Amounts are stored as whole paise, never as decimals, so totals, tax and balances add up to the last rupee.',
  },
  {
    icon: Boxes,
    title: 'No overselling',
    text: 'Stock is taken out in one safe step. When two people sell the last bag at the same moment, only one sale goes through.',
  },
  {
    icon: KeyRound,
    title: 'Sign-in you can harden',
    text: 'Log in with Google, or add a 6-digit email code to your password. Forgot a password? A code resets it and signs out every device.',
  },
  {
    icon: UserCog,
    title: 'Owners and staff',
    text: 'Staff can sell but cannot see cost prices or change settings. The server enforces this, not just the screen.',
  },
  {
    icon: ScrollText,
    title: 'A record of everything',
    text: 'Every stock movement and every important action is written to a history that cannot be edited afterwards.',
  },
];

export default function Trust() {
  return (
    <section id="trust" className="scroll-mt-20 px-4 py-20 sm:px-6 sm:py-28">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-[#0b1020] px-6 py-14 sm:px-12 sm:py-20">
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-32 h-96 w-96 rounded-full bg-brand/25 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 right-0 h-96 w-96 rounded-full bg-accent-to/20 blur-3xl" />

        <div className="relative max-w-2xl">
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Built so the numbers can be trusted.
          </h2>
          <p className="mt-4 text-slate-300">
            A business ledger is only useful if it is right. These are the rules VyaparFlow follows behind the screen.
          </p>
        </div>

        <ul className="relative mt-14 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
          {FACTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="bg-[#0d1429] p-7">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/15 text-[#7db3ff]">
                <Icon size={20} aria-hidden="true" />
              </span>
              <h3 className="mt-5 font-bold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
