"use client";

// Shared UI primitives on the gold ledger palette. Motion is limited to color
// feedback and the rejected-stone slide. Paper is reserved for PaperResult.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { explorerTx } from "@/lib/config";
import { useWallet } from "@/lib/wallet-context";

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
              "inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors " +
              (active ? "bg-gold font-semibold text-ink" : "text-muted hover:bg-surface hover:text-fg")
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
        <h2 className="font-heading text-xl font-semibold tracking-tight text-fg">{title}</h2>
      </div>
      {subtitle && <p className="mt-1 text-sm leading-relaxed text-muted">{subtitle}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-[11px] tracking-[0.08em] text-muted">{children}</p>;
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
      <span className="mb-2 block text-sm font-medium text-fg">{label}</span>
      {children}
      {hint && <span className="mt-2 block text-xs leading-relaxed text-muted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "block min-h-[48px] w-full min-w-0 rounded-xl border border-line bg-bg px-3.5 py-3 font-mono text-base text-fg placeholder:text-muted/60";

const buttonBase =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50";

/* Gold is the only accent: primary buttons and active tabs. */
export const buttonClass = `${buttonBase} w-full bg-gold font-semibold text-ink hover:bg-gold/90 sm:w-auto`;

export const buttonSecondaryClass = `${buttonBase} w-full border border-line bg-surface font-medium text-fg hover:border-muted sm:w-auto`;

export const textLinkClass =
  "inline-flex min-h-[44px] items-center text-sm text-fg underline decoration-muted/50 underline-offset-4 transition-colors hover:decoration-fg";

export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span
        className="h-4 w-4 shrink-0 rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin"
        aria-hidden="true"
      />
      <span className="truncate">{label}</span>
    </span>
  );
}

export function TxLink({
  hash,
  tone = "dark",
}: {
  hash: `0x${string}`;
  tone?: "dark" | "paper";
}) {
  const cls =
    tone === "paper"
      ? "inline-flex min-h-[44px] min-w-0 items-center break-hex font-mono text-xs text-ink/80 underline decoration-ink/30 underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
      : "inline-flex min-h-[44px] min-w-0 items-center break-hex font-mono text-xs text-muted underline decoration-line underline-offset-4 transition-colors hover:text-fg hover:decoration-fg";
  return (
    <a
      href={explorerTx(hash)}
      target="_blank"
      rel="noreferrer"
      aria-label={`View transaction ${hash} on BscScan`}
      className={cls}
    >
      View tx {hash.slice(0, 10)}...{hash.slice(-8)} on BscScan
    </a>
  );
}

/** Copy-to-clipboard with a text-only confirmation. */
export function CopyButton({
  value,
  label = "Copy",
  tone = "dark",
}: {
  value: string;
  label?: string;
  tone?: "dark" | "paper";
}) {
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
      // Fallback for browsers without the async clipboard API.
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

  const cls =
    tone === "paper"
      ? "inline-flex min-h-[44px] shrink-0 items-center rounded-lg border border-ink/25 bg-transparent px-3 text-xs font-medium text-ink transition-colors hover:border-ink/60"
      : "inline-flex min-h-[44px] shrink-0 items-center rounded-xl border border-line bg-surface px-3 text-xs font-medium text-fg transition-colors hover:border-muted";

  return (
    <button type="button" onClick={() => void copy()} className={cls}>
      {copied ? "Copied" : label}
    </button>
  );
}

/**
 * Not-connected state for a role screen. It gives one sentence about the role,
 * both wallet connection paths, and a way back to the live demo.
 */
export function NotConnected({ role, does }: { role: string; does: string }) {
  const { connect, connectingKind } = useWallet();
  const busy = connectingKind !== null;
  const roleName = role.charAt(0).toUpperCase() + role.slice(1);

  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-line bg-surface p-5 sm:p-6">
      <SectionLabel>Wallet mode</SectionLabel>
      <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-fg">Act as {roleName}</h1>
      <p className="mt-2 text-base leading-relaxed text-muted">{does}</p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => void connect("walletconnect")}
          disabled={busy}
          className={buttonClass}
        >
          {connectingKind === "walletconnect" ? <Spinner label="Opening WalletConnect..." /> : "Connect with WalletConnect"}
        </button>
        <button
          type="button"
          onClick={() => void connect("injected")}
          disabled={busy}
          className={buttonSecondaryClass}
        >
          {connectingKind === "injected" ? <Spinner label="Connecting wallet..." /> : "Connect browser wallet"}
        </button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        WalletConnect works on phones. A browser wallet works on desktop. Cairn switches to BSC testnet for you.
      </p>
      <div className="mt-5 border-t border-line pt-5">
        <Link href="/" className={buttonSecondaryClass}>
          Try the live demo
        </Link>
      </div>
    </div>
  );
}

/** Neutral error box: what happened and what to do next. No alarm color. */
export function ErrorBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" className="rounded-xl border border-line bg-surface p-5 text-sm">
      <p className="font-medium text-fg">{title}</p>
      <div className="mt-1 leading-relaxed text-muted">{children}</div>
    </div>
  );
}
