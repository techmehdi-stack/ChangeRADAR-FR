import { IconAlert, IconArrow, IconUsers } from "./icons";

/** Générateur pseudo-aléatoire déterministe : même dessin à chaque rendu. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** Globe « données » en SVG pur : grille, points lumineux et arcs de liaison. */
function Globe() {
  const r = rng(7);
  const R = 200;
  const dots: Array<{ x: number; y: number; o: number; s: number }> = [];
  for (let i = 0; i < 520; i++) {
    const lat = Math.asin(2 * r() - 1);
    const lon = r() * Math.PI - Math.PI / 2; // hémisphère visible
    // Densité plus forte sur des « masses continentales » approximatives.
    const land = Math.sin(lon * 3 + 1) * Math.cos(lat * 2.4) + Math.sin(lat * 5 + lon) * 0.6;
    if (land < 0.15) continue;
    const x = R * Math.cos(lat) * Math.sin(lon);
    const y = -R * Math.sin(lat);
    const depth = Math.cos(lat) * Math.cos(lon);
    dots.push({ x, y, o: 0.25 + depth * 0.75, s: 1.1 + depth * 1.3 });
  }
  const hubs = [[-70, -60], [40, -95], [95, -10], [-20, 40], [60, 80], [-110, 30]];
  return (
    <svg viewBox="-260 -260 520 520" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="globe-fill" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#2456eb" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="#112047" stopOpacity="0.9" />
          <stop offset="1" stopColor="#050d24" stopOpacity="1" />
        </radialGradient>
        <radialGradient id="globe-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0.75" stopColor="#3a6ff6" stopOpacity="0" />
          <stop offset="0.92" stopColor="#3a6ff6" stopOpacity="0.35" />
          <stop offset="1" stopColor="#3a6ff6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle r="255" fill="url(#globe-glow)" />
      <circle r={R} fill="url(#globe-fill)" stroke="#5f93fa" strokeOpacity="0.35" />
      {[-60, -30, 0, 30, 60].map((lat) => {
        const y = -R * Math.sin((lat * Math.PI) / 180);
        const rx = R * Math.cos((lat * Math.PI) / 180);
        return <ellipse key={lat} cx="0" cy={y} rx={rx} ry={rx * 0.12} fill="none" stroke="#93b8fd" strokeOpacity="0.12" />;
      })}
      {[-60, -30, 0, 30, 60].map((lon) => (
        <ellipse key={lon} cx="0" cy="0" rx={Math.abs(R * Math.sin((lon * Math.PI) / 180)) || 1} ry={R} fill="none" stroke="#93b8fd" strokeOpacity="0.12" />
      ))}
      {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.s} fill="#bfd5fe" opacity={d.o} />)}
      {hubs.slice(0, -1).map(([x, y], i) => {
        const [x2, y2] = hubs[i + 1];
        return <path key={i} d={`M${x},${y} Q${(x + x2) / 2},${Math.min(y, y2) - 70} ${x2},${y2}`} fill="none" stroke="#5f93fa" strokeOpacity="0.7" strokeWidth="1.2" strokeDasharray="3 4" />;
      })}
      {hubs.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="9" fill="#3a6ff6" opacity="0.25" />
          <circle cx={x} cy={y} r="3.5" fill="#dbe8fe" />
        </g>
      ))}
    </svg>
  );
}

function FloatCard({ icon, title, meta, tone, className }: { icon: React.ReactNode; title: string; meta: string; tone: "blue" | "red" | "teal"; className: string }) {
  const chip = { blue: "bg-brand-50 text-brand-700", red: "bg-red-50 text-red-600", teal: "bg-emerald-50 text-emerald-700" }[tone];
  return (
    <div className={`absolute flex w-[17.5rem] items-center gap-3 rounded-xl bg-white/95 p-3 shadow-[0_18px_40px_rgba(5,13,36,0.45)] backdrop-blur ${className}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${chip}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold leading-snug text-zinc-900">{title}</span>
        <span className="block text-[11px] text-zinc-500">{meta}</span>
      </span>
      <IconArrow width={15} height={15} className="shrink-0 text-zinc-400" />
    </div>
  );
}

const EuFlag = () => (
  <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true">
    <rect width="22" height="16" rx="2" fill="#003399" />
    {Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return <circle key={i} cx={11 + Math.cos(a) * 5} cy={8 + Math.sin(a) * 5} r="0.9" fill="#ffcc00" />;
    })}
  </svg>
);

/**
 * Illustration du hero : trois alertes d'exemple, une par thème, construites sur le modèle de textes réels
 * (avenant de convention collective, enregistrement des importations de PVC, installations classées).
 */
export function HeroVisual() {
  return (
    <div className="relative mx-auto hidden aspect-square w-full max-w-[540px] sm:block" role="img" aria-label="Illustration : ChangeRadar ne retient que les textes qui s'appliquent à votre entreprise et explique pourquoi">
      <Globe />
      <FloatCard icon={<IconUsers width={18} height={18} />} title="Convention collective : nouveaux salaires minima" meta="Exemple · Travail / RH · vous concerne" tone="teal" className="right-0 top-[12%]" />
      <FloatCard icon={<IconAlert width={18} height={18} />} title="Antidumping PVC : 46 % de vos achats" meta="Exemple · Achats · critique" tone="red" className="-right-4 top-[42%]" />
      <FloatCard icon={<EuFlag />} title="Installations classées : nouvelles valeurs" meta="Exemple · Environnement · votre site" tone="blue" className="bottom-[12%] right-[8%]" />
    </div>
  );
}
