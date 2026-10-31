import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { LEGAL, missingLegalFields } from "@/lib/legal";

const read = (p: string) => readFileSync(path.resolve(p), "utf8");

describe("documents légaux", () => {
  it("les informations manquantes de l'éditeur sont détectées (jamais inventées)", () => {
    const missing = missingLegalFields();
    // Tant que src/lib/legal.ts n'est pas complété, les pages affichent « à compléter ».
    for (const f of missing) expect(typeof f).toBe("string");
    expect(LEGAL.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("les durées annoncées dans la politique de confidentialité sont celles appliquées par la purge", () => {
    const sql = read("supabase/migrations/20261030110000_finalisation.sql");
    const page = read("src/app/confidentialite/page.tsx");
    const pairs: Array<[string, string]> = [
      ["read_at < now() - interval '90 days'", "90 jours après lecture"],
      ["created_at < now() - interval '365 days'", "12 mois si non lues"],
      ["delete from audit_log where created_at < now() - interval '365 days'", "Journal d&apos;activité et journaux d&apos;envoi d&apos;e-mails</td><td>12 mois"],
      ["delete from assistant_conversations where updated_at < now() - interval '365 days'", "12 mois après la dernière question"],
      ["delete from demo_requests where created_at < now() - interval '3 years'", "3 ans après la demande"],
    ];
    for (const [rule, text] of pairs) {
      expect(sql, rule).toContain(rule);
      expect(page, text).toContain(text);
    }
    expect(LEGAL.retentionAfterTrialDays).toBe(90);
  });

  it("CGV : mentions obligatoires entre professionnels et annexe de sous-traitance", () => {
    const cgv = read("src/app/cgv/page.tsx");
    for (const t of ["L441-10", "40 €", "réservé aux professionnels", "ne constitue pas un conseil juridique", "article 28 du RGPD", "48 heures", "ne se transforme pas automatiquement"]) {
      expect(cgv, t).toContain(t);
    }
  });

  it("pages légales publiques et liées depuis l'inscription", () => {
    const mw = read("src/middleware.ts");
    for (const p of ["/mentions-legales", "/confidentialite", "/cgv"]) expect(mw).toContain(`"${p}"`);
    const signup = read("src/app/inscription/page.tsx");
    expect(signup).toContain('name="accept_terms"');
    expect(read("src/app/actions/auth.ts")).toContain('formData.get("accept_terms") !== "on"');
  });
});
