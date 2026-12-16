"use client";

// Firm UI primitives on the gold ledger palette. No entry animations, no
// transforms, no overlays. Hover feedback is color-only; nothing on the page
// moves layout. Paper styling is reserved for result cards (PaperResult).
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { explorerTx } from "@/lib/config";

const roleTabs = [
  { href: "/attester", label: "Attester" },
  { href: "/lender", label: "Lender" },
  { href: "/auditor", label: "Auditor" },
];

/** Segmented role navigation for the wallet-mode screens. */
export function RoleNav() {
  const pathname = usePathname();
  return (
    <nav className="grid grid-cols-1 gap-1 rounded-xl border border-line bg-bg p-1 sm:grid-cols-3" aria-label="Roles">
      {roleTabs.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={
              "inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 text-sm font-medium " +
              (active ? "bg-gold text-ink" : "text-muted hover:text-fg")
            }
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Panel({
  title,
  subtitle,
  children,
  numbered,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  numbered?: string;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-baseline gap-2.5">
        {numbered && (
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line bg-bg font-mono text-xs text-muted">
            {numbered}
          </span>
        )}
        <h2 className="font-heading text-lg font-semibold text-fg">{title}</h2>
      </div>
      {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">{children}</p>;
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full min-w-0 rounded-xl border border-line bg-bg px-3.5 py-3 font-mono text-base text-fg outline-none placeholder:text-muted/60 focus:border-gold";

/* Gold is the only accent: primary buttons and active tabs. */
export const buttonClass =
  "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-sm font-semibold text-ink hover:bg-gold/90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto";

export const buttonSecondaryClass =
  "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-medium text-fg hover:border-muted/50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto";

export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/25 border-t-ink" />
      {label}
    </span>
  );
}

export function TxLink({ hash }: { hash: `0x${string}` }) {
  return (
    <a
      href={explorerTx(hash)}
      target="_blank"
      rel="noreferrer"
      className="break-hex font-mono text-xs text-muted underline decoration-dotted underline-offset-4 hover:text-fg"
    >
      View tx {hash.slice(0, 10)}...{hash.slice(-8)} on BscScan
    </a>
  );
}

/** Copy-to-clipboard with a text-only confirmation (no overlay, no motion). */
export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Fallback for browsers without the async clipboard API
      const el = document.createElement("textarea");
      el.value = value;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="shrink-0 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-fg hover:border-muted/50"
    >
      {copied ? "Copied" : label}
    </button>
  );
}

/**
 * Not-connected state. Never a dead end: one sentence on what the role does,
 * then two ways forward (connect above, or watch the live demo).
 */
export function NotConnected({ role, does }: { role: string; does: string }) {
  return (
    <Panel title={`Connect to act as ${role}`}>
      <p className="text-sm text-fg">{does}</p>
      <p className="text-sm text-muted">
        Use one of the wallet buttons in the top bar. WalletConnect works on phones; a browser wallet works on desktop.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/" className={buttonSecondaryClass}>
          Try the live demo
        </Link>
      </div>
    </Panel>
  );
}

/** Neutral error box: what happened, what to do next. No alarm colors. */
export function ErrorBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5 text-sm">
      <p className="font-medium text-fg">{title}</p>
      <div className="mt-1 text-muted">{children}</div>
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-bg p-4">
      <p className="text-xs uppercase tracking-wider text-muted">{label}</p>
      <p className="break-hex mt-1 font-mono text-xl text-fg sm:text-2xl">{value}</p>
    </div>
  );
}
