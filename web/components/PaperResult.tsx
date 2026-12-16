"use client";

// Result cards are the ONLY paper-styled surfaces in the app. Paper #F4EFE2,
// ink text, a stamp for accept/reject verdicts. 12px radius, 1px border,
// no shadow. Rejections use the stamp red; acceptances use gold.
import { TxLink } from "@/components/ui";

export function PaperResult({
  verdict,
  title,
  children,
  tx,
}: {
  verdict: "accepted" | "rejected" | "plain";
  title: string;
  children?: React.ReactNode;
  tx?: `0x${string}` | null;
}) {
  const stamp =
    verdict === "accepted" ? (
      <span className="inline-block rounded-md border-2 border-ink bg-gold px-3 py-1 font-heading text-sm font-bold uppercase tracking-[0.15em] text-ink">
        Accepted
      </span>
    ) : verdict === "rejected" ? (
      <span className="inline-block rounded-md border-2 border-stamp bg-stamp px-3 py-1 font-heading text-sm font-bold uppercase tracking-[0.15em] text-paper">
        Rejected
      </span>
    ) : null;

  return (
    <section className="rounded-xl border border-ink/20 bg-paper p-5 text-ink">
      <div className="flex flex-wrap items-center gap-3">
        {stamp}
        <p className="font-heading text-lg font-semibold">{title}</p>
      </div>
      {children && <div className="mt-2 text-sm leading-relaxed">{children}</div>}
      {tx && (
        <div className="mt-3">
          <TxLink hash={tx} />
        </div>
      )}
    </section>
  );
}
