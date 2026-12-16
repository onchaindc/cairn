// Cairn logo: three stacked rounded stones in gold. Inline SVG, no images.
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="4" y="21" width="24" height="8" rx="4" fill="#FFD208" />
      <rect x="7" y="12.5" width="18" height="7" rx="3.5" fill="#FFD208" opacity="0.9" />
      <rect x="10" y="4.5" width="12" height="6.5" rx="3.25" fill="#FFD208" opacity="0.8" />
    </svg>
  );
}
