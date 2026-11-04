import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { OPEN_STATUSES, isOverdue } from "@/lib/impact/labels";
import { coverageDays } from "@/lib/supply-alerts/engine";
import { RefRegistry } from "./refs";

/**
 * Outils de lecture de l'assistant (CDC 6.5). Le modèle n'a aucun accès direct à la base : il ne
 * peut appeler que ces fonctions, en lecture seule, exécutées avec la session de l'utilisateur (RLS)
 * et filtrées sur son organisation. Chaque objet renvoyé reçoit une référence courte (« E1 », « F2 »…)
 * enregistrée côté serveur : une réponse ne peut citer que ces références.
 */
export type ToolContext = { db: SupabaseClient; orgId: string; refs: RefRegistry; today: string };

const MAX_TEXT = 700;
const cut = (s: string | null | undefined, n = MAX_TEXT) => (s && s.length > n ? `${s.slice(0, n)}…` : s ?? null);
const limit = (n: number | null | undefined, def = 10, max = 25) => Math.min(Math.max(Math.trunc(n ?? def), 1), max);
// Les jokers de ilike sont neutralisés : la recherche est littérale.
const like = (s: string) => `%${s.replace(/[\\%_,()]/g, " ").trim()}%`;
const uuid = z.string().uuid();
const nullableStr = { type: ["string", "null"] } as const;
const nullableInt = { type: ["integer", "null"] } as const;

function obj(properties: Record<string, unknown>): Anthropic.Tool["input_schema"] {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}

export const TOOL_DEFINITIONS: Anthropic.Tool[] = [
  {
    name: "synthese_organisation",
    description: "Indicateurs globaux de l'organisation : événements analysés par niveau, fournisseurs sous vigilance, actions ouvertes et en retard, alertes nouvelles. À utiliser pour une vue d'ensemble.",
    strict: true,
    input_schema: obj({}),
  },
  {
    name: "rechercher_evenements",
    description: "Événements externes (réglementaires, géopolitiques, économiques…) avec l'analyse d'impact propre à l'organisation (score 0-100, niveau, correspondance). Tri par score décroissant. Une recherche par texte inclut aussi les événements non analysés pour l'organisation.",
    strict: true,
    input_schema: obj({
      texte: { ...nullableStr, description: "Mots du titre, ou null" },
      niveau: { type: ["string", "null"], enum: ["critique", "eleve", "modere", "faible", null], description: "Niveau d'impact minimal, ou null" },
      limite: { ...nullableInt, description: "1 à 25 (défaut 10)" },
    }),
  },
  {
    name: "detail_evenement",
    description: "Détail d'un événement : description, dates, source, calcul du score (composantes et pondérations), justification, incertitudes, entités internes rapprochées et recommandations.",
    strict: true,
    input_schema: obj({ id: { type: "string", description: "Identifiant (uuid) de l'événement" } }),
  },
  {
    name: "rechercher_fournisseurs",
    description: "Fournisseurs de l'organisation : pays, criticité, statut stratégique, achats annuels, délai, niveau de vigilance financière (aucun / surveiller / alerte).",
    strict: true,
    input_schema: obj({
      texte: { ...nullableStr, description: "Nom ou SIREN, ou null" },
      vigilance: { type: ["string", "null"], enum: ["alerte", "surveiller", "aucun", null] },
      limite: nullableInt,
    }),
  },
  {
    name: "detail_fournisseur",
    description: "Détail d'un fournisseur : signaux de santé financière (BODACC, Sirene), articles fournis, total des achats sur 12 mois, événements externes qui le concernent.",
    strict: true,
    input_schema: obj({ id: { type: "string", description: "Identifiant (uuid) du fournisseur" } }),
  },
  {
    name: "stocks_articles",
    description: "Articles et dernier état de stock par site : quantité disponible, stock de sécurité, consommation moyenne, délai, couverture calculée en jours (disponible / consommation moyenne).",
    strict: true,
    input_schema: obj({
      texte: { ...nullableStr, description: "Référence ou désignation, ou null" },
      sous_stock_securite: { type: ["boolean", "null"], description: "true : seulement les stocks sous le stock de sécurité" },
      limite: nullableInt,
    }),
  },
  {
    name: "achats",
    description: "Montants et quantités d'achats agrégés par fournisseur, par article ou par mois, éventuellement filtrés.",
    strict: true,
    input_schema: obj({
      regroupement: { type: "string", enum: ["fournisseur", "article", "mois"] },
      fournisseur_id: { ...nullableStr, description: "uuid ou null" },
      article_id: { ...nullableStr, description: "uuid ou null" },
      depuis: { ...nullableStr, description: "Date AAAA-MM-JJ ou null (défaut : 12 derniers mois)" },
    }),
  },
  {
    name: "lister_actions",
    description: "Actions du centre de pilotage : statut, priorité, responsable, échéance, retard, objets liés.",
    strict: true,
    input_schema: obj({
      vue: { type: "string", enum: ["ouvertes", "retard", "terminees", "toutes"] },
      texte: nullableStr,
      limite: nullableInt,
    }),
  },
  {
    name: "lister_alertes",
    description: "Alertes de changement détectées sur les sources surveillées par l'organisation (nouveaux documents, modifications).",
    strict: true,
    input_schema: obj({
      statut: { type: ["string", "null"], enum: ["nouveau", "a_examiner", "traite", "ignore", null] },
      limite: nullableInt,
    }),
  },
];

