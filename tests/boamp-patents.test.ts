import { describe, expect, it } from "vitest";
import { boampQuery, boampSignals, companiesOf } from "@/lib/watch/boamp";
import { PATENT_TERMS, cqlQuery, parseOpsSearch } from "@/lib/patents/epo";

/** Extrait au format eForms (structure constatée sur l'avis 26-105632 du BOAMP, 01/11/2026). */
const company = (name: string, siret?: string) =>
  `"efac:Company": {"cac:PartyIdentification": {"cbc:ID": {"@schemeName": "organization", "#text": "ORG-0005"}}, "cac:PartyName": {"cbc:Name": {"@languageID": "FRA", "#text": "${name}"}}, "cac:PostalAddress": {"cbc:CityName": "Tulle"}${siret ? `, "cac:PartyLegalEntity": {"cbc:CompanyID": "${siret}"}` : ""}}`;
const avis = (titulaire: string[], donnees: string, idweb = "26-105632") => ({ idweb, objet: "Fourniture et livraison de carburants en vrac", nomacheteur: "Conseil Départemental de la Corrèze", titulaire, dateparution: "2026-11-01", url_avis: `https://www.boamp.fr/pages/avis/?q=idweb:${idweb}`, donnees });

describe("marchés publics remportés (BOAMP)", () => {
  it("lit les entreprises et leur SIRET dans l'avis eForms", () => {
    expect(companiesOf(`{${company("Conseil Départemental de la Corrèze", "22192720500197")}, ${company("BEYNAT ROCHE ENERGIES", "75325135400019")}}`))
      .toEqual([{ name: "Conseil Départemental de la Corrèze", siret: "22192720500197" }, { name: "BEYNAT ROCHE ENERGIES", siret: "75325135400019" }]);
  });

  it("confirmé par le SIREN ; homonyme d'un autre SIREN écarté ; nom identique sans SIRET signalé", () => {
    const d = `{${company("BEYNAT ROCHE ENERGIES", "75325135400019")}}`;
    const ok = boampSignals([avis(["BEYNAT ROCHE ENERGIES"], d)], "753251354", "BEYNAT ROCHE ENERGIES");
    expect(ok).toHaveLength(1);
    expect(ok[0]).toMatchObject({ source: "boamp", source_ref: "26-105632", title: "Marché public remporté — Conseil Départemental de la Corrèze", event_date: "2026-11-01" });
    expect(ok[0].detail).not.toContain("à vérifier");
    // Même nom, autre SIREN (filiale régionale, homonyme) : écarté.
    expect(boampSignals([avis(["BEYNAT ROCHE ENERGIES"], d)], "111111111", "BEYNAT ROCHE ENERGIES")).toEqual([]);
    // Avis sans SIRET : gardé seulement si le nom est identique, avec la mention « à vérifier ».
    const byName = boampSignals([avis(["SAS Beynat Roche Energies"], `{${company("Beynat Roche Energies")}}`)], "753251354", "BEYNAT ROCHE ENERGIES");
    expect(byName[0].detail).toContain("rapprochement par le nom");
    expect(boampSignals([avis(["BEYNAT ROCHE ENERGIES SUD"], "{}")], "753251354", "BEYNAT ROCHE ENERGIES")).toEqual([]);
  });

  it("recherche sans les mots génériques", () => {
    expect(boampQuery("SOCIETE COOPERATIVE AGRICOLE AXEREAL")).toBe("axereal");
    expect(boampQuery("EIFFAGE ROUTE")).toBe("eiffage route");
  });
});

describe("brevets (Office européen des brevets)", () => {
  it("recherche CQL sur le titre et le résumé, période de publication", () => {
    expect(cqlQuery("pp", new Date("2026-09-01T00:00:00Z"), new Date("2026-11-01T00:00:00Z"))).toBe('(ta="polypropylene") and pd within "20260901 20261101"');
    expect(cqlQuery("inconnu", new Date(), new Date())).toBeNull();
    expect(Object.keys(PATENT_TERMS).length).toBeGreaterThan(15);
  });

  it("lit titre, déposants, numéro et date (document seul ou tableau)", () => {
    const doc = (n: string, extra: Record<string, unknown> = {}) => ({
      "exchange-document": {
        "@country": "EP", "@doc-number": n, "@kind": "A1",
        "bibliographic-data": {
          "publication-reference": { "document-id": [{ "@document-id-type": "docdb", country: { $: "EP" }, "doc-number": { $: n }, date: { $: "20261015" } }, { "@document-id-type": "epodoc", date: { $: "20261015" } }] },
          "invention-title": [{ "@lang": "de", $: "Polypropylenzusammensetzung" }, { "@lang": "en", $: "Polypropylene composition  with recycled content" }],
          parties: { applicants: { applicant: [{ "@data-format": "epodoc", "applicant-name": { name: { $: "BOREALIS AG [AT]" } } }, { "@data-format": "original", "applicant-name": { name: { $: "Borealis AG" } } }] } },
          ...extra,
        },
      },
    });
    const json = { "ops:world-patent-data": { "ops:biblio-search": { "ops:search-result": { "exchange-documents": [doc("4123456"), doc("4123456"), doc("4999999", { "publication-reference": {} })] } } } };
    expect(parseOpsSearch(json, "pp")).toEqual([{
      material_id: "pp", pub_number: "EP4123456A1", title: "Polypropylene composition with recycled content", applicants: ["BOREALIS AG"],
      pub_date: "2026-10-15", url: "https://worldwide.espacenet.com/patent/search?q=pn%3DEP4123456",
    }]);
    const single = { "ops:world-patent-data": { "ops:biblio-search": { "ops:search-result": { "exchange-documents": doc("4000001") } } } };
    expect(parseOpsSearch(single, "pp")).toHaveLength(1);
    expect(parseOpsSearch({}, "pp")).toEqual([]);
  });
});

describe("titres de brevets lisibles", () => {
  it("majuscules remises en casse de phrase ; titre normal inchangé", async () => {
    const { readableTitle } = await import("@/lib/patents/epo");
    expect(readableTitle("PANEL OR STRIP AND METHOD FOR MANUFACTURING THEREOF.")).toBe("Panel or strip and method for manufacturing thereof");
    expect(readableTitle("Polypropylene composition with recycled content")).toBe("Polypropylene composition with recycled content");
  });
});

describe("état de charge de l'EPO", () => {
  it("lit la couleur et le débit autorisé pour la recherche", async () => {
    const { searchThrottle } = await import("@/lib/patents/epo");
    expect(searchThrottle("overloaded (images=green:50, inpadoc=green:30, other=green:1000, retrieval=green:50, search=black:0)")).toEqual({ color: "black", perMinute: 0 });
    expect(searchThrottle("idle (images=green:200, search=green:30)")).toEqual({ color: "green", perMinute: 30 });
    expect(searchThrottle(null)).toBeNull();
  });
});

describe("onglet Brevets", async () => {
  const { mergePatents } = await import("@/lib/patents/store");
  const p = (material_id: string, pub_number: string, pub_date: string) => ({ material_id, pub_number, title: "t", applicants: [], pub_date, url: "https://x" });
  it("une ligne par brevet, avec toutes ses matières, les plus récents d'abord", () => {
    const out = mergePatents([p("pvc", "EP1", "2026-10-01"), p("pe", "EP2", "2026-10-20"), p("pe", "EP1", "2026-10-01")]);
    expect(out.map((x) => x.pub_number)).toEqual(["EP2", "EP1"]);
    expect(out[1].materials).toEqual(["pvc", "pe"]);
  });
});
