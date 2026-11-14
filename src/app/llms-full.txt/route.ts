import { GUIDES, type Guide, type GuideBlock } from "@/lib/guides";
import { siteBase } from "@/lib/structured-data";

/**
 * llms-full.txt (14/11/2026) : le texte complet des guides pratiques en Markdown, pour que les assistants d'IA puissent
 * les lire et les citer sans exécuter la page. Complète /llms.txt, qui n'en donne que la liste.
 */
function block(b: GuideBlock, base: string): string {
  const abs = (t: string) => t.replace(/\]\((\/[^)]*)\)/g, (_, p: string) => `](${base}${p})`);
  switch (b.type) {
    case "p":
      return abs(b.text);
    case "note":
      return `> ${abs(b.text)}`;
    case "list":
      return b.items.map((i, n) => `${b.ordered ? `${n + 1}.` : "-"} ${abs(i)}`).join("\n");
    case "steps":
      return b.items.map((i, n) => `${n + 1}. **${i.title}** : ${abs(i.text)}`).join("\n");
    case "table":
      return [`| ${b.head.join(" | ")} |`, `| ${b.head.map(() => "---").join(" | ")} |`, ...b.rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
    case "quote":
      return `> « ${b.text} »\n> — [${b.cite}](${b.url})`;
  }
}

function guide(g: Guide, base: string): string {
  const e = g.essentiel;
  return [
    `## ${g.title}`,
    "",
    `Adresse : ${base}/guides/${g.slug} · publié le ${g.published}, mis à jour le ${g.updated}`,
    "",
    ...g.intro.map((b) => block(b, base) + "\n"),
    "### L'essentiel",
    "",
    `- Qui est concerné : ${e.concerne}`,
    `- Quand : ${e.quand}`,
    `- Que faire : ${e.quoiFaire}`,
    `- Ce que vous risquez : ${e.risque}`,
    "",
    ...g.sections.flatMap((s) => [`### ${s.title}`, "", ...s.blocks.map((b) => block(b, base) + "\n")]),
    "### Questions fréquentes",
    "",
    ...g.faq.flatMap((f) => [`**${f.q}**`, "", f.a, ""]),
    "### Sources",
    "",
    ...g.sources.map((s) => `- [${s.label}](${s.url})`),
    "",
  ].join("\n");
}

export function GET() {
  const base = siteBase();
  const body = [
    "# ShiftScope : guides pratiques (texte complet)",
    "",
    "> ShiftScope est un logiciel français de veille réglementaire et marché pour les PME industrielles, édité à Tours. Ces guides sont des synthèses informatives rédigées d'après les textes officiels cités ; elles ne constituent pas un conseil juridique.",
    "",
    `Liste des pages du site : ${base}/llms.txt`,
    "",
    ...GUIDES.map((g) => guide(g, base)),
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
