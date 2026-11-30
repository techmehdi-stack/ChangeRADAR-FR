/**
 * Aperçu local de la lettre de veille (30/11/2026) : rend un numéro à partir d'un fichier de données publiques
 * (textes par thème, variations des prix) et écrit le HTML et le texte, sans rien envoyer.
 *
 *   npx tsx --conditions=react-server scripts/apercu-lettre.ts <donnees.json> <sortie.html> [mois AAAA-MM] [nombre de textes] [secteur]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { MATERIALS } from "@/lib/prices/catalog";
import { KEY_MATERIALS, issueEmail, monthLabel, pickDeadlines, pickNewGuides, pickTexts, tailorIssue, type IssueContent, type IssuePrice } from "@/lib/newsletter";
import { letterSector } from "@/lib/newsletter-sectors";
import { THEME_PAGES, materialSlug } from "@/lib/public-pages";

type Data = {
  themes: Record<string, Array<{ title: string; date: string; source: string; url: string }>>;
  prices: Array<{ slug: string; pct3: number | null; pct12: number | null; period: string | null }>;
};

const [input, output, month = "2026-11", total = "0", sectorId = ""] = process.argv.slice(2);
const d = JSON.parse(readFileSync(input, "utf-8")) as Data;
const seen = new Set<string>();
const themes = THEME_PAGES.map((t) => ({ slug: t.slug, title: t.title, texts: pickTexts(d.themes[t.slug] ?? [], seen) })).filter((t) => t.texts.length);

const rows = d.prices.filter((p) => p.pct3 != null).map((p) => {
  const m = MATERIALS.find((x) => materialSlug(x) === p.slug)!;
  return { id: m.id, label: m.label, slug: p.slug, pct3: p.pct3!, pct12: p.pct12, period: p.period } as IssuePrice & { id: string };
});
const up = rows.filter((r) => r.pct3 > 0).sort((a, b) => b.pct3 - a.pct3).slice(0, 3);
const down = rows.filter((r) => r.pct3 < 0).sort((a, b) => a.pct3 - b.pct3).slice(0, 3);
const cited = new Set([...up, ...down].map((r) => r.id));
const key = KEY_MATERIALS.map((id) => rows.find((r) => r.id === id)).filter((r): r is (typeof rows)[number] => !!r && !cited.has(r.id));

const c: IssueContent = { month, label: monthLabel(month), totalTexts: Number(total), themes, prices: { up, down, key, all: rows }, deadlines: pickDeadlines(month), newGuides: pickNewGuides(month) };
const base = "https://www.shiftscope.fr";
const mail = issueEmail(tailorIssue(c, letterSector(sectorId)), { to: "apercu@shiftscope.fr", base, unsubscribe: `${base}/lettre`, oneClick: `${base}/lettre`, sector: `${base}/lettre/secteur` });
writeFileSync(output, `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${mail.subject}</title></head><body style="margin:0">${mail.html}</body></html>`);
writeFileSync(output.replace(/\.html$/, ".txt"), `Objet : ${mail.subject}\n\n${mail.text}`);
console.log(`Objet : ${mail.subject}`);
