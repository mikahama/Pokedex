interface PokeballIconProps {
  caught?: boolean;
  size?: number;
  className?: string;
}

export function PokeballIcon({ caught = true, size = 20, className }: PokeballIconProps) {
  const topFill = caught ? '#e11d48' : 'currentColor';
  const bottomFill = caught ? '#f8fafc' : 'transparent';
  const stroke = caught ? '#0f172a' : 'currentColor';
  const opacity = caught ? 1 : 0.45;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      style={{ opacity }}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" fill={bottomFill} stroke={stroke} strokeWidth="2" />
      <path d="M2 12a10 10 0 0 1 20 0H2Z" fill={topFill} stroke={stroke} strokeWidth="1.6" />
      <line x1="2" y1="12" x2="22" y2="12" stroke={stroke} strokeWidth="2" />
      <circle cx="12" cy="12" r="3.2" fill={caught ? '#f8fafc' : 'var(--bg-elevated)'} stroke={stroke} strokeWidth="2" />
    </svg>
  );
}
