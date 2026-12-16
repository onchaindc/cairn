"use client";

// Wallet/network error banner. Renders in normal document flow right under the
// header — never an overlay, never a z-index fight — and is dismissible.
import { useWallet } from "@/lib/wallet-context";

export function HeaderBanner() {
  const { error, clearError } = useWallet();
  if (!error) return null;
  return (
    <div className="border-b border-amber-400/30 bg-amber-400/10" role="status">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 text-sm text-amber-200 sm:px-6">
        <p>{error}</p>
        <button
          onClick={clearError}
          className="shrink-0 rounded-lg border border-amber-400/40 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-400/20"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
