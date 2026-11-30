/** Unitly mark: a "U" whose right stem stops short, topped by a gold point — a unit earning its grade point. */
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#0033A0" />
      <path d="M10 9v8.5a6 6 0 0 0 12 0V13" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="22" cy="8" r="2.6" fill="#FFC72C" />
    </svg>
  );
}

export function Logo({ showName = true }: { showName?: boolean }) {
  return (
    <span className="flex items-center gap-2" aria-label="Unitly">
      <LogoMark className="size-8 shrink-0 rounded-lg ring-1 ring-white/15" />
      {showName && <span className="text-lg font-extrabold tracking-tight">Unitly</span>}
    </span>
  );
}
