import { describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { isValidSiren, toSnapshot, type ApiCompany, type SupplierSources } from "@/lib/suppliers/sources";
import { bodaccToEvent, computeVigilance, lastAccountsFiling, snapshotEvents } from "@/lib/suppliers/signals";
import { checkSupplier, type SupplierRow, type SupplierStore } from "@/lib/suppliers/check-supplier";
import type { BodaccRecord, CompanySnapshot } from "@/lib/suppliers/types";
import type { Email } from "@/lib/email";

const NOW = new Date("2026-10-30T12:00:00Z");

const company = (over: Partial<ApiCompany> = {}): ApiCompany => ({
  siren: "433709953",
  nom_complet: "FOURNISSEUR TEST",
  etat_administratif: "A",
  date_creation: "2000-01-01",
  categorie_entreprise: "PME",
  siege: { siret: "43370995300010", adresse: "1 RUE DE TEST 25000 BESANCON", libelle_commune: "BESANCON" },
  dirigeants: [{ nom: "DUPONT", prenoms: "Marie", qualite: "Président" }],
  finances: { "2024": { ca: 1_000_000, resultat_net: 50_000 } },
  ...over,
});

const dpc = (id: string, cloture: string, parution: string): BodaccRecord => ({
  id, dateparution: parution, familleavis: "dpc", familleavis_lib: "Dépôts des comptes",
  depot: JSON.stringify({ dateCloture: cloture, typeDepot: "Comptes annuels et rapports" }), url_complete: `https://www.bodacc.fr/x/${id}`,
});

const collective = (id: string, nature: string, parution: string): BodaccRecord => ({
  id, dateparution: parution, familleavis: "collective", familleavis_lib: "Procédures collectives", tribunal: "Tribunal de commerce de Test",
  jugement: JSON.stringify({ nature, date: parution, complementJugement: "Mandataire désigné." }), url_complete: `https://www.bodacc.fr/x/${id}`,
});

describe("SIREN", () => {
  it("valide la clé de contrôle", () => {
    expect(isValidSiren("433709953")).toBe(true);
    expect(isValidSiren("433709954")).toBe(false);
    expect(isValidSiren("12345")).toBe(false);
  });
});

describe("annonces BODACC", () => {
  it("une liquidation judiciaire est critique", () => {
    const e = bodaccToEvent(collective("A1", "Jugement d'ouverture de liquidation judiciaire", "2026-10-20"));
    expect(e.severity).toBe("critique");
    expect(e.title).toContain("liquidation judiciaire");
    expect(e.detail).toContain("Tribunal de commerce de Test");
    expect(e.source_ref).toBe("A1");
  });

  it("une procédure de sauvegarde est importante, un dépôt de comptes informatif", () => {
    expect(bodaccToEvent(collective("A2", "Jugement d'ouverture d'une procédure de sauvegarde", "2026-10-20")).severity).toBe("important");
    const d = bodaccToEvent(dpc("C1", "2024-12-31", "2025-06-01"));
    expect(d.severity).toBe("info");
    expect(d.title).toBe("Dépôt des comptes (exercice clos le 2024-12-31)");
  });

  it("retient le dépôt de comptes le plus récent", () => {
    const r = [dpc("C1", "2022-12-31", "2023-06-01"), dpc("C2", "2024-12-31", "2025-06-01"), dpc("C3", "2023-12-31", "2024-06-01")];
    expect(lastAccountsFiling(r)).toEqual({ date_cloture: "2024-12-31", date_parution: "2025-06-01" });
  });

  it("résiste à un JSON BODACC mal formé", () => {
    expect(() => bodaccToEvent({ id: "X", dateparution: "2026-01-01", familleavis: "collective", familleavis_lib: "Procédures collectives", jugement: "{oops" })).not.toThrow();
  });
});

describe("évolutions Sirene", () => {
  const snap = (over: Partial<ApiCompany> = {}) => ({ ...toSnapshot(company(over), null), fetched_at: NOW.toISOString() });

  it("détecte cessation, changement de dirigeants et nouveaux comptes déficitaires", () => {
    const prev = snap();
    const cur = snap({
      etat_administratif: "C",
      date_fermeture: "2026-10-15",
      dirigeants: [{ nom: "MARTIN", prenoms: "Paul", qualite: "Président" }],
      finances: { "2024": { ca: 1_000_000, resultat_net: 50_000 }, "2025": { ca: 800_000, resultat_net: -120_000 } },
    });
    const events = snapshotEvents(prev, cur);
    const kinds = events.map((e) => e.kind);
    expect(kinds).toEqual(expect.arrayContaining(["etat", "dirigeants", "finances"]));
    expect(events.find((e) => e.kind === "etat")!.severity).toBe("critique");
    const fin = events.find((e) => e.kind === "finances")!;
    expect(fin.severity).toBe("important");
    expect(fin.source_ref).toBe("finances:2025");
  });

  it("aucun événement si rien n'a changé", () => {
    expect(snapshotEvents(snap(), snap())).toEqual([]);
  });
});

describe("niveau de vigilance", () => {
  const base: CompanySnapshot = { ...toSnapshot(company(), { date_cloture: "2025-12-31", date_parution: "2026-06-10" }), fetched_at: NOW.toISOString() };

  it("aucun signal pour une entreprise saine et à jour", () => {
    expect(computeVigilance(base, [], NOW).level).toBe("aucun");
  });

  it("alerte en cas de procédure collective récente non traitée", () => {
    const v = computeVigilance(base, [{ severity: "critique", status: "nouveau", event_date: "2026-09-01", title: "Redressement judiciaire" }], NOW);
    expect(v).toEqual({ level: "alerte", reasons: ["Redressement judiciaire"] });
  });

  it("ignore une procédure ancienne (> 24 mois) ou classée", () => {
    expect(computeVigilance(base, [{ severity: "critique", status: "nouveau", event_date: "2019-01-01", title: "Ancienne" }], NOW).level).toBe("aucun");
    expect(computeVigilance(base, [{ severity: "critique", status: "ignore", event_date: "2026-09-01", title: "Ignorée" }], NOW).level).toBe("aucun");
  });

  it("à surveiller si les comptes de l'exercice suivant ne sont pas publiés", () => {
    const late = { ...base, dernier_depot: { date_cloture: "2024-12-31", date_parution: "2025-06-01" } };
    const v = computeVigilance(late, [], NOW);
    expect(v.level).toBe("surveiller");
    expect(v.reasons[0]).toMatch(/Aucun dépôt de comptes/);
  });

  it("alerte si l'entreprise est cessée", () => {
    expect(computeVigilance({ ...base, etat: "C" }, [], NOW).level).toBe("alerte");
  });
});

/* ---------- Pipeline fournisseur avec un stockage en mémoire ---------- */

function memoryStore(supplier: SupplierRow) {
  const events: Array<Record<string, any>> = [];
  const notifs = new Map<string, string>();
  let locked = false;
  const store: SupplierStore = {
    async claim() {
      if (locked) return null;
      locked = true;
      return supplier;
    },
    async release() {
      locked = false;
    },
    async insertEvents(_s, list) {
      const added = [];
      for (const e of list) {
        if (events.some((x) => x.source === e.source && x.source_ref === e.source_ref)) continue;
        const row = { ...e, id: randomUUID() };
        events.push(row);
        added.push(row);
      }
      return added;
    },
    async events() {
      return events.map((e) => ({ severity: e.severity, status: e.status, event_date: e.event_date, title: e.title }));
    },
    async saveSnapshot(_id, snapshot) {
      supplier.snapshot = snapshot;
    },
    async recipients() {
      return [{ user_id: "u1", email: "achats@pme.test", email_alerts: true, min_severity: "info" }];
    },
    async reserveNotification(e) {
      const k = `${e.event_id}:${e.user_id}`;
      if (notifs.has(k)) return false;
      notifs.set(k, "skipped");
      return true;
    },
    async updateNotification(eventId, userId, status) {
      notifs.set(`${eventId}:${userId}`, status);
    },
  };
  return { store, events, notifs, lock: () => (locked = true) };
}

describe("vérification d'un fournisseur", () => {
  it("1re vérification = historique sans e-mail ; nouvelle procédure = un seul e-mail, jamais de doublon", async () => {
    const supplier: SupplierRow = { id: "f1", organization_id: "o1", siren: "433709953", name: "FOURNISSEUR TEST", snapshot: null };
    const mem = memoryStore(supplier);
    let annonces: BodaccRecord[] = [dpc("C1", "2025-12-31", "2026-06-10"), collective("OLD", "Jugement d'ouverture de redressement judiciaire", "2015-03-01")];
    const sources: SupplierSources = { company: async () => company(), bodacc: async () => annonces };
    const mailer = vi.fn(async (_e: Email) => "console" as const);
    const deps = { store: mem.store, sources, mailer, now: () => NOW, appUrl: "http://app.test" };

    const first = await checkSupplier("f1", deps);
    expect(first).toMatchObject({ status: "baseline", newEvents: 2, vigilance: { level: "aucun" } });
    expect(mem.events.every((e) => e.is_baseline)).toBe(true);
    expect(mem.events.find((e) => e.source_ref === "OLD")!.status).toBe("traite");
    expect(mailer).not.toHaveBeenCalled();

    annonces = [collective("NEW", "Jugement d'ouverture de liquidation judiciaire", "2026-10-29"), ...annonces];
    const second = await checkSupplier("f1", deps);
    expect(second).toMatchObject({ status: "ok", newEvents: 1, vigilance: { level: "alerte" } });
    expect(mailer).toHaveBeenCalledTimes(1);
    expect(mailer.mock.calls[0][0].subject).toContain("liquidation judiciaire");
    expect(mailer.mock.calls[0][0].text).toContain("http://app.test/fournisseurs/f1");

    const third = await checkSupplier("f1", deps);
    expect(third).toMatchObject({ status: "ok", newEvents: 0 });
    expect(mailer).toHaveBeenCalledTimes(1);
    expect(mem.events).toHaveLength(3);
  });

  it("une erreur de source conserve le dernier état connu", async () => {
    const supplier: SupplierRow = { id: "f2", organization_id: "o1", siren: "433709953", name: "X", snapshot: null };
    const mem = memoryStore(supplier);
    const ok: SupplierSources = { company: async () => company(), bodacc: async () => [] };
    await checkSupplier("f2", { store: mem.store, sources: ok, now: () => NOW });
    const before = supplier.snapshot;
    const failing: SupplierSources = { company: async () => { throw new Error("HTTP 503"); }, bodacc: async () => [] };
    const r = await checkSupplier("f2", { store: mem.store, sources: failing, now: () => NOW });
    expect(r).toEqual({ status: "error", error: "HTTP 503" });
    expect(supplier.snapshot).toBe(before);
  });

  it("refuse une vérification concurrente", async () => {
    const mem = memoryStore({ id: "f3", organization_id: "o1", siren: "433709953", name: "X", snapshot: null });
    mem.lock();
    expect((await checkSupplier("f3", { store: mem.store })).status).toBe("busy");
  });

  it("un simple dépôt de comptes n'envoie pas d'e-mail", async () => {
    const supplier: SupplierRow = { id: "f4", organization_id: "o1", siren: "433709953", name: "X", snapshot: null };
    const mem = memoryStore(supplier);
    let annonces: BodaccRecord[] = [];
    const sources: SupplierSources = { company: async () => company(), bodacc: async () => annonces };
    const mailer = vi.fn(async (_e: Email) => "console" as const);
    await checkSupplier("f4", { store: mem.store, sources, mailer, now: () => NOW });
    annonces = [dpc("C9", "2025-12-31", "2026-10-29")];
    const r = await checkSupplier("f4", { store: mem.store, sources, mailer, now: () => NOW });
    expect(r).toMatchObject({ newEvents: 1 });
    expect(mailer).not.toHaveBeenCalled();
  });
});

describe("derniers comptes publiés (liste des fournisseurs)", () => {
  it("dernier exercice renseigné et évolution du chiffre d'affaires", async () => {
    const { latestAccounts } = await import("@/lib/suppliers/signals");
    expect(latestAccounts({ "2023": { ca: 100, resultat_net: 5 }, "2024": { ca: 80, resultat_net: -3 }, "2025": { ca: null, resultat_net: null } }))
      .toEqual({ year: "2024", ca: 80, resultat_net: -3, caChange: -0.2 });
    expect(latestAccounts({ "2021": { ca: 80810, resultat_net: 15667 } })).toEqual({ year: "2021", ca: 80810, resultat_net: 15667, caChange: null });
    expect(latestAccounts({})).toBeNull();
    expect(latestAccounts(null)).toBeNull();
  });
});
