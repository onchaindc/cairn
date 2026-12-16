import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { ConnectButton } from "@/components/ConnectButton";

export const metadata: Metadata = {
  title: "Cairn — confidential collateral registry",
  description:
    "Lenders pledge encrypted amounts against encrypted asset caps. Double-pledging stops here; amounts stay private. Built on Zama Protocol, BNB Smart Chain testnet.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen text-slate-200 antialiased">
        <header className="sticky top-0 z-40 border-b border-white/5 bg-[#060a0f]/80 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-emerald-400/90 to-cyan-500/90 text-sm font-black text-[#060a0f]">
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
              <Link className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/5 hover:text-white" href="/attester">
                Attester
              </Link>
              <Link className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/5 hover:text-white" href="/lender">
                Lender
              </Link>
              <Link className="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/5 hover:text-white" href="/auditor">
                Auditor
              </Link>
            </nav>
            <ConnectButton />
          </div>
          <nav className="flex items-center justify-center gap-1 border-t border-white/5 px-4 py-2 text-sm md:hidden">
            <Link className="rounded-lg px-3 py-1.5 text-slate-300 hover:bg-white/5" href="/attester">
              Attester
            </Link>
            <Link className="rounded-lg px-3 py-1.5 text-slate-300 hover:bg-white/5" href="/lender">
              Lender
            </Link>
            <Link className="rounded-lg px-3 py-1.5 text-slate-300 hover:bg-white/5" href="/auditor">
              Auditor
            </Link>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6">{children}</main>
        <footer className="border-t border-white/5 py-6 text-center text-xs text-slate-500">
          Cairn · confidential collateral registry · Zama Protocol (FHEVM) × BNB Smart Chain testnet
        </footer>
      </body>
    </html>
  );
}
