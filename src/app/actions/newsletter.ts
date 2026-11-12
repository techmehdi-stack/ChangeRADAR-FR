"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allowByIp, TOO_MANY } from "@/lib/security/rate-limit";
import { defaultMailer } from "@/lib/email";
import { fillTiming } from "@/lib/security/form-guard";
import { siteBase } from "@/lib/structured-data";
import { checkNewsletterToken, confirmationEmail, confirmUrl, editorNotice, NEWSLETTER_CONSENT, type NoticeKind } from "@/lib/newsletter";
import { LEGAL } from "@/lib/legal";

const PAGE = "/lettre";
const PENDING = "Presque terminé : cliquez sur le lien reçu par e-mail pour confirmer votre inscription. Pensez à regarder dans les indésirables.";
const UNAVAILABLE = "Inscription momentanément indisponible. Réessayez plus tard.";

/** Avis à l'éditeur (adresse des demandes de démo, sinon contact) ; un échec d'envoi ne bloque jamais l'inscription. */
async function notifyEditor(kind: NoticeKind, email: string, source: string | null) {
  const to = process.env.DEMO_NOTIFY_EMAIL || LEGAL.editor.email;
  if (!to) return;
  const { count } = await createAdminClient().from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("status", "confirme");
  await defaultMailer(editorNotice({ to, kind, email, source, confirmed: count ?? null })).catch((e: Error) => console.error("[lettre] avis éditeur impossible :", e.message));
}

const Signup = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide.").max(254),
  source: z.string().trim().max(80).regex(/^[a-z0-9:_-]*$/).transform((v) => v || null).catch(null),
});

/**
 * Inscription à la lettre (formulaire de la page /lettre, du pied de page et des guides). Double confirmation : rien
 * n'est envoyé avant le clic dans l'e-mail. La réponse est la même que l'adresse soit nouvelle ou déjà inscrite.
 */
export async function subscribeNewsletter(formData: FormData) {
  const timing = fillTiming(formData.get("ts"));
  // Robot (champ piège rempli, envoi sans afficher la page) : réponse normale, rien n'est enregistré ni envoyé.
  if (String(formData.get("website") ?? "") || timing === "invalid") back(PAGE, "ok", PENDING);
  const parsed = Signup.safeParse({ email: formData.get("email"), source: formData.get("source") ?? "" });
  if (!parsed.success) back(PAGE, "erreur", parsed.error.issues[0].message);
  if (!(await allowByIp("newsletter"))) back(PAGE, "erreur", TOO_MANY);

  const db = createAdminClient();
  const { data: existing, error } = await db.from("newsletter_subscribers").select("id, status").eq("email", parsed.data.email).maybeSingle();
  if (error) back(PAGE, "erreur", UNAVAILABLE);
  if (existing?.status === "confirme") {
    await notifyEditor("deja_inscrit", parsed.data.email, parsed.data.source);
    back(PAGE, "ok", PENDING);
  }

  let id = existing?.id as string | undefined;
  if (!id) {
    const { data, error: e } = await db.from("newsletter_subscribers")
      .insert({ email: parsed.data.email, source: parsed.data.source, consent_text: NEWSLETTER_CONSENT }).select("id").single();
    if (e || !data) back(PAGE, "erreur", UNAVAILABLE);
    id = data.id as string;
  }
  try {
    await defaultMailer(confirmationEmail(parsed.data.email, confirmUrl(siteBase(), id)));
  } catch (e) {
    console.error("[lettre] confirmation impossible :", (e as Error).message);
    back(PAGE, "erreur", "L'e-mail de confirmation n'a pas pu partir. Réessayez dans quelques minutes.");
  }
  await notifyEditor(existing ? "renvoi" : "nouvelle", parsed.data.email, parsed.data.source);
  back(PAGE, "ok", PENDING);
}

/** Confirmation (bouton de la page /lettre/confirmer : un simple passage d'un antivirus sur le lien ne confirme pas). */
export async function confirmNewsletter(formData: FormData) {
  const id = formData.get("id");
  if (!checkNewsletterToken("confirmer", id, formData.get("t"))) back(PAGE, "erreur", "Lien de confirmation invalide. Inscrivez-vous à nouveau ci-dessous.");
  const { data, error } = await createAdminClient().from("newsletter_subscribers")
    .update({ status: "confirme", confirmed_at: new Date().toISOString() }).eq("id", id).eq("status", "en_attente").select("id, email, source");
  if (error) back(PAGE, "erreur", UNAVAILABLE);
  if (data?.length) await notifyEditor("confirmee", data[0].email as string, (data[0].source as string | null) ?? null);
  // Déjà confirmée (double clic) : même message ; ligne supprimée (délai dépassé) : inscription à refaire.
  if (!data?.length) {
    const { data: row } = await createAdminClient().from("newsletter_subscribers").select("id").eq("id", id).maybeSingle();
    if (!row) back(PAGE, "erreur", "Ce lien a expiré. Inscrivez-vous à nouveau ci-dessous.");
  }
  back(PAGE, "ok", "Inscription confirmée. La prochaine lettre arrive le premier mardi du mois.");
}

/** Désinscription : l'adresse est supprimée, sans liste conservée. */
export async function unsubscribeNewsletter(formData: FormData) {
  const id = formData.get("id");
  if (!checkNewsletterToken("desinscrire", id, formData.get("t"))) back(PAGE, "erreur", "Lien de désinscription invalide. Écrivez-nous à contact@shiftscope.fr : nous vous désinscrirons.");
  const { error } = await createAdminClient().from("newsletter_subscribers").delete().eq("id", id);
  if (error) back(PAGE, "erreur", UNAVAILABLE);
  back(PAGE, "ok", "Vous êtes désinscrit : vous ne recevrez plus la lettre. Votre adresse a été supprimée.");
}
