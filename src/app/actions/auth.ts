"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { assertWritable, createClient } from "@/lib/supabase/server";
import { back } from "@/lib/flash";
import { safeRedirectPath } from "@/lib/security/redirect";
import { allow, allowByIp, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { PASSWORD_RULES, passwordSchema } from "@/lib/security/password";
import { LEGAL } from "@/lib/legal";
import { DISPOSABLE_EMAIL_MESSAGE, isDisposableEmail } from "@/lib/security/pro-email";

const Email = z.string().trim().toLowerCase().email("Adresse e-mail invalide").max(254);

function appOrigin() {
  // Toujours une URL configurée : ne jamais construire un lien e-mail à partir de l'en-tête Host,
  // qu'un attaquant peut falsifier pour détourner les liens de réinitialisation.
  return process.env.APP_URL ?? "http://localhost:3000";
}

export async function signIn(formData: FormData) {
  const email = Email.safeParse(formData.get("email"));
  const password = z.string().min(1).max(200).safeParse(formData.get("password"));
  if (!email.success || !password.success) back("/connexion", "erreur", "Identifiants incorrects.");
  if (!(await allowByIp("login")) || !(await allow("loginEmail", email.data))) back("/connexion", "erreur", TOO_MANY);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.data, password: password.data });
  if (error) {
    await audit({ organizationId: null, userId: null, email: email.data, action: "auth.login_failed" });
    // Message identique que le compte existe ou non (pas d'énumération des comptes).
    back("/connexion", "erreur", "Identifiants incorrects.");
  }
  const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", data.user.id).maybeSingle();
  await audit({ organizationId: profile?.organization_id ?? null, userId: data.user.id, email: email.data, action: "auth.login" });
  redirect(safeRedirectPath(formData.get("suite")));
}

export async function signUp(formData: FormData) {
  const email = Email.safeParse(formData.get("email"));
  if (!email.success) back("/inscription", "erreur", email.error.issues[0].message);
  if (isDisposableEmail(email.data)) back("/inscription", "erreur", DISPOSABLE_EMAIL_MESSAGE);
  const password = passwordSchema.safeParse(formData.get("password"));
  if (!password.success) back("/inscription", "erreur", password.error.issues[0].message);
  if (formData.get("accept_terms") !== "on") back("/inscription", "erreur", "Veuillez accepter les conditions générales et la politique de confidentialité.");
  if (!(await allowByIp("signup"))) back("/inscription", "erreur", TOO_MANY);

  const supabase = await createClient();
  // Preuve de l'acceptation : version des documents et horodatage, fixés par le serveur.
  const acceptance = { terms_version: LEGAL.version, terms_accepted_at: new Date().toISOString() };
  const { data, error } = await supabase.auth.signUp({
    email: email.data,
    password: password.data,
    options: { emailRedirectTo: `${appOrigin()}/auth/callback?suite=/onboarding`, data: acceptance },
  });
  if (error) {
    // Ne révèle pas si l'adresse possède déjà un compte.
    if (/password/i.test(error.message)) back("/inscription", "erreur", `Mot de passe refusé : ${PASSWORD_RULES}`);
    back("/connexion", "ok", "Si cette adresse peut être utilisée, un e-mail de confirmation vient d'être envoyé. Sinon, connectez-vous.");
  }
  if (!data.session) back("/connexion", "ok", "Compte créé. Confirmez votre adresse via le lien reçu par e-mail, puis connectez-vous.");
  await audit({ organizationId: null, userId: data.user?.id ?? null, email: email.data, action: "auth.signup", details: acceptance });
  redirect("/onboarding");
}

export async function signOut() {
  const supabase = await createClient();
  // « scope: local » : ferme la session de cet appareil ; voir signOutEverywhere pour tous.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/connexion");
}

/** Déconnecte toutes les sessions de l'utilisateur (en cas de doute sur un appareil perdu ou volé). */
export async function signOutEverywhere() {
  await assertWritable();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) await audit({ organizationId: null, userId: user.id, email: user.email, action: "auth.logout_all" });
  await supabase.auth.signOut({ scope: "global" });
  back("/connexion", "ok", "Toutes vos sessions ont été fermées.");
}

export async function requestPasswordReset(formData: FormData) {
  const email = Email.safeParse(formData.get("email"));
  if (!email.success) back("/mot-de-passe-oublie", "erreur", "Adresse e-mail invalide");
  const message = "Si un compte existe pour cette adresse, un lien de réinitialisation vient d'être envoyé.";
  if (!(await allowByIp("passwordReset")) || !(await allow("passwordReset", email.data))) back("/mot-de-passe-oublie", "ok", message);
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email.data, { redirectTo: `${appOrigin()}/auth/callback?suite=/nouveau-mot-de-passe` });
  // Réponse identique que le compte existe ou non (pas d'énumération des comptes).
  back("/mot-de-passe-oublie", "ok", message);
}

export async function updatePassword(formData: FormData) {
  const pwd = passwordSchema.safeParse(formData.get("password"));
  if (!pwd.success) back("/nouveau-mot-de-passe", "erreur", pwd.error.issues[0].message);
  if (formData.get("password") !== formData.get("confirm")) back("/nouveau-mot-de-passe", "erreur", "Les deux mots de passe ne correspondent pas.");
  await assertWritable();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  const { error } = await supabase.auth.updateUser({ password: pwd.data });
  if (error) back("/nouveau-mot-de-passe", "erreur", "Mise à jour impossible : " + error.message);
  // Un changement de mot de passe ferme les autres sessions (un éventuel intrus est déconnecté).
  await supabase.auth.signOut({ scope: "others" });
  const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", user.id).maybeSingle();
  await audit({ organizationId: profile?.organization_id ?? null, userId: user.id, email: user.email, action: "auth.password_changed" });
  back("/tableau-de-bord", "ok", "Mot de passe mis à jour. Vos autres sessions ont été fermées.");
}
