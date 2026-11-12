import "server-only";
import { LEGAL } from "@/lib/legal";

export type Email = { to: string; subject: string; text: string; html: string; /** Adresse de réponse (e-mails d'accompagnement : la réponse arrive à l'éditeur). */ replyTo?: string; /** En-têtes supplémentaires (désinscription en un clic de la lettre de veille). */ headers?: Record<string, string> };
export type Mailer = (email: Email) => Promise<"sent" | "console">;

/**
 * Adresse de réponse par défaut de tous les envois (alertes, résumés, invitations…) : la boîte de contact de
 * l'éditeur, pour qu'une réponse d'un client n'aille jamais à une adresse d'envoi non lue.
 */
export const defaultReplyTo = () => process.env.EMAIL_REPLY_TO || LEGAL.editor.email || undefined;

/** Envoi via Resend si une clé est configurée, sinon affichage dans la console du serveur. */
export const defaultMailer: Mailer = async (email) => {
  const replyTo = email.replyTo ?? defaultReplyTo();
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[email:console] À : ${email.to}\nObjet : ${email.subject}\n${email.text}\n`);
    return "console";
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [email.to], subject: email.subject, text: email.text, html: email.html, ...(replyTo ? { reply_to: replyTo } : {}), ...(email.headers ? { headers: email.headers } : {}) }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Envoi e-mail échoué : HTTP ${res.status}`);
  return "sent";
};

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function alertEmail(p: {
  to: string; title: string; detectedAt: Date; summary: string[]; severity: string; sourceUrl: string | null; alertUrl: string;
}): Email {
  const date = p.detectedAt.toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });
  const lines = p.summary.map((s) => `• ${s}`).join("\n");
  const text = `${p.title}
Détecté le ${date} — niveau d'attention indicatif : ${p.severity}

${lines}

Voir l'alerte : ${p.alertUrl}
${p.sourceUrl ? `Source : ${p.sourceUrl}\n` : ""}
Synthèse informative, à vérifier dans le texte officiel ; ne constitue pas un conseil juridique.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;color:#18181b">
<h2 style="font-size:18px">${escapeHtml(p.title)}</h2>
<p style="color:#52525b">Détecté le ${escapeHtml(date)} — niveau d'attention indicatif : <strong>${escapeHtml(p.severity)}</strong></p>
<ul>${p.summary.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
<p><a href="${escapeHtml(p.alertUrl)}" style="background:#1e3a8a;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Voir l'alerte</a></p>
${p.sourceUrl ? `<p>Source : <a href="${escapeHtml(p.sourceUrl)}">${escapeHtml(p.sourceUrl)}</a></p>` : ""}
<p style="font-size:12px;color:#71717a">Synthèse informative, à vérifier dans le texte officiel ; ne constitue pas un conseil juridique.</p></div>`;
  return { to: p.to, subject: `[ShiftScope] ${p.title}`, text, html };
}
