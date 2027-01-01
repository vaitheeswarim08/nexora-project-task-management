interface NexoraLogoProps {
  className?: string;
  showText?: boolean;
  size?: number;
}

export function NexoraLogo({ className = '', showText = true, size = 28 }: NexoraLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" className="fill-blue-600 dark:fill-blue-500" />
        <path
          d="M9.5 22.5V9.5L16 14.5L22.5 9.5V22.5"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 22.5L16 17.5L22.5 22.5"
          stroke="rgba(255,255,255,0.62)"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0">
          NEXORA
        </span>
      )}
    </span>
  );
}
