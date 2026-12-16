import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { ConnectButton } from "@/components/ConnectButton";
import { HeaderBanner } from "@/components/HeaderBanner";
import { WalletProvider } from "@/lib/wallet-context";
import { CAIRN_ADDRESS, shortAddress } from "@/lib/config";

export const metadata: Metadata = {
  title: "Cairn — confidential collateral registry",
  description:
    "Lenders pledge encrypted amounts against encrypted asset caps. Double-pledging stops here; amounts stay private. Built on Zama Protocol, BNB Smart Chain testnet.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const nav = [
  { href: "/attester", label: "Attester" },
  { href: "/lender", label: "Lender" },
  { href: "/auditor", label: "Auditor" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen text-slate-200 antialiased">
        <WalletProvider>
          <header className="sticky top-0 z-10 border-b border-white/10 bg-[#070b11]">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <Link href="/" className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500 text-sm font-black text-[#060a0f]">
                  C
                </span>
                <span className="text-lg font-semibold tracking-tight text-white">
                  Cairn
                  <span className="ml-2 hidden rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-emerald-300 sm:inline">
                    BSC testnet
                  </span>
                </span>
              </Link>
              <nav className="hidden items-center gap-1 text-sm md:flex">
                {nav.map((item) => (
                  <Link
                    key={item.href}
                    className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/5 hover:text-white"
                    href={item.href}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
              <ConnectButton />
            </div>
            <nav className="flex items-center justify-center gap-1 border-t border-white/5 px-4 py-2 text-sm md:hidden">
              {nav.map((item) => (
                <Link key={item.href} className="rounded-lg px-3 py-1.5 text-slate-300 hover:bg-white/5" href={item.href}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </header>
          <HeaderBanner />
          <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">{children}</main>
          <footer className="border-t border-white/5 py-8">
            <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 text-xs text-slate-500 sm:px-6">
              <p>
                Cairn · confidential collateral registry · Zama Protocol (FHEVM) × BNB Smart Chain testnet · registry
                contract{" "}
                <Link href="/#deployment" className="font-mono text-slate-400 hover:text-emerald-300">
                  {shortAddress(CAIRN_ADDRESS)}
                </Link>
              </p>
              <p>
                Testnet software. Caps are entered by a trusted attester; pledge events reveal pseudonymous lender
                addresses. See the repo threat model for the full analysis.
              </p>
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
