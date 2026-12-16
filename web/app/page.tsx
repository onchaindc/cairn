import Link from "next/link";
import { DemoPanel } from "@/components/demo/DemoPanel";
import { SectionLabel } from "@/components/ui";
import { ATTEMPT_FEE_BNB, MAX_ATTEMPTS } from "@/lib/config";

const REPO = "https://github.com/onchaindc/cairn";
const THREAT_MODEL = `${REPO}/blob/main/docs/THREAT_MODEL.md`;

const matrix = [
  { value: "Asset cap", attester: "Yes", lender: "No", auditor: "Yes", public: "No" },
  { value: "Each pledge amount", attester: "No", lender: "Own only", auditor: "No", public: "No" },
  { value: "Running total", attester: "Yes", lender: "No", auditor: "Yes", public: "No" },
  { value: "Accept or reject", attester: "No", lender: "Own only", auditor: "No", public: "No" },
  { value: "That a pledge happened", attester: "Yes", lender: "Yes", auditor: "Yes", public: "Yes, a pseudonymous address" },
];

const roles = [
  {
    href: "/attester",
    title: "Attester",
    does: "Registers an asset and its encrypted value cap.",
  },
  {
    href: "/lender",
    title: "Lender",
    does: "Pledges an encrypted amount and alone learns accept or reject.",
  },
  {
    href: "/auditor",
    title: "Auditor",
    does: "Decrypts the running total without seeing individual pledges.",
  },
];

export default function Home() {
  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="pt-2 sm:pt-6">
        <SectionLabel>Confidential collateral registry</SectionLabel>
        <h1 className="mt-3 font-heading text-4xl font-semibold leading-tight tracking-tight text-fg sm:text-5xl">
          One asset. One claim.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
          Lenders pledge against the same asset without seeing each other&apos;s numbers. Cairn rejects any pledge that
          would push the total over the asset&apos;s value.
        </p>
      </section>

      {/* Live demo: no wallet needed */}
      <DemoPanel />

      {/* Who can see what */}
      <section>
        <SectionLabel>Privacy</SectionLabel>
        <h2 className="mt-2 font-heading text-2xl font-semibold text-fg">Who can see what</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wider text-muted">
                <th className="px-4 py-3 font-medium">Value</th>
                <th className="px-4 py-3 font-medium">Attester</th>
                <th className="px-4 py-3 font-medium">Lender</th>
                <th className="px-4 py-3 font-medium">Auditor</th>
                <th className="px-4 py-3 font-medium">Public</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-fg">
              {matrix.map((row) => (
                <tr key={row.value}>
                  <td className="px-4 py-3 font-medium">{row.value}</td>
                  <td className="px-4 py-3 text-muted">{row.attester}</td>
                  <td className="px-4 py-3 text-muted">{row.lender}</td>
                  <td className="px-4 py-3 text-muted">{row.auditor}</td>
                  <td className="px-4 py-3 text-muted">{row.public}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Limits */}
      <section>
        <SectionLabel>Limits</SectionLabel>
        <h2 className="mt-2 font-heading text-2xl font-semibold text-fg">What this does not hide</h2>
        <div className="mt-4 rounded-xl border border-line bg-surface p-5 text-sm text-muted">
          <ul className="space-y-2">
            <li>A trusted attester enters the cap. The cap is encrypted on-chain, but the attester knows its value.</li>
            <li>Lender addresses are visible in pledge events. Amounts and outcomes are not.</li>
            <li>
              A {ATTEMPT_FEE_BNB} tBNB fee and a limit of {MAX_ATTEMPTS} attempts per lender per asset slow guessing at
              the remaining room.
            </li>
          </ul>
          <a
            href={THREAT_MODEL}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-block underline decoration-dotted underline-offset-4 hover:text-fg"
          >
            Read the full threat model
          </a>
        </div>
      </section>

      {/* Wallet mode */}
      <section>
        <SectionLabel>Wallet mode</SectionLabel>
        <h2 className="mt-2 font-heading text-2xl font-semibold text-fg">Use your own wallet</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          The demo wallets are ours. Your wallet can play the same roles on BSC testnet. Use the wallet button in the
          top bar, then open a role.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {roles.map((r) => (
            <Link
              key={r.href}
              href={r.href}
              className="rounded-xl border border-line bg-surface p-5 hover:border-muted/50"
            >
              <h3 className="font-heading text-base font-semibold text-fg">{r.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{r.does}</p>
              <p className="mt-3 text-sm font-medium text-fg">Open the {r.title} screen</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
