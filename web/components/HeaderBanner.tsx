"use client";

// Wallet/network notice. Renders in normal document flow right under the
// header: never an overlay, never a z-index fight. Dismissible. Neutral
// palette: words carry the meaning, no alarm colors.
import { useWallet } from "@/lib/wallet-context";

export function HeaderBanner() {
  const { error, clearError } = useWallet();
  if (!error) return null;
  return (
    <div className="border-b border-line bg-surface" role="status">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 text-sm text-fg sm:px-6">
        <p>{error}</p>
        <button
          onClick={clearError}
          className="min-h-[44px] shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted hover:text-fg sm:min-h-0"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
