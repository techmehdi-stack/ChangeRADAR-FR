import { IconAlert, IconArrow, IconBuilding, IconChart, IconUsers } from "./icons";

type Tone = "blue" | "red" | "teal" | "amber";

function FloatCard({ icon, label, title, meta, tone, className }: { icon: React.ReactNode; label: string; title: string; meta: string; tone: Tone; className: string }) {
  const chip = { blue: "bg-brand-50 text-brand-700", red: "bg-red-50 text-red-600", teal: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700" }[tone];
  return (
    <div className={`flex w-full max-w-[21rem] items-center gap-3 rounded-xl bg-white p-3 shadow-[0_12px_30px_rgba(5,13,36,0.35)] ${className}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${chip}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-semibold uppercase tracking-wide text-zinc-400">{label}</span>
        <span className="block text-[13px] font-semibold leading-snug text-zinc-900">{title}</span>
        <span className="block text-[11px] text-zinc-500">{meta}</span>
      </span>
      <IconArrow width={15} height={15} className="shrink-0 text-zinc-400" />
    </div>
  );
}

/**
 * Illustration du hero : quatre exemples fictifs, un par angle de la veille (réglementation, fournisseur à risque,
 * opportunité fournisseur, prix d'une matière), sur le modèle de cas réels. Sobre par conception (lot I) : pas
 * d'image, un dégradé CSS.
 */
export function HeroVisual() {
  return (
    <div className="relative mx-auto hidden w-full max-w-[470px] sm:block" role="img" aria-label="Exemples fictifs : une alerte réglementaire, un événement chez un fournisseur, une opportunité et la variation du prix d'une matière">
      <div className="absolute inset-0 -z-10 rounded-full bg-[radial-gradient(circle,rgba(58,111,246,0.35),transparent_68%)]" aria-hidden="true" />
      <div className="flex flex-col items-end gap-3.5 py-8">
        <FloatCard icon={<IconUsers width={18} height={18} />} label="Réglementation" title="Convention collective : nouveaux salaires minima" meta="Exemple · vous concerne · action RH" tone="teal" className="" />
        <FloatCard icon={<IconAlert width={18} height={18} />} label="Fournisseur · risque" title="Incendie dans l'usine d'un fournisseur clé" meta="Exemple · impact pour vous élevé · 68/100" tone="red" className="mr-8" />
        <FloatCard icon={<IconBuilding width={18} height={18} />} label="Fournisseur · opportunité" title="Un fournisseur inaugure une nouvelle usine" meta="Exemple · importance modérée · capacité en hausse" tone="blue" className="mr-2" />
        <FloatCard icon={<IconChart width={18} height={18} />} label="Matière première" title="Aluminium : + 8 % sur 3 mois" meta="Exemple · indice officiel · événements liés" tone="amber" className="mr-10" />
      </div>
    </div>
  );
}
