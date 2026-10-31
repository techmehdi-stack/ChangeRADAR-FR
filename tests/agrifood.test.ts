import { describe, expect, it } from "vitest";
import { EC_SERIES, parseEuro, parseQuotes } from "@/lib/prices/agrifood";
import { matchMaterials, variations } from "@/lib/prices/store";
import { ALL_IDBANKS, MATERIALS, sourceOf } from "@/lib/prices/catalog";

// Cotations réelles de la Commission européenne (octobre 2026), réduites aux champs utilisés.
const q = (product: string, market: string, beginDate: string, price: string, memberStateCode = "FR") => ({ memberStateCode, productName: product, marketName: market, beginDate, price, unit: "TONNES" });

describe("prix des céréales (Commission européenne)", () => {
  it("lit les prix en euros au format européen", () => {
    expect(parseEuro("€253,79")).toBe(253.79);
    expect(parseEuro("€1.234,50")).toBe(1234.5);
    expect(Number.isNaN(parseEuro(""))).toBe(true);
  });

  it("une série par produit et par place, triée par semaine ; place ou pays différents ignorés", () => {
    const series = parseQuotes([
      q("Milling wheat", "La Pallice", "12/10/2026", "€253,79"),
      q("Milling wheat", "La Pallice", "05/10/2026", "€249,50"),
      q("Feed barley", "Rouen", "12/10/2026", "€228,79"),
      q("Milling wheat", "National Average", "20/07/2026", "€230,00"),
      q("Malting barley", "National Average", "19/10/2026", "€188,36", "EU"),
      q("Malting barley", "National Average", "19/10/2026", "", "EU+UK"),
    ]);
    const lp = series.find((s) => s.idbank === "ec:FR:milling-wheat:la-pallice")!;
    expect(lp.observations).toEqual([{ period: "2026-10-05", value: 249.5 }, { period: "2026-10-12", value: 253.79 }]);
    expect(series.map((s) => s.idbank).sort()).toEqual(["ec:EU:malting-barley:national-average", "ec:FR:feed-barley:rouen", "ec:FR:milling-wheat:la-pallice"]);
  });

  it("variations d'une série hebdomadaire : semaine la plus proche avant la date, sinon rien", () => {
    const weekly = [{ period: "2026-07-13", value: 200 }, { period: "2025-10-06", value: 250 }, { period: "2026-10-12", value: 230 }].sort((a, b) => a.period.localeCompare(b.period));
    expect(variations(weekly)).toEqual({ pct3: 15, pct12: -8 });
    expect(variations([{ period: "2026-05-01", value: 1 }, { period: "2026-10-12", value: 2 }])).toEqual({ pct3: null, pct12: null });
  });

  it("catalogue : céréales rattachées aux achats, sources et licence, séries INSEE intactes", () => {
    expect(EC_SERIES.every((s) => MATERIALS.some((m) => m.idbank === s.idbank))).toBe(true);
    expect(ALL_IDBANKS.every((id) => /^\d{9}$/.test(id))).toBe(true);
    expect(matchMaterials(["orge de brasserie", "blé tendre"], null).map((m) => m.material.id)).toEqual(expect.arrayContaining(["orge_brasserie", "orge_fourragere", "ble_meunier_rouen"]));
    expect(sourceOf("ec:FR:feed-barley:rouen").licence).toContain("CC BY 4.0");
  });
});
