import { z } from "zod";
import type { RefRegistry, Reference } from "./refs";

/** Format imposé à la réponse finale du modèle (sortie structurée, validée côté serveur). */
export const ANSWER_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reponse", "affirmations", "indicateurs", "donnees_manquantes", "actions_proposees", "questions_suivantes"],
  properties: {
    reponse: { type: "string", description: "Synthèse en français, quelques phrases." },
    affirmations: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["nature", "texte", "references"],
        properties: {
          nature: { type: "string", enum: ["fait", "hypothese", "estimation"] },
          texte: { type: "string" },
          references: { type: "array", items: { type: "string" } },
        },
      },
    },
    indicateurs: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["libelle", "valeur", "calcul", "references"],
        properties: { libelle: { type: "string" }, valeur: { type: "string" }, calcul: { type: "string" }, references: { type: "array", items: { type: "string" } } },
      },
    },
    donnees_manquantes: { type: "array", items: { type: "string" } },
    actions_proposees: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["titre", "description", "priorite", "reference"],
        properties: {
          titre: { type: "string" }, description: { type: "string" },
          priorite: { type: "string", enum: ["basse", "moyenne", "haute", "critique"] },
          reference: { type: ["string", "null"] },
        },
      },
    },
    questions_suivantes: { type: "array", items: { type: "string" } },
  },
} as const;

const RawAnswer = z.object({
  reponse: z.string().min(1).max(6000),
  affirmations: z.array(z.object({ nature: z.enum(["fait", "hypothese", "estimation"]), texte: z.string().max(2000), references: z.array(z.string()).max(20) })).max(30),
  indicateurs: z.array(z.object({ libelle: z.string().max(200), valeur: z.string().max(200), calcul: z.string().max(1000), references: z.array(z.string()).max(20) })).max(20),
  donnees_manquantes: z.array(z.string().max(500)).max(20),
  actions_proposees: z.array(z.object({ titre: z.string().max(300), description: z.string().max(2000), priorite: z.enum(["basse", "moyenne", "haute", "critique"]), reference: z.string().nullable() })).max(8),
  questions_suivantes: z.array(z.string().max(300)).max(5),
});

export type Statement = { nature: "fait" | "hypothese" | "estimation"; texte: string; references: string[]; sourcee: boolean };
export type VerifiedAnswer = {
  reponse: string;
  affirmations: Statement[];
  indicateurs: Array<{ libelle: string; valeur: string; calcul: string; references: string[] }>;
  donnees_manquantes: string[];
  actions_proposees: Array<{ titre: string; description: string; priorite: string; reference: string | null }>;
  questions_suivantes: string[];
  references: Reference[];
  references_retirees: string[];
};

/**
 * Valide la réponse et confronte chaque référence citée au registre des objets réellement lus :
 * une référence inventée est retirée (et signalée) ; un « fait » sans référence vérifiée est
 * marqué non sourcé ; une action proposée ne peut viser qu'un objet lu.
 */
export function verifyAnswer(raw: unknown, refs: RefRegistry): VerifiedAnswer {
  const a = RawAnswer.parse(raw);
  const used = new Map<string, Reference>();
  const removed = new Set<string>();
  const keep = (keys: string[]) =>
    [...new Set(keys.map((k) => k.trim().toUpperCase()))].filter((k) => {
      const r = refs.get(k);
      if (r) used.set(r.key, r);
      else removed.add(k);
      return !!r;
    });
  const affirmations = a.affirmations.map((s) => {
    const references = keep(s.references);
    return { ...s, references, sourcee: references.length > 0 };
  });
  const indicateurs = a.indicateurs.map((i) => ({ ...i, references: keep(i.references) }));
  const actions_proposees = a.actions_proposees.map((p) => ({ ...p, reference: p.reference ? keep([p.reference])[0] ?? null : null }));
  // Références citées dans le texte libre, entre crochets : [E1]. Les clés inconnues sont effacées.
  const reponse = a.reponse.replace(/\s?\[([A-Za-z]{1,2}\d{1,3})\]/g, (m, k: string) => (keep([k]).length ? m : ""));
  return {
    reponse,
    affirmations,
    indicateurs,
    donnees_manquantes: a.donnees_manquantes,
    actions_proposees,
    questions_suivantes: a.questions_suivantes,
    references: [...used.values()],
    references_retirees: [...removed],
  };
}