const LEVEL_RANK: Record<string, number> = { faible: 0, modere: 1, eleve: 2, critique: 3 };

type Input = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null);
const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

async function syntheseOrganisation(ctx: ToolContext) {
  const { db, orgId, today } = ctx;
  const [analyses, suppliers, actions, alerts] = await Promise.all([
    db.from("impact_analyses").select("level, status").eq("organization_id", orgId).limit(5000),
    db.from("suppliers").select("vigilance, monitored").eq("organization_id", orgId).limit(5000),
    db.from("action_plans").select("status, due_date").eq("organization_id", orgId).limit(5000),
    db.from("alerts").select("status").eq("organization_id", orgId).limit(5000),
  ]);
  const count = <T,>(rows: T[] | null, f: (r: T) => boolean) => (rows ?? []).filter(f).length;
  const a = analyses.data ?? [];
  return {
    ref: ctx.refs.add("indicateurs", "synthese", "Indicateurs de l'organisation", "/tableau-de-bord"),
    date_du_jour: today,
    evenements_analyses: {
      total: a.length,
      par_niveau: Object.fromEntries(["critique", "eleve", "modere", "faible"].map((l) => [l, count(a, (r) => r.level === l)])),
      ecartes: count(a, (r) => r.status === "ecartee"),
    },
    fournisseurs: {
      total: suppliers.data?.length ?? 0,
      surveilles: count(suppliers.data, (r) => r.monitored),
      vigilance_alerte: count(suppliers.data, (r) => r.monitored && r.vigilance === "alerte"),
      vigilance_surveiller: count(suppliers.data, (r) => r.monitored && r.vigilance === "surveiller"),
    },
    actions: {
      ouvertes: count(actions.data, (r) => (OPEN_STATUSES as readonly string[]).includes(r.status)),
      en_retard: count(actions.data, (r) => isOverdue(r.due_date, r.status, today)),
      terminees: count(actions.data, (r) => r.status === "termine"),
    },
    alertes_sources: { nouvelles: count(alerts.data, (r) => r.status === "nouveau"), total: alerts.data?.length ?? 0 },
    note: "Comptages calculés directement sur la base de l'organisation.",
  };
}

type EventRow = { id: string; title: string; category: string; source_id: string; published_at: string | null; effective_at: string | null; severity: number; confidence: number; summary: string | null };
const EVENT_COLS = "id, title, category, source_id, published_at, effective_at, severity, confidence, summary";

async function rechercherEvenements(ctx: ToolContext, input: Input) {
  const { db, orgId, refs } = ctx;
  const texte = str(input.texte);
  const niveau = typeof input.niveau === "string" && input.niveau in LEVEL_RANK ? input.niveau : null;
  const n = limit(int(input.limite));
  let q = db
    .from("impact_analyses")
    .select(`id, score, level, match_level, status, event:external_events!inner(${EVENT_COLS})`)
    .eq("organization_id", orgId)
    .neq("status", "ecartee")
    .order("score", { ascending: false })
    .limit(n);
  if (niveau) q = q.in("level", Object.keys(LEVEL_RANK).filter((l) => LEVEL_RANK[l] >= LEVEL_RANK[niveau]));
  if (texte) q = q.ilike("event.title", like(texte));
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const rows = (data ?? []).map((r) => {
    const e = r.event as unknown as EventRow;
    return {
      ref: refs.add("evenement", e.id, e.title, `/radar/${e.id}`), id: e.id, titre: e.title, categorie: e.category, source: e.source_id,
      publie_le: e.published_at, application_le: e.effective_at, gravite_source: e.severity, confiance_classification: e.confidence,
      resume: cut(e.summary, 400), analyse: { score: r.score, niveau: r.level, correspondance: r.match_level, statut: r.status },
    };
  });
  let nonAnalyses: unknown[] = [];
  if (texte) {
    const seen = new Set(rows.map((r) => r.id));
    const { data: ev } = await db.from("external_events").select(EVENT_COLS).ilike("title", like(texte)).order("published_at", { ascending: false }).limit(n);
    nonAnalyses = (ev ?? []).filter((e) => !seen.has(e.id)).map((e) => ({
      ref: refs.add("evenement", e.id, e.title, `/radar/${e.id}`), id: e.id, titre: e.title, categorie: e.category, source: e.source_id,
      publie_le: e.published_at, resume: cut(e.summary, 300), analyse: null,
    }));
  }
  return { evenements_analyses: rows, evenements_sans_analyse_pour_l_organisation: nonAnalyses };
}

