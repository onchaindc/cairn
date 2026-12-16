"use client";

// Wallet mode entry point. The top bar "Use my wallet" button opens this page.
// It offers both wallet paths and links to the real role screens; it never
// blocks someone who only wants to look.
import Link from "next/link";
import { SectionLabel, Spinner, buttonClass, buttonSecondaryClass } from "@/components/ui";
import { explorerAddress, shortAddress } from "@/lib/config";
import { useWallet } from "@/lib/wallet-context";

const roles = [
  {
    href: "/attester",
    title: "Attester",
    does: "Register an asset and its encrypted value cap.",
  },
  {
    href: "/lender",
    title: "Lender",
    does: "Pledge an encrypted amount and learn only your own accept or reject.",
  },
  {
    href: "/auditor",
    title: "Auditor",
    does: "Decrypt the running total without seeing individual pledges.",
  },
];

export function WalletHub() {
  const { account, chainOk, connectingKind, connect, switchChain } = useWallet();
  const busy = connectingKind !== null;

  return (
    <div className="space-y-8">
      <header className="max-w-2xl pt-1">
        <SectionLabel>Wallet mode</SectionLabel>
        <h1 className="mt-2 font-heading text-4xl font-semibold tracking-[-0.03em] text-fg sm:text-5xl">
          Use your own wallet
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted">
          Connect on BSC testnet to register an asset, pledge, or decrypt a total. Your key stays in your wallet.
        </p>
      </header>

      <section className="rounded-xl border border-line bg-surface p-5 sm:p-6" aria-label="Wallet connection">
        {!account ? (
          <>
            <h2 className="font-heading text-xl font-semibold tracking-tight text-fg">Connect a wallet</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              WalletConnect works on phones. A browser wallet works on desktop.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => void connect("walletconnect")}
                disabled={busy}
                className={buttonClass}
              >
                {connectingKind === "walletconnect" ? (
                  <Spinner label="Opening WalletConnect..." />
                ) : (
                  "Connect with WalletConnect"
                )}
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
              Cairn asks your wallet to switch to BNB Smart Chain testnet, chain 97.
            </p>
          </>
        ) : !chainOk ? (
          <>
            <h2 className="font-heading text-xl font-semibold tracking-tight text-fg">Switch to BSC testnet</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Your wallet is on another network. Switch to BNB Smart Chain testnet to use the role screens.
            </p>
            <div className="mt-4">
              <button type="button" onClick={() => void switchChain()} className={buttonClass}>
                Switch to BSC testnet
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] tracking-[0.08em] text-muted">Connected</p>
              <a
                href={explorerAddress(account)}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex min-h-[44px] items-center font-mono text-sm text-fg underline decoration-muted/50 underline-offset-4 transition-colors hover:decoration-fg"
              >
                {shortAddress(account)}
              </a>
            </div>
            <p className="text-sm text-muted">Pick a role below.</p>
          </div>
        )}
      </section>

      <section aria-labelledby="role-heading">
        <h2 id="role-heading" className="font-heading text-2xl font-semibold tracking-tight text-fg">
          Pick a role
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {roles.map((role, index) => (
            <Link
              key={role.href}
              href={role.href}
              className="flex min-h-[184px] flex-col rounded-xl border border-line bg-surface p-5 transition-colors hover:border-muted"
            >
              <span className="font-mono text-[11px] text-muted">0{index + 1}</span>
              <h3 className="mt-3 font-heading text-xl font-semibold tracking-tight text-fg">{role.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{role.does}</p>
              <span className="mt-auto pt-5 text-sm font-medium text-fg">Open the {role.title.toLowerCase()} screen</span>
            </Link>
          ))}
        </div>
      </section>

      <div className="border-t border-line pt-5">
        <Link href="/" className={buttonSecondaryClass}>
          Try the live demo
        </Link>
      </div>
    </div>
  );
}
