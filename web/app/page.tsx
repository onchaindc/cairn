"use client";

import Link from "next/link";
import { Panel, SectionLabel, CopyButton } from "@/components/ui";
import { useWallet } from "@/lib/wallet-context";
import {
  ATTEMPT_FEE_BNB,
  CAIRN_ADDRESS,
  DEPLOY_RECORDS,
  MAX_ATTEMPTS,
  explorerAddress,
  shortAddress,
} from "@/lib/config";

const roles = [
  {
    href: "/attester",
    who: "Asset owner / attester",
    title: "Attester",
    text: "Register an asset and its encrypted value cap. The cap is encrypted in the browser and stays unreadable on-chain.",
    sees: "Own assets' cap + totals",
  },
  {
    href: "/lender",
    who: "Any lender",
    title: "Lender",
    text: "Pledge an encrypted amount. The contract accepts only what fits under the cap — and only you learn accept or reject.",
    sees: "Own decision + own amounts only",
  },
  {
    href: "/auditor",
    who: "Designated auditor",
    title: "Auditor",
    text: "Decrypt the running total pledged against an asset. You see the sum, never individual lenders' amounts.",
    sees: "Totals + caps, never per-lender data",
  },
];

const steps = [
  {
    n: "1",
    title: "Register",
    text: "The attester encrypts the asset's value cap (e.g. 100) in the browser with the Zama SDK and stores it on-chain. Nobody can read it from chain data.",
  },
  {
    n: "2",
    title: "Pledge",
    text: "A lender encrypts their amount (e.g. 60). The contract computes total + amount <= cap homomorphically — on ciphertexts, in the clear to no one.",
  },
  {
    n: "3",
    title: "Accept or reject",
    text: "accepted = select(ok, amount, 0). A rejected pledge changes nothing on the ledger. Only the pledging lender can decrypt their own outcome.",
  },
  {
    n: "4",
    title: "Audit",
    text: "The auditor decrypts the running total (e.g. 60). Competing lenders never see each other's amounts — the registry stays honest and private.",
  },
];

const matrix = [
  { value: "Asset value cap", attester: "Yes", lender: "No", auditor: "Yes", public: "No" },
  { value: "Running pledged total", attester: "Yes", lender: "No", auditor: "Yes", public: "No" },
  { value: "A lender's pledge amount", attester: "No", lender: "Own only", auditor: "No", public: "No" },
  { value: "A lender's accept / reject", attester: "No", lender: "Own only", auditor: "No", public: "No" },
  { value: "That a pledge happened", attester: "Yes", lender: "Yes", auditor: "Yes", public: "Yes (pseudonymous address)" },
];

const wallets = [
  { role: "Deployer / attester", address: DEPLOY_RECORDS.attester, note: "Registers assets" },
  { role: "Auditor", address: DEPLOY_RECORDS.auditor, note: "Decrypts totals" },
  { role: "Lender A", address: DEPLOY_RECORDS.lenderA, note: "Demo: pledge 60 → accepted" },
  { role: "Lender B", address: DEPLOY_RECORDS.lenderB, note: "Demo: pledge 60 → rejected" },
];