async function detailEvenement(ctx: ToolContext, input: Input) {
  const { db, orgId, refs } = ctx;
  const id = uuid.safeParse(input.id);
  if (!id.success) return { erreur: "Identifiant d'événement invalide." };
  const { data: e } = await db.from("external_events").select(`${EVENT_COLS}, description, source_url, countries, sectors, uncertainties`).eq("id", id.data).maybeSingle();
  if (!e) return { erreur: "Événement introuvable." };
  const ref = refs.add("evenement", e.id, e.title, `/radar/${e.id}`);
  const { data: a } = await db
    .from("impact_analyses")
    .select("id, score, level, match_level, status, severity_score, exposure_score, urgency_score, operational_impact_score, confidence_score, calculation, explanation, uncertainties, computed_at")
    .eq("organization_id", orgId).eq("event_id", e.id).maybeSingle();
  let entites: unknown[] = [];
  let recommandations: unknown[] = [];
  if (a) {
    const [{ data: ent }, { data: rec }] = await Promise.all([
      db.from("impact_entities").select("entity_type, entity_id, entity_label, match_method, match_confidence, justification, impact_dimensions").eq("analysis_id", a.id).limit(30),
      db.from("recommendations").select("id, title, description, priority, rationale").eq("analysis_id", a.id).limit(15),
    ]);
    entites = (ent ?? []).map((x) => ({
      ref: x.entity_type === "supplier" && uuid.safeParse(x.entity_id).success ? refs.add("fournisseur", x.entity_id, x.entity_label, `/fournisseurs/${x.entity_id}`)
        : x.entity_type === "product" ? refs.add("article", x.entity_id, x.entity_label, `/donnees?onglet=articles&q=${encodeURIComponent(x.entity_label)}`) : null,
      type: x.entity_type, libelle: x.entity_label, id: x.entity_id, methode: x.match_method, correspondance: x.match_confidence, justification: cut(x.justification, 300), dimensions: x.impact_dimensions,
    }));
    recommandations = (rec ?? []).map((r) => ({
      ref: refs.add("recommandation", r.id, r.title, `/radar/${e.id}#recommandations`), id: r.id, titre: r.title, description: cut(r.description, 400), priorite: r.priority, justification: cut(r.rationale, 300),
    }));
  }
  return {
    ref, id: e.id, titre: e.title, categorie: e.category, source: e.source_id, url_source: e.source_url, publie_le: e.published_at, application_le: e.effective_at,
    pays: e.countries, secteurs: e.sectors, description: cut(e.description, 1500), resume: cut(e.summary, 600), incertitudes_classification: e.uncertainties,
    analyse: a ? {
      score: a.score, niveau: a.level, correspondance: a.match_level, statut: a.status, calcule_le: a.computed_at,
      composantes: { gravite: a.severity_score, exposition: a.exposure_score, urgence: a.urgency_score, impact_operationnel: a.operational_impact_score, confiance: a.confidence_score },
      ponderations: { gravite: 0.25, exposition: 0.3, urgence: 0.2, impact_operationnel: 0.15, confiance: 0.1 },
      detail_calcul: a.calculation, explication: cut(a.explanation, 1200), incertitudes: a.uncertainties,
    } : null,
    entites_concernees: entites,
    recommandations,
  };
}

const SUPPLIER_COLS = "id, name, siren, country, sector, category, criticality, strategic_status, annual_purchase_amount, lead_time_days, monitored, vigilance, last_checked_at";

