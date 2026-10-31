import { describe, expect, it } from "vitest";
import { parseSdmx } from "@/lib/prices/insee";
import { matchMaterials, recentStrongMoves, relatedEvents, variations, type MaterialView } from "@/lib/prices/store";
import { DESTATIS_CODES, DRIVERS, MATERIALS, ALL_IDBANKS } from "@/lib/prices/catalog";
import { parseCube } from "@/lib/prices/destatis";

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

  it("cube Destatis : codes du catalogue seulement, lignes répétées dédoublonnées, valeurs absentes ignorées", () => {
    const cube = ["K;QEI;FACH-SCHL;FACH-SCHL;FACH-SCHL;ZI-WERT;WERT;QUALITAET", "D;GP19-201651300;DG;MONAT09;2026;125.6;e", "D;GP19-201651300;DG;MONAT06;2026;118.0;e",
      "D;GP19-201651300;DG;MONAT09;2026;125.6;e", "D;GP19-201651300;DG;MONAT10;2026;...;e", "D;GP19--052010000;DG;MONAT09;2026;138.6;e"].join("\n");
    const [pp, ...rest] = parseCube(cube, ["GP19-201651300"]);
    expect(rest).toEqual([]);
    expect(pp).toMatchObject({ idbank: "destatis:GP19-201651300", unit: "2021=100" });
    expect(pp.observations).toEqual([{ period: "2026-06-01", value: 118 }, { period: "2026-09-01", value: 125.6 }]);
    expect(DESTATIS_CODES).toContain("GP19-201651300");
    expect(matchMaterials(["granulés ABS", "polypropylène copolymère"], null).map((m) => m.material.id)).toEqual(expect.arrayContaining(["styreniques", "pp"]));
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

  it("sous-famille PVC : reconnue dans les achats, rattachée aux plastiques de base", () => {
    const ids = matchMaterials(["polychlorure de vinyle"], null).map((m) => m.material.id);
    expect(ids).toEqual(expect.arrayContaining(["pvc", "plastiques_primaires"]));
    expect(MATERIALS.find((m) => m.id === "pvc")).toMatchObject({ idbank: "010763821", parent: "plastiques_primaires" });
  });

  it("coûts amont : uniquement des matières du catalogue", () => {
    for (const [id, drivers] of Object.entries(DRIVERS)) {
      expect(MATERIALS.some((m) => m.id === id), id).toBe(true);
      for (const d of drivers) expect(MATERIALS.some((m) => m.id === d), `${id} → ${d}`).toBe(true);
    }
  });

  it("événements du Radar liés à une matière (titres réels), mesures commerciales d'abord", () => {
    const evs = [
      { id: "a", title: "Règlement d'exécution (UE) 2026/2345 soumettant à enregistrement les importations d'un certain polychlorure de vinyle (PVC) originaire de la République populaire de Chine", published_at: "2026-10-23", category: "commercial" },
      { id: "b", title: "Arrêté relatif aux tubes en PVC pour l'adduction d'eau", published_at: "2026-10-25", category: "regulatory" },
      { id: "c", title: "Décret relatif au chemin de fer", published_at: "2026-10-26", category: "regulatory" },
      { id: "d", title: "Décision relative au statut, mais pas au fond", published_at: "2026-10-27", category: "regulatory" },
    ];
    expect(relatedEvents("pvc", evs).map((e) => e.id)).toEqual(["a", "b"]);
    expect(relatedEvents("acier", evs)).toEqual([]);
    expect(relatedEvents("mais", evs)).toEqual([]);
    const pesticide = { id: "e", title: "Règlement d'exécution (UE) 2026/2348 concernant la prolongation des périodes d'approbation des substances actives acéquinocyl, phosphure d'aluminium", published_at: "2026-10-23", category: "regulatory" };
    expect(relatedEvents("aluminium", [pesticide])).toEqual([]);
    const noise = [
      { id: "f", title: "Arrêté du 12 octobre 2026 portant extension d'un avenant à la convention collective nationale des hôtels, cafés, restaurants", published_at: "2026-10-12", category: "regulatory" },
      { id: "g", title: "Arrêté du 7 octobre 2026 autorisant l'exercice de l'activité de fourniture de gaz naturel", published_at: "2026-10-07", category: "regulatory" },
      { id: "h", title: "Arrêté du 11 octobre 2026 homologuant le règlement technique d'examen des variétés de soja", published_at: "2026-10-11", category: "regulatory" },
    ];
    expect([...relatedEvents("cafe", noise), ...relatedEvents("gaz_naturel", noise), ...relatedEvents("soja", noise)]).toEqual([]);
  });

  it("résumé : seulement les fortes variations publiées depuis la date donnée", () => {
    const v = (pct3: number, updated: string) => ({ material: MATERIALS[0], reason: "", via: "achats", points: [], variation: { pct3, pct12: null }, drivers: [], events: [], series: { title: "", unit: null, lastPeriod: "2026-09-01", lastValue: 1, stopped: false, inseeUpdatedAt: updated } }) as MaterialView;
    expect(recentStrongMoves([v(14.4, "2026-10-28"), v(3, "2026-10-28"), v(-12, "2026-09-01")], "2026-10-25")).toEqual([{ label: MATERIALS[0].label, pct3: 14.4, period: "2026-09-01" }]);
  });
});
