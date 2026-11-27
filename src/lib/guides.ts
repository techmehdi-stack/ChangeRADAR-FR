/**
 * Guides pratiques publics (articles de fond pour le référencement et pour être cités par les moteurs d'IA).
 * Le contenu de chaque guide est une donnée (src/content/guides) rendue par une page commune : même gabarit,
 * mêmes données structurées, mêmes tests. Chaque date et chaque chiffre vient du texte officiel cité dans `sources`.
 *
 * Mise en forme du texte : **gras** et [lien](https://…) ou [lien](/page) seulement.
 */
import { CBAM } from "@/content/guides/cbam";
import { EUDR } from "@/content/guides/eudr";
import { ISO14001 } from "@/content/guides/iso-14001";
import { MACHINES } from "@/content/guides/machines";
import { PPWR } from "@/content/guides/ppwr";
import { REACH } from "@/content/guides/reach";
import { VEILLE } from "@/content/guides/veille-reglementaire";
import { FACTURATION_ELECTRONIQUE } from "@/content/guides/facturation-electronique";
import { REVISION_PRIX } from "@/content/guides/revision-prix";
import { FOURNISSEUR_REDRESSEMENT } from "@/content/guides/fournisseur-redressement";
import { CLAUSE_INDEXATION } from "@/content/guides/clause-indexation";
import { INDICE_ACIER } from "@/content/guides/indice-acier";
import { PRIX_EMBALLAGES } from "@/content/guides/prix-emballages";
import type { GuideQuiz } from "@/lib/guide-quiz";

export { quizVerdict, type GuideQuiz } from "@/lib/guide-quiz";

export type GuideBlock =
  | { type: "p"; text: string }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "steps"; items: Array<{ title: string; text: string }> }
  | { type: "quote"; text: string; cite: string; url: string }
  | { type: "note"; text: string };

export type GuideSection = { id: string; title: string; blocks: GuideBlock[] };

export type Guide = {
  slug: string;
  /** Titre principal de la page (H1). */
  title: string;
  /** Titre court pour Google (sans « · ShiftScope »), 47 caractères au plus. */
  seoTitle: string;
  description: string;
  /** Recherches visées, pour les tests et la relecture (pas affichées). */
  targets: string[];
  published: string;
  updated: string;
  /** Thème de veille auquel le guide est relié (pages /veille-reglementaire/<slug>). */
  themeSlug: string;
  /** Réponse directe en tête de page : définition puis l'essentiel. */
  intro: GuideBlock[];
  /** Encadré « L'essentiel en 30 secondes », sous l'introduction. */
  essentiel: { concerne: string; quand: string; quoiFaire: string; risque: string };
  /** Test « Suis-je concerné ? » : questions oui/non. any = concerné dès un oui ; all = concerné si tout est oui. */
  quiz: GuideQuiz;
  sections: GuideSection[];
  faq: Array<{ q: string; a: string }>;
  sources: Array<{ label: string; url: string }>;
  related: Array<{ href: string; label: string }>;
  cta: { title: string; text: string };
};

export const GUIDES: Guide[] = [PPWR, REACH, CBAM, EUDR, MACHINES, ISO14001, VEILLE, FACTURATION_ELECTRONIQUE, REVISION_PRIX, FOURNISSEUR_REDRESSEMENT, CLAUSE_INDEXATION, INDICE_ACIER, PRIX_EMBALLAGES];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug) ?? null;
export const guidesForTheme = (themeSlug: string) => GUIDES.filter((g) => g.themeSlug === themeSlug);

/** Date d'un guide en toutes lettres : « 11 novembre 2026 ». */
export const guideDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "UTC" });

/** Texte brut d'un guide (titres, blocs, FAQ), pour les tests et le décompte de mots. */
export function guideText(g: Guide): string {
  const block = (b: GuideBlock): string => {
    switch (b.type) {
      case "p":
      case "note":
        return b.text;
      case "list":
        return b.items.join(" ");
      case "table":
        return [...b.head, ...b.rows.flat()].join(" ");
      case "steps":
        return b.items.map((i) => `${i.title} ${i.text}`).join(" ");
      case "quote":
        return `${b.text} ${b.cite}`;
    }
  };
  const e = g.essentiel;
  return [g.title, ...g.intro.map(block), e.concerne, e.quand, e.quoiFaire, e.risque, ...g.sections.flatMap((s) => [s.title, ...s.blocks.map(block)]), ...g.faq.flatMap((f) => [f.q, f.a])].join(" ");
}

/** Morceaux d'une ligne de texte : texte simple, **gras** ou [lien](adresse). */
export type Inline = { kind: "text" | "bold"; value: string } | { kind: "link"; value: string; href: string };

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ kind: "text", value: text.slice(last, m.index) });
    if (m[1] != null) out.push({ kind: "bold", value: m[1] });
    else out.push({ kind: "link", value: m[2], href: m[3] });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ kind: "text", value: text.slice(last) });
  return out;
}
