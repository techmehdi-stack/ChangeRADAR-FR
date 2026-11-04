import { describe, expect, it } from "vitest";
import { bodaccSignals, searchName, titleCites, watchDiff, type WatchSnapshot } from "@/lib/watch/signals";
import { directionOf, roleReading, watchStanding, type ReadableSignal } from "@/lib/watch/reading";
import type { CompanySnapshot } from "@/lib/suppliers/types";

const company = (extra: Partial<CompanySnapshot> = {}): CompanySnapshot => ({
  siren: "644800161", name: "PLASTIVALOIRE", etat: "A", date_creation: null, date_fermeture: null, categorie: "ETI", naf: "29.32Z", tranche_effectif: "41",
  siege: { siret: "64480016100015", adresse: "Langeais", commune: "LANGEAIS" }, dirigeants: ["A (Président)"], finances: {}, dernier_depot: null, fetched_at: "2026-11-01T08:00:00Z", ...extra,
});
const snap = (extra: Partial<WatchSnapshot> = {}): WatchSnapshot => ({ company: company(), icpe_sites: [{ siret: "64480016100015", commune: "Langeais", regime: "Enregistrement", seveso: null }], egapro: true, bilan_ges: false, ...extra });

describe("signaux sur les concurrents et clients", () => {
  it("premier passage : l'état sert de référence, aucun signal d'évolution", () => {
    expect(watchDiff(null, snap())).toEqual([]);
  });

  it("évolutions : comptes publiés, effectif, nouvelle installation classée ou changement de régime, bilan GES", () => {
    const cur = snap({
      company: company({ tranche_effectif: "42", finances: { "2025": { ca: 48_000_000, resultat_net: -500_000 } } }),
      icpe_sites: [
        { siret: "64480016100015", commune: "Langeais", regime: "Autorisation", seveso: null },
        { siret: "64480016100099", commune: "Oyonnax", regime: "Enregistrement", seveso: null },
      ],
      bilan_ges: true,
    });
    const titles = watchDiff(snap(), cur).map((s) => s.title);
    expect(titles).toEqual(expect.arrayContaining([
      "Comptes 2025 publiés : résultat net négatif",
      "Changement de tranche d'effectif",
      "Installation classée : passage au régime « autorisation »",
      "Nouvelle installation classée (enregistrement)",
      "Bilan des émissions de gaz à effet de serre publié",
    ]));
  });

  it("BODACC : au premier passage, seulement les 12 derniers mois", () => {
    const r = (id: string, date: string) => ({ id, dateparution: date, familleavis: "dpc", familleavis_lib: "Dépôts des comptes", depot: JSON.stringify({ dateCloture: "2025-12-31" }) });
    expect(bodaccSignals([r("a", "2026-06-01"), r("b", "2024-06-01")], "2025-11-01").map((s) => s.source_ref)).toEqual(["a"]);
  });

  it("rapprochement par le nom : expression entière, sans forme juridique ; noms trop courts ignorés", () => {
    expect(searchName("PLASTIQUES DU VAL DE LOIRE (PLASTIVALOIRE) (PVL)")).toBe("plastiques du val de loire");
    expect(searchName("ABC SAS")).toBeNull();
    expect(titleCites("Arcelor Mittal annonce la fermeture d'un haut fourneau", "ARCELORMITTAL FRANCE")).toBe(false);
    expect(titleCites("Plastiques du Val de Loire investit à Langeais", "PLASTIQUES DU VAL DE LOIRE (PLASTIVALOIRE) (PVL)")).toBe(true);
    expect(titleCites("Les plastiques du val de loire de la région", "PLASTIQUES DU VAL")).toBe(true);
  });
});

describe("lecture d'un signal selon le rôle", () => {
  const sig = (extra: Partial<ReadableSignal> = {}): ReadableSignal => ({ source: "presse", kind: "autre", severity: "info", polarity: null, event_domain: null, importance: null, event_date: "2026-11-01", ...extra });
  const procedure = sig({ source: "bodacc", kind: "collective", severity: "critique" });
  const investment = sig({ polarity: "positif", event_domain: "investissements", importance: 60 });
  it("une procédure collective : occasion chez un concurrent, risque chez un client", () => {
    expect(roleReading("concurrent", procedure)?.tone).toBe("opportunite");
    expect(roleReading("client", procedure)?.tone).toBe("risque");
    expect(roleReading("fournisseur", procedure)?.tone).toBe("risque");
  });
  it("un investissement : menace chez un concurrent, occasion chez un client", () => {
    expect(roleReading("concurrent", investment)?.tone).toBe("risque");
    expect(roleReading("client", investment)?.tone).toBe("opportunite");
  });
  it("un marché public remporté compte comme favorable", () => {
    expect(directionOf(sig({ source: "boamp", kind: "marche_public", severity: "important" }))).toBe("favorable");
  });
  it("aucune lecture sur un fait neutre, ni sur votre propre entreprise", () => {
    expect(roleReading("client", sig({ polarity: "neutre" }))).toBeNull();
    expect(roleReading("client", sig({ source: "bodacc", kind: "dpc" }))).toBeNull();
    expect(roleReading("entreprise", procedure)).toBeNull();
  });
  it("bilan sur 60 jours : compte les risques et les occasions, ignore l'ancien", () => {
    const now = new Date("2026-11-04T00:00:00Z");
    const s = watchStanding("client", [procedure, investment, { ...procedure, event_date: "2026-01-01" }], now);
    expect(s).toMatchObject({ risks: 1, opportunities: 1, total: 2, level: "critique" });
    expect(watchStanding("client", [investment], now).level).toBeNull();
  });
});
