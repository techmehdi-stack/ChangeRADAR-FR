import { normalizeContent } from "@/lib/core/normalize";
import { safeFetch, FetchError } from "@/lib/collect/safe-fetch";
import { isPathAllowed } from "@/lib/collect/robots";
import { demoDocument } from "./demo";

export type ConnectorId = "url" | "demo" | "legifrance" | "eurlex" | "rappelconso" | "boamp";

export type SourceInput = { id: string; connector: ConnectorId; url: string | null; external_id: string | null };

export type FetchedDocument = {
  /** Contenu normalisé, prêt à être hashé et comparé. */
  content: string;
  metadata: Record<string, unknown>;
};

export type ConnectorContext = { previousVersionCount: number };

export type Connector = {
  label: string;
  available: boolean;
  fetch(source: SourceInput, ctx: ConnectorContext): Promise<FetchedDocument>;
};

export class ConnectorUnavailableError extends Error {}

async function checkRobots(url: URL): Promise<void> {
  try {
    const robots = await safeFetch(`${url.origin}/robots.txt`, { maxBytes: 200_000, timeoutMs: 8_000 });
    if (robots.status === 200 && !isPathAllowed(robots.body, url.pathname + url.search)) {
      throw new FetchError("La collecte de cette page est interdite par le fichier robots.txt du site", "robots");
    }
  } catch (e) {
    // robots.txt absent ou injoignable : on poursuit ; une interdiction explicite, elle, bloque.
    if (e instanceof FetchError && e.code === "robots") throw e;
  }
}

const urlConnector: Connector = {
  label: "Page web (URL)",
  available: true,
  async fetch(source) {
    if (!source.url) throw new FetchError("URL manquante", "invalid_url");
    const url = new URL(source.url);
    await checkRobots(url);
    const res = await safeFetch(source.url);
    if (res.status >= 400) throw new FetchError(`Le site a répondu avec le code HTTP ${res.status}`, "http_status");
    if (!/text|html|xml|json/i.test(res.contentType)) {
      throw new FetchError(`Type de document non pris en charge (${res.contentType || "inconnu"}). Le PDF n'est pas encore géré.`, "content_type");
    }
    const content = normalizeContent(res.body, res.contentType);
    if (!content) throw new FetchError("Le document récupéré est vide après normalisation", "empty");
    return { content, metadata: { final_url: res.finalUrl, http_status: res.status, content_type: res.contentType } };
  },
};

const demoConnector: Connector = {
  label: "Démonstration (document fictif)",
  available: true,
  async fetch(_source, ctx) {
    return { content: demoDocument(ctx.previousVersionCount), metadata: { demo: true } };
  },
};

function pending(label: string): Connector {
  return {
    label,
    available: false,
    async fetch() {
      throw new ConnectorUnavailableError(
        `Connecteur « ${label} » non activé : l'accès technique, la licence et les conditions de réutilisation doivent être validés avant intégration.`,
      );
    },
  };
}

export const connectors: Record<ConnectorId, Connector> = {
  url: urlConnector,
  demo: demoConnector,
  legifrance: pending("Légifrance"),
  eurlex: pending("EUR-Lex"),
  rappelconso: pending("RappelConso"),
  boamp: pending("BOAMP"),
};
