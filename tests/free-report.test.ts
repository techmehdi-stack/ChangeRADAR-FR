import { describe, expect, it } from "vitest";
import { buildAutoProfile, type ApiCompany } from "@/lib/company/auto-profile";
import { pickConcerned, reportContext } from "@/lib/free-report-core";
import { analyzeEvent } from "@/lib/scoring/engine";
import type { EventInput } from "@/lib/scoring/types";

// Fiche réelle réduite (Plastivaloire, 31/10/2026) : plasturgie, convention 292, plus de 250 salariés.
const company: ApiCompany = {
  siren: "644800161", nom_complet: "PLASTIQUES DU VAL DE LOIRE (PLASTIVALOIRE) (PVL)", etat_administratif: "A",
  activite_principale: "29.32Z", tranche_effectif_salarie: "41", nature_juridique: "5599",
  siege: { siret: "64480016100015", libelle_commune: "LANGEAIS", liste_idcc: ["0292"] },
  complements: { liste_idcc: ["0292"], egapro_renseignee: true, bilan_ges_renseigne: false },
};
const profile = buildAutoProfile(company, [], 1, new Date("2026-11-17T00:00:00Z"));
const now = new Date("2026-11-17T00:00:00Z");

const ev = (over: Partial<EventInput>): EventInput => ({
  id: "x", title: "", summary: null, description: null, category: "regulatory", sectors: [], countries: ["FR"], severity: 50, confidence: 80,
  published_at: "2026-11-10", effective_at: null, subjects: [], source_id: "kali", themes: [], ...over,
});

describe("rapport gratuit", () => {
  it("construit le contexte à partir du seul profil public", () => {
    const ctx = reportContext(profile);
    expect(ctx.suppliers).toEqual([]);
    expect(ctx.industry).toBe(profile.industry);
    expect(ctx.profile?.idcc).toEqual([292]);
    expect(ctx.profile?.watchedThemes.length).toBeGreaterThan(3);
  });

  it("garde un avenant de la convention de l'entreprise et écarte un texte sans lien", () => {
    const ctx = reportContext(profile);
    const items = [
      ev({ id: "kali-292", title: "Avenant n° 12 du 3 octobre 2026 à la convention collective nationale de la plasturgie (IDCC 292) relatif aux salaires minima", themes: ["travail_rh"] }),
      ev({ id: "nomination", title: "Décret du 5 novembre 2026 portant nomination d'un ambassadeur", source_id: "legifrance", themes: [] }),
      ev({ id: "pesticide", title: "Règlement d'exécution (UE) 2026/2348 prolongeant l'approbation des substances actives acéquinocyl et phosphure d'aluminium (produits phytopharmaceutiques)", source_id: "eurlex", countries: ["EU"], themes: ["environnement_qhse"] }),
      ev({ id: "territoriale", title: "Décret n° 2026-986 du 23 octobre 2026 relatif à la protection sociale complémentaire en matière de prévoyance des agents des collectivités territoriales et de leurs établissements publics", source_id: "legifrance", themes: ["travail_rh"] }),
      ev({ id: "ministere", title: "Arrêté du 28 octobre 2026 relatif aux comités sociaux d'administration ministériels relevant des ministres chargés du travail", source_id: "legifrance", themes: ["travail_rh"] }),
    ].map((e) => ({ id: e.id, title: e.title, published_at: e.published_at, source_id: e.source_id, source_url: "https://example.org", analysis: analyzeEvent(e, ctx, now) }));
    const kept = pickConcerned(items);
    expect(kept.map((k) => k.id)).toEqual(["kali-292"]);
    expect(kept[0].why).toMatch(/292|plasturgie/i);
  });
});
