import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { mapRows, parseCsv, planImport, nameKey } from "@/lib/impact/csv";
import { analyzeImpact, detectThemes, inferThemes } from "@/lib/impact/analyze";
import { fold, hasTerm } from "@/lib/impact/text";
import type { MapLink, MapNode } from "@/lib/impact/types";
import { computeDiff, diffAsText } from "@/lib/core/diff";
import { DEMO_V1, DEMO_V2 } from "@/lib/connectors/demo";

/** Construit une cartographie en mémoire à partir d'un CSV, comme le ferait l'import. */
function mapFromCsv(csv: string): { nodes: MapNode[]; links: MapLink[] } {
  const plan = planImport(mapRows(parseCsv(csv)).rows);
  const id = (type: string, name: string) => `${type}:${nameKey(name)}`;
  return {
    nodes: plan.nodes.map((n) => ({ id: id(n.type, n.name), type: n.type, name: n.name, keywords: [], themes: inferThemes(n.name), owner: n.owner ?? null })),
    links: plan.links.map((l) => ({ from_node: id(l.from.type, l.from.name), to_node: id(l.to.type, l.to.name), relation: l.relation })),
  };
}

const EXAMPLE = readFileSync("public/modele-cartographie.csv", "utf8");

describe("lecture CSV", () => {
  it("gère BOM, point-virgule, guillemets et fins de ligne Windows", () => {
    const rows = parseCsv('﻿fournisseur;famille\r\n"Martin; Fils";"Emballages ""carton"""\r\n');
    expect(rows).toEqual([["fournisseur", "famille"], ["Martin; Fils", 'Emballages "carton"']]);
  });

  it("reconnaît les en-têtes sans tenir compte des accents ni des majuscules", () => {
    const { rows, recognized } = mapRows(parseCsv("Fournisseur,Famille d'achats,Procédé,Usine,SIREN\nACME,Visserie,Assemblage,Lyon,433 709 953"));
    expect(recognized).toEqual(expect.arrayContaining(["fournisseur", "famille", "processus", "site", "siren"]));
    expect(rows[0]).toMatchObject({ fournisseur: "ACME", famille: "Visserie", processus: "Assemblage", site: "Lyon", siren: "433709953" });
  });

  it("refuse un fichier sans colonnes exploitables", () => {
    expect(mapRows(parseCsv("nom;prix\nA;3")).errors[0]).toMatch(/En-têtes non reconnus/);
  });

  it("transforme chaque ligne en chaîne de dépendances, sans doublon", () => {
    const plan = planImport(mapRows(parseCsv(EXAMPLE)).rows);
    expect(plan.nodes.filter((n) => n.type === "site").map((n) => n.name).sort()).toEqual(["Usine de Besançon", "Usine de Lyon"]);
    expect(plan.nodes.filter((n) => n.name === "Conditionnement et expédition")).toHaveLength(1);
    expect(plan.links).toContainEqual({ from: { type: "fournisseur", name: "Cartonnages Exemple" }, to: { type: "famille", name: "Emballages carton" }, relation: "fournit" });
    expect(plan.links).toContainEqual({ from: { type: "fournisseur", name: "Chimie Exemple" }, to: { type: "flux", name: "Transport de marchandises dangereuses" }, relation: "expédie via" });
  });
});

describe("correspondance de termes", () => {
  it("trouve pluriels et accents, mais pas les faux amis", () => {
    const t = fold("Les EMBALLAGES réutilisables ; nouvelle adresse du siège");
    expect(hasTerm(t, "emballage")).toBe(true);
    expect(hasTerm(t, "réutilisable")).toBe(true);
    expect(hasTerm(t, "adr")).toBe(false);
    expect(hasTerm(fold("Transport ADR des colis"), "adr")).toBe(true);
  });

  it("déduit les thèmes d'un élément d'après son nom", () => {
    expect(inferThemes("Emballages carton")).toContain("emballage");
    expect(inferThemes("Transport de marchandises dangereuses")).toContain("transport");
    expect(inferThemes("Lubrifiants et solvants")).toContain("substances");
  });
});

describe("analyse d'impact", () => {
  const map = mapFromCsv(EXAMPLE);

  it("exigence sur les emballages : familles, fournisseurs, processus, sites et flux à examiner", () => {
    const text = "+ Les emballages industriels mis sur le marché devront porter un marquage de recyclabilité.";
    const a = analyzeImpact(text, map.nodes, map.links);
    expect(a.themes.map((t) => t.id)).toContain("emballage");
    const names = (type: string) => a.impacted.filter((i) => i.type === type).map((i) => i.name);
    expect(names("famille")).toEqual(expect.arrayContaining(["Emballages carton"]));
    expect(names("fournisseur")).toEqual(expect.arrayContaining(["Cartonnages Exemple"]));
    expect(names("processus")).toContain("Conditionnement et expédition");
    expect(names("site")).toContain("Usine de Lyon");
    // Un fournisseur sans lien avec les emballages n'est pas cité.
    expect(names("fournisseur")).not.toContain("Logiciel Exemple");
    expect(a.functions).toEqual(expect.arrayContaining(["Achats", "Supply chain"]));
    expect(a.actions.some((x) => x.label.includes("« Emballages carton »"))).toBe(true);
    expect(a.actions.at(-1)!.label).toMatch(/Lire le texte officiel/);
    // Chaque élément est justifié.
    expect(a.impacted.every((i) => i.reason.length > 0)).toBe(true);
  });

  it("document de démonstration : traçabilité et contrôle qualité cités, fournisseur et site reliés", () => {
    const diff = diffAsText(computeDiff(DEMO_V1, DEMO_V2));
    const a = analyzeImpact(diff, map.nodes, map.links);
    const get = (name: string) => a.impacted.find((i) => i.name === name);
    expect(get("Traçabilité des lots")?.confidence).toBe("forte");
    expect(get("Traçabilité des lots")?.evidence).toContain("Traçabilité des lots");
    expect(get("Logiciel Exemple")?.confidence).toBe("a_verifier");
    expect(get("Usine de Besançon")).toBeDefined();
    expect(a.themes.map((t) => t.id)).toContain("documentaire");
  });

  it("dit honnêtement quand rien ne correspond", () => {
    const a = analyzeImpact("+ Modification du calendrier des jours fériés.", map.nodes, map.links);
    expect(a.impacted).toEqual([]);
    expect(a.why).toMatch(/Aucun lien/);
    const empty = analyzeImpact("+ Nouvelles règles d'emballage", [], []);
    expect(empty.why).toMatch(/cartographie est vide/);
  });

  it("détecte plusieurs thèmes avec la preuve textuelle", () => {
    const t = detectThemes("+ Le transport des déchets dangereux exige une déclaration de conformité.");
    expect(t.map((x) => x.id)).toEqual(expect.arrayContaining(["transport", "environnement", "documentaire"]));
    expect(t.find((x) => x.id === "transport")!.evidence).toContain("transport des déchets");
  });
});
