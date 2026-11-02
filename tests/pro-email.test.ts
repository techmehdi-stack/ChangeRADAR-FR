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
