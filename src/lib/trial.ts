import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultMailer, type Email, type Mailer } from "@/lib/email";
import { CHECKIN_DAY, REMINDER_DAYS, TRIAL_DAYS, subscriptionState } from "@/lib/subscription";
import { LEGAL } from "@/lib/legal";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Maintenance quotidienne de l'essai gratuit : expiration des essais échus, e-mail d'accompagnement au 3e jour,
 * puis rappel aux administrateurs à J-7 et J-1. Une notification par administrateur et par échéance (clé de
 * déduplication) : relancer la tâche ne renvoie ni notification ni e-mail.
 */
export async function runTrialMaintenance(db: SupabaseClient, mailer: Mailer = defaultMailer, appUrl = process.env.APP_URL ?? "http://localhost:3000", now = new Date()) {
  const { data: expired, error } = await db.rpc("expire_trials");
  if (error) throw new Error(error.message);

  const { data: orgs, error: e2 } = await db.from("organizations").select("id, name, trial_ends_at, created_at").eq("subscription_status", "essai").not("trial_ends_at", "is", null).limit(10000);
  if (e2) throw new Error(e2.message);
  let notified = 0;
  let emailed = 0;
  let checkins = 0;
  for (const org of orgs ?? []) {
    // Accompagnement : à partir du 3e jour (une seule fois, même si la tâche a manqué un passage), tant que l'essai court.
    const age = Math.floor((now.getTime() - new Date(org.created_at).getTime()) / 86_400_000);
    if (age >= CHECKIN_DAY && age <= CHECKIN_DAY + 2) checkins += await sendCheckin(db, mailer, appUrl, org);
    const { daysLeft } = subscriptionState("essai", org.trial_ends_at, now);
    if (daysLeft == null || !(REMINDER_DAYS as readonly number[]).includes(daysLeft)) continue;
    const { data: admins } = await db.from("profiles").select("id, email, notification_preferences").eq("organization_id", org.id).eq("role", "admin");
    const title = daysLeft === 1 ? "Votre essai gratuit se termine demain" : `Votre essai gratuit se termine dans ${daysLeft} jours`;
    const rows = (admins ?? []).map((a) => ({ organization_id: org.id, user_id: a.id, type: "trial_reminder", title, message: "Demandez l'activation de votre abonnement pour garder l'accès ; vos données sont conservées.", link: "/abonnement", ref_key: `${org.id}:J${daysLeft}` }));
    if (!rows.length) continue;
    const { data: created, error: e3 } = await db.from("notifications").upsert(rows, { onConflict: "user_id,type,ref_key", ignoreDuplicates: true }).select("user_id");
    if (e3) throw new Error(e3.message);
    notified += created?.length ?? 0;
    for (const c of created ?? []) {
      const a = (admins ?? []).find((x) => x.id === c.user_id);
      if (!a || a.notification_preferences?.email_alerts === false) continue;
      const url = `${appUrl}/abonnement`;
      try {
        await mailer({
          to: a.email,
          subject: `[ShiftScope] ${title}`,
          text: `${title} (${org.name}).\n\nVos données sont conservées. Pour garder l'accès, demandez l'activation de votre abonnement :\n${url}\n\nAucun prélèvement n'est effectué sans votre accord.`,
          html: `<div style="font-family:Arial,sans-serif;max-width:600px"><h2 style="font-size:18px">${esc(title)}</h2><p>Organisation : ${esc(org.name)}. Vos données sont conservées.</p><p><a href="${esc(url)}">Demander l'activation de l'abonnement</a></p><p style="color:#64748b;font-size:12px">Aucun prélèvement n'est effectué sans votre accord.</p></div>`,
        });
        emailed += 1;
      } catch (e) {
        console.error("[essai] e-mail impossible :", (e as Error).message);
      }
    }
  }
  return { expired: expired ?? 0, notified, emailed, checkins };
}

export type CheckinStep = { label: string; hint: string; url: string };

/**
 * E-mail d'accompagnement du 3e jour (fonction pure, testée) : ton personnel, les étapes qui manquent encore pour
 * que la veille soit utile, et une invitation à répondre pour l'appel de démarrage offert (30 minutes). La réponse arrive à l'éditeur.
 */
