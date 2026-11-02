import { describe, expect, it } from "vitest";
import { priceScore, selectBriefing, type BriefingItem } from "@/lib/briefing";
import { activeItem, activeTab, type NavSection } from "@/components/nav-links";

const item = (kind: BriefingItem["kind"], score: number, date = "2026-11-01"): BriefingItem => ({ kind, title: `${kind} ${score}`, detail: null, href: "/", score, date });

describe("mon briefing", () => {
  it("garde les plus importants, au plus 3 par module, au-dessus du seuil", () => {
    const out = selectBriefing([item("fournisseur", 90), item("fournisseur", 88), item("fournisseur", 85), item("fournisseur", 84), item("matiere", 70), item("reglementation", 40), item("entreprise", 60)]);
    expect(out.map((i) => `${i.kind} ${i.score}`)).toEqual(["fournisseur 90", "fournisseur 88", "fournisseur 85", "matiere 70", "entreprise 60"]);
  });
  it("départage par la date la plus récente et limite à 6", () => {
    const out = selectBriefing([item("matiere", 60, "2026-10-01"), item("entreprise", 60, "2026-11-01"), ...[1, 2, 3].map(() => item("fournisseur", 80)), ...[1, 2, 3].map(() => item("reglementation", 75))]);
    expect(out).toHaveLength(6);
    expect(out.map((i) => i.kind)).not.toContain("matiere");
  });
  it("note une variation de prix : 10 % vaut 60, plafonnée à 100", () => {
    expect(priceScore(10)).toBe(60);
    expect(priceScore(-15)).toBe(70);
    expect(priceScore(45)).toBe(100);
  });
});

describe("menu en espaces", () => {
  const sections: NavSection[] = [{ title: "x", items: [
    { href: "/tableau-de-bord", label: "Mon briefing" },
    { href: "/radar", label: "Réglementation", tabs: [{ href: "/radar", label: "Textes" }, { href: "/alertes", label: "Pages" }] },
    { href: "/fournisseurs", label: "Fournisseurs", tabs: [{ href: "/fournisseurs", label: "Liste" }, { href: "/fournisseurs/veille", label: "Actualité" }, { href: "/concurrents", label: "Concurrents" }] },
  ] }];
  it("rattache chaque page à son espace et à l'onglet le plus précis", () => {
    expect(activeItem("/alertes/12", sections)?.label).toBe("Réglementation");
    expect(activeItem("/fournisseurs/veille/ajouter", sections)?.label).toBe("Fournisseurs");
    expect(activeItem("/concurrents", sections)?.label).toBe("Fournisseurs");
    expect(activeTab("/fournisseurs/veille/abc", sections[0].items[2].tabs!)).toBe("/fournisseurs/veille");
    expect(activeTab("/fournisseurs/nouveau", sections[0].items[2].tabs!)).toBe("/fournisseurs");
    expect(activeItem("/parametres", sections)).toBeUndefined();
  });
});
