import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultMailer, type Email, type Mailer } from "@/lib/email";
import { loadSupplyAlerts, orgsWithStock } from "@/lib/supply-alerts/load";
import { textsWithChanges } from "@/lib/radar/changes-fetch";

/**
 * Alertes immédiates : un événement d'importance critique n'attend pas le résumé du lundi. Après chaque collecte, les
 * événements critiques des dernières 26 heures (fournisseur, concurrent ou client, texte officiel qui vous concerne
 * directement) partent en un seul e-mail par utilisateur, terminé par une synthèse rédigée, quels que soient le secteur et
 * l'entreprise. Pour un même fournisseur, une même entreprise ou un même article, un thème n'est signalé qu'une fois par
 * semaine ; chaque texte officiel reste signalé à part. Une notification par clé sert de déduplication : relancer la tâche ne
 * renvoie rien. Désactivable dans les paramètres.
 */
export type UrgentKind = "fournisseur" | "entreprise" | "reglementation" | "achats";
export type UrgentItem = { orgId: string; ref: string; kind: UrgentKind; title: string; detail: string | null; link: string; subject?: string | null };

const KIND_LABEL: Record<UrgentKind, string> = { fournisseur: "Fournisseur", entreprise: "Concurrent ou client", reglementation: "Texte officiel", achats: "Achats" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** Au plus 10 événements par e-mail ; le reste est dans l'application. */
export const MAX_PER_EMAIL = 10;

/** Semaine ISO (« 2026-W45 ») : du lundi au dimanche, y compris autour du nouvel an. */
export function weekKey(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const week = Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/**
 * Clé d'alerte d'un événement : une par sujet (fournisseur, entreprise), par thème et par semaine. La semaine est celle de la
 * détection de l'événement, pas celle de l'envoi : un événement relevé le dimanche soir et revu le lundi garde la même clé
 * et n'est pas envoyé deux fois.
 */
export const weeklyRef = (prefix: string, subject: string, theme: string | null, detectedAt: string) => `${prefix}:${subject}:${theme ?? "autre"}:${weekKey(new Date(detectedAt))}`;

/** Un seul élément par clé et par organisation dans un même passage : le premier de la liste. */
export function oncePerRef(items: UrgentItem[]): UrgentItem[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    const k = `${i.orgId}|${i.ref}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const names = (list: string[]) => {
  const unique = [...new Set(list)];
  const shown = unique.slice(0, 3).join(", ");
  return unique.length > 3 ? `${shown} et ${unique.length - 3} autre${unique.length > 4 ? "s" : ""}` : shown;
};
const plural = (n: number) => (n > 1 ? "s" : "");
const SYNTHESIS: Array<{ kind: UrgentKind; line: (n: number, who: string) => string }> = [
  { kind: "achats", line: (n, who) => `Achats : ${n} article${plural(n)} à sécuriser${who ? ` (${who})` : ""}. Vérifiez vos commandes en cours et le délai réel de vos fournisseurs avant de décider.` },
  { kind: "reglementation", line: (n) => `Réglementation : ${n} texte${plural(n)} vous concerne${n > 1 ? "nt" : ""} directement. Vérifiez ce qui s'applique à votre activité et la date d'effet.` },
  { kind: "fournisseur", line: (n, who) => `Fournisseurs : ${n} sujet${plural(n)} critique${plural(n)}${who ? ` (${who})` : ""}. Vérifiez l'information à la source et vos prochaines livraisons.` },
  { kind: "entreprise", line: (n, who) => `Concurrents et clients : ${n} sujet${plural(n)} critique${plural(n)}${who ? ` (${who})` : ""}. Vérifiez l'information à la source, puis ce qu'elle change pour vos ventes ou vos encours.` },
];

/** Synthèse rédigée en fin d'e-mail (fonction pure, testée), sur toutes les alertes, y compris celles au-delà des 10 affichées. */
export function alertSynthesis(items: UrgentItem[]): string[] {
  return SYNTHESIS.flatMap(({ kind, line }) => {
    const mine = items.filter((i) => i.kind === kind);
    return mine.length ? [line(mine.length, names(mine.map((i) => i.subject ?? i.detail ?? "").filter(Boolean)))] : [];
  });
}

/** E-mail d'alerte immédiate (fonction pure, testée) : texte brut et HTML sobre, sans image ni traceur. */
export function immediateEmail(p: { to: string; org: string; items: UrgentItem[]; appUrl: string }): Email {
  const shown = p.items.slice(0, MAX_PER_EMAIL);
  const more = p.items.length - shown.length;
  const synthesis = alertSynthesis(p.items);
  const notice = "Événements d'importance critique détectés depuis la dernière collecte. Un même thème n'est signalé qu'une fois par semaine pour un même sujet ; le reste est dans l'application. Information à vérifier à la source.";
  const subject = shown.length === 1
    ? `[ShiftScope] Alerte : ${shown[0].title}`.slice(0, 160)
    : `[ShiftScope] ${p.items.length} alertes importantes à regarder aujourd'hui`;
  const text = [
    `Alerte immédiate — ${p.org}`,
    "",
    ...shown.flatMap((i, n) => [`${n + 1}. [${KIND_LABEL[i.kind]}] ${i.title}`, i.detail ? `   ${i.detail}` : "", `   ${p.appUrl}${i.link}`].filter(Boolean)),
    ...(more > 0 ? ["", `Et ${more} autre${more > 1 ? "s" : ""} : ${p.appUrl}/notifications`] : []),
    "",
    "Synthèse",
    ...synthesis,
    "",
    notice,
    `Ne plus recevoir ces alertes : ${p.appUrl}/parametres`,
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;color:#18181b;font-size:14px;line-height:1.5">
<p style="color:#52525b">Alerte immédiate — ${esc(p.org)}</p>
<ol style="padding-left:18px">${shown.map((i) => `<li style="margin-bottom:12px"><span style="color:#b42318;font-size:12px;font-weight:bold">${esc(KIND_LABEL[i.kind])}</span><br><a href="${esc(p.appUrl + i.link)}" style="color:#0a1633;font-weight:bold">${esc(i.title)}</a>${i.detail ? `<br><span style="color:#52525b">${esc(i.detail)}</span>` : ""}</li>`).join("")}</ol>
${more > 0 ? `<p><a href="${esc(p.appUrl)}/notifications">Et ${more} autre${more > 1 ? "s" : ""}</a></p>` : ""}
<div style="background:#f4f4f5;border-radius:8px;padding:12px;margin:16px 0"><p style="margin:0 0 6px;font-weight:bold">Synthèse</p>${synthesis.map((s) => `<p style="margin:0 0 6px">${esc(s)}</p>`).join("")}</div>
<p style="font-size:12px;color:#71717a">${esc(notice)} <a href="${esc(p.appUrl)}/parametres" style="color:#71717a">Ne plus recevoir ces alertes</a>.</p></div>`;
  return { to: p.to, subject, text, html };
}

/**
 * Alertes achats critiques : stock insuffisant pour couvrir le délai et signal fiable (jamais la presse seule). Une fois
 * par semaine et par thème pour un même article : si le risque dure, il est rappelé la semaine suivante. Une erreur n'empêche pas les autres alertes.
 */
async function urgentSupply(db: SupabaseClient, now: Date): Promise<UrgentItem[]> {
  const out: UrgentItem[] = [];
  try {
    for (const orgId of await orgsWithStock(db)) {
      const { alerts } = await loadSupplyAlerts(db, orgId);
      for (const a of alerts.filter((x) => x.level === "critique")) out.push({ orgId, ref: `achat:${a.productId ?? a.market?.materialId}:${a.type}:${weekKey(now)}`, kind: "achats", title: a.title, detail: a.action, link: "/alertes-achats", subject: a.subject });
    }
  } catch (e) {
    console.error("[alerte immédiate] alertes achats :", (e as Error).message);
  }
  return out;
}

/** Événements critiques récents, tous clients confondus. */
async function urgentItems(db: SupabaseClient, since: string, now: Date): Promise<UrgentItem[]> {
  // Événements récents seulement : un fournisseur ajouté ou un espace créé déclenche une recherche sur 30 à 90 jours,
  // qui ne doit pas produire une rafale d'alertes sur des faits anciens.
  const recent = new Date(now.getTime() - 3 * 86_400_000).toISOString();
  const today = now.toISOString().slice(0, 10);
  const in7 = new Date(now.getTime() + 7 * 86_400_000).toISOString().slice(0, 10);
  const [news, signals, analyses, deadlines] = await Promise.all([
    db.from("supplier_news").select("id, organization_id, supplier_id, event_domain, created_at, suppliers(name), news_articles!inner(title, published_at)")
      .eq("importance_level", "critique").eq("match_status", "confirme").neq("user_status", "ecarte").gte("created_at", since).gte("news_articles.published_at", recent).limit(500),
    db.from("company_signals").select("id, organization_id, company_id, kind, event_domain, created_at, title, watched_companies(name)").eq("severity", "critique").neq("user_status", "ecarte").gte("created_at", since).gte("event_date", recent.slice(0, 10)).limit(500),
    db.from("impact_analyses").select("id, organization_id, event_id, external_events!inner(title, published_at)")
      .eq("level", "critique").in("match_level", ["exacte", "forte"]).neq("status", "ecartee").gte("created_at", since).gte("external_events.published_at", recent).limit(500),
    db.from("impact_analyses").select("id, organization_id, event_id, external_events!inner(title, effective_at)")
      .in("level", ["critique", "eleve"]).in("match_level", ["exacte", "forte"]).neq("status", "ecartee").gte("external_events.effective_at", today).lte("external_events.effective_at", in7).limit(500),
  ]);
  for (const r of [news, signals, analyses, deadlines]) if (r.error) throw new Error(r.error.message);
  const compared = await textsWithChanges(db, [...new Set([...(analyses.data ?? []), ...(deadlines.data ?? [])].map((a) => a.event_id as string))]);
  const changeNote = (eventId: string) => (compared.has(eventId) ? "Avant / après disponible : les articles modifiés sont comparés mot à mot." : null);
  return [
    ...(news.data ?? []).map((n) => {
      const s = n.suppliers as unknown as { name: string } | null;
      const a = n.news_articles as unknown as { title: string } | null;
      return { orgId: n.organization_id, ref: weeklyRef("news", n.supplier_id, n.event_domain, n.created_at), kind: "fournisseur" as const, title: a?.title ?? "Actualité", detail: s?.name ?? null, link: `/fournisseurs/veille/${n.supplier_id}` };
    }),
    ...(signals.data ?? []).map((g) => {
      const c = g.watched_companies as unknown as { name: string } | null;
      return { orgId: g.organization_id, ref: weeklyRef("signal", g.company_id, g.event_domain ?? g.kind, g.created_at), kind: "entreprise" as const, title: g.title, detail: c?.name ?? null, link: `/concurrents/${g.company_id}` };
    }),
    // Rappel du calendrier : entrée en vigueur dans les 7 jours d'un texte important qui concerne directement l'entreprise.
    ...(deadlines.data ?? []).map((a) => {
      const e = a.external_events as unknown as { title: string; effective_at: string };
      return { orgId: a.organization_id, ref: `echeance:${a.id}`, kind: "reglementation" as const, title: `Entrée en vigueur le ${e.effective_at.slice(8, 10)}/${e.effective_at.slice(5, 7)} : ${e.title}`, detail: changeNote(a.event_id), link: `/radar/${a.event_id}` };
    }),
    ...(analyses.data ?? []).map((a) => {
      const e = a.external_events as unknown as { title: string } | null;
      return { orgId: a.organization_id, ref: `analyse:${a.id}`, kind: "reglementation" as const, title: e?.title ?? "Texte officiel", detail: changeNote(a.event_id), link: `/radar/${a.event_id}` };
    }),
  ];
}

export async function runImmediateAlerts(db: SupabaseClient, mailer: Mailer = defaultMailer, appUrl = process.env.APP_URL ?? "http://localhost:3000", now = new Date()) {
  const since = new Date(now.getTime() - 26 * 3_600_000).toISOString();
  const items = oncePerRef([...(await urgentSupply(db, now)), ...(await urgentItems(db, since, now))]);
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
