import { describe, expect, it } from "vitest";
import { ago, freshnessFor, isStale } from "@/lib/freshness";
import { MAX_PER_EMAIL, immediateEmail, type UrgentItem } from "@/lib/immediate-alerts";

const now = new Date("2026-11-02T12:00:00Z");
const runs = [
  { task: "radar", finished_at: "2026-11-02T04:10:00Z", ok: true },
  { task: "veille", finished_at: "2026-11-02T05:20:00Z", ok: true },
  { task: "fournisseurs", finished_at: "2026-11-01T05:00:00Z", ok: false },
];

describe("date de fraîcheur", () => {
  it("prend la tâche de la page, au préfixe le plus précis", () => {
    expect(freshnessFor("/fournisseurs/veille/abc", runs)).toEqual({ label: "Actualité des fournisseurs", at: "2026-11-02T05:20:00Z" });
    expect(freshnessFor("/radar/123", runs)?.at).toBe("2026-11-02T04:10:00Z");
  });
  it("une page alimentée par plusieurs tâches est aussi fraîche que la plus ancienne", () => {
    expect(freshnessFor("/tableau-de-bord", runs)?.at).toBe("2026-11-02T04:10:00Z");
  });
  it("rien si la tâche a échoué ou n'a jamais tourné, ou si la page ne dépend d'aucune tâche", () => {
    expect(freshnessFor("/fournisseurs", runs)).toBeNull();
    expect(freshnessFor("/presse", runs)).toBeNull();
    expect(freshnessFor("/parametres", runs)).toBeNull();
  });
  it("formule la durée et signale une donnée en retard", () => {
    expect(ago("2026-11-02T11:59:30Z", now)).toBe("à l'instant");
    expect(ago("2026-11-02T11:35:00Z", now)).toBe("il y a 25 min");
    expect(ago("2026-11-02T04:10:00Z", now)).toBe("il y a 8 h");
    expect(ago("2026-10-30T12:00:00Z", now)).toBe("il y a 3 jours");
    expect(isStale("2026-11-02T04:10:00Z", now)).toBe(false);
    expect(isStale("2026-10-31T20:00:00Z", now)).toBe(true);
  });
});

describe("alertes immédiates", () => {
  const item = (n: number): UrgentItem => ({ orgId: "o", ref: `news:${n}`, kind: "fournisseur", title: `Incident <cokerie> ${n}`, detail: "ArcelorMittal", link: "/fournisseurs/veille/s1" });
  it("un seul événement : il est dans l'objet, le HTML est échappé", () => {
    const m = immediateEmail({ to: "a@b.fr", org: "PME", items: [item(1)], appUrl: "https://app" });
    expect(m.subject).toBe("[ChangeRadar] Alerte : Incident <cokerie> 1");
    expect(m.html).toContain("Incident &lt;cokerie&gt; 1");
    expect(m.text).toContain("https://app/fournisseurs/veille/s1");
    expect(m.text).toContain("https://app/parametres");
  });
  it("plusieurs événements : un e-mail, au plus 10, le reste renvoie vers l'application", () => {
    const m = immediateEmail({ to: "a@b.fr", org: "PME", items: Array.from({ length: 13 }, (_, i) => item(i)), appUrl: "https://app" });
    expect(m.subject).toBe("[ChangeRadar] 13 alertes importantes à regarder aujourd'hui");
    expect(m.text.match(/Incident/g)).toHaveLength(MAX_PER_EMAIL);
    expect(m.text).toContain("Et 3 autres");
  });
});
