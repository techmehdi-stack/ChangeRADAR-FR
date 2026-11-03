import { describe, expect, it } from "vitest";
import { isAllowedSignupEmail } from "@/lib/security/pro-email";

describe("inscription réservée aux adresses professionnelles", () => {
  it("refuse les messageries grand public et jetables", () => {
    for (const e of ["jean.dupont@gmail.com", "x@hotmail.fr", "x@orange.fr", "x@free.fr", "x@yahoo.fr", "x@yopmail.com", "X@Outlook.com"]) expect(isAllowedSignupEmail(e, ""), e).toBe(false);
  });

  it("accepte les domaines d'entreprise", () => {
    for (const e of ["achats@plastivaloire.com", "qhse@axereal.com", "contact@changeradar.fr"]) expect(isAllowedSignupEmail(e, ""), e).toBe(true);
  });

  it("exception pour l'adresse du fondateur et ses alias de démonstration", () => {
    expect(isAllowedSignupEmail("tech.mehdi@gmail.com", "")).toBe(true);
    expect(isAllowedSignupEmail(" Tech.Mehdi+axereal@gmail.com ", "")).toBe(true);
    expect(isAllowedSignupEmail("tech.mehdi2@gmail.com", "")).toBe(false);
  });

  it("exceptions supplémentaires par variable d'environnement", () => {
    expect(isAllowedSignupEmail("associe@gmail.com", "associe@gmail.com, autre@free.fr")).toBe(true);
    expect(isAllowedSignupEmail("autre@free.fr", "associe@gmail.com, autre@free.fr")).toBe(true);
    expect(isAllowedSignupEmail("pasmoi@gmail.com", "associe@gmail.com")).toBe(false);
  });

  it("rejette une adresse sans domaine", () => {
    expect(isAllowedSignupEmail("sansdomaine", "")).toBe(false);
  });
});

describe("ouverture aux petites structures", async () => {
  const { isDisposableEmail } = await import("@/lib/security/pro-email");
  it("seules les adresses jetables sont refusées à l'inscription", () => {
    expect(isDisposableEmail("x@yopmail.com")).toBe(true);
    expect(isDisposableEmail("plombier.dupont@gmail.com")).toBe(false);
    expect(isDisposableEmail("contact@changeradar.fr")).toBe(false);
  });
});

describe("modules selon le profil", async () => {
  const { materialSector, showsMaterials } = await import("@/lib/sector-profile");
  it("masque les matières pour les services, sauf données d'achats", () => {
    expect(showsMaterials("Conseil et services aux entreprises")).toBe(false);
    expect(showsMaterials("Conseil et services aux entreprises", true)).toBe(true);
    expect(showsMaterials("Chimie et plasturgie")).toBe(true);
    expect(showsMaterials("Hôtellerie, restauration et tourisme")).toBe(true);
    expect(showsMaterials(null)).toBe(true);
  });
  it("les secteurs sans matières reprennent celles d'un voisin", () => {
    expect(materialSector("Agriculture et pêche")).toBe("Agroalimentaire");
    expect(materialSector("Hôtellerie, restauration et tourisme")).toBe("Agroalimentaire");
    expect(materialSector("Automobile")).toBe("Automobile");
  });
});
