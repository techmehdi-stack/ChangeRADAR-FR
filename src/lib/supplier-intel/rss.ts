/**
 * Connecteur RSS générique (RSS 2.0 et Atom) : seuls le titre, le lien et la date sont lus. Le contenu des articles
 * (description, content:encoded) n'est jamais conservé, par respect des droits des éditeurs.
 */
export type FeedItem = { title: string; url: string; published_at: string };

const decode = (s: string) =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();

const tag = (block: string, name: string) => {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(block);
  return m ? decode(m[1]) : null;
};

/** Flux → éléments valides (fonction pure, testée). */
export function parseRss(xml: string): FeedItem[] {
  const out: FeedItem[] = [];
  const seen = new Set<string>();
  const blocks = [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi), ...xml.matchAll(/<entry[\s>][\s\S]*?<\/entry>/gi)].map((m) => m[0]);
  for (const b of blocks) {
    const title = tag(b, "title");
    const atomLink = /<link[^>]*href="([^"]+)"[^>]*\/?>/i.exec(b)?.[1];
    const url = (tag(b, "link") || atomLink || "").trim();
    const date = tag(b, "pubDate") ?? tag(b, "dc:date") ?? tag(b, "published") ?? tag(b, "updated");
    const when = date ? new Date(date) : null;
    if (!title || !/^https?:\/\//.test(url) || !when || Number.isNaN(when.getTime()) || seen.has(url)) continue;
    seen.add(url);
    out.push({ title: title.slice(0, 400), url, published_at: when.toISOString() });
  }
  return out;
}

export async function fetchFeed(url: string): Promise<FeedItem[]> {
  const res = await fetch(url, { headers: { "User-Agent": "ChangeRadar/1.0 (veille fournisseurs)", Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" }, signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseRss(await res.text());
}
