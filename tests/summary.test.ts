import { afterEach, describe, expect, it, vi } from "vitest";
import { claudeSummarizer, demoSummarizer, sanitizeSummary } from "@/lib/ai/summarize";
import { NOT_SPECIFIED, unsupportedFacts } from "@/lib/ai/fidelity";

const input = {
  sourceName: "Référentiel",
  diffText: "- Conservation 3 ans.\n+ Conservation 5 ans.",
  newContent: "Article 2 : conservation 5 ans. Applicable à compter du 1er mars 2027.",
};

describe("fidélité du résumé", () => {
  it("détecte une date absente de la source", () => {
    expect(unsupportedFacts("Entrée en vigueur le 1er janvier 2028.", input.newContent)).toEqual(["1er janvier 2028"]);
    expect(unsupportedFacts("Applicable au 1er mars 2027.", input.newContent)).toEqual([]);
  });

  it("retire une date ou un montant inventés", () => {
    const s = sanitizeSummary(
      {
        changes: ["La durée de conservation passe à 5 ans.", "Une amende de 1 500 € est prévue."],
        dates: "Entrée en vigueur le 15/09/2027.",
        concerned: "Service qualité.",
        to_check: [],
      },
      input,
      "ia",
    );
    expect(s.changes).toEqual(["La durée de conservation passe à 5 ans."]);
    expect(s.dates).toBe(NOT_SPECIFIED);
    expect(s.warnings.length).toBeGreaterThan(0);
  });

  it("conserve une date explicitement présente", () => {
    const s = sanitizeSummary({ changes: ["x"], dates: "À compter du 1er mars 2027.", concerned: NOT_SPECIFIED, to_check: [] }, input, "ia");
    expect(s.dates).toBe("À compter du 1er mars 2027.");
  });

  it("le résumé de démonstration n'invente rien et porte l'avertissement", async () => {
    const s = await demoSummarizer(input);
    expect(s.changes.join(" ")).toContain("5 ans");
    expect(s.concerned).toBe(NOT_SPECIFIED);
    expect(s.disclaimer).toMatch(/à vérifier dans le texte officiel/);
  });
});

describe("résumé IA (API simulée)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.ANTHROPIC_API_KEY;
  });

  it("applique le garde-fou à la réponse du modèle", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    const reply = { changes: ["Conservation portée à 5 ans."], dates: "Le 1er janvier 2030.", concerned: "Qualité", to_check: ["Lire l'article 2"] };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify(reply) }] }), { status: 200 })));
    const s = await claudeSummarizer(input);
    expect(s.generated_by).toBe("ia");
    expect(s.dates).toBe(NOT_SPECIFIED);
    expect(s.changes).toEqual(["Conservation portée à 5 ans."]);
  });

  it("se replie sur le résumé simplifié si l'API échoue", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    const s = await claudeSummarizer(input);
    expect(s.generated_by).toBe("demo");
    expect(s.warnings.join(" ")).toMatch(/indisponible/);
  });

  it("sans clé API, n'appelle aucun service externe", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const s = await claudeSummarizer(input);
    expect(s.generated_by).toBe("demo");
    expect(f).not.toHaveBeenCalled();
  });
});
