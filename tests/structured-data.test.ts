import { describe, expect, it } from "vitest";
import { breadcrumbLd, faqLd, organizationLd, softwareLd, toJsonLd, websiteLd } from "@/lib/structured-data";

const B = "https://www.shiftscope.fr";

describe("données structurées", () => {
  it("décrivent l'entreprise et le logiciel, sans prix", () => {
    const json = toJsonLd([organizationLd(B, "contact@shiftscope.fr"), websiteLd(B), softwareLd(B, "Veille")]);
    const data = JSON.parse(json);
    expect(data["@context"]).toBe("https://schema.org");
    expect(data["@graph"].map((x: { "@type": string }) => x["@type"])).toEqual(["Organization", "WebSite", "SoftwareApplication"]);
    expect(json).not.toMatch(/offers|price|aggregateRating/);
  });
  it("reprennent la FAQ affichée", () => {
    const f = faqLd([{ q: "Question ?", a: "Réponse." }]);
    expect(f.mainEntity[0]).toEqual({ "@type": "Question", name: "Question ?", acceptedAnswer: { "@type": "Answer", text: "Réponse." } });
  });
  it("fil d'Ariane : liens absolus, dernière étape sans lien", () => {
    const b = breadcrumbLd(B, [{ href: "/", label: "Accueil" }, { href: "/prix", label: "Prix des matières" }, { label: "Cuivre" }]);
    expect(b.itemListElement.map((i) => [i.position, i.name, "item" in i ? i.item : null])).toEqual([[1, "Accueil", `${B}/`], [2, "Prix des matières", `${B}/prix`], [3, "Cuivre", null]]);
  });
  it("un texte ne peut pas fermer la balise", () => {
    const json = toJsonLd([faqLd([{ q: "</script><script>alert(1)</script>", a: "x" }])]);
    expect(json).not.toContain("</script>");
    expect(JSON.parse(json)["@graph"][0].mainEntity[0].name).toBe("</script><script>alert(1)</script>");
  });
});
