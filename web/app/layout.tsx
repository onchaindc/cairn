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
  themeColor: "#0B0B0A",
};

const REPO = "https://github.com/onchaindc/cairn";
const THREAT_MODEL = `${REPO}/blob/main/docs/THREAT_MODEL.md`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${plexSans.variable} ${plexMono.variable}`}>
      <body className="min-h-screen antialiased">
        <WalletProvider>
          <header className="sticky top-0 z-20 border-b border-line bg-bg">
            <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
              <Link href="/" className="flex min-h-[44px] shrink-0 items-center gap-2.5" aria-label="Cairn home">
                <Logo size={26} />
                <span className="font-heading text-[1.35rem] font-semibold leading-none tracking-[-0.02em] text-fg">
                  Cairn
                </span>
                <span className="inline-flex min-h-6 items-center rounded-full border border-line px-2.5 font-mono text-[10px] leading-none text-muted">
                  BSC testnet
                </span>
              </Link>
              <ConnectButton />
            </div>
          </header>
          <HeaderBanner />
          <main className="mx-auto w-full max-w-[1120px] px-4 pb-20 pt-7 sm:px-6 sm:pt-10">{children}</main>
          <footer className="border-t border-line">
            <div className="mx-auto flex max-w-[1120px] flex-col gap-3 px-4 py-7 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
              <div className="flex items-center gap-2.5 text-sm text-muted">
                <Logo size={18} />
                <p>Built on Zama Protocol and BNB Smart Chain</p>
              </div>
              <nav aria-label="Project links" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                <a
                  href={REPO}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center underline decoration-muted/50 underline-offset-4 transition-colors hover:text-fg hover:decoration-fg"
                >
                  GitHub repository
                </a>
                <a
                  href={explorerAddress(CAIRN_ADDRESS)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-muted transition-colors hover:text-fg"
                >
                  <span className="underline decoration-muted/50 underline-offset-4">Registry contract</span>
                  <span className="font-mono text-xs">{shortAddress(CAIRN_ADDRESS)}</span>
                </a>
                <a
                  href={THREAT_MODEL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center underline decoration-muted/50 underline-offset-4 transition-colors hover:text-fg hover:decoration-fg"
                >
                  Threat model
                </a>
              </nav>
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
