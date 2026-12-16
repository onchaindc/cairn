import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Fraunces, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import { ConnectButton } from "@/components/ConnectButton";
import { HeaderBanner } from "@/components/HeaderBanner";
import { Logo } from "@/components/Logo";
import { WalletProvider } from "@/lib/wallet-context";
import { CAIRN_ADDRESS, explorerAddress, shortAddress } from "@/lib/config";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Cairn: confidential collateral registry",
  description:
    "Lenders pledge encrypted amounts against encrypted asset caps. Cairn rejects any pledge that would push the total over the asset's value. Built on Zama Protocol and BNB Smart Chain.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const REPO = "https://github.com/onchaindc/cairn";
const THREAT_MODEL = `${REPO}/blob/main/docs/THREAT_MODEL.md`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${plexSans.variable} ${plexMono.variable}`}>
      <body className="min-h-screen antialiased">
        <WalletProvider>
          <header className="sticky top-0 z-10 border-b border-line bg-bg">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <Link href="/" className="flex shrink-0 items-center gap-2.5">
                <Logo size={28} />
                <span className="font-heading text-xl font-semibold tracking-tight text-fg">Cairn</span>
                <span className="hidden rounded-full border border-line px-2.5 py-1 font-mono text-[11px] text-muted sm:inline">
                  BSC testnet
                </span>
              </Link>
              <ConnectButton />
            </div>
          </header>
          <HeaderBanner />
          <main className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6">{children}</main>
          <footer className="border-t border-line">
            <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:px-6">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <a href={REPO} target="_blank" rel="noreferrer" className="underline decoration-dotted underline-offset-4 hover:text-fg">
                  GitHub repository
                </a>
                <a
                  href={explorerAddress(CAIRN_ADDRESS)}
                  target="_blank"
                  rel="noreferrer"
                  className="break-hex font-mono text-xs underline decoration-dotted underline-offset-4 hover:text-fg"
                >
                  Registry contract {shortAddress(CAIRN_ADDRESS)}
                </a>
                <a href={THREAT_MODEL} target="_blank" rel="noreferrer" className="underline decoration-dotted underline-offset-4 hover:text-fg">
                  Threat model
                </a>
              </div>
              <p>Built on Zama Protocol and BNB Smart Chain. Testnet software for the BNB Privacy Hackathon.</p>
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
