import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import { isIP, type LookupFunction } from "node:net";
import { isBlockedAddress } from "./ip";

export class FetchError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
  }
}

export type SafeFetchOptions = {
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
  userAgent?: string;
};

export type SafeFetchResult = { status: number; body: string; contentType: string; finalUrl: string };

const DEFAULTS = { maxBytes: 2_000_000, timeoutMs: 15_000, maxRedirects: 3 };

export function userAgent(): string {
  return `ChangeRadarBot/0.1 (+${process.env.APP_URL ?? "http://localhost:3000"})`;
}

/** Valide une URL de collecte : http(s) uniquement, ports standard, pas d'identifiants, pas d'IP privée. */
export function validateCollectUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new FetchError("URL invalide", "invalid_url");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new FetchError("Seuls les protocoles http et https sont autorisés", "protocol");
  }
  if (url.username || url.password) throw new FetchError("Les identifiants dans l'URL sont interdits", "credentials");
  if (url.port && url.port !== "80" && url.port !== "443") throw new FetchError("Port non autorisé", "port");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new FetchError("Adresse locale interdite", "private_address");
  }
  if (isIP(host) && isBlockedAddress(host)) throw new FetchError("Adresse privée ou réservée interdite", "private_address");
  return url;
}

/**
 * Résolution DNS vérifiée au moment même de la connexion : empêche le contournement
 * par « DNS rebinding » (le nom résout vers une IP publique puis privée).
 */
const guardedLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    const list = addresses as dns.LookupAddress[];
    const blocked = list.find((a) => isBlockedAddress(a.address));
    if (blocked || list.length === 0) {
      return callback(new FetchError("Adresse privée ou réservée interdite", "private_address"), "", 4);
    }
    if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

function requestOnce(url: URL, opts: Required<SafeFetchOptions>): Promise<SafeFetchResult & { location?: string }> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(
      url,
      {
        method: "GET",
        lookup: guardedLookup,
        timeout: opts.timeoutMs,
        headers: { "User-Agent": opts.userAgent, Accept: "text/html,application/xhtml+xml,text/plain,application/xml;q=0.9,*/*;q=0.5" },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const contentType = String(res.headers["content-type"] ?? "");
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          return resolve({ status, body: "", contentType, finalUrl: url.toString(), location: res.headers.location });
        }
        const declared = Number(res.headers["content-length"] ?? 0);
        if (declared > opts.maxBytes) {
          res.destroy();
          return reject(new FetchError("Document trop volumineux", "too_large"));
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > opts.maxBytes) {
            res.destroy();
            reject(new FetchError("Document trop volumineux", "too_large"));
          } else chunks.push(c);
        });
        res.on("end", () => resolve({ status, body: Buffer.concat(chunks).toString("utf8"), contentType, finalUrl: url.toString() }));
        res.on("error", reject);
      },
    );
    // Durée totale bornée, en plus du délai d'inactivité du socket.
    const timer = setTimeout(() => req.destroy(new FetchError("Délai de collecte dépassé", "timeout")), opts.timeoutMs);
    req.on("timeout", () => req.destroy(new FetchError("Délai de collecte dépassé", "timeout")));
    req.on("error", (e) => reject(e instanceof FetchError ? e : new FetchError(`Erreur réseau : ${e.message}`, "network")));
    req.on("close", () => clearTimeout(timer));
    req.end();
  });
}

export async function safeFetch(rawUrl: string, options: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const opts = { ...DEFAULTS, userAgent: userAgent(), ...options } as Required<SafeFetchOptions>;
  let url = validateCollectUrl(rawUrl);
  for (let i = 0; i <= opts.maxRedirects; i++) {
    const res = await requestOnce(url, opts);
    if (!res.location) return res;
    // Chaque redirection est revalidée (protocole, port, adresse).
    url = validateCollectUrl(new URL(res.location, url).toString());
  }
  throw new FetchError("Trop de redirections", "redirects");
}
