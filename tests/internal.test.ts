import { describe, expect, it } from "vitest";
import { parseCountry, parseDate, parseNumber, parseValue } from "@/lib/internal/values";
import { autoMap, emptyExisting, keyOf, validateRows } from "@/lib/internal/validate";

describe("conversion des valeurs", () => {
  it.each([
    ["1 234,56", 1234.56], ["1.234,56", 1234.56], ["1,234.56", 1234.56], ["12,5", 12.5], ["3 400 €", 3400],
    ["1,234,567", 1234567], ["0", 0], ["abc", null], ["", null],
  ])("nombre %s → %s", (raw, expected) => expect(parseNumber(raw)).toBe(expected));

  it.each([
    ["31/12/2025", "2025-12-31"], ["1-3-26", "2026-03-01"], ["2026-02-28", "2026-02-28"], ["45658", "2025-01-01"],
    ["31/02/2025", null], ["2025-13-01", null], ["hier", null],
  ])("date %s → %s", (raw, expected) => expect(parseDate(raw)).toBe(expected));

  it("pays : codes ISO, noms français et anglais", () => {
    expect(parseCountry("fr")).toBe("FR");
    expect(parseCountry("Allemagne")).toBe("DE");
    expect(parseCountry("États-Unis")).toBe("US");
    expect(parseCountry("Germany")).toBe("DE");
    expect(parseCountry("Atlantide")).toBeNull();
  });

  it("criticité et statut : synonymes, avertissement si inconnu", () => {
    expect(parseValue("Critique", "criticality")).toEqual({ ok: true, value: "haute", warning: undefined });
    expect(parseValue("élevée", "criticality")).toMatchObject({ value: "haute" });
    expect(parseValue("Oui", "strategic")).toMatchObject({ value: "strategique" });
    expect(parseValue("bizarre", "criticality")).toMatchObject({ ok: true, value: null, warning: expect.stringContaining("non reconnue") });
    expect(parseValue("-5", "number")).toMatchObject({ ok: false });
    expect(parseValue("433 709 953", "siren")).toMatchObject({ value: "433709953" });
    expect(parseValue("123456789", "siren")).toMatchObject({ value: null, warning: expect.stringContaining("invalide") });
  });
});

describe("association automatique des colonnes", () => {
  it("reconnaît les intitulés usuels, y compris ceux du modèle Excel", () => {
    const m = autoMap("fournisseurs", ["Code fournisseur", "Raison sociale *", "Pays", "Montant annuel (€)", "Délai (jours)", "Criticité", "Commentaire"]);
    expect(m).toMatchObject({ external_reference: 0, name: 1, country: 2, annual_purchase_amount: 3, lead_time_days: 4, criticality: 5, siren: null });
  });

  it("n'utilise jamais deux fois la même colonne", () => {
    const m = autoMap("articles", ["Référence", "Désignation", "Fournisseur", "Fournisseur secondaire"]);
    expect(m.reference).toBe(0);
    expect(m.primary_supplier).toBe(2);
    expect(m.secondary_supplier).toBe(3);
    const values = Object.values(m).filter((v) => v !== null);
    expect(new Set(values).size).toBe(values.length);
  });
});

describe("contrôle d'un import", () => {
  const headers = ["Code", "Raison sociale", "Pays", "Montant annuel", "Criticité"];
  const mapping = autoMap("fournisseurs", headers);

  it("création, rejets typés, doublons dans le fichier", () => {
    const rows = [
      ["F1", "Cartonnages Martin", "France", "12 500,00", "haute"],
      ["F2", "", "France", "100", ""],
      ["F3", "Plastiques Dupont", "Espagne", "douze", ""],
      ["F1", "Cartonnages Martin bis", "France", "1", ""],
      ["F4", "Visserie Bernard", "Atlantide", "50", "?"],
    ];
    const p = validateRows("fournisseurs", rows, mapping, emptyExisting(), "create_only");
    expect(p.counts).toEqual({ create: 2, update: 0, skip: 0, reject: 3 });
    expect(p.rows[0]).toMatchObject({ action: "create", values: { name: "Cartonnages Martin", country: "FR", annual_purchase_amount: 12500, criticality: "haute" } });
    expect(p.rows[1].errors[0]).toMatch(/Raison sociale manquant/);
    expect(p.rows[2].errors[0]).toMatch(/n'est pas un nombre/);
    expect(p.rows[3].errors[0]).toMatch(/Doublon de la ligne 2/);
    expect(p.rows[4].warnings.join(" ")).toMatch(/Pays non reconnu/);
  });

  it("aucun remplacement silencieux : l'existant est ignoré sauf choix explicite", () => {
    const existing = emptyExisting();
    existing.supplierRefs.add(keyOf("F1"));
    const rows = [["F1", "Cartonnages Martin", "FR", "1", ""]];
    expect(validateRows("fournisseurs", rows, mapping, existing, "create_only").rows[0]).toMatchObject({ action: "skip", warnings: [expect.stringContaining("Existe déjà")] });
    expect(validateRows("fournisseurs", rows, mapping, existing, "create_update").rows[0].action).toBe("update");
  });

  it("signale une colonne obligatoire non associée", () => {
    const p = validateRows("fournisseurs", [["X"]], { ...mapping, name: null }, emptyExisting(), "create_only");
    expect(p.unmappedRequired).toEqual(["Raison sociale"]);
  });

  it("stocks : article inconnu rejeté, site inconnu créé, alerte sous le stock de sécurité", () => {
    const existing = emptyExisting();
    existing.productRefs.add(keyOf("A-100"));
    const h = ["Référence", "Stock disponible", "Stock de sécurité", "Site", "Date"];
    const p = validateRows("stocks", [["A-100", "5", "10", "Usine Nord", "01/10/2026"], ["Z-999", "3", "", "", ""]], autoMap("stocks", h), existing, "create_only", "2026-10-30");
    expect(p.rows[0]).toMatchObject({ action: "create", values: { snapshot_date: "2026-10-01" } });
    expect(p.rows[0].warnings.join(" ")).toMatch(/il sera créé.*|inférieur au stock de sécurité/);
    expect(p.rows[0].warnings.some((w) => w.includes("inférieur au stock de sécurité"))).toBe(true);
    expect(p.rows[1]).toMatchObject({ action: "reject", values: { snapshot_date: "2026-10-30" } });
    expect(p.rows[1].errors[0]).toMatch(/Article « Z-999 » inconnu/);
  });

  it("achats : fournisseur requis et connu, achat identique déjà importé ignoré", () => {
    const existing = emptyExisting();
    existing.supplierNames.add(keyOf("Cartonnages Martin"));
    existing.purchaseKeys.add(`${keyOf("Cartonnages Martin")}||2026-09-15|1200`);
    const h = ["Fournisseur", "Montant", "Date"];
    const p = validateRows("achats", [["Cartonnages Martin", "1 200", "15/09/2026"], ["Inconnu SA", "50", "15/09/2026"], ["Cartonnages Martin", "300", "16/09/2026"]], autoMap("achats", h), existing, "create_update");
    expect(p.rows.map((r) => r.action)).toEqual(["skip", "reject", "create"]);
  });
});
