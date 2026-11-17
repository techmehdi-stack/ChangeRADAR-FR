import Link from "next/link";
import { Logo } from "./logo";
import { NewsletterForm } from "./newsletter";
import { LEGAL } from "@/lib/legal";
import { GUIDES } from "@/lib/guides";

const RESOURCES = [
  ["/veille-reglementaire", "Veille réglementaire"],
  ["/prix", "Prix des matières"],
  ["/guides", "Guides pratiques"],
  ["/lettre", "Lettre de veille"],
  ["/logiciel-veille-reglementaire", "Logiciel de veille réglementaire"],
] as const;

/** Pages prix les plus recherchées par les acheteurs industriels (liens directs depuis toutes les pages publiques). */
const PRICES = [
  ["acier", "Prix de l'acier"],
  ["cuivre", "Prix du cuivre"],
  ["aluminium", "Prix de l'aluminium"],
  ["pvc", "Prix du PVC"],
  ["plastiques-primaires", "Prix des matières plastiques"],
  ["papier-carton", "Prix du papier et du carton"],
  ["gaz-naturel", "Prix du gaz naturel"],
  ["electricite-gaz", "Prix de l'électricité"],
] as const;

const TOOLS = [
  ["/rapport-gratuit", "Rapport gratuit par SIREN"],
  ["/outils/revision-prix", "Calcul de révision de prix"],
  ["/veille-reglementaire/environnement-qhse", "Veille environnement et QHSE"],
  ["/veille-reglementaire/droit-du-travail-rh", "Veille droit du travail et RH"],
] as const;

const LEGAL_LINKS = [
  ["/a-propos", "À propos"],
  ["/mentions-legales", "Mentions légales"],
  ["/confidentialite", "Confidentialité"],
  ["/cgv", "CGV"],
] as const;

/**
 * Pied de page des pages publiques (accueil, guides, prix, veille) : présentation et liens à gauche, inscription à la
 * lettre de veille à droite, mentions légales sur une ligne. `source` : page d'origine des inscriptions.
 */
export function SiteFooter({ source }: { source: string }) {
  return (
    <footer className="bg-navy-950 text-white">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 pb-10 pt-14 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
        <div>
          <Logo tone="light" />
          <p className="mt-5 max-w-md text-2xl font-semibold leading-snug tracking-tight">La veille des PME industrielles, sans le bruit.</p>
          <nav aria-label="Ressources" className="mt-6">
            <ul className="grid max-w-md grid-cols-1 gap-x-6 gap-y-2 text-sm text-white/70 sm:grid-cols-2">
              {RESOURCES.map(([href, label]) => <li key={href}><Link href={href} className="hover:text-white">{label}</Link></li>)}
            </ul>
          </nav>
        </div>
        <div>
          <p className="text-lg font-semibold">La lettre de veille</p>
          <p className="mt-2 max-w-lg text-sm leading-6 text-white/70">
            Une fois par mois, gratuitement : les textes officiels qui ont compté pour l&apos;industrie, les prix des matières qui bougent et les échéances à venir.
          </p>
          <div className="mt-5 max-w-lg"><NewsletterForm source={source} tone="dark" id={`lettre-pied-${source}`} /></div>
        </div>
      </div>
      {/* Liens vers les pages de contenu : chaque page publique y mène en un clic (exploration par les moteurs). */}
      <div className="mx-auto grid max-w-7xl gap-8 border-t border-white/10 px-4 py-10 text-sm sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
        <nav aria-label="Prix des matières">
          <p className="font-semibold">Prix des matières</p>
          <ul className="mt-3 space-y-2 text-white/70">
            {PRICES.map(([slug, label]) => <li key={slug}><Link href={`/prix/${slug}`} className="hover:text-white">{label}</Link></li>)}
          </ul>
        </nav>
        <nav aria-label="Guides pratiques">
          <p className="font-semibold">Guides pratiques</p>
          <ul className="mt-3 space-y-2 text-white/70">
            {GUIDES.map((g) => <li key={g.slug}><Link href={`/guides/${g.slug}`} className="hover:text-white">{g.seoTitle}</Link></li>)}
          </ul>
        </nav>
        <nav aria-label="Outils gratuits">
          <p className="font-semibold">Outils gratuits</p>
          <ul className="mt-3 space-y-2 text-white/70">
            {TOOLS.map(([href, label]) => <li key={href}><Link href={href} className="hover:text-white">{label}</Link></li>)}
          </ul>
        </nav>
      </div>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col gap-4 border-t border-white/10 py-6 text-xs text-white/55 md:flex-row md:items-center md:justify-between">
          <nav aria-label="Informations légales">
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <li>© {new Date().getFullYear()} ShiftScope</li>
              {LEGAL_LINKS.map(([href, label]) => <li key={href}><Link href={href} className="hover:text-white">{label}</Link></li>)}
              <li><a href={`mailto:${LEGAL.editor.email}`} className="hover:text-white">Contact</a></li>
            </ul>
          </nav>
          <p className="max-w-xl md:text-right">Veille informative : ne constitue pas un conseil juridique et ne garantit pas la conformité réglementaire.</p>
        </div>
      </div>
    </footer>
  );
}
