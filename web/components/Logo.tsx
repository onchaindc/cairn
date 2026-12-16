// Cairn logo: three stacked rounded stones in gold. Inline SVG, no images.
export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="4" y="21" width="24" height="7.5" rx="3.75" fill="#FFD208" />
      <rect x="7.5" y="12.5" width="17" height="6.5" rx="3.25" fill="#FFD208" />
      <rect x="10.5" y="4.5" width="11" height="5.75" rx="2.875" fill="#FFD208" />
    </svg>
  );
}
