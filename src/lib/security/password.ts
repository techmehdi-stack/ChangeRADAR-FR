import { z } from "zod";

export const PASSWORD_RULES = "12 caractères minimum, avec au moins une minuscule, une majuscule et un chiffre.";

const COMMON = ["motdepasse", "password", "azerty", "qwerty", "shiftscope", "changeradar", "123456", "admin", "bonjour", "soleil"];

/** Politique de mot de passe (alignée sur supabase/config.toml : 12 caractères, minuscule, majuscule, chiffre). */
export const passwordSchema = z
  .string()
  .min(12, `Mot de passe trop court : ${PASSWORD_RULES}`)
  .max(128, "Mot de passe trop long (128 caractères maximum).")
  .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), `Mot de passe trop simple : ${PASSWORD_RULES}`)
  .refine((p) => !COMMON.some((w) => p.toLowerCase().includes(w)), "Mot de passe trop prévisible : évitez les mots courants.")
  .refine((p) => !/^(.)\1+$/.test(p), "Mot de passe trop prévisible.");
