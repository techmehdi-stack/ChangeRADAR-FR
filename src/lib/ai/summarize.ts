import "server-only";
import { z } from "zod";
import { NOT_SPECIFIED, enforceFidelity, extractFacts } from "./fidelity";

export const DISCLAIMER =
  "Synthèse informative générée automatiquement, à vérifier dans le texte officiel. Elle ne constitue pas un conseil juridique.";

export type Summary = {
  changes: string[];
  dates: string;
  concerned: string;
  to_check: string[];
  disclaimer: string;
  generated_by: "ia" | "demo";
  warnings: string[];
};

export type SummaryInput = { sourceName: string; diffText: string; newContent: string };
export type Summarizer = (input: SummaryInput) => Promise<Summary>;

const SummarySchema = z.object({
  changes: z.array(z.string()).min(1).max(8),
  dates: z.string(),
  concerned: z.string(),
  to_check: z.array(z.string()).max(6),
});

const SYSTEM_PROMPT = `Tu es un assistant de veille documentaire pour des PME françaises.
Tu résumes UNIQUEMENT les différences fournies entre deux versions d'un document.
Règles impératives :
- N'invente jamais une obligation, une date, un montant, une sanction ou une interprétation juridique.
- N'utilise que des informations explicitement présentes dans les différences ou le document fourni.
- Si une information n'apparaît pas, écris exactement « ${NOT_SPECIFIED} ».
- Reste factuel, concis, en français, sans conseil juridique.
Réponds uniquement par un objet JSON valide de la forme :
{"changes": ["ce qui a changé, une puce par changement"],
 "dates": "date de publication ou d'entrée en vigueur si explicitement indiquée, sinon « ${NOT_SPECIFIED} »",
 "concerned": "personnes ou processus potentiellement concernés si le texte l'indique, sinon « ${NOT_SPECIFIED} »",
 "to_check": ["points à vérifier dans le texte officiel"]}`;

/** Garde-fou appliqué à TOUT résumé, IA ou non : supprime les dates/montants absents de la source. */
export function sanitizeSummary(raw: z.infer<typeof SummarySchema>, input: SummaryInput, generatedBy: Summary["generated_by"]): Summary {
  const source = `${input.diffText}\n${input.newContent}`;
  const warnings: string[] = [];
  const clean = (s: string) => {
    const r = enforceFidelity(s, source);
    if (r.removed.length) warnings.push(`Élément retiré car absent de la source : ${r.removed.join(", ")}`);
    return r.text;
  };
  const changes = raw.changes.map(clean).filter((c) => c !== NOT_SPECIFIED);
  return {
    changes: changes.length ? changes : [NOT_SPECIFIED],
    dates: clean(raw.dates) || NOT_SPECIFIED,
    concerned: clean(raw.concerned) || NOT_SPECIFIED,
    to_check: raw.to_check.map(clean).filter((c) => c !== NOT_SPECIFIED),
    disclaimer: DISCLAIMER,
    generated_by: generatedBy,
    warnings,
  };
}

/** Résumé déterministe sans IA, construit à partir des seules lignes modifiées. */
export const demoSummarizer: Summarizer = async (input) => {
  const lines = input.diffText.split("\n").filter(Boolean);
  const added = lines.filter((l) => l.startsWith("+ ")).map((l) => l.slice(2));
  const removed = lines.filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
  const changes = [
    ...added.slice(0, 5).map((l) => `Ajouté ou modifié : « ${l} »`),
    ...removed.slice(0, 3).map((l) => `Retiré ou remplacé : « ${l} »`),
  ];
  const dates = extractFacts(added.join("\n")).filter((f) => !/€|euro|%/i.test(f));
  return sanitizeSummary(
    {
      changes: changes.length ? changes : [NOT_SPECIFIED],
      dates: dates.length ? `Date(s) citée(s) dans les ajouts : ${dates.join(", ")}.` : NOT_SPECIFIED,
      concerned: NOT_SPECIFIED,
      to_check: ["Lire le passage modifié dans le document officiel et vérifier son applicabilité à votre activité."],
    },
    input,
    "demo",
  );
};

/** Résumé par l'API Claude (appel serveur uniquement). Repli sur le résumé de démo en cas d'échec. */
export const claudeSummarizer: Summarizer = async (input) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return demoSummarizer(input);
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
        max_tokens: 1200,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: `Source : ${input.sourceName}\n\n<differences>\n${input.diffText.slice(0, 30_000)}\n</differences>\n\n<document_nouvelle_version>\n${input.newContent.slice(0, 40_000)}\n</document_nouvelle_version>`,
          },
        ],
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`API IA : HTTP ${res.status}`);
    const data = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
    const text = data.content?.find((c) => c.type === "text")?.text ?? "";
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    return sanitizeSummary(SummarySchema.parse(JSON.parse(json)), input, "ia");
  } catch (e) {
    const fallback = await demoSummarizer(input);
    fallback.warnings.push(`Résumé IA indisponible (${(e as Error).message}) : résumé automatique simplifié affiché.`);
    return fallback;
  }
};
