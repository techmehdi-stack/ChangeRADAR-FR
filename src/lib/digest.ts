import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultMailer, type Email, type Mailer } from "@/lib/email";
import { deadlineLabel, loadPriorities, type Priorities } from "@/lib/priorities";
import { loadMaterialViews, matchMaterials, purchaseTermsOf, recentStrongMoves } from "@/lib/prices/store";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Semaine ISO (« 2026-W44 ») : clé de déduplication du résumé. */
export function isoWeek(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const start = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t.getTime() - start.getTime()) / 86_400_000 + 1) / 7)).padStart(2, "0")}`;
}

/** Résumé hebdomadaire (fonction pure, testée) : texte brut et HTML sobre, sans image ni traceur. */
type Move = { label: string; pct3: number; period: string };
const moveText = (m: Move) => `${m.label} : ${m.pct3 > 0 ? "+" : ""}${m.pct3.toLocaleString("fr-FR")} % sur 3 mois`;

export function digestEmail(p: { to: string; org: string; week: string; prio: Priorities; overdue: number; appUrl: string; now?: Date; materials?: Move[] }): Email {
  const now = p.now ?? new Date();
  const line = (i: Priorities["now"][number]) => {
    const d = deadlineLabel(i.effectiveAt, now);
    return { title: i.title, why: i.why, todo: i.todo ? `${i.todo}${d ? ` — ${d.toLowerCase()}` : ""}` : d, url: `${p.appUrl}/radar/${i.eventId}` };
  };
  const now3 = p.prio.now.slice(0, 5).map(line);
  const watch = p.prio.watch.slice(0, 3).map(line);
  const subject = now3.length
    ? `[ChangeRadar] ${now3.length} point${now3.length > 1 ? "s" : ""} à traiter cette semaine`
    : "[ChangeRadar] Votre veille de la semaine : rien d'urgent";
  const text = [
    `Veille de la semaine — ${p.org}`,
    "",
    now3.length ? "À TRAITER" : "Rien d'urgent cette semaine.",
    ...now3.flatMap((x, n) => [`${n + 1}. ${x.title}`, x.why ? `   Pourquoi vous : ${x.why}` : "", x.todo ? `   À faire : ${x.todo}` : "", `   ${x.url}`].filter(Boolean)),
    ...(watch.length ? ["", "À SURVEILLER", ...watch.map((x) => `- ${x.title}`)] : []),
    ...(p.materials?.length ? ["", "PRIX DES MATIÈRES (INSEE)", ...p.materials.map((m) => `- ${moveText(m)}`), `${p.appUrl}/matieres`] : []),
    ...(p.overdue ? ["", `${p.overdue} action${p.overdue > 1 ? "s" : ""} en retard : ${p.appUrl}/actions`] : []),
    "",
    `Tableau de bord : ${p.appUrl}/tableau-de-bord`,
    "Synthèse informative, à vérifier dans le texte officiel ; ne constitue pas un conseil juridique.",
    `Ne plus recevoir ce résumé : ${p.appUrl}/parametres`,
  ].join("\n");
  const block = (x: ReturnType<typeof line>) => `<li style="margin-bottom:14px"><a href="${esc(x.url)}" style="color:#0a1633;font-weight:bold">${esc(x.title)}</a>${x.why ? `<br><span>Pourquoi vous : ${esc(x.why)}</span>` : ""}${x.todo ? `<br><span>À faire : ${esc(x.todo)}</span>` : ""}</li>`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;color:#18181b;font-size:14px;line-height:1.5">
<p style="color:#52525b">Veille de la semaine — ${esc(p.org)}</p>
<h2 style="font-size:17px">${now3.length ? "À traiter" : "Rien d'urgent cette semaine"}</h2>
${now3.length ? `<ol style="padding-left:18px">${now3.map(block).join("")}</ol>` : ""}
${watch.length ? `<h3 style="font-size:15px">À surveiller</h3><ul style="padding-left:18px">${watch.map((x) => `<li><a href="${esc(x.url)}" style="color:#0a1633">${esc(x.title)}</a></li>`).join("")}</ul>` : ""}
${p.materials?.length ? `<h3 style="font-size:15px">Prix des matières (INSEE)</h3><ul style="padding-left:18px">${p.materials.map((m) => `<li>${esc(moveText(m))}</li>`).join("")}</ul><p><a href="${esc(p.appUrl)}/matieres">Voir mes matières</a></p>` : ""}
${p.overdue ? `<p><a href="${esc(p.appUrl)}/actions">${p.overdue} action${p.overdue > 1 ? "s" : ""} en retard</a></p>` : ""}
<p><a href="${esc(p.appUrl)}/tableau-de-bord">Ouvrir le tableau de bord</a></p>
<p style="font-size:12px;color:#71717a">Synthèse informative, à vérifier dans le texte officiel ; ne constitue pas un conseil juridique. <a href="${esc(p.appUrl)}/parametres" style="color:#71717a">Ne plus recevoir ce résumé</a>.</p></div>`;
  return { to: p.to, subject, text, html };
}

