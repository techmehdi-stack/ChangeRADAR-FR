import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { RefRegistry } from "@/lib/assistant/refs";
import { verifyAnswer } from "@/lib/assistant/answer";
import { askAssistant } from "@/lib/assistant/engine";
import { TOOL_DEFINITIONS } from "@/lib/assistant/tools";

const base = { affirmations: [], indicateurs: [], donnees_manquantes: [], actions_proposees: [], questions_suivantes: [] };

describe("assistant : vérification des références (CDC module 4)", () => {
  it("garde les références lues, retire les références inventées et signale les faits non sourcés", () => {
    const refs = new RefRegistry();
    const e1 = refs.add("evenement", "11111111-1111-4111-8111-111111111111", "Règlement X", "/radar/1");
    expect(e1).toBe("E1");
    expect(refs.add("evenement", "11111111-1111-4111-8111-111111111111", "Règlement X", "/radar/1")).toBe("E1");
    const v = verifyAnswer({
      ...base,
      reponse: "Le règlement [E1] vous concerne, comme [E7].",
      affirmations: [
        { nature: "fait", texte: "Le règlement s'applique en 2027.", references: ["e1"] },
        { nature: "fait", texte: "Votre fournisseur va faire faillite.", references: ["F9"] },
        { nature: "hypothese", texte: "Un surcoût est possible.", references: [] },
      ],
      actions_proposees: [{ titre: "Vérifier", description: "…", priorite: "haute", reference: "Z1" }],
    }, refs);
    expect(v.reponse).toBe("Le règlement [E1] vous concerne, comme.");
    expect(v.affirmations.map((s) => s.sourcee)).toEqual([true, false, false]);
    expect(v.affirmations[0].references).toEqual(["E1"]);
    expect(v.references.map((r) => r.key)).toEqual(["E1"]);
    expect(v.references_retirees.sort()).toEqual(["E7", "F9", "Z1"]);
    expect(v.actions_proposees[0].reference).toBeNull();
  });

  it("rejette une réponse hors format", () => {
    expect(() => verifyAnswer({ reponse: "ok" }, new RefRegistry())).toThrow();
  });

  it("aucun outil d'écriture n'est exposé au modèle ; schémas stricts", () => {
    for (const t of TOOL_DEFINITIONS) {
      expect(t.name).toMatch(/^(synthese|rechercher|detail|stocks|achats|lister)/);
      expect(t.strict).toBe(true);
      expect(t.input_schema.additionalProperties).toBe(false);
    }
  });
});

// Faux client Supabase : chaque requête renvoie les lignes prévues pour sa table.
function fakeDb(rows: Record<string, unknown[]>) {
  const seen: Array<{ table: string; filters: unknown[][] }> = [];
  return {
    seen,
    db: {
      from(table: string) {
        const filters: unknown[][] = [];
        seen.push({ table, filters });
        const q: Record<string, unknown> = {};
        for (const m of ["select", "eq", "neq", "in", "lt", "gte", "ilike", "or", "order", "limit", "not", "is"]) q[m] = (...args: unknown[]) => { filters.push([m, ...args]); return q; };
        q.then = (resolve: (v: unknown) => unknown) => resolve({ data: rows[table] ?? [], error: null });
        return q;
      },
    } as unknown as SupabaseClient,
  };
}

const msg = (content: unknown[], stop_reason: string) => ({ id: "m", type: "message", role: "assistant", model: "claude-opus-5-5", content, stop_reason, stop_sequence: null, usage: {} }) as unknown as Anthropic.Beta.BetaMessage;

describe("assistant : boucle d'outils", () => {
  it("exécute les lectures demandées dans l'organisation de l'utilisateur, puis vérifie la réponse", async () => {
    const { db, seen } = fakeDb({ impact_analyses: [{ level: "critique", status: "automatique" }], action_plans: [{ status: "en_cours", due_date: "2026-10-01" }] });
    const calls: Anthropic.Beta.MessageCreateParamsNonStreaming[] = [];
    const create = vi.fn(async (p: Anthropic.Beta.MessageCreateParamsNonStreaming) => {
      calls.push(structuredClone(p));
      if (calls.length === 1) return msg([{ type: "tool_use", id: "t1", name: "synthese_organisation", input: {} }], "tool_use");
      return msg([{ type: "text", text: JSON.stringify({ ...base, reponse: "1 événement critique, 1 action en retard [I1].", affirmations: [{ nature: "fait", texte: "1 action en retard", references: ["I1"] }] }) }], "end_turn");
    });
    const r = await askAssistant("Point de situation ?", [], { db, orgId: "org-a", today: "2026-10-30" }, "PME Alpha", create);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.answer.references.map((x) => x.key)).toEqual(["I1"]);
    expect(r.answer.affirmations[0].sourcee).toBe(true);
    expect(r.toolCalls).toEqual([{ name: "synthese_organisation", input: {}, isError: false }]);
    // Toutes les lectures sont filtrées sur l'organisation.
    expect(seen.length).toBeGreaterThan(0);
    for (const s of seen) expect(s.filters).toContainEqual(["eq", "organization_id", "org-a"]);
    // Le résultat d'outil est renvoyé au modèle, avec la date et l'organisation dans la question.
    const second = calls[1].messages;
    expect(JSON.stringify(second[0].content)).toContain("2026-10-30");
    const toolResult = (second[2].content as Anthropic.Beta.BetaToolResultBlockParam[])[0];
    expect(toolResult.type).toBe("tool_result");
    expect(JSON.parse(toolResult.content as string).actions.en_retard).toBe(1);
    expect(calls[0].output_config?.format).toBeTruthy();
  });

  it("refus du modèle et réponse non conforme : rien d'inventé n'est affiché", async () => {
    const { db } = fakeDb({});
    const refused = await askAssistant("x", [], { db, orgId: "o", today: "2026-10-30" }, "o", async () => msg([], "refusal"));
    expect(refused.status).toBe("refus");
    const broken = await askAssistant("x", [], { db, orgId: "o", today: "2026-10-30" }, "o", async () => msg([{ type: "text", text: "pas du JSON" }], "end_turn"));
    expect(broken.status).toBe("erreur");
  });

  it("un outil inconnu ou un identifiant invalide renvoie une erreur au modèle, sans requête", async () => {
    const { db, seen } = fakeDb({});
    let n = 0;
    const r = await askAssistant("x", [], { db, orgId: "o", today: "2026-10-30" }, "o", async (p) => {
      n += 1;
      if (n === 1) return msg([
        { type: "tool_use", id: "a", name: "supprimer_tout", input: {} },
        { type: "tool_use", id: "b", name: "detail_fournisseur", input: { id: "'; drop table suppliers;--" } },
      ], "tool_use");
      const results = p.messages.at(-1)!.content as Anthropic.Beta.BetaToolResultBlockParam[];
      expect(results.map((x) => x.is_error)).toEqual([true, false]);
      expect(results[1].content).toContain("invalide");
      return msg([{ type: "text", text: JSON.stringify({ ...base, reponse: "Impossible." }) }], "end_turn");
    });
    expect(r.status).toBe("ok");
    expect(seen).toHaveLength(0);
  });
});
