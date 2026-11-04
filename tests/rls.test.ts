/**
 * Test d'intégration de l'isolation multi-tenant (RLS) contre Supabase en local.
 * Prérequis : `npx supabase start` puis `npx supabase db reset`, et .env.local renseigné.
 * Ignoré automatiquement si la configuration Supabase est absente.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const enabled = Boolean(url && anon && service && /127\.0\.0\.1|localhost/.test(url ?? ""));

const opts = { auth: { persistSession: false, autoRefreshToken: false } };

async function userClient(admin: SupabaseClient, label: string) {
  const email = `rls-${label}-${randomUUID().slice(0, 8)}@changeradar.test`;
  const password = `Test-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client = createClient(url!, anon!, opts);
  const { error: e2 } = await client.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { client, id: data.user.id, email };
}

describe.skipIf(!enabled)("isolation des organisations (RLS)", () => {
  let admin: SupabaseClient;
  let a: Awaited<ReturnType<typeof userClient>>;
  let b: Awaited<ReturnType<typeof userClient>>;
  let orgA: string;
  let orgB: string;
  let sourceA: string;
  let alertA: string;

  beforeAll(async () => {
    admin = createClient(url!, service!, opts);
    a = await userClient(admin, "a");
    b = await userClient(admin, "b");
    orgA = (await a.client.rpc("create_organization", { p_name: "PME Alpha", p_industry: "Automobile", p_functions: [], p_country: "FR", p_employee_count: "50-249", p_job_function: "Achats" })).data;
    orgB = (await b.client.rpc("create_organization", { p_name: "PME Bêta", p_industry: "", p_functions: [] })).data;

    const src = await a.client
      .from("sources")
      .insert({ organization_id: orgA, name: "Source Alpha", connector: "demo", url: "demo://x", category: "Démonstration" })
      .select("id")
      .single();
    sourceA = src.data!.id;
    // Version + alerte créées côté serveur (clé service), comme le ferait le pipeline.
    const v = await admin.from("document_versions").insert({ source_id: sourceA, organization_id: orgA, content: "x", content_hash: "h" }).select("id").single();
    const al = await admin
      .from("alerts")
      .insert({ organization_id: orgA, source_id: sourceA, new_version_id: v.data!.id, change_type: "modified", title: "Alerte Alpha" })
      .select("id")
      .single();
    alertA = al.data!.id;
  });

  afterAll(async () => {
    if (!admin) return;
    await admin.from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await Promise.all([a, b].filter(Boolean).map((u) => admin.auth.admin.deleteUser(u.id)));
  });

  it("chaque utilisateur ne voit que sa propre organisation", async () => {
    const { data } = await b.client.from("organizations").select("id");
    expect(data?.map((o) => o.id)).toEqual([orgB]);
  });

  it("les sources, versions et alertes d'une autre organisation sont invisibles", async () => {
    for (const table of ["sources", "document_versions", "alerts", "check_runs"]) {
      const { data, error } = await b.client.from(table).select("id");
      expect(error).toBeNull();
      expect(data).toEqual([]);
    }
    const { data: own } = await a.client.from("alerts").select("id");
    expect(own?.map((x) => x.id)).toEqual([alertA]);
  });

  it("impossible de modifier ou supprimer les données d'une autre organisation", async () => {
    await b.client.from("alerts").update({ status: "traite" }).eq("id", alertA);
    await b.client.from("sources").delete().eq("id", sourceA);
    const { data: alert } = await admin.from("alerts").select("status").eq("id", alertA).single();
    const { data: src } = await admin.from("sources").select("id").eq("id", sourceA).maybeSingle();
    expect(alert?.status).toBe("nouveau");
    expect(src?.id).toBe(sourceA);
  });

  it("impossible de créer une source dans une autre organisation", async () => {
    const { error } = await b.client.from("sources").insert({ organization_id: orgA, name: "Intrus", connector: "demo", category: "Autre" });
    expect(error).not.toBeNull();
  });

  it("un utilisateur ne peut ni changer son rôle ni d'organisation", async () => {
    await b.client.from("profiles").update({ organization_id: orgA }).eq("id", b.id);
    await b.client.from("profiles").update({ role: "member" }).eq("id", b.id);
    const { data } = await admin.from("profiles").select("organization_id, role").eq("id", b.id).single();
    expect(data).toEqual({ organization_id: orgB, role: "admin" });
  });

  it("un client ne peut pas écrire de versions ni d'alertes", async () => {
    const { error } = await a.client.from("document_versions").insert({ source_id: sourceA, organization_id: orgA, content: "y", content_hash: "y" });
    expect(error).not.toBeNull();
  });

  it("les fournisseurs suivis et leurs événements sont cloisonnés", async () => {
    const sup = await a.client.from("suppliers").insert({ organization_id: orgA, siren: "433709953", name: "Fournisseur Alpha" }).select("id").single();
    expect(sup.error).toBeNull();
    await admin.from("supplier_events").insert({
      organization_id: orgA, supplier_id: sup.data!.id, source: "bodacc", source_ref: "T1", kind: "collective", severity: "critique", title: "Test",
    });
    const { data: seenSuppliers } = await b.client.from("suppliers").select("id");
    const { data: seenEvents } = await b.client.from("supplier_events").select("id");
    expect(seenSuppliers).toEqual([]);
    expect(seenEvents).toEqual([]);
    // Un client ne peut ni fabriquer un événement ni modifier l'état calculé d'un fournisseur.
    const forged = await a.client.from("supplier_events").insert({ organization_id: orgA, supplier_id: sup.data!.id, source: "bodacc", source_ref: "F", kind: "x", title: "Faux" });
    expect(forged.error).not.toBeNull();
    await a.client.from("suppliers").update({ vigilance: "aucun" }).eq("id", sup.data!.id);
    const blocked = await a.client.from("suppliers").update({ snapshot: { faux: true } }).eq("id", sup.data!.id);
    expect(blocked.error).not.toBeNull();
  });

  it("le journal d'audit et les compteurs anti-abus sont protégés", async () => {
    // Un client ne peut ni écrire dans le journal d'audit, ni effacer ses traces, ni toucher aux compteurs.
    const forged = await a.client.from("audit_log").insert({ organization_id: orgA, action: "faux" });
    expect(forged.error).not.toBeNull();
    await admin.from("audit_log").insert({ organization_id: orgA, action: "test.audit" });
    await a.client.from("audit_log").delete().eq("organization_id", orgA);
    const { count } = await admin.from("audit_log").select("id", { count: "exact", head: true }).eq("organization_id", orgA);
    expect(count).toBe(1);
    // L'administrateur de B ne voit pas le journal de A.
    const { data: seen } = await b.client.from("audit_log").select("id");
    expect(seen).toEqual([]);
    // La fonction de limitation n'est appelable que par le serveur.
    const rpc = await a.client.rpc("hit_rate_limit", { p_key: "x", p_max: 1000, p_window_seconds: 60 });
    expect(rpc.error).not.toBeNull();
    const { data: rl } = await a.client.from("rate_limits").select("key");
    expect(rl ?? []).toEqual([]);
  });

  it("la limitation de débit bloque au-delà du seuil", async () => {
    const key = `test:${randomUUID()}`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await admin.rpc("hit_rate_limit", { p_key: key, p_max: 3, p_window_seconds: 60 })).data);
    expect(results).toEqual([true, true, true, false]);
    await admin.from("rate_limits").delete().eq("key", key);
  });

  it("la cartographie et les fiches d'impact sont cloisonnées", async () => {
    const n = await a.client.from("dependency_nodes").insert({ organization_id: orgA, type: "famille", name: "Emballages Alpha", name_key: "emballages alpha" }).select("id").single();
    expect(n.error).toBeNull();
    const { data: seen } = await b.client.from("dependency_nodes").select("id");
    expect(seen).toEqual([]);
    // B ne peut pas relier ses éléments à ceux de A.
    const nb = await b.client.from("dependency_nodes").insert({ organization_id: orgB, type: "site", name: "Site Bêta", name_key: "site beta" }).select("id").single();
    const cross = await b.client.from("dependency_links").insert({ organization_id: orgB, from_node: nb.data!.id, to_node: n.data!.id, relation: "lié à" });
    expect(cross.error).not.toBeNull();
    // Une fiche d'impact ne peut être créée que par le serveur ; ses actions restent dans l'organisation.
    const forged = await a.client.from("impact_assessments").insert({ organization_id: orgA, alert_id: alertA });
    expect(forged.error).not.toBeNull();
    const assessment = await admin.from("impact_assessments").insert({ organization_id: orgA, alert_id: alertA }).select("id").single();
    expect(assessment.error).toBeNull();
    const own = await a.client.from("action_plans").insert({ organization_id: orgA, alert_id: alertA, title: "Vérifier", created_by: a.id, source: "alerte" });
    expect(own.error).toBeNull();
    // B ne peut pas rattacher une action à l'alerte de A.
    const intrusion = await b.client.from("action_plans").insert({ organization_id: orgB, alert_id: alertA, title: "Intrusion", created_by: b.id });
    expect(intrusion.error).not.toBeNull();
    // Le responsable d'une action doit appartenir à l'organisation.
    const foreignOwner = await a.client.from("action_plans").insert({ organization_id: orgA, alert_id: alertA, title: "X", created_by: a.id, owner_id: b.id });
    expect(foreignOwner.error).not.toBeNull();
  });

  it("organisation enrichie, sites industriels cloisonnés, demandes de démo inaccessibles aux clients", async () => {
    const { data: org } = await a.client.from("organizations").select("industry, country, employee_count").single();
    expect(org).toEqual({ industry: "Automobile", country: "FR", employee_count: "50-249" });
    const { data: me } = await a.client.from("profiles").select("job_function").eq("id", a.id).single();
    expect(me?.job_function).toBe("Achats");
    const { data: members } = await a.client.from("organization_members").select("user_id, role");
    expect(members).toEqual([{ user_id: a.id, role: "admin" }]);

    const site = await a.client.from("industrial_sites").insert({ organization_id: orgA, name: "Usine Alpha", city: "Lyon" }).select("id").single();
    expect(site.error).toBeNull();
    const { data: seen } = await b.client.from("industrial_sites").select("id");
    expect(seen).toEqual([]);

    await admin.from("demo_requests").insert({ full_name: "Test Démo", email: "demo@exemple.test", company: "Exemple", consent: true });
    const read = await a.client.from("demo_requests").select("id");
    expect(read.data ?? []).toEqual([]);
    const write = await a.client.from("demo_requests").insert({ full_name: "Intrus", email: "x@x.test", company: "X", consent: true });
    expect(write.error).not.toBeNull();
    await admin.from("demo_requests").delete().eq("email", "demo@exemple.test");
  });

  it("données internes cloisonnées ; historique des imports non modifiable par un client", async () => {
    const sup = await a.client.from("suppliers").insert({ organization_id: orgA, name: "Fournisseur Interne Alpha", external_reference: "FA-1" }).select("id, name_key, monitored").single();
    expect(sup.error).toBeNull();
    expect(sup.data).toMatchObject({ name_key: "fournisseur interne alpha", monitored: false });
    const prod = await a.client.from("products").insert({ organization_id: orgA, reference: "ART-1", name: "Article Alpha", primary_supplier_id: sup.data!.id }).select("id").single();
    expect(prod.error).toBeNull();
    const st = await a.client.from("stock_records").insert({ organization_id: orgA, product_id: prod.data!.id, available_quantity: 10 });
    expect(st.error).toBeNull();
    const pu = await a.client.from("purchases").insert({ organization_id: orgA, supplier_id: sup.data!.id, amount: 100, purchase_date: "2026-10-01" });
    expect(pu.error).toBeNull();
    for (const t of ["products", "stock_records", "purchases", "supplier_products"]) {
      const { data } = await b.client.from(t).select("id");
      expect(data).toEqual([]);
    }
    // Un client ne peut ni activer lui-même la surveillance (limites de formule) ni écrire l'historique d'import.
    const mon = await a.client.from("suppliers").update({ monitored: true }).eq("id", sup.data!.id);
    expect(mon.error).not.toBeNull();
    const imp = await a.client.from("imports").insert({ organization_id: orgA, file_name: "x.csv", data_type: "fournisseurs" });
    expect(imp.error).not.toBeNull();
    // La surveillance exige un SIREN.
    const noSiren = await admin.from("suppliers").update({ monitored: true }).eq("id", sup.data!.id);
    expect(noSiren.error).not.toBeNull();
  });

  it("événements externes : lisibles par tous, jamais modifiables par un client", async () => {
    const { data: sources } = await a.client.from("external_sources").select("id");
    expect(sources?.map((s) => s.id).sort()).toEqual(["bofip", "eurlex", "federal_register", "kali", "legifrance"]);
    const forged = await a.client.from("external_events").insert({
      source_id: "eurlex", external_reference: "FAUX", title: "Événement inventé", category: "regulatory", source_url: "https://x", content_hash: "h", severity: 99, confidence: 99,
    });
    expect(forged.error).not.toBeNull();
    const tamper = await a.client.from("external_sources").update({ active: false }).eq("id", "eurlex");
    const { data: still } = await admin.from("external_sources").select("active").eq("id", "eurlex").single();
    expect(tamper.error !== null || still?.active === true).toBe(true);
    expect(still?.active).toBe(true);
  });

  it("analyses : scores écrits par le serveur seulement, validation humaine encadrée, cloisonnement", async () => {
    const ev = await admin.from("external_events").insert({
      source_id: "eurlex", external_reference: `TEST-${randomUUID()}`, title: "Événement de test", category: "regulatory", source_url: "https://x", content_hash: "h", severity: 40, confidence: 90,
    }).select("id").single();
    const forged = await a.client.from("impact_analyses").insert({ organization_id: orgA, event_id: ev.data!.id, score: 99 });
    expect(forged.error).not.toBeNull();
    const an = await admin.from("impact_analyses").insert({ organization_id: orgA, event_id: ev.data!.id, score: 40, level: "modere", status: "automatique" }).select("id").single();
    // Un client ne peut pas modifier un score…
    await a.client.from("impact_analyses").update({ score: 1 }).eq("id", an.data!.id);
    expect((await admin.from("impact_analyses").select("score").eq("id", an.data!.id).single()).data?.score).toBe(40);
    // … mais peut confirmer l'analyse de son organisation.
    const ok = await a.client.from("impact_analyses").update({ status: "confirmee" }).eq("id", an.data!.id);
    expect(ok.error).toBeNull();
    expect((await b.client.from("impact_analyses").select("id")).data).toEqual([]);
    // Une analyse insuffisante ne peut pas être validée.
    await admin.from("impact_analyses").update({ status: "insuffisante" }).eq("id", an.data!.id);
    const bad = await a.client.from("impact_analyses").update({ status: "confirmee" }).eq("id", an.data!.id);
    expect(bad.error).not.toBeNull();
    await admin.from("external_events").delete().eq("id", ev.data!.id);
  });

  it("centre d'actions : historique automatique, notification d'attribution, liens et responsables contrôlés", async () => {
    // Un second membre de l'organisation A, à qui l'on attribue l'action.
    const m = await userClient(admin, "resp");
    await admin.from("profiles").insert({ id: m.id, organization_id: orgA, email: m.email, role: "member" });
    const act = await a.client.from("action_plans").insert({ organization_id: orgA, title: "Vérifier les déclarations REACH", created_by: a.id, owner_id: m.id, due_date: "2026-01-15" }).select("id").single();
    expect(act.error).toBeNull();

    // Notification d'attribution pour le responsable, invisible des autres.
    const { data: mine } = await m.client.from("notifications").select("type, link");
    expect(mine).toEqual([expect.objectContaining({ type: "action_assigned", link: `/actions/${act.data!.id}` })]);
    expect((await a.client.from("notifications").select("id")).data).toEqual([]);

    // Changement de statut par le responsable → historique horodaté avec son identité.
    const up = await m.client.from("action_plans").update({ status: "en_cours" }).eq("id", act.data!.id);
    expect(up.error).toBeNull();
    const { data: hist } = await a.client.from("action_history").select("field, old_value, new_value, user_id").eq("action_id", act.data!.id).order("created_at");
    expect(hist).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: "creation" }),
      expect.objectContaining({ field: "status", old_value: "a_traiter", new_value: "en_cours", user_id: m.id }),
    ]));
    // L'historique n'est pas falsifiable.
    expect((await a.client.from("action_history").insert({ organization_id: orgA, action_id: act.data!.id, field: "status", new_value: "termine" })).error).not.toBeNull();

    // Terminer l'action renseigne la date de clôture.
    await m.client.from("action_plans").update({ status: "termine" }).eq("id", act.data!.id);
    expect((await admin.from("action_plans").select("completed_at").eq("id", act.data!.id).single()).data?.completed_at).not.toBeNull();

    // Les liens sont figés à la création et doivent appartenir à l'organisation.
    expect((await a.client.from("action_plans").update({ supplier_id: randomUUID() }).eq("id", act.data!.id)).error).not.toBeNull();
    const foreignSupplier = await b.client.from("suppliers").insert({ organization_id: orgB, name: "Fournisseur Bêta" }).select("id").single();
    expect((await a.client.from("action_plans").insert({ organization_id: orgA, title: "Lien croisé", created_by: a.id, supplier_id: foreignSupplier.data!.id })).error).not.toBeNull();
    expect((await a.client.from("action_plans").insert({ organization_id: orgA, title: "Responsable externe", created_by: a.id, owner_id: b.id })).error).not.toBeNull();

    // Cloisonnement et suppression : B ne voit rien ; un membre non auteur ne peut pas supprimer.
    expect((await b.client.from("action_plans").select("id")).data).toEqual([]);
    const del = await m.client.from("action_plans").delete({ count: "exact" }).eq("id", act.data!.id);
    expect(del.count ?? 0).toBe(0);
    await admin.auth.admin.deleteUser(m.id);
  });

  it("assistant : conversations personnelles, réponses écrites par le serveur seulement", async () => {
    // Un client ne peut ni ouvrir une conversation ni fabriquer une réponse « vérifiée ».
    expect((await a.client.from("assistant_conversations").insert({ organization_id: orgA, user_id: a.id, title: "x" })).error).not.toBeNull();
    const conv = await admin.from("assistant_conversations").insert({ organization_id: orgA, user_id: a.id, title: "Question A" }).select("id").single();
    await admin.from("assistant_messages").insert({ conversation_id: conv.data!.id, organization_id: orgA, role: "assistant", content: "Réponse" });
    expect((await a.client.from("assistant_messages").insert({ conversation_id: conv.data!.id, organization_id: orgA, role: "assistant", content: "faux" })).error).not.toBeNull();
    const upd = await a.client.from("assistant_messages").update({ content: "modifié" }, { count: "exact" }).eq("conversation_id", conv.data!.id);
    expect(upd.count ?? 0).toBe(0);
    expect((await a.client.from("assistant_messages").select("content")).data).toEqual([{ content: "Réponse" }]);

    // Ni l'autre organisation, ni un collègue de la même organisation ne lisent la conversation.
    expect((await b.client.from("assistant_conversations").select("id")).data).toEqual([]);
    expect((await b.client.from("assistant_messages").select("id")).data).toEqual([]);
    const m = await userClient(admin, "collegue");
    await admin.from("profiles").insert({ id: m.id, organization_id: orgA, email: m.email, role: "member" });
    expect((await m.client.from("assistant_conversations").select("id")).data).toEqual([]);
    expect((await m.client.from("assistant_conversations").delete({ count: "exact" }).eq("id", conv.data!.id)).count ?? 0).toBe(0);

    // L'auteur peut supprimer sa conversation (messages supprimés avec).
    expect((await a.client.from("assistant_conversations").delete({ count: "exact" }).eq("id", conv.data!.id)).count).toBe(1);
    expect((await admin.from("assistant_messages").select("id").eq("conversation_id", conv.data!.id)).data).toEqual([]);
    await admin.auth.admin.deleteUser(m.id);
  });

  it("contrôle de sécurité en base : RLS partout, aucune écriture anonyme, fonctions sensibles réservées au serveur", async () => {
    const { data, error } = await admin.rpc("security_report");
    expect(error).toBeNull();
    expect(data).toEqual({ tables_sans_rls: [], ecriture_anonyme: [], fonctions_definer_executables_par_anon: [] });
    // Purge et rapport : inaccessibles aux clients.
    expect((await a.client.rpc("purge_expired_data")).error).not.toBeNull();
    expect((await a.client.rpc("security_report")).error).not.toBeNull();
    // Un client ne peut pas marquer (ni démarquer) son organisation comme démonstration.
    await a.client.from("organizations").update({ is_demo: true }).eq("id", orgA);
    expect((await admin.from("organizations").select("is_demo").eq("id", orgA).single()).data?.is_demo).toBe(false);
  });

  it("essai gratuit : 14 jours à la création, statut non modifiable par un client, expiration et rappels", async () => {
    const { data: org } = await admin.from("organizations").select("subscription_status, trial_ends_at").eq("id", orgB).single();
    expect(org?.subscription_status).toBe("essai");
    const days = (new Date(org!.trial_ends_at!).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(13.9);
    expect(days).toBeLessThanOrEqual(14);

    // Un client ne peut ni prolonger son essai ni s'activer lui-même, ni écrire une demande en base.
    await b.client.from("organizations").update({ subscription_status: "actif", trial_ends_at: "2099-01-01T00:00:00Z" }).eq("id", orgB);
    expect((await admin.from("organizations").select("subscription_status").eq("id", orgB).single()).data?.subscription_status).toBe("essai");
    expect((await b.client.from("subscription_requests").insert({ organization_id: orgB, plan_code: "equipe" })).error).not.toBeNull();
    expect((await b.client.rpc("expire_trials")).error).not.toBeNull();

    // Rappel J-7 : une notification et un e-mail par administrateur, une seule fois.
    const { runTrialMaintenance } = await import("@/lib/trial");
    const sent: string[] = [];
    const mailer = async (e: { to: string }) => { sent.push(e.to); return "console" as const; };
    await admin.from("organizations").update({ trial_ends_at: new Date(Date.now() + 6.5 * 86_400_000).toISOString() }).eq("id", orgB);
    const r1 = await runTrialMaintenance(admin, mailer, "http://localhost");
    expect(sent).toContain(b.email);
    expect((await b.client.from("notifications").select("type, link")).data).toEqual([{ type: "trial_reminder", link: "/abonnement" }]);
    const before = sent.length;
    await runTrialMaintenance(admin, mailer, "http://localhost");
    expect(sent.length).toBe(before);
    expect(r1.notified).toBeGreaterThanOrEqual(1);

    // Échéance dépassée : la maintenance expire l'essai ; les tâches ignorent ensuite l'organisation.
    await admin.from("organizations").update({ trial_ends_at: new Date(Date.now() - 60_000).toISOString() }).eq("id", orgB);
    const r2 = await runTrialMaintenance(admin, mailer, "http://localhost");
    expect(r2.expired).toBeGreaterThanOrEqual(1);
    expect((await admin.from("organizations").select("subscription_status").eq("id", orgB).single()).data?.subscription_status).toBe("expire");
    const { data: active } = await admin.from("organizations").select("id").neq("subscription_status", "expire").eq("id", orgB);
    expect(active).toEqual([]);
  });

  it("essai non poursuivi : suppression définitive après 90 jours, suspendue par une demande d'abonnement", async () => {
    const { purgeExpiredTrials } = await import("@/lib/organization-purge");
    const mk = async (label: string) => {
      const u = await userClient(admin, label);
      const org = (await u.client.rpc("create_organization", { p_name: `Essai ${label}`, p_industry: "", p_functions: [] })).data as string;
      await admin.from("organizations").update({ subscription_status: "expire", trial_ends_at: new Date(Date.now() - 91 * 86_400_000).toISOString() }).eq("id", org);
      return { u, org };
    };
    const gone = await mk("purge");
    const kept = await mk("garde");
    await admin.from("subscription_requests").insert({ organization_id: kept.org, plan_code: "equipe" });

    expect(await purgeExpiredTrials(admin)).toBeGreaterThanOrEqual(1);
    expect((await admin.from("organizations").select("id").eq("id", gone.org)).data).toEqual([]);
    expect((await admin.auth.admin.getUserById(gone.u.id)).data.user).toBeNull();
    expect((await admin.from("audit_log").select("action").eq("target_id", gone.org)).data).toEqual([{ action: "organization.purge_after_trial" }]);
    // Demande d'abonnement en cours : rien n'est supprimé.
    expect((await admin.from("organizations").select("id").eq("id", kept.org)).data).toHaveLength(1);

    await admin.from("organizations").delete().eq("id", kept.org);
    await admin.auth.admin.deleteUser(kept.u.id);
  });

  it("fiche entreprise et alertes achats : tri par l'organisation seule, explications écrites par le serveur", async () => {
    const company = (await admin.from("watched_companies").insert({ organization_id: orgA, siren: "123456789", name: "Client Alpha", role: "client" }).select("id").single()).data!.id;
    const signal = (await admin.from("company_signals").insert({ organization_id: orgA, company_id: company, source: "presse", source_ref: "x", kind: "presse", severity: "info", title: "T" }).select("id").single()).data!.id;
    // Tri : possible dans son organisation, sans effet ailleurs, et limité à cette colonne.
    expect((await a.client.from("company_signals").update({ user_status: "ecarte" }).eq("id", signal).select("id")).data).toHaveLength(1);
    expect((await b.client.from("company_signals").update({ user_status: "confirme" }).eq("id", signal).select("id")).data ?? []).toHaveLength(0);
    expect((await a.client.from("company_signals").update({ severity: "critique" }).eq("id", signal)).error).not.toBeNull();
    expect((await admin.from("company_signals").select("user_status").eq("id", signal).single()).data!.user_status).toBe("ecarte");
    // Noms recherchés : réservés à l'organisation ; l'état calculé par le serveur reste protégé.
    expect((await a.client.from("watched_companies").update({ aliases: ["Marque"] }).eq("id", company).select("id")).data).toHaveLength(1);
    expect((await b.client.from("watched_companies").update({ aliases: ["Pirate"] }).eq("id", company).select("id")).data ?? []).toHaveLength(0);
    expect((await a.client.from("watched_companies").update({ last_error: "x" }).eq("id", company)).error).not.toBeNull();
    // Explications IA : lisibles par l'organisation seule, jamais écrites par un client.
    const brief = { organization_id: orgA, alert_key: "k", input_hash: "h", brief: {}, model: "m" };
    expect((await admin.from("supply_alert_briefs").insert(brief)).error).toBeNull();
    expect((await a.client.from("supply_alert_briefs").select("alert_key")).data).toHaveLength(1);
    expect((await b.client.from("supply_alert_briefs").select("alert_key")).data).toHaveLength(0);
    expect((await a.client.from("supply_alert_briefs").insert({ ...brief, alert_key: "k2" })).error).not.toBeNull();
    await admin.from("watched_companies").delete().eq("id", company);
    await admin.from("supply_alert_briefs").delete().eq("organization_id", orgA);
  });

  it("un membre (non administrateur) ne peut pas gérer les sources", async () => {
    const m = await userClient(admin, "membre");
    await admin.from("profiles").insert({ id: m.id, organization_id: orgA, email: m.email, role: "member" });
    const { data: visible } = await m.client.from("sources").select("id");
    expect(visible?.map((s) => s.id)).toEqual([sourceA]);
    const { error } = await m.client.from("sources").insert({ organization_id: orgA, name: "Ajout membre", connector: "demo", category: "Autre" });
    expect(error).not.toBeNull();
    await admin.auth.admin.deleteUser(m.id);
  });
});
