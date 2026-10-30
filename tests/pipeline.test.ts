import { describe, expect, it, vi } from "vitest";
import { checkSource } from "@/lib/pipeline/check-source";
import { connectors, type Connector } from "@/lib/connectors";
import { demoSummarizer } from "@/lib/ai/summarize";
import type { SourceRow } from "@/lib/pipeline/store";
import type { Email } from "@/lib/email";
import { memoryStore } from "./helpers/memory-store";

const demo: SourceRow = { id: "s1", organization_id: "org1", name: "Démo", connector: "demo", url: "demo://x", external_id: null };
const recipients = [{ user_id: "u1", email: "qualite@pme.test", email_alerts: true, min_severity: "info" as const }];

function setup(connectorFor?: () => Connector) {
  const mem = memoryStore([demo], recipients);
  const mailer = vi.fn(async (_email: Email) => "console" as const);
  const deps = { store: mem.store, mailer, summarize: demoSummarizer, appUrl: "http://app.test", connectorFor };
  return { mem, mailer, run: () => checkSource("s1", deps) };
}

describe("pipeline de vérification (parcours complet)", () => {
  it("référence → modification → alerte unique → e-mail → inchangé sans doublon", async () => {
    const { mem, mailer, run } = setup();

    const first = await run();
    expect(first.status).toBe("new_document");
    expect(mem.versions).toHaveLength(1);
    expect(mem.alerts).toHaveLength(0);

    const second = await run();
    expect(second.status).toBe("changed");
    expect(mem.versions).toHaveLength(2);
    expect(mem.alerts).toHaveLength(1);
    expect(mailer).toHaveBeenCalledTimes(1);
    const mail = mailer.mock.calls[0][0];
    expect(mail.to).toBe("qualite@pme.test");
    expect(mail.text).toContain(`http://app.test/alertes/${mem.alerts[0].id}`);

    // Le contenu ne change plus : aucune nouvelle version, alerte ni e-mail.
    for (let i = 0; i < 3; i++) expect((await run()).status).toBe("unchanged");
    expect(mem.versions).toHaveLength(2);
    expect(mem.alerts).toHaveLength(1);
    expect(mailer).toHaveBeenCalledTimes(1);
  });

  it("l'alerte contient la comparaison et un résumé fidèle", async () => {
    const { mem, run } = setup();
    await run();
    await run();
    const alert = mem.alerts[0];
    expect(alert.change_type).toBe("modified");
    expect(alert.diff.some((p) => p.type === "added" && p.text.includes("5 ans"))).toBe(true);
    expect(alert.diff.some((p) => p.type === "removed" && p.text.includes("3 ans"))).toBe(true);
    expect(alert.summary.dates).toContain("1er mars 2027");
    expect(alert.summary.disclaimer).toMatch(/ne constitue pas un conseil juridique/);
  });

  it("refuse une vérification concurrente de la même source", async () => {
    const { mem, run } = setup();
    mem.locks.add("s1");
    expect((await run()).status).toBe("busy");
    expect(mem.runs).toHaveLength(0);
  });

  it("une erreur de collecte est journalisée et conserve la dernière version valide", async () => {
    let fail = false;
    const flaky: Connector = {
      label: "test",
      available: true,
      fetch: async (s, ctx) => {
        if (fail) throw new Error("Délai de collecte dépassé");
        return connectors.demo.fetch(s, ctx);
      },
    };
    const { mem, run } = setup(() => flaky);
    await run();
    fail = true;
    const res = await run();
    expect(res.status).toBe("error");
    expect(mem.versions).toHaveLength(1);
    expect(mem.runs.at(-1)).toMatchObject({ status: "error", error: "Délai de collecte dépassé" });
    expect(mem.sourceState.get("s1")?.last_error).toBe("Délai de collecte dépassé");
    expect(mem.locks.has("s1")).toBe(false);
  });

  it("ne notifie pas un utilisateur qui a désactivé les alertes", async () => {
    const mem = memoryStore([demo], [{ ...recipients[0], email_alerts: false }]);
    const mailer = vi.fn(async () => "console" as const);
    const deps = { store: mem.store, mailer, summarize: demoSummarizer };
    await checkSource("s1", deps);
    await checkSource("s1", deps);
    expect(mem.alerts).toHaveLength(1);
    expect(mailer).not.toHaveBeenCalled();
  });

  it("une alerte déjà créée pour une version n'est jamais dupliquée", async () => {
    const { mem, run } = setup();
    await run();
    await run();
    const again = await mem.store.insertAlert({ ...mem.alerts[0] });
    expect(again).toBeNull();
  });
});
