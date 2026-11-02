import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { legacyCategory, type EventDomain, type Polarity } from "./rules";
import { scoreEvent, potentialImpacts } from "./analyze";
import { exposureOf, type Exposure } from "./score";

/**
 * Analyse contextuelle par IA des événements rapprochés (après la collecte : l'IA qualifie, elle n'écarte rien).
 * Entrée : le TITRE publié, la source et la date (le contenu des articles n'est pas conservé), plus le contexte du
 * fournisseur chez le client (secteur, pays, famille d'achat, criticité, rôle). L'IA distingue ce que dit la source
 * de ce qu'elle suppose, et ne présente jamais un impact comme établi. Les scores restent calculés par le moteur
 * (gravité proposée par l'IA, bornée), pas fixés librement par le modèle.
 */
const MODEL = process.env.SUPPLIER_AI_MODEL || "claude-opus-5-5";
export const aiConfigured = () => !!process.env.ANTHROPIC_API_KEY;

const DOMAINS = ["economie_finance", "strategie_gouvernance", "commercial", "clients_contrats", "fournisseurs_partenaires", "industrie_production", "investissements", "rh_social", "technologie_innovation", "juridique_reglementaire", "environnement_rse", "geopolitique_commerce", "transport_logistique", "cybersecurite", "reputation", "fusions_acquisitions", "autre"] as const;

export const AiEventSchema = z.object({
  evenement: z.string().describe("Description factuelle de l'événement, limitée à ce que dit le titre."),
  entreprise_concernee: z.string().describe("Entreprise dont parle le titre."),
  meme_entite: z.enum(["oui", "probable", "incertain", "non"]).describe("L'entreprise du titre est-elle le fournisseur du client ?"),
  domaine: z.enum(DOMAINS),
  polarite: z.enum(["positif", "neutre", "negatif", "incertain"]),
  opportunite_ou_risque: z.enum(["risque", "opportunite", "les_deux", "neutre", "incertain"]),
  fiabilite: z.enum(["elevee", "moyenne", "faible"]),
  fiabilite_justification: z.string(),
  date_evenement: z.string().nullable().describe("Date de l'événement seulement si elle figure dans le titre, sinon null."),
  contexte: z.string().describe("Contexte utile (secteur, marché), présenté comme tel."),
  gravite: z.number().describe("Gravité ou ampleur de l'événement de 0 à 100, indépendamment du client."),
  impacts_directs: z.array(z.string()),
  impacts_indirects: z.array(z.string()),
  consequences_activite: z.array(z.string()),
  consequences_achats_supply_chain: z.array(z.string()),
  action_recommandee: z.string().nullable(),
  confiance: z.number().describe("Confiance dans cette analyse, de 0 à 100."),
  incertitudes: z.array(z.string()),
});
export type AiEvent = z.infer<typeof AiEventSchema>;

const SYSTEM = `Tu es analyste en intelligence économique et industrielle pour les acheteurs de PME. Tu analyses un événement public concernant un fournisseur d'une entreprise cliente.
Règles impératives :
- Tu ne disposes que du TITRE publié, de sa source et de sa date. Ne prétends pas avoir lu l'article.
- « evenement » ne contient que ce que dit le titre. N'invente aucun chiffre, aucune date, aucun fait.
- Tout impact ou conséquence est POTENTIEL : formule-le au conditionnel (« pourrait », « risque de »). Ne présente jamais une conséquence opérationnelle comme établie.
- Si le titre ne permet pas de dire que l'entreprise citée est bien le fournisseur du client (homonyme, filiale, autre pays), indique-le dans « meme_entite » et « incertitudes ».
- Conserve et qualifie aussi les événements positifs, neutres et les signaux faibles : un événement favorable peut être important sans être un risque.
- Tiens compte du secteur, du pays, de la taille connue et du rôle du fournisseur chez le client quand ils sont fournis.
- Listes vides plutôt que remplissage. Réponds en français.`;

export type AiInput = { title: string; source_name: string; published_at: string; supplier: { name: string; matched_name: string; country: string | null; sector: string | null; purchase_category: string | null; criticality: string; strategic_status: string; annual_purchase_amount: number | null; lead_time_days: number | null }; exposureReasons: string[] };

function prompt(i: AiInput): string {
  const s = i.supplier;
  return [
    `<evenement>`,
    `Titre : ${i.title}`,
    `Source : ${i.source_name}`,
    `Date de publication : ${i.published_at.slice(0, 10)}`,
    `</evenement>`,
    `<fournisseur_du_client>`,
    `Nom dans le référentiel du client : ${s.name} (nom cité dans le titre : ${s.matched_name})`,
    `Pays : ${s.country ?? "non renseigné"} · Secteur : ${s.sector ?? "non renseigné"} · Famille d'achat : ${s.purchase_category ?? "non renseignée"}`,
    `Criticité pour le client : ${s.criticality} · Statut : ${s.strategic_status}${s.lead_time_days != null ? ` · Délai : ${s.lead_time_days} jours` : ""}`,
    `Exposition du client : ${i.exposureReasons.join(", ") || "non renseignée"}`,
    `</fournisseur_du_client>`,
    `Analyse cet événement selon le schéma demandé.`,
  ].join("\n");
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(Number.isFinite(n) ? n : 0)));

