import { sha256 } from "./hash";

export type ChangeKind = "new_document" | "modified" | "unchanged";

export type Detection = { kind: ChangeKind; hash: string };

/**
 * Qualifie le changement par rapport à la dernière version valide connue.
 * Le contenu est supposé déjà normalisé : seule une différence réelle de texte
 * produit "modified" ; un contenu identique ne produit jamais d'alerte.
 */
export function detectChange(previousHash: string | null, normalizedContent: string): Detection {
  const hash = sha256(normalizedContent);
  if (previousHash === null) return { kind: "new_document", hash };
  return { kind: previousHash === hash ? "unchanged" : "modified", hash };
}