async function rechercherFournisseurs(ctx: ToolContext, input: Input) {
  const { db, orgId, refs } = ctx;
  const texte = str(input.texte);
  let q = db.from("suppliers").select(SUPPLIER_COLS).eq("organization_id", orgId).order("annual_purchase_amount", { ascending: false, nullsFirst: false }).limit(limit(int(input.limite)));
  if (texte) q = /^\d{9}$/.test(texte) ? q.eq("siren", texte) : q.ilike("name", like(texte));
  if (typeof input.vigilance === "string") q = q.eq("vigilance", input.vigilance).eq("monitored", true);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return {
    fournisseurs: (data ?? []).map((s) => ({
      ref: refs.add("fournisseur", s.id, s.name, `/fournisseurs/${s.id}`), id: s.id, nom: s.name, siren: s.siren, pays: s.country, secteur: s.sector, categorie: s.category,
      criticite: s.criticality, statut_strategique: s.strategic_status, achats_annuels_eur: s.annual_purchase_amount, delai_jours: s.lead_time_days,
      vigilance_financiere: s.monitored ? s.vigilance : "non surveillé", derniere_verification: s.last_checked_at,
    })),
  };
}

async function detailFournisseur(ctx: ToolContext, input: Input) {
  const { db, orgId, refs, today } = ctx;
  const id = uuid.safeParse(input.id);
  if (!id.success) return { erreur: "Identifiant de fournisseur invalide." };
  const { data: s } = await db.from("suppliers").select(SUPPLIER_COLS).eq("organization_id", orgId).eq("id", id.data).maybeSingle();
  if (!s) return { erreur: "Fournisseur introuvable dans votre organisation." };
  const since = new Date(new Date(today).getTime() - 365 * 86400_000).toISOString().slice(0, 10);
  const [{ data: signals }, { data: links }, { data: buys }, { data: impacts }] = await Promise.all([
    db.from("supplier_events").select("kind, severity, title, detail, event_date, source, url").eq("organization_id", orgId).eq("supplier_id", s.id).eq("is_baseline", false).order("event_date", { ascending: false }).limit(10),
    db.from("supplier_products").select("relationship_type, product:products(id, reference, name, criticality)").eq("organization_id", orgId).eq("supplier_id", s.id).limit(30),
    db.from("purchases").select("amount").eq("organization_id", orgId).eq("supplier_id", s.id).gte("purchase_date", since).limit(10000),
    db.from("impact_entities").select("match_confidence, justification, analysis:impact_analyses!inner(score, level, status, event:external_events(id, title))").eq("organization_id", orgId).eq("entity_type", "supplier").eq("entity_id", s.id).limit(15),
  ]);
  return {
    ref: refs.add("fournisseur", s.id, s.name, `/fournisseurs/${s.id}`), id: s.id, nom: s.name, siren: s.siren, pays: s.country, criticite: s.criticality,
    statut_strategique: s.strategic_status, achats_annuels_declares_eur: s.annual_purchase_amount, delai_jours: s.lead_time_days,
    vigilance_financiere: s.monitored ? s.vigilance : "non surveillé (pas de SIREN suivi)",
    signaux_financiers: (signals ?? []).map((x) => ({ type: x.kind, gravite: x.severity, titre: x.title, detail: cut(x.detail, 300), date: x.event_date, source: x.source, url: x.url })),
    articles_fournis: (links ?? []).map((l) => {
      const p = l.product as unknown as { id: string; reference: string; name: string; criticality: string } | null;
      return p && { ref: refs.add("article", p.id, `${p.reference} — ${p.name}`, `/donnees?onglet=articles&q=${encodeURIComponent(p.reference)}`), reference: p.reference, nom: p.name, criticite: p.criticality, relation: l.relationship_type };
    }).filter(Boolean),
    achats_12_mois: { depuis: since, nombre: buys?.length ?? 0, montant_eur: Math.round((buys ?? []).reduce((t, b) => t + Number(b.amount ?? 0), 0) * 100) / 100 },
    evenements_concernant_ce_fournisseur: (impacts ?? []).map((x) => {
      const an = x.analysis as unknown as { score: number; level: string; status: string; event: { id: string; title: string } | null };
      return an.event && { ref: refs.add("evenement", an.event.id, an.event.title, `/radar/${an.event.id}`), titre: an.event.title, score: an.score, niveau: an.level, correspondance: x.match_confidence, justification: cut(x.justification, 250) };
    }).filter(Boolean),
  };
}

