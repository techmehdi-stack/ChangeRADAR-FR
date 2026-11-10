import { describe, expect, it } from "vitest";
import { ago, freshnessFor, isStale } from "@/lib/freshness";
import { MAX_PER_EMAIL, alertSynthesis, immediateEmail, oncePerRef, weekKey, weeklyRef, type UrgentItem } from "@/lib/immediate-alerts";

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
    expect(m.subject).toBe("[ShiftScope] Alerte : Incident <cokerie> 1");
    expect(m.html).toContain("Incident &lt;cokerie&gt; 1");
    expect(m.text).toContain("https://app/fournisseurs/veille/s1");
    expect(m.text).toContain("https://app/parametres");
  });
  it("plusieurs événements : un e-mail, au plus 10, le reste renvoie vers l'application", () => {
    const m = immediateEmail({ to: "a@b.fr", org: "PME", items: Array.from({ length: 13 }, (_, i) => item(i)), appUrl: "https://app" });
    expect(m.subject).toBe("[ShiftScope] 13 alertes importantes à regarder aujourd'hui");
    expect(m.text.match(/Incident/g)).toHaveLength(MAX_PER_EMAIL);
    expect(m.text).toContain("Et 3 autres");
  });
});

describe("alertes critiques : une fois par semaine, avec une synthèse", () => {
  const it0 = (extra: Partial<UrgentItem>): UrgentItem => ({ orgId: "o", ref: "r", kind: "fournisseur", title: "Titre", detail: null, link: "/x", ...extra });
  it("semaine ISO, y compris autour du nouvel an", () => {
    expect(weekKey(new Date("2026-11-04T08:00:00Z"))).toBe("2026-W45");
    expect(weekKey(new Date("2026-11-02T00:00:00Z"))).toBe(weekKey(new Date("2026-11-08T23:00:00Z")));
    expect(weekKey(new Date("2026-11-09T00:00:00Z"))).toBe("2026-W46");
    expect(weekKey(new Date("2027-01-01T00:00:00Z"))).toBe("2026-W53");
  });
  it("même clé dans un passage : un seul envoi ; deux organisations restent distinctes", () => {
    const kept = oncePerRef([it0({ ref: "a", title: "Premier" }), it0({ ref: "a", title: "Second" }), it0({ ref: "b" }), it0({ orgId: "p", ref: "a" })]);
    expect(kept).toHaveLength(3);
    expect(kept[0].title).toBe("Premier");
  });
  it("la synthèse couvre chaque thème, achats d'abord, et compte aussi ce qui n'est pas affiché", () => {
    const s = alertSynthesis([
      it0({ kind: "entreprise", detail: "Client A" }), it0({ kind: "reglementation" }),
      it0({ kind: "achats", detail: "Commander", subject: "Granulés PP" }),
      ...Array.from({ length: 12 }, (_, i) => it0({ detail: `F${i}` })),
    ]);
    expect(s).toHaveLength(4);
    expect(s[0]).toContain("1 article à sécuriser (Granulés PP)");
    expect(s[1]).toContain("1 texte vous concerne");
    expect(s[2]).toContain("12 sujets critiques (F0, F1, F2 et 9 autres)");
    expect(s[3]).toContain("Client A");
  });
  it("la synthèse est à la fin de l'e-mail, en texte et en HTML, échappée", () => {
    const m = immediateEmail({ to: "a@b.fr", org: "PME", items: [it0({ detail: "<Fournisseur>" })], appUrl: "https://app" });
    expect(m.text.indexOf("Synthèse")).toBeGreaterThan(m.text.indexOf("Titre"));
    expect(m.html).toContain("&lt;Fournisseur&gt;");
    expect(m.text).toContain("une fois par semaine");
  });
});

describe("alertes critiques : pas de doublon en changement de semaine", () => {
  it("la clé suit la semaine de détection, pas celle de l'envoi", () => {
    const detected = "2026-11-08T22:00:00Z"; // dimanche soir
    const sunday = weeklyRef("news", "s1", "economie_finance", detected);
    const monday = weeklyRef("news", "s1", "economie_finance", detected);
    expect(sunday).toBe(monday);
    expect(sunday).toBe("news:s1:economie_finance:2026-W45");
  });
  it("un autre événement du même thème la semaine suivante a une nouvelle clé", () => {
    expect(weeklyRef("news", "s1", "economie_finance", "2026-11-09T08:00:00Z")).toBe("news:s1:economie_finance:2026-W46");
  });
  it("thème inconnu : clé stable", () => expect(weeklyRef("signal", "c1", null, "2026-11-04T08:00:00Z")).toBe("signal:c1:autre:2026-W45"));
});
