"use client";

import { Panel } from "@/components/ui";
import { useWallet } from "@/lib/useWallet";
import { shortAddress } from "@/lib/config";

const cards = [
  {
    href: "/attester",
    title: "Attester",
    text: "Register an asset and its encrypted value cap. The cap is encrypted in your browser and stays encrypted on-chain.",
    accent: "from-emerald-400/20 to-emerald-400/0",
  },
  {
    href: "/lender",
    title: "Lender",
    text: "Pledge an encrypted amount. The contract accepts only what fits under the cap — and only you learn accept or reject.",
    accent: "from-cyan-400/20 to-cyan-400/0",
  },
  {
    href: "/auditor",
    title: "Auditor",
    text: "Decrypt the running total pledged against an asset. You see the sum, never individual lenders.",
    accent: "from-violet-400/20 to-violet-400/0",
  },
];

export default function Home() {
  const { account } = useWallet();

  return (
    <div className="space-y-10">
      <section className="pt-6 sm:pt-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300/80">
          Confidential collateral registry
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
          Double-pledging stops here.
          <span className="block bg-gradient-to-r from-emerald-300 to-cyan-300 bg-clip-text text-transparent">
            Amounts stay encrypted.
          </span>
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-400">
          Cairn is a shared registry that every lender checks at the moment of pledge. An asset&apos;s value cap, each
          lender&apos;s pledge and the running total are fully homomorphically encrypted (Zama Protocol on BNB Smart
          Chain testnet). Competing lenders can rely on it — without seeing each other&apos;s numbers.
        </p>
        {account && (
          <p className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-400">
            Connected as <span className="font-mono text-slate-200">{shortAddress(account)}</span>
          </p>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <a
            key={c.href}
            href={c.href}
            className={`animate-fade-up group rounded-2xl border border-white/10 bg-gradient-to-b ${c.accent} p-5 transition hover:border-emerald-400/40`}
          >
            <h3 className="text-base font-semibold text-white">{c.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{c.text}</p>
            <span className="mt-3 inline-block text-sm font-medium text-emerald-300 group-hover:underline">
              Open {c.title.toLowerCase()} screen →
            </span>
          </a>
        ))}
      </section>

      <Panel title="The demo story" subtitle="One asset, two lenders, zero disclosure.">
        <ol className="space-y-3 text-sm text-slate-300">
          <li className="flex gap-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-xs font-bold text-emerald-300">1</span>
            An asset is registered with a value cap of <b className="text-white">100</b> — encrypted client-side, unreadable on-chain.
          </li>
          <li className="flex gap-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-xs font-bold text-emerald-300">2</span>
            Lender A pledges <b className="text-white">60</b>. The contract compares 0 + 60 ≤ 100 homomorphically and accepts — only A sees the green light.
          </li>
          <li className="flex gap-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-xs font-bold text-emerald-300">3</span>
            Lender B pledges <b className="text-white">60</b>. 60 + 60 &gt; 100, so it is rejected. B learns only &quot;rejected&quot; — never A&apos;s amount or identity.
          </li>
          <li className="flex gap-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-xs font-bold text-emerald-300">4</span>
            The auditor decrypts the running total: <b className="text-white">60</b>. Lenders keep their privacy; the registry stays honest.
          </li>
        </ol>
      </Panel>
    </div>
  );
}
