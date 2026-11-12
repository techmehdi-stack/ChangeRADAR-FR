"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allowByIp, TOO_MANY } from "@/lib/security/rate-limit";
import { defaultMailer } from "@/lib/email";
import { containsLink, EXPIRED_MESSAGE, fillTiming, freeDomainEmail, LINK_MESSAGE, TOO_FAST_MESSAGE } from "@/lib/security/form-guard";
import { isAllowedSignupEmail, PRO_EMAIL_MESSAGE } from "@/lib/security/pro-email";
import { EMPLOYEE_RANGES, JOB_FUNCTIONS, SECTORS } from "@/lib/labels";

const PAGE = "/demande-demo";
const opt = <T extends [string, ...string[]]>(values: T) => z.union([z.literal(""), z.enum(values)]).transform((v) => v || null);

const DemoRequest = z.object({
  full_name: z.string().trim().min(2, "Indiquez votre nom.").max(120),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(254),
  company: z.string().trim().min(2, "Indiquez votre entreprise.").max(160),
  job_function: opt(JOB_FUNCTIONS as [string, ...string[]]),
  company_size: opt(EMPLOYEE_RANGES.map((r) => r.value) as [string, ...string[]]),
  industry: opt(SECTORS as [string, ...string[]]),
  message: z.string().trim().max(2000).transform((v) => v || null),
  consent: z.literal(true, { message: "Votre accord est nécessaire pour être recontacté." }),
});

/** Demande de démonstration depuis la page publique : enregistrée côté serveur, jamais lisible par un client. */
export async function requestDemo(formData: FormData) {
  // Champ piège invisible : rempli uniquement par les robots.
  const quote = formData.get("type") === "devis";
  const kickoff = formData.get("type") === "demarrage";
  const P = quote ? `${PAGE}?type=devis` : kickoff ? `${PAGE}?type=demarrage` : PAGE;
  const what = quote ? "devis" : kickoff ? "appel de démarrage" : "démonstration";
  // Champ piège rempli, ou envoi sans afficher la page : robot, réponse normale, rien n'est enregistré ni envoyé.
  const timing = fillTiming(formData.get("ts"));
  if (String(formData.get("website") ?? "") || timing === "invalid") back(P, "ok", "Merci, votre demande a bien été enregistrée.");
  // Envoi très rapide (remplissage automatique) ou page ancienne : une personne peut renvoyer, rien n'est perdu en silence.
  if (timing === "too_fast") back(P, "erreur", TOO_FAST_MESSAGE);
  if (timing === "expired") back(P, "erreur", EXPIRED_MESSAGE);
  const parsed = DemoRequest.safeParse({
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    company: formData.get("company"),
    job_function: formData.get("job_function") ?? "",
    company_size: formData.get("company_size") ?? "",
    industry: formData.get("industry") ?? "",
    message: formData.get("message") ?? "",
    consent: formData.get("consent") === "on",
  });
  if (!parsed.success) back(P, "erreur", parsed.error.issues[0].message);
  // Même règle qu'à l'inscription : adresse professionnelle, ni messagerie grand public ni domaine gratuit.
  if (!isAllowedSignupEmail(parsed.data.email) || freeDomainEmail(parsed.data.email)) back(P, "erreur", PRO_EMAIL_MESSAGE);
  if (containsLink(parsed.data.message, parsed.data.full_name, parsed.data.company)) back(P, "erreur", LINK_MESSAGE);
  if (!(await allowByIp("demo"))) back(P, "erreur", TOO_MANY);

  // Devis et appel de démarrage : même table que les démonstrations, repérés par le préfixe du message (pas de colonne dédiée).
  const prefix = quote ? "[Devis]" : kickoff ? "[Démarrage]" : null;
  const row = prefix ? { ...parsed.data, message: `${prefix} ${parsed.data.message ?? ""}`.trim().slice(0, 2000) } : parsed.data;
  const { error } = await createAdminClient().from("demo_requests").insert(row);
  if (error) back(P, "erreur", "Enregistrement impossible pour le moment. Réessayez plus tard.");

  const notify = process.env.DEMO_NOTIFY_EMAIL;
  if (notify) {
    const d = parsed.data;
    const text = `Nouvelle demande : ${what}\n\n${d.full_name} — ${d.company}\n${d.email}\nFonction : ${d.job_function ?? "—"} · Taille : ${d.company_size ?? "—"} · Secteur : ${d.industry ?? "—"}\n\n${d.message ?? ""}`;
    await defaultMailer({ to: notify, subject: `[ShiftScope] Demande : ${what} — ${d.company}`, text, html: `<pre style="font-family:Arial,sans-serif">${text.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</pre>` }).catch(() => undefined);
  }
  back(P, "ok", quote ? "Merci ! Votre demande de devis est enregistrée : nous vous recontactons rapidement." : kickoff ? "Merci ! Votre demande est enregistrée : nous vous recontactons pour fixer le créneau de votre appel de démarrage." : "Merci ! Votre demande est enregistrée : nous vous recontactons pour organiser la démonstration.");
}
