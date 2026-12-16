import type { Metadata } from "next";
import { WalletHub } from "@/components/WalletHub";

export const metadata: Metadata = {
  title: "Use your wallet | Cairn",
  description: "Connect WalletConnect or a browser wallet on BSC testnet to use the Cairn attester, lender, and auditor screens.",
};

export default function WalletPage() {
  return <WalletHub />;
}
