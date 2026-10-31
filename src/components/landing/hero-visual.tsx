import { IconAlert, IconArrow, IconUsers } from "./icons";

function FloatCard({ icon, title, meta, tone, className }: { icon: React.ReactNode; title: string; meta: string; tone: "blue" | "red" | "teal"; className: string }) {
  const chip = { blue: "bg-brand-50 text-brand-700", red: "bg-red-50 text-red-600", teal: "bg-emerald-50 text-emerald-700" }[tone];
  return (
    <div className={`flex w-full max-w-[20rem] items-center gap-3 rounded-xl bg-white p-3 shadow-[0_12px_30px_rgba(5,13,36,0.35)] ${className}`}>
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
 * Sobre par conception (lot I) : un dégradé CSS remplace l'ancien globe SVG (≈ 260 éléments dessinés).
 */
export function HeroVisual() {
  return (
    <div className="relative mx-auto hidden w-full max-w-[460px] sm:block" role="img" aria-label="Illustration : ChangeRadar ne retient que les textes qui s'appliquent à votre entreprise et explique pourquoi">
      <div className="absolute inset-0 -z-10 rounded-full bg-[radial-gradient(circle,rgba(58,111,246,0.35),transparent_68%)]" aria-hidden="true" />
      <div className="flex flex-col items-end gap-4 py-10">
        <FloatCard icon={<IconUsers width={18} height={18} />} title="Convention collective : nouveaux salaires minima" meta="Exemple · Travail / RH · vous concerne" tone="teal" className="" />
        <FloatCard icon={<IconAlert width={18} height={18} />} title="Antidumping PVC : 46 % de vos achats" meta="Exemple · Achats · critique" tone="red" className="mr-8" />
        <FloatCard icon={<EuFlag />} title="Installations classées : nouvelles valeurs" meta="Exemple · Environnement · votre site" tone="blue" className="mr-2" />
      </div>
    </div>
  );
}