async function stocksArticles(ctx: ToolContext, input: Input) {
  const { db, orgId, refs } = ctx;
  const texte = str(input.texte);
  const n = limit(int(input.limite), 15, 40);
  let pq = db.from("products").select("id, reference, name, category, criticality, country_of_origin, purchase_price, unit").eq("organization_id", orgId).order("reference").limit(500);
  if (texte) pq = pq.or(`reference.ilike.${like(texte)},name.ilike.${like(texte)}`);
  const { data: products, error } = await pq;
  if (error) throw new Error(error.message);
  if (!products?.length) return { articles: [], note: "Aucun article trouvé." };
  const { data: stocks } = await db
    .from("stock_records")
    .select("product_id, available_quantity, safety_stock, average_consumption, lead_time_days, snapshot_date, site:industrial_sites(name)")
    .eq("organization_id", orgId).in("product_id", products.map((p) => p.id)).order("snapshot_date", { ascending: false }).limit(2000);
  // Dernier relevé par article et par site.
  const latest = new Map<string, NonNullable<typeof stocks>[number]>();
  for (const s of stocks ?? []) {
    const k = `${s.product_id}:${(s.site as unknown as { name: string } | null)?.name ?? "-"}`;
    if (!latest.has(k)) latest.set(k, s);
  }
  const rows = products.map((p) => {
    const st = [...latest.values()].filter((s) => s.product_id === p.id).map((s) => {
      const avail = Number(s.available_quantity ?? 0);
      const conso = s.average_consumption == null ? null : Number(s.average_consumption);
      return {
        site: (s.site as unknown as { name: string } | null)?.name ?? null, releve_du: s.snapshot_date, disponible: avail, stock_securite: s.safety_stock, consommation_moyenne: conso,
        delai_jours: s.lead_time_days, couverture_jours: coverageDays(avail, conso),
        sous_stock_securite: s.safety_stock != null && avail < Number(s.safety_stock),
      };
    });
    return { p, st };
  }).filter(({ st }) => (input.sous_stock_securite === true ? st.some((s) => s.sous_stock_securite) : true)).slice(0, n);
  return {
    articles: rows.map(({ p, st }) => ({
      ref: refs.add("article", p.id, `${p.reference} — ${p.name}`, `/donnees?onglet=articles&q=${encodeURIComponent(p.reference)}`), id: p.id, reference: p.reference, nom: p.name,
      categorie: p.category, criticite: p.criticality, origine: p.country_of_origin, prix_achat: p.purchase_price, unite: p.unit, stocks: st.length ? st : "aucun relevé de stock",
    })),
    methode: "couverture_jours = disponible / consommation_moyenne (même unité de temps que la consommation importée).",
  };
}

async function achats(ctx: ToolContext, input: Input) {
  const { db, orgId, refs, today } = ctx;
  const group = input.regroupement === "article" || input.regroupement === "mois" ? input.regroupement : "fournisseur";
  const depuis = typeof input.depuis === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.depuis) ? input.depuis : new Date(new Date(today).getTime() - 365 * 86400_000).toISOString().slice(0, 10);
  let q = db.from("purchases").select("amount, quantity, purchase_date, supplier:suppliers(id, name), product:products(id, reference, name)").eq("organization_id", orgId).gte("purchase_date", depuis).limit(20000);
  const sid = uuid.safeParse(input.fournisseur_id);
  const pid = uuid.safeParse(input.article_id);
  if (sid.success) q = q.eq("supplier_id", sid.data);
  if (pid.success) q = q.eq("product_id", pid.data);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const groups = new Map<string, { cle: string; ref: string | null; montant_eur: number; quantite: number; lignes: number }>();
  for (const r of data ?? []) {
    const s = r.supplier as unknown as { id: string; name: string } | null;
    const p = r.product as unknown as { id: string; reference: string; name: string } | null;
    const [key, ref] = group === "mois" ? [String(r.purchase_date).slice(0, 7), null]
      : group === "article" ? (p ? [`${p.reference} — ${p.name}`, refs.add("article", p.id, `${p.reference} — ${p.name}`, `/donnees?onglet=articles&q=${encodeURIComponent(p.reference)}`)] : ["(sans article)", null])
      : s ? [s.name, refs.add("fournisseur", s.id, s.name, `/fournisseurs/${s.id}`)] : ["(sans fournisseur)", null];
    const g = groups.get(key) ?? { cle: key, ref, montant_eur: 0, quantite: 0, lignes: 0 };
    g.montant_eur += Number(r.amount ?? 0); g.quantite += Number(r.quantity ?? 0); g.lignes += 1;
    groups.set(key, g);
  }
  const list = [...groups.values()].map((g) => ({ ...g, montant_eur: Math.round(g.montant_eur * 100) / 100 }));
  list.sort((a, b) => (group === "mois" ? a.cle.localeCompare(b.cle) : b.montant_eur - a.montant_eur));
  const total = list.reduce((t, g) => t + g.montant_eur, 0);
  return { ref: refs.add("indicateurs", `achats:${group}:${depuis}:${sid.success ? sid.data : ""}:${pid.success ? pid.data : ""}`, `Achats par ${group} depuis le ${depuis}`, "/donnees?onglet=achats"), depuis, regroupement: group, total_eur: Math.round(total * 100) / 100, lignes_achat: data?.length ?? 0, groupes: list.slice(0, 40), tronque: list.length > 40 };
}

