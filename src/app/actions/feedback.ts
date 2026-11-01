"use server";

import { z } from "zod";
import { requireProfile } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { defaultMailer } from "@/lib/email";
import { FEEDBACK_KINDS, type FeedbackKind } from "@/lib/feedback";

const P = "/avis";

const Feedback = z.object({
  kind: z.enum(Object.keys(FEEDBACK_KINDS) as [FeedbackKind, ...FeedbackKind[]]),
  page: z.string().trim().max(200).transform((v) => v || null),
  message: z.string().trim().min(3, "Écrivez quelques mots.").max(2000, "2 000 caractères au plus."),
});

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Avis d'un utilisateur : enregistré (lecture par l'équipe uniquement) et signalé par e-mail à DEMO_NOTIFY_EMAIL. */
export async function sendFeedback(formData: FormData) {
  const parsed = Feedback.safeParse({ kind: formData.get("kind"), page: formData.get("page") ?? "", message: formData.get("message") ?? "" });
  if (!parsed.success) back(P, "erreur", parsed.error.issues[0].message);
  const { supabase, profile, user } = await requireProfile({ allowInactive: true });
  if (!(await allow("write", profile.id))) back(P, "erreur", TOO_MANY);
  const d = parsed.data;
  const { error } = await createAdminClient().from("feedback").insert({ organization_id: profile.organization_id, user_id: user.id, kind: d.kind, page: d.page, message: d.message });
  if (error) back(P, "erreur", "Votre avis n'a pas pu être enregistré. Réessayez plus tard.");

  const to = process.env.DEMO_NOTIFY_EMAIL;
  if (to) {
    const { data: org } = await supabase.from("organizations").select("name").single();
    const lines = [`Type : ${FEEDBACK_KINDS[d.kind]}`, `Organisation : ${org?.name ?? "?"}`, `Utilisateur : ${profile.email}`, `Page : ${d.page ?? "—"}`, "", d.message];
    await defaultMailer({ to, subject: `[ChangeRadar] Avis — ${FEEDBACK_KINDS[d.kind]} — ${org?.name ?? ""}`, text: lines.join("\n"), html: `<p>${lines.map(esc).join("<br>")}</p>` }).catch(() => undefined);
  }
  back(P, "ok", "Merci ! Votre avis a bien été transmis à l'équipe ChangeRadar.");
}
