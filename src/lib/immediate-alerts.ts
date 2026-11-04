import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultMailer, type Email, type Mailer } from "@/lib/email";

/**
 * Alertes immédiates : un événement d'importance critique n'attend pas le résumé du lundi. Après chaque collecte, les
 * événements critiques des dernières 26 heures (fournisseur, concurrent ou client, texte officiel qui vous concerne
 * directement) partent en un seul e-mail par utilisateur. Une notification par événement sert de déduplication :
 * relancer la tâche ne renvoie jamais le même événement. Désactivable dans les paramètres.
 */
export type UrgentKind = "fournisseur" | "entreprise" | "reglementation";
export type UrgentItem = { orgId: string; ref: string; kind: UrgentKind; title: string; detail: string | null; link: string };

const KIND_LABEL: Record<UrgentKind, string> = { fournisseur: "Fournisseur", entreprise: "Concurrent ou client", reglementation: "Texte officiel" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** Au plus 10 événements par e-mail ; le reste est dans l'application. */
export const MAX_PER_EMAIL = 10;

/** E-mail d'alerte immédiate (fonction pure, testée) : texte brut et HTML sobre, sans image ni traceur. */
export function immediateEmail(p: { to: string; org: string; items: UrgentItem[]; appUrl: string }): Email {
  const shown = p.items.slice(0, MAX_PER_EMAIL);
  const more = p.items.length - shown.length;
  const subject = shown.length === 1
    ? `[ChangeRadar] Alerte : ${shown[0].title}`.slice(0, 160)
    : `[ChangeRadar] ${p.items.length} alertes importantes à regarder aujourd'hui`;
  const text = [
    `Alerte immédiate — ${p.org}`,
    "",
    ...shown.flatMap((i, n) => [`${n + 1}. [${KIND_LABEL[i.kind]}] ${i.title}`, i.detail ? `   ${i.detail}` : "", `   ${p.appUrl}${i.link}`].filter(Boolean)),
    ...(more > 0 ? ["", `Et ${more} autre${more > 1 ? "s" : ""} : ${p.appUrl}/notifications`] : []),
    "",
    "Événements d'importance critique détectés depuis la dernière collecte. Information à vérifier à la source.",
    `Ne plus recevoir ces alertes : ${p.appUrl}/parametres`,
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;color:#18181b;font-size:14px;line-height:1.5">
<p style="color:#52525b">Alerte immédiate — ${esc(p.org)}</p>
<ol style="padding-left:18px">${shown.map((i) => `<li style="margin-bottom:12px"><span style="color:#b42318;font-size:12px;font-weight:bold">${esc(KIND_LABEL[i.kind])}</span><br><a href="${esc(p.appUrl + i.link)}" style="color:#0a1633;font-weight:bold">${esc(i.title)}</a>${i.detail ? `<br><span style="color:#52525b">${esc(i.detail)}</span>` : ""}</li>`).join("")}</ol>
${more > 0 ? `<p><a href="${esc(p.appUrl)}/notifications">Et ${more} autre${more > 1 ? "s" : ""}</a></p>` : ""}
<p style="font-size:12px;color:#71717a">Événements d'importance critique détectés depuis la dernière collecte. Information à vérifier à la source. <a href="${esc(p.appUrl)}/parametres" style="color:#71717a">Ne plus recevoir ces alertes</a>.</p></div>`;
  return { to: p.to, subject, text, html };
}

/** Événements critiques récents, tous clients confondus. */
async function urgentItems(db: SupabaseClient, since: string, now: Date): Promise<UrgentItem[]> {
  // Événements récents seulement : un fournisseur ajouté ou un espace créé déclenche une recherche sur 30 à 90 jours,
  // qui ne doit pas produire une rafale d'alertes sur des faits anciens.
  const recent = new Date(now.getTime() - 3 * 86_400_000).toISOString();
  const today = now.toISOString().slice(0, 10);
  const in7 = new Date(now.getTime() + 7 * 86_400_000).toISOString().slice(0, 10);
  const [news, signals, analyses, deadlines] = await Promise.all([
    db.from("supplier_news").select("id, organization_id, supplier_id, suppliers(name), news_articles!inner(title, published_at)")
      .eq("importance_level", "critique").eq("match_status", "confirme").neq("user_status", "ecarte").gte("created_at", since).gte("news_articles.published_at", recent).limit(500),
    db.from("company_signals").select("id, organization_id, title, watched_companies(name)").eq("severity", "critique").gte("created_at", since).gte("event_date", recent.slice(0, 10)).limit(500),
    db.from("impact_analyses").select("id, organization_id, event_id, external_events!inner(title, published_at)")
      .eq("level", "critique").in("match_level", ["exacte", "forte"]).neq("status", "ecartee").gte("created_at", since).gte("external_events.published_at", recent).limit(500),
    db.from("impact_analyses").select("id, organization_id, event_id, external_events!inner(title, effective_at)")
      .in("level", ["critique", "eleve"]).in("match_level", ["exacte", "forte"]).neq("status", "ecartee").gte("external_events.effective_at", today).lte("external_events.effective_at", in7).limit(500),
  ]);
  for (const r of [news, signals, analyses, deadlines]) if (r.error) throw new Error(r.error.message);
  return [
    ...(news.data ?? []).map((n) => {
      const s = n.suppliers as unknown as { name: string } | null;
      const a = n.news_articles as unknown as { title: string } | null;
      return { orgId: n.organization_id, ref: `news:${n.id}`, kind: "fournisseur" as const, title: a?.title ?? "Actualité", detail: s?.name ?? null, link: `/fournisseurs/veille/${n.supplier_id}` };
    }),
    ...(signals.data ?? []).map((g) => {
      const c = g.watched_companies as unknown as { name: string } | null;
      return { orgId: g.organization_id, ref: `signal:${g.id}`, kind: "entreprise" as const, title: g.title, detail: c?.name ?? null, link: "/concurrents" };
    }),
    // Rappel du calendrier : entrée en vigueur dans les 7 jours d'un texte important qui concerne directement l'entreprise.
    ...(deadlines.data ?? []).map((a) => {
      const e = a.external_events as unknown as { title: string; effective_at: string };
      return { orgId: a.organization_id, ref: `echeance:${a.id}`, kind: "reglementation" as const, title: `Entrée en vigueur le ${e.effective_at.slice(8, 10)}/${e.effective_at.slice(5, 7)} : ${e.title}`, detail: null, link: `/radar/${a.event_id}` };
    }),
    ...(analyses.data ?? []).map((a) => {
      const e = a.external_events as unknown as { title: string } | null;
      return { orgId: a.organization_id, ref: `analyse:${a.id}`, kind: "reglementation" as const, title: e?.title ?? "Texte officiel", detail: null, link: `/radar/${a.event_id}` };
    }),
  ];
}

export async function runImmediateAlerts(db: SupabaseClient, mailer: Mailer = defaultMailer, appUrl = process.env.APP_URL ?? "http://localhost:3000", now = new Date()) {
  const since = new Date(now.getTime() - 26 * 3_600_000).toISOString();
  const items = await urgentItems(db, since, now);
  if (!items.length) return { items: 0, sent: 0 };
  const orgIds = [...new Set(items.map((i) => i.orgId))];
  // Espaces de démonstration exclus : adresses partagées ou fictives.
  const { data: orgs, error } = await db.from("organizations").select("id, name").in("id", orgIds).neq("subscription_status", "expire").eq("is_demo", false);
  if (error) throw new Error(error.message);
  let sent = 0;
  for (const org of orgs ?? []) {
    const mine = items.filter((i) => i.orgId === org.id);
    const { data: users } = await db.from("profiles").select("id, email, notification_preferences").eq("organization_id", org.id);
    const wanted = (users ?? []).filter((u) => u.notification_preferences?.email_alerts !== false && u.notification_preferences?.immediate_alerts !== false);
    if (!wanted.length) continue;
    const { data: created, error: e2 } = await db.from("notifications").upsert(
      wanted.flatMap((u) => mine.map((i) => ({ organization_id: org.id, user_id: u.id, type: "immediate_alert", title: i.title.slice(0, 300), message: i.detail, link: i.link, ref_key: i.ref }))),
      { onConflict: "user_id,type,ref_key", ignoreDuplicates: true },
    ).select("user_id, ref_key");
    if (e2) throw new Error(e2.message);
    for (const u of wanted) {
      const fresh = mine.filter((i) => (created ?? []).some((c) => c.user_id === u.id && c.ref_key === i.ref));
      if (!fresh.length) continue;
      try {
        await mailer(immediateEmail({ to: u.email, org: org.name, items: fresh, appUrl }));
        sent += 1;
      } catch (e) {
        console.error("[alerte immédiate] e-mail impossible :", (e as Error).message);
      }
    }
  }
  return { items: items.length, sent };
}
