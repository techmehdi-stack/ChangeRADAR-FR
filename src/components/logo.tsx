/** Logo ChangeRadar. `tone="light"` pour les fonds sombres. */
export function Logo({ className = "", tone = "dark", size = "md" }: { className?: string; tone?: "dark" | "light"; size?: "md" | "lg" }) {
  const px = size === "lg" ? 34 : 26;
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${tone === "light" ? "text-white" : "text-zinc-900"} ${size === "lg" ? "text-2xl" : "text-[17px]"} ${className}`}>
      <svg width={px} height={px} viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id="cr-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#39a0ff" />
            <stop offset="1" stopColor="#126bfa" />
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="13" fill="none" stroke="url(#cr-g)" strokeWidth="3" strokeDasharray="62 20" strokeLinecap="round" transform="rotate(-40 16 16)" />
        <circle cx="16" cy="16" r="7.5" fill="none" stroke="url(#cr-g)" strokeWidth="2.5" strokeDasharray="34 13" strokeLinecap="round" transform="rotate(130 16 16)" />
        <circle cx="16" cy="16" r="2.6" fill="#126bfa" />
      </svg>
      <span>Change<span className={tone === "light" ? "text-brand-400" : "text-brand-600"}>Radar</span></span>
    </span>
  );
}
