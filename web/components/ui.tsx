"use client";

// Firm UI primitives: no entry animations, no transforms, no overlays.
// Hover feedback is color-only; nothing on the page moves layout.
import { useEffect, useRef, useState } from "react";
import { explorerTx } from "@/lib/config";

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
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
      <div className="flex items-baseline gap-2">
        {numbered && (
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-emerald-400/15 text-xs font-bold text-emerald-300">
            {numbered}
          </span>
        )}
        <h2 className="text-lg font-semibold text-white">{title}</h2>
      </div>
      {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300/80">{children}</p>;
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
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full min-w-0 rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 font-mono text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-emerald-400/50";

export const buttonClass =
  "inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-[#060a0f] hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto";

export const buttonSecondaryClass =
  "inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto";

export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-300/30 border-t-emerald-300" />
      {label}
    </span>
  );
}

export function Result({
  tone,
  title,
  children,
}: {
  tone: "ok" | "bad" | "info";
  title: string;
  children?: React.ReactNode;
}) {
  const tones = {
    ok: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
    bad: "border-rose-400/30 bg-rose-400/10 text-rose-200",
    info: "border-sky-400/30 bg-sky-400/10 text-sky-200",
  } as const;
  return (
    <div className={`rounded-2xl border p-4 ${tones[tone]}`}>
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 text-sm opacity-90">{children}</div>}
    </div>
  );
}

export function TxLink({ hash }: { hash: `0x${string}` }) {
  return (
    <a
      href={explorerTx(hash)}
      target="_blank"
      rel="noreferrer"
      className="break-hex font-mono text-xs text-slate-400 underline decoration-dotted underline-offset-4 hover:text-emerald-300"
    >
      View tx {hash.slice(0, 10)}…{hash.slice(-8)} on the explorer
    </a>
  );
}

/** Copy-to-clipboard with a text-only "Copied" confirmation (no overlay, no motion). */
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
      className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-white/10"
    >
      {copied ? "Copied" : label}
    </button>
  );
}

export function NotConnected({ role }: { role: string }) {
  return (
    <Panel title={`Connect to act as ${role}`}>
      <p className="text-sm text-slate-400">
        Connect an injected wallet (MetaMask / Binance Wallet) on BNB Smart Chain testnet to continue. Use the
        <span className="mx-1 font-medium text-slate-200">Connect wallet</span>
        button in the header.
      </p>
    </Panel>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/30 p-4">
      <p className="text-xs uppercase tracking-wider text-slate-500">{label}</p>
      <p className="break-hex mt-1 font-mono text-xl text-white sm:text-2xl">{value}</p>
    </div>
  );
}