export default function Home() {
  const { account, connect, connectingKind } = useWallet();

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="pt-2 sm:pt-6">
        <SectionLabel>Confidential collateral registry</SectionLabel>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
          Double-pledging stops here.
          <span className="block text-emerald-300">Amounts stay encrypted.</span>
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-400">
          Cairn is a shared registry that every lender checks at the moment of pledge. An asset&apos;s value cap, each
          lender&apos;s pledge and the running total are fully homomorphically encrypted (Zama Protocol on BNB Smart
          Chain testnet). Competing lenders can rely on it — without seeing each other&apos;s numbers.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/lender"
            className="inline-flex items-center justify-center rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#060a0f] hover:bg-emerald-400"
          >
            Open the app
          </Link>
          {!account && (
            <button
              onClick={() => void connect("walletconnect")}
              disabled={connectingKind !== null}
              className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 disabled:opacity-60"
            >
              {connectingKind === "walletconnect" ? "Opening…" : "Connect WalletConnect"}
            </button>
          )}
        </div>
      </section>

      {/* Live deployment */}
      <section id="deployment" className="scroll-mt-24">
        <SectionLabel>Live deployment</SectionLabel>
        <h2 className="mt-2 text-2xl font-bold text-white">Contract & wallets on BSC testnet (chain 97)</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Panel title="Registry contract" subtitle="The only contract you interact with.">
            <div className="flex flex-wrap items-center gap-2">
              <code className="break-hex rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-sm text-emerald-300">
                {CAIRN_ADDRESS}
              </code>
              <CopyButton value={CAIRN_ADDRESS} />
              <a
                href={explorerAddress(CAIRN_ADDRESS)}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-medium text-slate-400 underline decoration-dotted underline-offset-4 hover:text-emerald-300"
              >
                Explorer
              </a>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <dt className="text-xs uppercase tracking-wider text-slate-500">Network</dt>
                <dd className="mt-1 text-slate-200">BNB Smart Chain Testnet · 97</dd>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <dt className="text-xs uppercase tracking-wider text-slate-500">Pledge attempt fee</dt>
                <dd className="mt-1 text-slate-200">{ATTEMPT_FEE_BNB} tBNB · max {MAX_ATTEMPTS} attempts per lender per asset</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-slate-500">
              Demo reference contract (Task 1 hello-world):{" "}
              <span className="font-mono">{DEPLOY_RECORDS.fheCounter}</span>
            </p>
          </Panel>
          <Panel title="Demo wallets" subtitle="Import the matching keys from contracts/.env into MetaMask to run the demo story.">
            <ul className="divide-y divide-white/5 text-sm">
              {wallets.map((w) => (
                <li key={w.address} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium text-slate-200">{w.role}</p>
                    <p className="text-xs text-slate-500">{w.note}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={explorerAddress(w.address)}
                      target="_blank"
                      rel="noreferrer"
                      className="break-hex font-mono text-xs text-slate-400 hover:text-emerald-300"
                    >
                      {shortAddress(w.address)}
                    </a>
                    <CopyButton value={w.address} label="Copy" />
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-xs text-slate-500">
              Private keys never leave the operator machine (gitignored <span className="font-mono">contracts/.env</span>)
              and are not published anywhere.
            </p>
          </Panel>
        </div>
      </section>

      {/* Roles */}
      <section>
        <SectionLabel>Three roles</SectionLabel>
        <h2 className="mt-2 text-2xl font-bold text-white">Who does what</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {roles.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="group rounded-2xl border border-white/10 bg-white/[0.03] p-5 hover:border-emerald-400/40"
            >
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{c.who}</p>
              <h3 className="mt-1 text-base font-semibold text-white">{c.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{c.text}</p>
              <p className="mt-3 text-xs text-emerald-300/90">Decrypts: {c.sees}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section>
        <SectionLabel>How it works</SectionLabel>
        <h2 className="mt-2 text-2xl font-bold text-white">Four steps, zero disclosure</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <div key={s.n} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-400/15 text-sm font-bold text-emerald-300">
                {s.n}
              </span>
              <h3 className="mt-3 text-base font-semibold text-white">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Confidentiality matrix */}
      <section>
        <SectionLabel>Confidentiality design</SectionLabel>
        <h2 className="mt-2 text-2xl font-bold text-white">What is encrypted, and who can decrypt</h2>
        <Panel title="Decryption matrix" subtitle="If any of the first four rows were public, lenders could front-run and price against each other — the app would defeat its own purpose.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-slate-500">
                  <th className="py-2 pr-4 font-medium">Value</th>
                  <th className="py-2 pr-4 font-medium">Attester</th>
                  <th className="py-2 pr-4 font-medium">Lender</th>
                  <th className="py-2 pr-4 font-medium">Auditor</th>
                  <th className="py-2 font-medium">Public on-chain</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-300">
                {matrix.map((row) => (
                  <tr key={row.value}>
                    <td className="py-2.5 pr-4 font-medium text-slate-200">{row.value}</td>
                    <td className="py-2.5 pr-4">{row.attester}</td>
                    <td className="py-2.5 pr-4">{row.lender}</td>
                    <td className="py-2.5 pr-4">{row.auditor}</td>
                    <td className="py-2.5">{row.public}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </section>

      {/* Demo story */}
      <section>
        <SectionLabel>The demo story</SectionLabel>
        <h2 className="mt-2 text-2xl font-bold text-white">One asset, two lenders, zero disclosure</h2>
        <Panel title="Run it in three minutes" subtitle="Import the demo wallets, then follow the steps in the app.">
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
      </section>

      {/* Security notes */}
      <section>
        <SectionLabel>Security notes</SectionLabel>
        <h2 className="mt-2 text-2xl font-bold text-white">Threat model highlights</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="text-base font-semibold text-white">Anti-probing</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Repeated pledges could binary-search the remaining room (each reject leaks &quot;more than that&quot;).
              Every attempt costs {ATTEMPT_FEE_BNB} tBNB and each lender gets {MAX_ATTEMPTS} attempts per asset —
              probing gets expensive, fast.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="text-base font-semibold text-white">Trusted attester</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              The cap is encrypted, but its plaintext is chosen by the attester — a deliberately documented
              limitation. A production deployment ties assetIds to off-chain attestation documents.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="text-base font-semibold text-white">Audited arithmetic</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              The encrypted sum is guarded against euint64 wrap-around: a pledge whose total+amount overflows 64 bits
              is rejected inside the ciphertext, so the ledger can never be poisoned. 19/19 mock tests green.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
