/**
 * Inscription réservée aux adresses e-mail professionnelles : les messageries grand public et jetables sont refusées.
 * Exception : les adresses du fondateur (et leurs alias « +… », utilisés pour préparer les démonstrations), plus
 * celles listées dans SIGNUP_EMAIL_EXCEPTIONS (séparées par des virgules).
 */
const PERSONAL_DOMAINS = new Set([
  // Messageries grand public internationales
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.fr", "ymail.com", "rocketmail.com", "hotmail.com", "hotmail.fr", "outlook.com", "outlook.fr",
  "live.com", "live.fr", "msn.com", "icloud.com", "me.com", "mac.com", "aol.com", "aol.fr", "gmx.com", "gmx.fr", "gmx.de", "gmx.net", "web.de",
  "proton.me", "protonmail.com", "pm.me", "tutanota.com", "tuta.io", "yandex.com", "yandex.ru", "mail.ru", "mail.com", "zohomail.com",
  // Fournisseurs d'accès français
  "orange.fr", "wanadoo.fr", "free.fr", "sfr.fr", "neuf.fr", "club-internet.fr", "laposte.net", "bbox.fr", "numericable.fr", "aliceadsl.fr", "cegetel.net",
  // Adresses jetables
  "yopmail.com", "yopmail.fr", "mailinator.com", "guerrillamail.com", "10minutemail.com", "temp-mail.org", "trashmail.com", "jetable.org", "dispostable.com",
]);

/** Adresses jetables : refusées partout, y compris pour les petites structures. */
const DISPOSABLE_DOMAINS = new Set(["yopmail.com", "yopmail.fr", "mailinator.com", "guerrillamail.com", "10minutemail.com", "temp-mail.org", "trashmail.com", "jetable.org", "dispostable.com"]);

const OWNER_EMAILS = ["tech.mehdi@gmail.com"];

/** Adresse sans alias « +… » : tech.mehdi+axereal@gmail.com → tech.mehdi@gmail.com. */
const baseAddress = (email: string) => {
  const [local, domain] = email.trim().toLowerCase().split("@");
  return `${local.split("+")[0]}@${domain}`;
};

export function isAllowedSignupEmail(email: string, exceptions = process.env.SIGNUP_EMAIL_EXCEPTIONS ?? ""): boolean {
  const e = email.trim().toLowerCase();
  const domain = e.split("@")[1] ?? "";
  if (!domain) return false;
  const allowed = new Set([...OWNER_EMAILS, ...exceptions.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean)]);
  if (allowed.has(e) || allowed.has(baseAddress(e))) return true;
  return !PERSONAL_DOMAINS.has(domain);
}

/**
 * Inscription ouverte aux adresses personnelles (artisans, commerçants, professions libérales utilisent souvent Gmail ou
 * Orange), sauf jetables : pour celles-ci, l'espace ne se crée qu'à partir d'une entreprise active de l'annuaire (SIREN).
 */
export const isDisposableEmail = (email: string) => DISPOSABLE_DOMAINS.has(email.trim().toLowerCase().split("@")[1] ?? "");
export const DISPOSABLE_EMAIL_MESSAGE = "Les adresses e-mail jetables ne sont pas acceptées.";

export const PRO_EMAIL_MESSAGE = "Avec une adresse personnelle, créez votre espace à partir du nom de votre entreprise : elle doit figurer, active, dans l'annuaire officiel.";