export async function analyzeWithAi(input: AiInput, client = new Anthropic({ timeout: 90_000, maxRetries: 2 })): Promise<{ analysis: AiEvent; model: string }> {
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(AiEventSchema) },
    system: SYSTEM,
    messages: [{ role: "user", content: prompt(input) }],
  });
  if (response.stop_reason === "refusal") throw new Error("analyse refusée par le modèle");
  if (!response.parsed_output) throw new Error(`réponse non exploitable (${response.stop_reason})`);
  return { analysis: response.parsed_output, model: response.model };
}

type Pending = {
  id: string; supplier_id: string; match_status: "confirme" | "a_verifier"; match_confidence: number; matched_name: string; score_detail: Record<string, unknown>; created_at: string;
  news_articles: { title: string; source_name: string; published_at: string } | null;
  suppliers: { name: string; country: string | null; sector: string | null; purchase_category: string | null; criticality: Exposure["criticality"]; strategic_status: Exposure["strategic_status"]; annual_purchase_amount: number | null; lead_time_days: number | null } | null;
};

/**
 * Analyse IA des rapprochements récents pas encore soumis, les plus importants d'abord, dans la limite d'un budget par
 * passage (coût maîtrisé). En cas d'échec, l'analyse par règles reste en place. Sans clé : rien n'est fait.
 */
export async function analyzePendingWithAi(db: SupabaseClient, budget = Number(process.env.SUPPLIER_AI_BUDGET ?? 20), budgetMs = 90_000) {
  if (!aiConfigured() || budget <= 0) return { analyzed: 0, errors: [] as string[], skipped: aiConfigured() ? "budget nul" : "ANTHROPIC_API_KEY non configurée : analyse par règles" };
  const started = Date.now();
  const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const { data } = await db.from("supplier_news")
    .select("id, supplier_id, match_status, match_confidence, matched_name, score_detail, created_at, news_articles(title, source_name, published_at), suppliers(name, country, sector, purchase_category, criticality, strategic_status, annual_purchase_amount, lead_time_days)")
    .is("ai_attempted_at", null).neq("user_status", "ecarte").gte("created_at", since)
    .order("importance", { ascending: false }).limit(budget);
  let analyzed = 0;
  const errors: string[] = [];
  const client = new Anthropic({ timeout: 90_000, maxRetries: 2 });
  for (const n of (data ?? []) as unknown as Pending[]) {
    if (Date.now() - started > budgetMs || !n.news_articles || !n.suppliers) break;
    const now = new Date().toISOString();
    const reasons = Array.isArray(n.score_detail?.motifs_exposition) ? (n.score_detail.motifs_exposition as string[]) : [];
    try {
      const { analysis: ai, model } = await analyzeWithAi({ ...n.news_articles, supplier: { ...n.suppliers, matched_name: n.matched_name }, exposureReasons: reasons }, client);
      const exposure = typeof n.score_detail?.exposition === "number" ? (n.score_detail.exposition as number) : exposureOf({ ...n.suppliers, spendShare: null, soleSourceProducts: 0 }).value;
      const reliability = typeof n.score_detail?.fiabilite_source === "number" ? (n.score_detail.fiabilite_source as number) : 60;
      const coverage = typeof n.score_detail?.couverture === "number" ? (n.score_detail.couverture as number) : 1;
      // Identité incertaine selon l'IA : le rapprochement repasse « à vérifier » (jamais critique), sans être écarté.
      const matchStatus = ai.meme_entite === "oui" || ai.meme_entite === "probable" ? n.match_status : "a_verifier";
      const confidence = Math.min(n.match_confidence, clamp(ai.confiance));
      const domain = ai.domaine as EventDomain;
      const polarity = ai.polarite as Polarity;
      const ageDays = (Date.now() - new Date(n.news_articles.published_at).getTime()) / 86_400_000;
      const { importance, impact } = scoreEvent({ domain, polarity, severity: clamp(ai.gravite), reliability, ageDays, coverage, exposure, confidence, matchStatus });
      const hypotheses = [...ai.impacts_directs, ...ai.impacts_indirects, ...ai.consequences_activite, ...ai.consequences_achats_supply_chain].map((h) => `${h}`);
      const { error } = await db.from("supplier_news").update({
        event_domain: domain, polarity, signal: ai.opportunite_ou_risque, risk_category: legacyCategory(domain, polarity),
        importance: importance.score, importance_level: importance.level, score: impact.score, level: impact.level, confidence, match_status: matchStatus,
        context: ai.contexte, hypotheses: hypotheses.length ? hypotheses : undefined, recommendation: ai.action_recommandee,
        impacts: potentialImpacts(domain, exposure, polarity),
        score_detail: { ...n.score_detail, importance: importance.detail, impact: impact.detail, gravite_evenement: clamp(ai.gravite), source_gravite: "ia" },
        ai_analysis: ai, ai_model: model, ai_attempted_at: now, analysis_method: "ia",
      }).eq("id", n.id);
      if (error) throw new Error(error.message);
      analyzed += 1;
    } catch (e) {
      const msg = e instanceof Anthropic.RateLimitError ? "limite de débit du service IA" : e instanceof Anthropic.AuthenticationError ? "clé API refusée" : e instanceof Anthropic.APIError ? `erreur ${e.status ?? "réseau"} du service IA` : (e as Error).message;
      errors.push(`${n.id} : ${msg}`);
      await db.from("supplier_news").update({ ai_attempted_at: now }).eq("id", n.id);
      if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.AuthenticationError) break;
    }
  }
  return { analyzed, errors, model: MODEL };
}
