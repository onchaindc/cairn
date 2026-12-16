"use client";

// The one centerpiece of the demo screen: a stacked-stone cairn.
// The three stone-colored stones at the bottom are the asset itself.
// Each accepted pledge adds one frosted stone above the pile. Stone size is
// fixed per slot: it never encodes the pledged amount (amounts stay hidden).
// The dashed gold cap line marks the encrypted cap. A rejected pledge shows a
// dashed red stone that slides off to the side (400ms, honoring
// prefers-reduced-motion; without motion it is removed without movement).

interface Slot {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Base pile (the asset) and the accepted-pledge slots above it.
const BASE: Slot[] = [
  { x: 88, y: 168, w: 144, h: 34 },
  { x: 103, y: 136, w: 114, h: 30 },
  { x: 118, y: 108, w: 84, h: 26 },
];
const SLOTS: Slot[] = [
  { x: 130, y: 82, w: 60, h: 24 },
  { x: 136, y: 58, w: 48, h: 22 },
  { x: 140, y: 36, w: 40, h: 20 },
];
const MAX_VISIBLE = SLOTS.length;

function Lock({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} opacity="0.75">
      <rect x="0" y="3" width="8" height="6" rx="1.5" fill="#F2EFE6" />
      <path d="M2 3 V1.8 a2 2 0 0 1 4 0 V3" fill="none" stroke="#F2EFE6" strokeWidth="1.2" />
    </g>
  );
}

function FrostedStone({ slot }: { slot: Slot }) {
  const cx = slot.x + slot.w / 2;
  const cy = slot.y + slot.h / 2;
  return (
    <g>
      <rect
        x={slot.x}
        y={slot.y}
        width={slot.w}
        height={slot.h}
        rx={slot.h / 2}
        fill="#F2EFE6"
        fillOpacity="0.10"
        stroke="#F2EFE6"
        strokeOpacity="0.35"
        strokeWidth="1"
      />
      <text
        x={cx - 5}
        y={cy + 3.5}
        textAnchor="middle"
        fontSize="9"
        fill="#F2EFE6"
        fillOpacity="0.7"
        style={{ fontFamily: "var(--font-mono)", letterSpacing: "1px" }}
      >
        &bull;&bull;&bull;&bull;
      </text>
      <Lock x={cx + 7} y={cy - 6} />
    </g>
  );
}

export function CairnStack({
  acceptedCount,
  showRejected,
  hiddenCount = 0,
}: {
  acceptedCount: number;
  showRejected: boolean;
  hiddenCount?: number;
}) {
  const visible = Math.min(acceptedCount, MAX_VISIBLE);
  const nextSlot = SLOTS[Math.min(visible, MAX_VISIBLE - 1)];
  const rejectSlot: Slot = {
    x: nextSlot.x + 76,
    y: nextSlot.y,
    w: nextSlot.w,
    h: nextSlot.h,
  };

  return (
    <svg viewBox="0 0 320 236" className="h-auto w-full" role="img" aria-label="Stacked stones: one frosted stone per accepted pledge, cap line above, total hidden">
      {/* encrypted cap line (gold, dashed) */}
      <text x="40" y="16" fontSize="10" fill="#9A958A" style={{ fontFamily: "var(--font-mono)" }}>
        cap, encrypted
      </text>
      <line x1="40" y1="22" x2="280" y2="22" stroke="#FFD208" strokeWidth="1.5" strokeDasharray="6 4" />

      {/* base pile: the asset */}
      {BASE.map((s, i) => (
        <rect
          key={i}
          x={s.x}
          y={s.y}
          width={s.w}
          height={s.h}
          rx={s.h / 2}
          fill={["#3A3731", "#4A463F", "#55504A"][i]}
          stroke="#26241F"
          strokeWidth="1"
        />
      ))}

      {/* accepted pledges: one frosted stone each, fixed size */}
      {SLOTS.slice(0, visible).map((s, i) => (
        <FrostedStone key={i} slot={s} />
      ))}
      {acceptedCount > MAX_VISIBLE && (
        <text x={SLOTS[MAX_VISIBLE - 1].x + SLOTS[MAX_VISIBLE - 1].w + 10} y={SLOTS[MAX_VISIBLE - 1].y + 15} fontSize="10" fill="#9A958A" style={{ fontFamily: "var(--font-mono)" }}>
          +{acceptedCount - MAX_VISIBLE} more
        </text>
      )}
      {hiddenCount > 0 && (
        <text x="292" y={SLOTS[0].y + 15} fontSize="9" fill="#9A958A" opacity="0.8" style={{ fontFamily: "var(--font-mono)" }}>
          +{hiddenCount}
        </text>
      )}

      {/* rejected pledge: dashed red stone sliding off the side */}
      {showRejected && (
        <g className="reject-stone">
          <rect
            x={rejectSlot.x}
            y={rejectSlot.y}
            width={rejectSlot.w}
            height={rejectSlot.h}
            rx={rejectSlot.h / 2}
            fill="#E5634D"
            fillOpacity="0.08"
            stroke="#E5634D"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          <text
            x={rejectSlot.x + rejectSlot.w / 2}
            y={rejectSlot.y + rejectSlot.h / 2 + 3.5}
            textAnchor="middle"
            fontSize="9"
            fill="#E5634D"
            style={{ fontFamily: "var(--font-mono)", letterSpacing: "1px" }}
          >
            &bull;&bull;&bull;&bull;
          </text>
        </g>
      )}

      {/* status labels */}
      <text x="160" y="222" textAnchor="middle" fontSize="10" fill="#9A958A" style={{ fontFamily: "var(--font-mono)" }}>
        total pledged: hidden
      </text>
    </svg>
  );
}
