import Link from "next/link";
import { DemoPanel } from "@/components/demo/DemoPanel";
import { textLinkClass } from "@/components/ui";
import { ATTEMPT_FEE_BNB, MAX_ATTEMPTS } from "@/lib/config";

const REPO = "https://github.com/onchaindc/cairn";
const THREAT_MODEL = `${REPO}/blob/main/docs/THREAT_MODEL.md`;

const roleColumns = [
  { key: "attester", label: "Attester" },
  { key: "lender", label: "Lender" },
  { key: "auditor", label: "Auditor" },
  { key: "public", label: "Public" },
] as const;

const matrix = [
  { value: "Asset cap", attester: "Yes", lender: "No", auditor: "Yes", public: "No" },
  { value: "Each pledge", attester: "No", lender: "Own only", auditor: "No", public: "No" },
  { value: "Total", attester: "Yes", lender: "No", auditor: "Yes", public: "No" },
  { value: "Outcome", attester: "No", lender: "Own only", auditor: "No", public: "No" },
] as const;

function answerClass(answer: string): string {
  return answer === "Yes" || answer === "Own only" ? "text-fg" : "text-muted";
}

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="grid gap-6 pb-8 pt-1 lg:grid-cols-12 lg:items-end lg:gap-10 lg:pb-10 lg:pt-3">
        <h1 className="font-heading text-[2.7rem] font-semibold leading-[0.95] tracking-[-0.035em] text-fg text-balance sm:text-6xl lg:col-span-7 lg:text-[4.6rem]">
          One asset. One claim.
        </h1>
        <p className="max-w-lg text-base leading-relaxed text-muted lg:col-span-5 lg:justify-self-end lg:pb-2 lg:text-[17px]">
          Lenders pledge against the same asset without seeing each other&apos;s numbers. Cairn rejects any pledge that
          would push the total over the asset&apos;s value.
        </p>
      </section>

      {/* Live demo, no wallet needed */}
      <DemoPanel />

      {/* Privacy and limits */}
      <section className="mt-16 grid gap-10 border-t border-line pt-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-7">
          <h2 className="font-heading text-2xl font-semibold tracking-tight text-fg sm:text-[1.75rem]">Who can see what</h2>
          <div className="mt-5 overflow-hidden rounded-xl border border-line bg-surface">
            {/* Mobile: each value becomes a small two-column sheet, no horizontal scroll. */}
            <div className="divide-y divide-line md:hidden">
              {matrix.map((row) => (
                <div key={row.value} className="p-4">
                  <p className="font-medium text-fg">{row.value}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 text-sm">
                    {roleColumns.map((role) => (
                      <div key={role.key} className="flex items-baseline justify-between gap-2">
                        <dt className="text-muted">{role.label}</dt>
                        <dd className={answerClass(row[role.key])}>{row[role.key]}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>

            <table className="hidden w-full text-left text-sm md:table">
              <thead>
                <tr className="border-b border-line font-mono text-[11px] tracking-[0.08em] text-muted">
                  <th className="px-4 py-3 font-medium">Value</th>
                  <th className="px-4 py-3 font-medium">Attester</th>
                  <th className="px-4 py-3 font-medium">Lender</th>
                  <th className="px-4 py-3 font-medium">Auditor</th>
                  <th className="px-4 py-3 font-medium">Public</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {matrix.map((row) => (
                  <tr key={row.value}>
                    <th scope="row" className="px-4 py-3.5 font-medium text-fg">
                      {row.value}
                    </th>
                    {roleColumns.map((role) => (
                      <td key={role.key} className={"px-4 py-3.5 " + answerClass(row[role.key])}>
                        {row[role.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="lg:col-span-5">
          <h2 className="font-heading text-2xl font-semibold tracking-tight text-fg sm:text-[1.75rem]">Limits</h2>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            <li className="py-4 text-sm leading-relaxed text-muted">
              <span className="font-medium text-fg">The attester is trusted.</span> The attester enters the value cap, so
              they know its value. The cap is encrypted on-chain.
            </li>
            <li className="py-4 text-sm leading-relaxed text-muted">
              <span className="font-medium text-fg">Lender addresses are public.</span> Pledge events show which address
              pledged, but not the amount or the outcome.
            </li>
            <li className="py-4 text-sm leading-relaxed text-muted">
              <span className="font-medium text-fg">Guessing is slowed, not stopped.</span> Each attempt costs{" "}
              {ATTEMPT_FEE_BNB} tBNB and each lender gets {MAX_ATTEMPTS} attempts per asset.
            </li>
          </ul>
          <Link href={THREAT_MODEL} target="_blank" rel="noreferrer" className={textLinkClass + " mt-2"}>
            Read the threat model
          </Link>
        </aside>
      </section>
    </>
  );
}
