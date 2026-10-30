/**
 * Vérifie qu'une page peut être suivie par ChangeRadar AVANT de l'ajouter au catalogue :
 *  1. robots.txt autorise notre robot sur ce chemin ;
 *  2. la page répond (pas de blocage 403/429, pas de défi anti-robot) avec un type texte/HTML ;
 *  3. le texte extrait est substantiel (pas une coquille JavaScript vide) ;
 *  4. deux collectes successives donnent le même texte (sinon : fausses alertes à chaque passage).
 *
 * Exécution : npm run verify:sources            (catalogue complet)
 *             VERIFY_URLS="https://a,https://b" npm run verify:sources
 */
import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { safeFetch } from "@/lib/collect/safe-fetch";
import { isPathAllowed } from "@/lib/collect/robots";
import { normalizeContent } from "@/lib/core/normalize";
import { sha256 } from "@/lib/core/hash";
import { CANDIDATES } from "./source-candidates";

type Verdict = { id: string; url: string; ok: boolean; reason: string; chars?: number; preview?: string };

const BLOCK_PAGE = /captcha|cloudflare|access denied|accès refusé|request unsuccessful|incapsula|enable javascript|activer javascript|are you a robot|vérification de sécurité/i;

async function verify(id: string, url: string): Promise<Verdict> {
  const u = new URL(url);
  try {
    const robots = await safeFetch(`${u.origin}/robots.txt`, { maxBytes: 300_000, timeoutMs: 10_000 }).catch(() => null);
    if (robots && robots.status === 200 && !isPathAllowed(robots.body, u.pathname + u.search)) {
      return { id, url, ok: false, reason: "Interdit par robots.txt" };
    }
    const first = await safeFetch(url);
    if (first.status >= 400) return { id, url, ok: false, reason: `HTTP ${first.status} (accès refusé ou page absente)` };
    if (!/html|xml|text/i.test(first.contentType)) return { id, url, ok: false, reason: `Type non pris en charge : ${first.contentType}` };
    const text = normalizeContent(first.body, first.contentType);
    if (BLOCK_PAGE.test(text.slice(0, 2000)) && text.length < 3000) return { id, url, ok: false, reason: "Page anti-robot ou JavaScript requis" };
    if (text.length < 400) return { id, url, ok: false, reason: `Contenu trop maigre (${text.length} caractères) : page générée en JavaScript ?`, chars: text.length };
    await new Promise((r) => setTimeout(r, 3000));
    const second = await safeFetch(url);
    const text2 = normalizeContent(second.body, second.contentType);
    if (sha256(text) !== sha256(text2)) return { id, url, ok: false, reason: "Contenu instable entre deux collectes (fausses alertes)", chars: text.length };
    return { id, url, ok: true, reason: "OK", chars: text.length, preview: text.slice(0, 400) };
  } catch (e) {
    return { id, url, ok: false, reason: (e as Error).message };
  }
}

it("vérification des sources candidates", { timeout: 15 * 60_000 }, async () => {
  const list = process.env.VERIFY_URLS
    ? process.env.VERIFY_URLS.split(",").map((url, i) => ({ id: `url${i + 1}`, url: url.trim() }))
    : CANDIDATES.map((c) => ({ id: c.id, url: c.url }));
  const results: Verdict[] = [];
  for (const c of list) {
    const v = await verify(c.id, c.url);
    results.push(v);
    console.log(`${v.ok ? "OK    " : "REFUS "} ${v.id.padEnd(22)} ${v.reason}${v.chars ? ` — ${v.chars} car.` : ""}\n       ${v.url}`);
  }
  writeFileSync("scripts/verify-sources.result.json", JSON.stringify({ checked_at: new Date().toISOString(), results }, null, 2));
});