/**
 * Résumé du lundi : un seul e-mail par utilisateur et par semaine (notification « weekly_digest », clé = semaine),
 * envoyé seulement s'il y a quelque chose de nouveau (sobriété : pas d'e-mail vide).
 */
export async function runWeeklyDigest(db: SupabaseClient, mailer: Mailer = defaultMailer, appUrl = process.env.APP_URL ?? "http://localhost:3000", now = new Date()) {
  const week = isoWeek(now);
  const since = new Date(now.getTime() - 7 * 86_400_000).toISOString().slice(0, 10);
  const { data: orgs, error } = await db.from("organizations").select("id, name, industry").neq("subscription_status", "expire").limit(10000);
  if (error) throw new Error(error.message);
  let sent = 0;
  let skipped = 0;
  for (const org of orgs ?? []) {
    const prio = await loadPriorities(db, { orgId: org.id, since });
    const { count: overdue } = await db.from("action_plans").select("id", { count: "exact", head: true }).eq("organization_id", org.id)
      .in("status", ["a_traiter", "en_cours", "en_attente"]).lt("due_date", now.toISOString().slice(0, 10));
    const materials = recentStrongMoves(await loadMaterialViews(db, matchMaterials(await purchaseTermsOf(db, org.id), org.industry)), since);
    if (!prio.now.length && !prio.watch.length && !overdue && !materials.length) {
      skipped += 1;
      continue;
    }
    const { data: users } = await db.from("profiles").select("id, email, notification_preferences").eq("organization_id", org.id);
    const wanted = (users ?? []).filter((u) => u.notification_preferences?.weekly_digest !== false && u.notification_preferences?.email_alerts !== false);
    if (!wanted.length) continue;
    const { data: created, error: e2 } = await db.from("notifications").upsert(
      wanted.map((u) => ({ organization_id: org.id, user_id: u.id, type: "weekly_digest", title: `Résumé de la semaine ${week.slice(6)}`, message: `${prio.now.length} point(s) à traiter, ${prio.watch.length} à surveiller.`, link: "/tableau-de-bord", ref_key: `${org.id}:${week}` })),
      { onConflict: "user_id,type,ref_key", ignoreDuplicates: true },
    ).select("user_id");
    if (e2) throw new Error(e2.message);
    for (const c of created ?? []) {
      const u = wanted.find((x) => x.id === c.user_id);
      if (!u) continue;
      try {
        await mailer(digestEmail({ to: u.email, org: org.name, week, prio, overdue: overdue ?? 0, appUrl, now, materials }));
        sent += 1;
      } catch (e) {
        console.error("[résumé] e-mail impossible :", (e as Error).message);
      }
    }
  }
  return { week, sent, skipped };
}
