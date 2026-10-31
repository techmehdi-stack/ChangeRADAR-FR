import { describe, expect, it } from "vitest";
import { parseSdmx } from "@/lib/prices/insee";
import { matchMaterials, recentStrongMoves, variations, type MaterialView } from "@/lib/prices/store";
import { MATERIALS, ALL_IDBANKS } from "@/lib/prices/catalog";

// Extrait réel de la réponse SDMX de l'INSEE (cuivre, € par tonne), réduit à 4 observations.
const XML = `<message:DataSet><Series IDBANK="010767327" TITLE_FR="Cuivre - Grade A - LME (London Metal Exchange) - Au comptant - Prix en euros par tonne" UNIT_MEASURE="EUROS" LAST_UPDATE="2026-10-28" FREQ="M">
<Obs TIME_PERIOD="2026-09" OBS_VALUE="12580.7"/><Obs TIME_PERIOD="2026-06" OBS_VALUE="11000"/><Obs TIME_PERIOD="2025-09" OBS_VALUE="8482.8"/><Obs TIME_PERIOD="2026-08" OBS_VALUE="NaN"/></Series>
<Series IDBANK="001743680" TITLE_FR="Acier merchant bar - série arrêtée" SERIE_ARRETEE="TRUE" UNIT_MEASURE="SO"><Obs TIME_PERIOD="2017-09" OBS_VALUE="86.0"/></Series></message:DataSet>`;

describe("séries de l'INSEE", () => {
  it("lit les séries, ignore les valeurs absentes, trie par période", () => {
    const [cuivre, acier] = parseSdmx(XML);
    expect(cuivre).toMatchObject({ idbank: "010767327", unit: "EUROS", stopped: false, updatedAt: "2026-10-28" });
    expect(cuivre.observations.map((o) => o.period)).toEqual(["2025-09-01", "2026-06-01", "2026-09-01"]);
    expect(acier).toMatchObject({ stopped: true, unit: null });
  });

  it("variations sur 3 et 12 mois (cuivre : +48,3 % sur un an)", () => {
    expect(variations(parseSdmx(XML)[0].observations)).toEqual({ pct3: 14.4, pct12: 48.3 });
    expect(variations([])).toEqual({ pct3: null, pct12: null });
  });

  it("catalogue : identifiants INSEE valides et uniques par matière", () => {
    expect(ALL_IDBANKS.every((id) => /^\d{9}$/.test(id))).toBe(true);
    expect(new Set(MATERIALS.map((m) => m.id)).size).toBe(MATERIALS.length);
  });
});

describe("matières qui concernent l'entreprise", () => {
  it("par ses familles d'achats (compte de démonstration plasturgie)", () => {
    const ids = matchMaterials(["polychlorure de vinyle", "polypropylène", "emballages carton", "moules d'injection", "colorants et mélanges maîtres"], "Chimie et plasturgie").map((m) => m.material.id);
    expect(ids).toEqual(expect.arrayContaining(["plastiques_primaires", "emballages_carton", "papier_carton", "outillage"]));
    expect(ids).not.toContain("pieces_plastique");
    expect(matchMaterials(["polychlorure de vinyle"], null)[0]).toMatchObject({ via: "achats", reason: "Lié à vos achats : « polychlorure de vinyle »" });
  });

  it("à défaut de données d'achats, selon le secteur ; un mot court n'est reconnu qu'en mot entier", () => {
    expect(matchMaterials([], "Agroalimentaire").every((m) => m.via === "secteur")).toBe(true);
    expect(matchMaterials(["laiton"], null).map((m) => m.material.id)).toEqual(["cuivre"]);
    expect(matchMaterials([], null)).toEqual([]);
  });

  it("résumé : seulement les fortes variations publiées depuis la date donnée", () => {
    const v = (pct3: number, updated: string) => ({ material: MATERIALS[0], reason: "", via: "achats", points: [], variation: { pct3, pct12: null }, series: { title: "", unit: null, lastPeriod: "2026-09-01", lastValue: 1, stopped: false, inseeUpdatedAt: updated } }) as MaterialView;
    expect(recentStrongMoves([v(14.4, "2026-10-28"), v(3, "2026-10-28"), v(-12, "2026-09-01")], "2026-10-25")).toEqual([{ label: MATERIALS[0].label, pct3: 14.4, period: "2026-09-01" }]);
  });
});