export function checkinEmail(p: { to: string; org: string; steps: CheckinStep[]; appUrl: string; signer: string; replyTo?: string }): Email {
  const done = !p.steps.length;
  const subject = done ? "[ShiftScope] Votre veille est en place : un appel de démarrage offert ?" : "[ShiftScope] 3 jours d'essai : ce qu'il reste pour une veille complète";
  const intro = done
    ? "Votre veille est en place : textes officiels, fournisseurs et matières. Bravo."
    : "Vous testez ShiftScope depuis trois jours. Pour que la veille vous soit vraiment utile, il reste :";
  const text = [
    "Bonjour,",
    "",
    intro,
    ...p.steps.map((s) => `- ${s.label} : ${s.hint}\n  ${p.appUrl}${s.url}`),
    "",
    "Si vous le souhaitez, nous réglons votre veille avec vous lors d'un appel de démarrage offert de 30 minutes : répondez simplement à cet e-mail avec vos disponibilités.",
    "",
    p.signer,
    "ShiftScope",
    "",
    `Votre essai gratuit dure ${TRIAL_DAYS} jours, sans carte bancaire. Ne plus recevoir ces e-mails : ${p.appUrl}/parametres`,
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;color:#18181b;font-size:14px;line-height:1.55">
<p>Bonjour,</p><p>${esc(intro)}</p>
${p.steps.length ? `<ul style="padding-left:18px">${p.steps.map((s) => `<li style="margin-bottom:8px"><a href="${esc(p.appUrl + s.url)}" style="color:#0a1633;font-weight:bold">${esc(s.label)}</a><br><span style="color:#52525b">${esc(s.hint)}</span></li>`).join("")}</ul>` : ""}
<p>Si vous le souhaitez, nous réglons votre veille avec vous lors d'un <strong>appel de démarrage offert de 30 minutes</strong> : répondez simplement à cet e-mail avec vos disponibilités.</p>
<p>${esc(p.signer)}<br>ShiftScope</p>
<p style="font-size:12px;color:#71717a">Votre essai gratuit dure ${TRIAL_DAYS} jours, sans carte bancaire. <a href="${esc(p.appUrl)}/parametres" style="color:#71717a">Ne plus recevoir ces e-mails</a>.</p></div>`;
  return { to: p.to, subject, text, html, ...(p.replyTo ? { replyTo: p.replyTo } : {}) };
}

/** Étapes encore à faire (fournisseurs suivis, concurrent ou client, achats importés), d'après les données réelles. */
async function missingSteps(db: SupabaseClient, orgId: string): Promise<CheckinStep[]> {
  const head = { count: "exact" as const, head: true };
  const [sup, comp, nodes] = await Promise.all([
    db.from("suppliers").select("id", head).eq("organization_id", orgId).eq("news_monitored", true),
    db.from("watched_companies").select("id", head).eq("organization_id", orgId),
    db.from("dependency_nodes").select("id", head).eq("organization_id", orgId),
  ]);
  const steps: CheckinStep[] = [];
  if ((sup.count ?? 0) < 3) steps.push({ label: "Suivre vos principaux fournisseurs", hint: "tapez simplement leur nom : actualité, communiqués officiels, comptes et alertes le jour même.", url: "/fournisseurs/veille/ajouter" });
  if (!comp.count) steps.push({ label: "Suivre un concurrent ou un client", hint: "ses actualités, ses comptes et ses marchés publics remportés.", url: "/concurrents" });
  if (!nodes.count) steps.push({ label: "Importer vos achats (Excel ou CSV)", hint: "les prix des matières que vous achetez sont alors suivis, et chaque texte est rapproché de vos fournisseurs.", url: "/cartographie/importer" });
  return steps;
}

/** Envoie l'e-mail du 3e jour aux administrateurs (une notification par administrateur : jamais deux envois). */
async function sendCheckin(db: SupabaseClient, mailer: Mailer, appUrl: string, org: { id: string; name: string }): Promise<number> {
  const { data: admins } = await db.from("profiles").select("id, email, notification_preferences").eq("organization_id", org.id).eq("role", "admin");
  const rows = (admins ?? []).map((a) => ({ organization_id: org.id, user_id: a.id, type: "trial_reminder", title: "Bien démarrer avec ShiftScope", message: "Les étapes qui rendent votre veille complète.", link: "/tableau-de-bord", ref_key: `${org.id}:accompagnement` }));
  if (!rows.length) return 0;
  const { data: created, error } = await db.from("notifications").upsert(rows, { onConflict: "user_id,type,ref_key", ignoreDuplicates: true }).select("user_id");
  if (error) throw new Error(error.message);
  if (!created?.length) return 0;
  const steps = await missingSteps(db, org.id);
  let sent = 0;
  for (const c of created) {
    const a = (admins ?? []).find((x) => x.id === c.user_id);
    if (!a || a.notification_preferences?.email_alerts === false) continue;
    try {
      await mailer(checkinEmail({ to: a.email, org: org.name, steps, appUrl, signer: LEGAL.editor.publicationDirector || "L'équipe ShiftScope", replyTo: LEGAL.editor.email || undefined }));
      sent += 1;
    } catch (e) {
      console.error("[essai] e-mail d'accompagnement impossible :", (e as Error).message);
    }
  }
  return sent;
}
