"use client";

// The single centerpiece on the demo screen: a stacked-stone cairn.
// The three warm-grey stones at the bottom are the asset. Each accepted pledge
// adds one fixed-size frosted stone above the pile, showing only "••••" and a
// lock. Size never encodes the amount. The dashed gold cap line marks the
// encrypted cap. A rejected pledge shows a dashed red stone that slides off to
// the side in 400ms (no slide under prefers-reduced-motion).

interface Slot {
  y: number;
}

// All accepted-pledge stones share one size. The slot list only fixes the
// vertical position, bottom to top.
const STONE_X = 128;
const STONE_W = 104;
const STONE_H = 26;
const STONE_RX = 13;
const SLOTS: Slot[] = [{ y: 158 }, { y: 128 }, { y: 98 }, { y: 68 }, { y: 38 }];
const MAX_VISIBLE = SLOTS.length;
const CENTER_X = 180;

function FourDots({ x, y, color, opacity = 0.85 }: { x: number; y: number; color: string; opacity?: number }) {
  return (
    <g fill={color} opacity={opacity}>
      <circle cx={x - 15} cy={y} r={1.7} />
      <circle cx={x - 8} cy={y} r={1.7} />
      <circle cx={x - 1} cy={y} r={1.7} />
      <circle cx={x + 6} cy={y} r={1.7} />
    </g>
  );
}

function Lock({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} opacity="0.85">
      <rect x="0" y="3.5" width="8.5" height="6.5" rx="1.5" fill="#F2EFE6" />
      <path d="M2.2 3.5 V2.2 a2.05 2.05 0 0 1 4.1 0 V3.5" fill="none" stroke="#F2EFE6" strokeWidth="1.2" />
    </g>
  );
}

function FrostedStone({ slot }: { slot: Slot }) {
  const cy = slot.y + STONE_H / 2;
  const dotsX = CENTER_X - 8;
  const lockX = CENTER_X + 15;
  return (
    <g>
      <rect
        x={STONE_X}
        y={slot.y}
        width={STONE_W}
        height={STONE_H}
        rx={STONE_RX}
        fill="#F2EFE6"
        fillOpacity="0.07"
        stroke="#F2EFE6"
        strokeOpacity="0.38"
        strokeWidth="1"
      />
      <FourDots x={dotsX} y={cy} color="#F2EFE6" />
      <Lock x={lockX} y={cy - 5} />
    </g>
  );
}

export function CairnStack({
  acceptedCount,
  showRejected,
  rejectKey,
  revealedTotal = null,
}: {
  acceptedCount: number;
  showRejected: boolean;
  rejectKey: number;
  revealedTotal?: string | null;
}) {
  const visible = Math.min(acceptedCount, MAX_VISIBLE);
  const rejectedSlot = SLOTS[Math.min(visible, MAX_VISIBLE - 1)];
  const hiddenCount = Math.max(0, acceptedCount - MAX_VISIBLE);
  const totalLabel = revealedTotal !== null ? `total pledged: ${revealedTotal}` : "total pledged: hidden";

  return (
    <svg
      viewBox="0 0 360 340"
      className="mx-auto block h-auto w-full max-w-[460px]"
      role="img"
      aria-label={`Stacked stones. ${acceptedCount} accepted ${acceptedCount === 1 ? "pledge" : "pledges"}, ${totalLabel}.`}
    >
      {/* encrypted cap line (gold, dashed) */}
      <text x="26" y="17" fontSize="14" fill="#9A958A" style={{ fontFamily: "var(--font-mono)" }}>
        cap, encrypted
      </text>
      <line x1="26" y1="31" x2="334" y2="31" stroke="#FFD208" strokeWidth="1.5" strokeDasharray="5 5" />
      <line x1="26" y1="26" x2="26" y2="36" stroke="#FFD208" strokeWidth="1.5" />
      <line x1="334" y1="26" x2="334" y2="36" stroke="#FFD208" strokeWidth="1.5" />

      {/* ledger baseline */}
      <line x1="26" y1="306" x2="334" y2="306" stroke="#26241F" strokeWidth="1" />

      {/* the asset: three stone tones */}
      <rect x="58" y="256" width="244" height="40" rx="20" fill="#3A3731" stroke="#26241F" strokeWidth="1" />
      <rect x="82" y="222" width="196" height="36" rx="18" fill="#4A463F" stroke="#26241F" strokeWidth="1" />
      <rect x="108" y="190" width="144" height="32" rx="16" fill="#55504A" stroke="#26241F" strokeWidth="1" />

      {/* accepted pledges: identical frosted stones, no amount shown */}
      {SLOTS.slice(0, visible).map((slot) => (
        <FrostedStone key={slot.y} slot={slot} />
      ))}

      {hiddenCount > 0 && (
        <text
          x="248"
          y="174"
          fontSize="12"
          fill="#9A958A"
          style={{ fontFamily: "var(--font-mono)" }}
        >
          +{hiddenCount} more
        </text>
      )}

      {/* rejected pledge: dashed red stone leaves to the right */}
      {showRejected && (
        <g key={rejectKey} className="reject-stone">
          <rect
            x="246"
            y={rejectedSlot.y}
            width={STONE_W}
            height={STONE_H}
            rx={STONE_RX}
            fill="#E5634D"
            fillOpacity="0.08"
            stroke="#E5634D"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          <FourDots x={246 + STONE_W / 2} y={rejectedSlot.y + STONE_H / 2} color="#E5634D" opacity={0.75} />
        </g>
      )}

      <text
        x={CENTER_X}
        y="329"
        textAnchor="middle"
        fontSize="14"
        fill={revealedTotal !== null ? "#F2EFE6" : "#9A958A"}
        style={{ fontFamily: "var(--font-mono)" }}
      >
        {totalLabel}
      </text>
    </svg>
  );
}
