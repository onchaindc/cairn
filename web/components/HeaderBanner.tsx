"use client";

// Wallet and network notice. Renders in normal document flow right under the
// header: never an overlay, never an alarm color. Dismissible.
import { useWallet } from "@/lib/wallet-context";

export function HeaderBanner() {
  const { error, clearError } = useWallet();
  if (!error) return null;
  return (
    <div className="border-b border-line bg-surface" role="status">
      <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-3 px-4 py-2 text-sm text-fg sm:px-6">
        <p className="min-w-0">{error}</p>
        <button
          type="button"
          onClick={clearError}
          className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl px-2.5 text-xs font-medium text-muted transition-colors hover:text-fg"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
