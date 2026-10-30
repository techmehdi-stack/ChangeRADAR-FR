const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  eacute: "é", egrave: "è", ecirc: "ê", agrave: "à", acirc: "â", ccedil: "ç",
  ocirc: "ô", ucirc: "û", ugrave: "ù", icirc: "î", iuml: "ï", euml: "ë",
  Eacute: "É", Egrave: "È", Agrave: "À", Ccedil: "Ç", laquo: "«", raquo: "»",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", ndash: "–", mdash: "—", euro: "€", deg: "°",
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code] ?? m;
  });
}

const BLOCK_TAGS = /<\/?(p|div|br|li|ul|ol|h[1-6]|tr|table|section|article|header|footer|blockquote|pre|dd|dt)\b[^>]*>/gi;

/**
 * Ne garde que le contenu principal de la page quand il est balisé (<main>, role="main", sinon
 * <article>) : menus, bandeaux et pieds de page changent souvent et créeraient de fausses alertes.
 */
export function mainContent(html: string): string {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ?? html.match(/<(div|section)\b[^>]*role=["']main["'][^>]*>([\s\S]*)/i);
  if (main) return main[main.length - 1];
  const articles = [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)].map((m) => m[1]);
  return articles.length ? articles.join("\n") : html;
}

/** Convertit du HTML en texte brut lisible, une idée par ligne. */
export function htmlToText(html: string): string {
  return decodeEntities(
    mainContent(html.replace(/<!--[\s\S]*?-->/g, ""))
      .replace(/<(script|style|noscript|svg|iframe|template|form|button|select)\b[\s\S]*?<\/\1>/gi, "")
      .replace(/<(nav|footer|header|aside)\b[\s\S]*?<\/\1>/gi, "")
      .replace(BLOCK_TAGS, "\n")
      .replace(/<[^>]+>/g, " "),
  );
}

/**
 * Normalise un texte pour la comparaison : les différences de mise en forme
 * (espaces, retours chariot, lignes vides, Unicode) ne doivent pas créer d'alerte.
 */
export function normalizeText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[  -​  　\t]/g, " ")
    .split("\n")
    .map((l) => l.replace(/ {2,}/g, " ").trim())
    .filter((l) => l.length > 0)
    .join("\n");
}

export function normalizeContent(raw: string, contentType: string): string {
  const isHtml = /html|xml/i.test(contentType) || /^\s*<(!doctype|html|\?xml)/i.test(raw);
  return normalizeText(isHtml ? htmlToText(raw) : raw);
}
