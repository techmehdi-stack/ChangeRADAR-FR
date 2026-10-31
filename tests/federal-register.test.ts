import { describe, expect, it } from "vitest";
import { parseDocuments } from "@/lib/radar/connectors/federal-register";
import { classifyByRules } from "@/lib/radar/classify";
import { relatedEvents } from "@/lib/prices/store";

// Titres réels du Federal Register (octobre 2026).
const doc = (title: string, extra: Record<string, unknown> = {}) => ({ title, document_number: `2026-${title.length}`, html_url: "https://www.federalregister.gov/d/2026-1", publication_date: "2026-10-14", ...extra });

describe("Journal officiel américain (Federal Register)", () => {
  it("garde les mesures commerciales, écarte les avis administratifs", () => {
    const evs = parseDocuments([
      doc("Polyethylene Terephthalate Film, Sheet, and Strip From India: Preliminary Results of Countervailing Duty Administrative Review"),
      doc("Certain Softwood Lumber Products From Canada: Final Results of Countervailing Duty Administrative Review; 2024"),
      doc("Trade Mission to Mexico: Notice of Opportunity"),
      { title: "Sans lien", document_number: "x", html_url: "https://exemple.test/x" },
    ], false);
    expect(evs.map((e) => e.title.slice(0, 20))).toEqual(["Polyethylene Terepht", "Certain Softwood Lum"]);
    expect(evs[0]).toMatchObject({ published_at: "2026-10-14", metadata: { act_type: "Avis commercial américain" } });
  });

  it("décrets présidentiels : importations et sanctions oui, journées commémoratives non", () => {
    const evs = parseDocuments([
      doc("Adjusting Imports of Robotics, Industrial Machinery, and Their Parts and Components Into the United States", { subtype: "Proclamation" }),
      doc("Columbus Day, 2026", { subtype: "Proclamation" }),
      doc("Implementing the Lindsey O. Graham Sanctioning Russia and Iran Act of 2026", { subtype: "Executive Order" }),
    ], true);
    expect(evs.map((e) => e.title.slice(0, 14))).toEqual(["Adjusting Impo", "Implementing t"]);
  });

  it("classé en mesure commerciale américaine, thème achats, pays États-Unis", () => {
    const [e] = parseDocuments([doc("Certain Corrosion-Resistant Steel Products From Taiwan: Preliminary Results of Antidumping Duty Administrative Review")], false);
    expect(classifyByRules(e, "federal_register")).toMatchObject({ category: "commercial", countries: ["US"], themes: ["supply_chain"], sectors: [] });
  });

  it("rattaché aux matières par les termes anglais, sans confusion", () => {
    const ev = (id: string, title: string) => ({ id, title, published_at: "2026-10-14", category: "commercial", source_id: "federal_register" });
    const list = [
      ev("a", "Certain Softwood Lumber Products From Canada: Final Results of Countervailing Duty Administrative Review"),
      ev("b", "Passenger Vehicle and Light Truck Tires From Thailand: Preliminary Results of Antidumping Duty Administrative Review"),
      ev("c", "Certain Fabricated Structural Steel From Mexico: Final Results"),
    ];
    expect(relatedEvents("panneaux_bois", list).map((e) => e.id)).toEqual(["a"]);
    expect(relatedEvents("pneumatiques", list).map((e) => e.id)).toEqual(["b"]);
    expect(relatedEvents("tissus", list)).toEqual([]);
    expect(relatedEvents("acier", list).map((e) => e.id)).toEqual(["c"]);
    const pet = ev("d", "Polyethylene Terephthalate Film, Sheet, and Strip From India: Preliminary Results");
    const strand = ev("e", "Prestressed Concrete Steel Wire Strand From Spain: Final Results of Antidumping Duty Administrative Review");
    expect(relatedEvents("pe", [pet])).toEqual([]);
    expect(relatedEvents("pet", [pet]).map((e) => e.id)).toEqual(["d"]);
    expect(relatedEvents("cables", [strand])).toEqual([]);
    expect(relatedEvents("acier", [strand]).map((e) => e.id)).toEqual(["e"]);
  });
});
