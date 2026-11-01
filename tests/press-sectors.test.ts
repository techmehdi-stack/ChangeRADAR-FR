import { describe, expect, it } from "vitest";
import { SECTORS } from "@/lib/labels";
import { chunkKeywords } from "@/lib/press/newsdata";
import { SECTOR_NEWS, geoMaterials, sectorKey, sectorQueries } from "@/lib/press/sectors";
import { rankGeo } from "@/lib/press/store";

const item = (title: string, seen_at = "2026-10-30T10:00:00Z") => ({ title, url: `https://exemple.test/${encodeURIComponent(title)}`, domain: "exemple.test", seen_at, source: "newsdata" });

describe("actualité par secteur d'activité", () => {
  it("chaque secteur a sa recherche, en deux requêtes au plus", () => {
    for (const s of SECTORS) {
      expect(SECTOR_NEWS[s]?.length, s).toBeGreaterThanOrEqual(5);
      expect(chunkKeywords(SECTOR_NEWS[s]).length, s).toBeLessThanOrEqual(2);
    }
  });

  it("seuls les secteurs des espaces existants sont interrogés, une fois chacun", () => {
    const q = sectorQueries(["Agroalimentaire", "Textile", "Agroalimentaire", "Inconnu", ""]);
    expect(q.map((x) => x.id)).toEqual(["secteur:agroalimentaire", "secteur:textile"]);
    expect(q[0].assign("Food industry braces for higher costs")).toEqual([sectorKey("Agroalimentaire")]);
    expect(sectorKey("Équipements industriels")).toBe("_sector:equipements-industriels");
  });
});

describe("géopolitique rattachée aux matières", () => {
  it("zones et organisations connues, et matières citées", () => {
    expect(geoMaterials("Russia strikes Black Sea ports, grain exports halted")).toContain("ble");
    expect(geoMaterials("L'OPEP+ prolonge ses baisses de production")).toEqual(expect.arrayContaining(["brent", "pe", "pp"]));
    expect(geoMaterials("Trump raises tariffs on steel imports to 50%")).toContain("acier");
    expect(geoMaterials("China tightens export controls on rare earths")).toContain("composants_elec");
    expect(geoMaterials("EU leaders meet in Brussels")).toEqual([]);
  });

  it("les articles qui touchent les matières de l'entreprise passent en tête", () => {
    const ranked = rankGeo([item("EU leaders meet on sanctions", "2026-10-31T10:00:00Z"), item("Black Sea shipping disrupted, wheat exports at risk")], ["ble"]);
    expect(ranked[0].yours).toEqual(["ble"]);
    expect(ranked[1].yours).toEqual([]);
    // Pour une entreprise sans lien avec le blé : ordre chronologique, rien en tête.
    expect(rankGeo([item("Black Sea shipping disrupted, wheat exports at risk"), item("EU leaders meet on sanctions", "2026-10-31T10:00:00Z")], ["acier"])[0].title).toContain("EU leaders");
  });
});
