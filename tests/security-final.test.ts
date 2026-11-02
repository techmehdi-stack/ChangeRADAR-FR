import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
// Les tâches réelles ne doivent jamais s'exécuter dans ces tests.
vi.mock("@/lib/pipeline/tasks", () => ({
  TASKS: { maintenance: { label: "x", run: vi.fn(async () => ({ ok: true })) } },
  isTaskName: (v: unknown) => v === "maintenance",
}));

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { isCronAuthorized } from "@/lib/security/cron-auth";
import { POST as runTask } from "@/app/api/tasks/[task]/route";

const SECRET = "s".repeat(40);
const req = (auth?: string) => new Request("http://x/api/tasks/maintenance", { method: "POST", headers: auth ? { authorization: auth } : {} });
const params = (task: string) => ({ params: Promise.resolve({ task }) });

describe("planificateur et tâches (n8n)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("refuse sans secret configuré, avec un secret trop court ou erroné ; accepte le bon", () => {
    vi.stubEnv("CRON_SECRET", "");
    expect(isCronAuthorized(req(`Bearer `))).toBe(false);
    vi.stubEnv("CRON_SECRET", "court");
    expect(isCronAuthorized(req("Bearer court"))).toBe(false);
    vi.stubEnv("CRON_SECRET", SECRET);
    expect(isCronAuthorized(req())).toBe(false);
    expect(isCronAuthorized(req(`Bearer ${SECRET}x`))).toBe(false);
    expect(isCronAuthorized(req(SECRET))).toBe(false);
    expect(isCronAuthorized(req(`Bearer ${SECRET}`))).toBe(true);
  });

  it("route des tâches : 401 sans autorisation, 404 tâche inconnue, 200 sinon", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    expect((await runTask(req("Bearer faux"), params("maintenance"))).status).toBe(401);
    expect((await runTask(req(`Bearer ${SECRET}`), params("../../etc"))).status).toBe(404);
    const ok = await runTask(req(`Bearer ${SECRET}`), params("maintenance"));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ task: "maintenance", ok: true });
  });
});

// Analyse statique du code source.
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}
const SRC = files(path.resolve("src")).map((p) => ({ p: path.relative(process.cwd(), p), code: readFileSync(p, "utf8") }));

describe("secrets jamais exposés au navigateur (CDC §7)", () => {
  it("les composants client ne lisent que des variables NEXT_PUBLIC_", () => {
    const leaks = SRC.filter((f) => /^\s*["']use client["']/.test(f.code))
      .flatMap((f) => [...f.code.matchAll(/process\.env\.([A-Z0-9_]+)/g)].map((m) => m[1]).filter((v) => !v.startsWith("NEXT_PUBLIC_")).map((v) => `${f.p}: ${v}`));
    expect(leaks).toEqual([]);
  });

  it("la clé service et les clés d'API ne sont lues que dans des modules serveur", () => {
    const SECRETS = /process\.env\.(SUPABASE_SERVICE_ROLE_KEY|ANTHROPIC_API_KEY|RESEND_API_KEY|CRON_SECRET|PISTE_CLIENT_SECRET|LEGIFRANCE_CLIENT_SECRET)/;
    const serverOnly = (f: { p: string; code: string }) => /import ["']server-only["']/.test(f.code) || /^\s*["']use server["']/.test(f.code) || /[\\/]route\.ts$/.test(f.p) || /middleware\.ts$/.test(f.p);
    const offenders = SRC.filter((f) => SECRETS.test(f.code) && !serverOnly(f)).map((f) => f.p);
    expect(offenders).toEqual([]);
  });

  it("le client d'administration (clé service) n'est importé par aucun composant client", () => {
    const offenders = SRC.filter((f) => /^\s*["']use client["']/.test(f.code) && /supabase\/admin|createAdminClient/.test(f.code)).map((f) => f.p);
    expect(offenders).toEqual([]);
    const admin = SRC.find((f) => /lib[\\/]supabase[\\/]admin\.ts$/.test(f.p))!;
    expect(admin.code).toMatch(/import ["']server-only["']/);
  });
});

describe("workflows n8n livrés", () => {
  const dir = path.resolve("n8n");
  const workflows = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => ({ f, w: JSON.parse(readFileSync(path.join(dir, f), "utf8")) }));
  const TASK_NAMES = ["radar", "sources", "fournisseurs", "retards", "maintenance", "resume", "presse", "brevets", "veille"];

  it("7 workflows, inactifs à l'import, liaisons vers des nœuds existants", () => {
    expect(workflows).toHaveLength(7);
    for (const { f, w } of workflows) {
      expect(w.active, f).toBe(false);
      const names = new Set(w.nodes.map((n: { name: string }) => n.name));
      for (const [from, c] of Object.entries(w.connections as Record<string, { main: Array<Array<{ node: string }>> }>)) {
        expect(names.has(from), `${f} : ${from}`).toBe(true);
        c.main.flat().forEach((t) => expect(names.has(t.node), `${f} : ${t.node}`).toBe(true));
      }
    }
  });

  it("appels HTTP : tâches existantes, authentification par identifiant n8n, aucun secret dans les fichiers", () => {
    const http = workflows.flatMap(({ w }) => w.nodes.filter((n: { type: string }) => n.type === "n8n-nodes-base.httpRequest"));
    expect(http.length).toBe(8);
    for (const n of http) {
      const task = /\/api\/tasks\/([a-z]+)$/.exec(n.parameters.url)?.[1];
      expect(TASK_NAMES).toContain(task);
      expect(n.parameters.authentication).toBe("genericCredentialType");
      expect(n.credentials.httpHeaderAuth.name).toBe("ChangeRadar CRON_SECRET");
    }
    for (const { f } of workflows) expect(readFileSync(path.join(dir, f), "utf8"), f).not.toMatch(/Bearer\s+\S{8,}/);
  });
});
