"use client";

import { explorerTx } from "@/lib/config";

export function Panel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="animate-fade-up rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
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
  "w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 font-mono text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-emerald-400/50 focus:ring-2 focus:ring-emerald-400/20";

export const buttonClass =
  "inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-[#060a0f] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto";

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
    <div className={`animate-fade-up rounded-2xl border p-4 ${tones[tone]}`}>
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
      className="font-mono text-xs text-slate-400 underline decoration-dotted underline-offset-4 hover:text-emerald-300"
    >
      {explorerTx(hash)}
    </a>
  );
}

export function NotConnected({ role }: { role: string }) {
  return (
    <Panel title={`Connect to act as ${role}`}>
      <p className="text-sm text-slate-400">
        Connect an injected wallet (MetaMask / Binance Wallet) on BNB Smart Chain testnet to continue.
      </p>
    </Panel>
  );
}
