import { CheckCircle2, Mail, Phone } from "lucide-react";
import { BRAND } from "@/lib/content-data";

const NEXT_STEPS = [
  "Instant indicative range, shown on screen",
  `Complimentary 15-minute call with ${BRAND.directors.split(" ")[0]}`,
  "No obligation to book anything further",
];

// Contact + next-steps panel beside the estimate picker and every survey. The running
// "Your estimate so far" range was removed (2026-12-01); the range shows on /result only.
export function EstimateSidebar() {
  return (
    <aside className="flex w-full shrink-0 flex-col overflow-hidden border border-border border-t-2 border-t-gold bg-background shadow-xl shadow-brand-dark/10 lg:sticky lg:top-28 lg:w-[320px] lg:self-start xl:w-[360px]">
      <div className="border-b border-border px-7 py-6">
        <p className="font-serif text-xl text-primary">{BRAND.name}</p>
        <p className="mt-1 text-sm text-muted-foreground">Sustainable luxury homes, BC</p>
      </div>

      <div className="divide-y divide-border px-7">
        <a href={`tel:${BRAND.phoneTel}`} className="group flex items-center gap-4 py-5">
          <span className="flex size-10 shrink-0 items-center justify-center border border-gold/60 text-gold">
            <Phone className="size-4" />
          </span>
          <span>
            <span className="block text-[10px] font-bold tracking-[0.15em] text-muted-foreground uppercase">
              Call
            </span>
            <span className="mt-0.5 block font-bold text-foreground group-hover:underline">
              {BRAND.phoneFormatted}
            </span>
          </span>
        </a>
        <a href={`mailto:${BRAND.email}`} className="group flex items-center gap-4 py-5">
          <span className="flex size-10 shrink-0 items-center justify-center border border-gold/60 text-gold">
            <Mail className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-[10px] font-bold tracking-[0.15em] text-muted-foreground uppercase">
              Email
            </span>
            <span className="mt-0.5 block break-all font-bold text-foreground group-hover:underline">
              {BRAND.email}
            </span>
          </span>
        </a>
      </div>

      <div className="mt-auto bg-brand-dark px-7 py-6">
        <p className="text-[10px] font-bold tracking-[0.2em] text-gold uppercase">
          What happens next
        </p>
        <ul className="mt-3 space-y-2.5">
          {NEXT_STEPS.map((step) => (
            <li key={step} className="flex items-start gap-2.5 text-sm text-white/90">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-gold" />
              {step}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