async function listerActions(ctx: ToolContext, input: Input) {
  const { db, orgId, refs, today } = ctx;
  let q = db
    .from("action_plans")
    .select("id, title, status, priority, due_date, source, owner_id, event:external_events(title), supplier:suppliers(name)")
    .eq("organization_id", orgId).order("due_date", { ascending: true, nullsFirst: false }).limit(limit(int(input.limite), 15, 40));
  if (input.vue === "ouvertes") q = q.in("status", OPEN_STATUSES as unknown as string[]);
  if (input.vue === "retard") q = q.in("status", OPEN_STATUSES as unknown as string[]).lt("due_date", today);
  if (input.vue === "terminees") q = q.eq("status", "termine");
  const texte = str(input.texte);
  if (texte) q = q.ilike("title", like(texte));
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const ownerIds = [...new Set((data ?? []).map((a) => a.owner_id).filter(Boolean))] as string[];
  const { data: people } = ownerIds.length ? await db.from("profiles").select("id, full_name, email").in("id", ownerIds) : { data: [] };
  return {
    actions: (data ?? []).map((a) => {
      const owner = (people ?? []).find((p) => p.id === a.owner_id);
      return {
        ref: refs.add("action", a.id, a.title, `/actions/${a.id}`), titre: a.title, statut: a.status, priorite: a.priority, echeance: a.due_date,
        en_retard: isOverdue(a.due_date, a.status, today), responsable: owner ? owner.full_name || owner.email : "non attribuée", origine: a.source,
        evenement: (a.event as unknown as { title: string } | null)?.title ?? null, fournisseur: (a.supplier as unknown as { name: string } | null)?.name ?? null,
      };
    }),
  };
}

async function listerAlertes(ctx: ToolContext, input: Input) {
  const { db, orgId, refs } = ctx;
  let q = db.from("alerts").select("id, title, change_type, severity_label, status, created_at, source:sources(name)").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(limit(int(input.limite)));
  if (typeof input.statut === "string") q = q.eq("status", input.statut);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return {
    alertes: (data ?? []).map((a) => ({
      ref: refs.add("alerte", a.id, a.title, `/alertes/${a.id}`), titre: a.title, type: a.change_type === "new_document" ? "nouveau document" : "modification",
      importance: a.severity_label, statut: a.status, detectee_le: a.created_at, source: (a.source as unknown as { name: string } | null)?.name ?? null,
    })),
  };
}

const HANDLERS: Record<string, (ctx: ToolContext, input: Input) => Promise<unknown>> = {
  synthese_organisation: (ctx) => syntheseOrganisation(ctx),
  rechercher_evenements: rechercherEvenements,
  detail_evenement: detailEvenement,
  rechercher_fournisseurs: rechercherFournisseurs,
  detail_fournisseur: detailFournisseur,
  stocks_articles: stocksArticles,
  achats,
  lister_actions: listerActions,
  lister_alertes: listerAlertes,
};

/** Exécute un outil ; une erreur est renvoyée au modèle comme résultat en erreur, jamais masquée. */
export async function runTool(ctx: ToolContext, name: string, input: unknown): Promise<{ content: string; isError: boolean }> {
  const handler = HANDLERS[name];
  if (!handler) return { content: `Outil inconnu : ${name}`, isError: true };
  try {
    const result = await handler(ctx, input && typeof input === "object" ? (input as Input) : {});
    return { content: JSON.stringify(result), isError: false };
  } catch (e) {
    return { content: `Erreur de lecture : ${(e as Error).message}`, isError: true };
  }
}
