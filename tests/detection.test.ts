import { describe, expect, it } from "vitest";
import { normalizeContent, normalizeText } from "@/lib/core/normalize";
import { detectChange } from "@/lib/core/detect";
import { computeDiff, diffAsText } from "@/lib/core/diff";
import { severityFromDiff } from "@/lib/core/severity";
import { sha256 } from "@/lib/core/hash";

describe("normalisation", () => {
  it("ignore les différences de mise en forme", () => {
    const a = normalizeText("Article 1\r\n\r\n   Le   texte  \t est  là.\n\n");
    const b = normalizeText("Article 1\nLe texte est là.");
    expect(a).toBe(b);
  });

  it("extrait le texte du HTML sans scripts ni styles", () => {
    const html = `<!doctype html><html><head><style>p{color:red}</style><script>track()</script></head>
      <body><nav>Menu</nav><h1>Arrêté du 3 mai</h1><p>Le fabricant&nbsp;doit &eacute;tiqueter.</p></body></html>`;
    const text = normalizeContent(html, "text/html");
    expect(text).toBe("Arrêté du 3 mai\nLe fabricant doit étiqueter.");
    expect(text).not.toContain("track");
    expect(text).not.toContain("Menu");
  });
});

describe("contenu principal", () => {
  it("ignore menus, en-tête et pied de page quand <main> existe", () => {
    const html = `<html><body><header><a>Menu A</a></header><div class="bandeau">Promo du jour</div>
      <main><h1>Actualités</h1><p>Nouvel arrêté publié.</p><form><input></form></main><footer>Mentions</footer></body></html>`;
    expect(normalizeContent(html, "text/html")).toBe("Actualités\nNouvel arrêté publié.");
  });

  it("un changement de menu ne modifie pas le texte surveillé", () => {
    const page = (menu: string) => `<body><nav>${menu}</nav><main><p>Texte stable</p></main></body>`;
    expect(normalizeContent(page("Accueil | Contact"), "text/html")).toBe(normalizeContent(page("Accueil | Nouveautés | Contact"), "text/html"));
  });

  it("à défaut de <main>, utilise les <article>", () => {
    const html = `<body><div>Menu</div><article><p>Avis 1</p></article><article><p>Avis 2</p></article></body>`;
    expect(normalizeContent(html, "text/html")).toBe("Avis 1\nAvis 2");
  });
});

describe("détection de changement", () => {
  it("qualifie la première version comme nouveau document", () => {
    expect(detectChange(null, "texte").kind).toBe("new_document");
  });

  it("un contenu identique n'est pas un changement", () => {
    const c = "Article 1\nTexte";
    expect(detectChange(sha256(c), c).kind).toBe("unchanged");
  });

  it("un contenu identique à la mise en forme près n'est pas un changement", () => {
    const prev = normalizeText("Article 1\nTexte");
    const next = normalizeText("  Article 1  \r\n\r\nTexte ");
    expect(detectChange(sha256(prev), next).kind).toBe("unchanged");
  });

  it("une modification réelle est détectée", () => {
    expect(detectChange(sha256("conservé 3 ans"), "conservé 5 ans").kind).toBe("modified");
  });
});

describe("comparaison", () => {
  it("isole les lignes ajoutées et supprimées", () => {
    const d = computeDiff("A\nB\nC", "A\nB modifié\nC\nD");
    expect(d.reliable).toBe(true);
    expect(d.parts.filter((p) => p.type === "removed").map((p) => p.text)).toEqual(["B"]);
    expect(diffAsText(d)).toContain("+ B modifié");
    expect(diffAsText(d)).toContain("+ D");
  });

  it("signale une comparaison impossible sur un document trop volumineux", () => {
    const big = "x".repeat(300_000);
    expect(computeDiff(big, big + "y").reliable).toBe(false);
  });
});

describe("niveau d'attention indicatif", () => {
  it("repère les formulations d'obligation", () => {
    expect(severityFromDiff("+ L'enregistrement électronique est obligatoire")).toBe("important");
    expect(severityFromDiff("+ Correction d'une coquille")).toBe("info");
    expect(severityFromDiff("+ Rappel de produit pour risque grave")).toBe("critique");
  });
});
