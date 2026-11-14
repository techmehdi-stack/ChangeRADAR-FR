import Link from "next/link";
import { Logo } from "./logo";
import { NewsletterForm } from "./newsletter";
import { LEGAL } from "@/lib/legal";

const RESOURCES = [
  ["/veille-reglementaire", "Veille réglementaire"],
  ["/prix", "Prix des matières"],
  ["/guides", "Guides pratiques"],
  ["/lettre", "Lettre de veille"],
  ["/logiciel-veille-reglementaire", "Logiciel de veille réglementaire"],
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
