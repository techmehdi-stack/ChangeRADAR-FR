import { describe, expect, it } from "vitest";
import { evaluateObligations, suggestStandards, type OrgFacts } from "@/lib/obligations/catalog";
import refs from "@/lib/obligations/references.json";
import verification from "@/lib/obligations/verification.json";

const base: OrgFacts = { employeeCount: "250-999", industry: "Automobile", icpe: true, icpeSites: [{ commune: "Langeais", regime: "Enregistrement", seveso: null }], egapro: true, bilanGes: false };
const status = (f: OrgFacts) => Object.fromEntries(evaluateObligations(f).map((o) => [o.id, o.status]));

describe("obligations selon la taille", () => {
  it("chaque obligation est rattachée à un article vérifié en vigueur", () => {
    for (const r of refs) expect(verification[r.id as keyof typeof verification], r.id).toMatchObject({ ok: true, article: r.article });
    for (const o of evaluateObligations(base)) expect(o.source.verified, o.id).toBe(true);
  });

  it("ETI de 250 à 999 salariés (cas Plastivaloire)", () => {
    const s = status(base);
    expect(s).toMatchObject({ cse: "concerne", reglement_interieur: "concerne", index_egalite: "deja_fait", referent_harcelement: "concerne", beges: "a_verifier", audit_energetique: "a_verifier", icpe: "concerne" });
  });

  it("très petite entreprise : seuils non atteints, rien d'inventé", () => {
    const s = status({ ...base, employeeCount: "1-9", icpe: false, egapro: false });
    expect(s).toMatchObject({ duerp: "concerne", cse: "non_concerne", reglement_interieur: "non_concerne", oeth: "concerne" });
    expect(s.icpe).toBeUndefined();
  });

  it("tranche à cheval sur un seuil : à vérifier", () => {
    expect(status({ ...base, employeeCount: "10-49" })).toMatchObject({ cse: "a_verifier", oeth: "a_verifier", reglement_interieur: "non_concerne" });
  });
});

describe("normes volontaires", () => {
  it("selon le secteur et les installations", () => {
    const ids = suggestStandards(base).map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(["iatf16949", "iso9001", "iso50001", "iso14001", "iso45001", "iso27001"]));
    expect(ids).not.toContain("en9100");
    expect(suggestStandards({ ...base, industry: "Aéronautique et défense" }).map((s) => s.id)).toContain("en9100");
  });
});
