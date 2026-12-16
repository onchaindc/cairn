"use client";

// Result cards are the only paper-styled surfaces in the app. Flat paper,
// ink text, 12px radius, 1px rules. Accepted gets a gold stamp; rejected gets
// the stamp red. No shadow.
import { TxLink } from "@/components/ui";

export function PaperResult({
  verdict,
  title,
  eyebrow = "Result",
  children,
  tx,
}: {
  verdict: "accepted" | "rejected" | "plain";
  title?: string;
  eyebrow?: string;
  children?: React.ReactNode;
  tx?: `0x${string}` | null;
}) {
  const stamp =
    verdict === "accepted" ? (
      <span className="inline-flex shrink-0 -rotate-2 items-center rounded-md border-2 border-ink bg-gold px-2.5 py-1 font-heading text-[11px] font-bold uppercase leading-none tracking-[0.16em] text-ink">
        Accepted
      </span>
    ) : verdict === "rejected" ? (
      <span className="inline-flex shrink-0 -rotate-2 items-center rounded-md border-2 border-stamp bg-stamp px-2.5 py-1 font-heading text-[11px] font-bold uppercase leading-none tracking-[0.16em] text-paper">
        Rejected
      </span>
    ) : null;

  return (
    <section className="rounded-xl border border-ink/25 bg-paper p-4 text-ink sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] tracking-[0.06em] text-ink/60">{eyebrow}</p>
          {title && (
            <h3 className="mt-1 font-heading text-lg font-semibold leading-tight tracking-tight">{title}</h3>
          )}
        </div>
        {stamp}
      </div>
      {children && (
        <div className="mt-4 border-t border-ink/20 pt-4 text-sm leading-relaxed text-ink/90">{children}</div>
      )}
      {tx && (
        <div className="mt-3 border-t border-ink/20 pt-1">
          <TxLink hash={tx} tone="paper" />
        </div>
      )}
    </section>
  );
}
