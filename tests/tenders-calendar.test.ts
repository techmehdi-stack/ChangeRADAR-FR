import { describe, expect, it } from "vitest";
import { SECTOR_TENDERS, defaultTenderKeywords, departmentOf, parseKeywords, tenderWhere } from "@/lib/tenders";
import { groupByMonth } from "@/lib/calendar";
import { groupSameStory } from "@/lib/supplier-intel/story";
import { SECTORS } from "@/lib/labels";

describe("appels d'offres", () => {
  it("chaque secteur a des mots-clés d'acheteur public", () => {
    for (const s of SECTORS) expect(SECTOR_TENDERS[s]?.length, s).toBeGreaterThanOrEqual(3);
    expect(defaultTenderKeywords(null)).toEqual([]);
  });
  it("filtre : appels ouverts, mots-clés, département", () => {
    expect(tenderWhere(["voirie", "travaux"], "37")).toBe('nature="APPEL_OFFRE" and datelimitereponse>=now() and (search(objet,"voirie") or search(objet,"travaux")) and code_departement="37"');
    expect(tenderWhere([], null)).toBe('nature="APPEL_OFFRE" and datelimitereponse>=now()');
    expect(tenderWhere(['a"b c'], null)).not.toContain('a"b');
  });
  it("département du siège d'après le code postal", () => {
    expect(departmentOf("1 rue Sanité Belair 37100 Tours")).toBe("37");
    expect(departmentOf("01100 Martignat")).toBe("1");
    expect(departmentOf("20000 Ajaccio")).toBe("2A");
    expect(departmentOf("20600 Bastia")).toBe("2B");
    expect(departmentOf("97400 Saint-Denis")).toBe("974");
    expect(departmentOf(null)).toBeNull();
  });
  it("mots-clés saisis", () => expect(parseKeywords("voirie, travaux ; ,béton")).toEqual(["voirie", "travaux", "béton"]));
});

describe("calendrier", () => {
  it("regroupe par mois, dans l'ordre, sans doublon", () => {
    const i = (date: string, href: string) => ({ date, title: href, href, kind: "texte" as const, level: "eleve" });
    const out = groupByMonth([i("2026-12-05", "/b"), i("2026-11-20", "/a"), i("2026-11-20", "/a"), i("2026-12-01", "/c")]);
    expect(out.map((m) => m.key)).toEqual(["2026-11", "2026-12"]);
    expect(out[0].items).toHaveLength(1);
    expect(out[1].items.map((x) => x.href)).toEqual(["/c", "/b"]);
    expect(out[0].label).toBe("novembre 2026");
  });
});

describe("pertinent / pas pertinent", () => {
  it("garde tous les articles d'une même histoire pour l'avis", () => {
    const it_ = (id: string) => ({ id, supplier_id: "s", event_type: "sinistre", published_at: "2026-11-02T08:00:00Z" });
    expect(groupSameStory([it_("1"), it_("2"), it_("3")])[0].ids).toEqual(["1", "2", "3"]);
  });
});
