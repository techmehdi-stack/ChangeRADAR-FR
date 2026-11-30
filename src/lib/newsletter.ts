import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultMailer, type Email, type Mailer } from "@/lib/email";
import { GUIDES } from "@/lib/guides";
import { letterSector, type LetterSector } from "@/lib/newsletter-sectors";
import { LEGAL } from "@/lib/legal";
import { loadAllMaterials, materialSlug, SOURCE_LABEL, THEME_PAGES } from "@/lib/public-pages";
import type { MaterialView } from "@/lib/prices/store";
import { OFFICIAL_TEXT_SOURCES } from "@/lib/site-stats";

/**
 * Lettre de veille mensuelle (gratuite, sur inscription, double confirmation).
 * Contenu : uniquement des données publiques déjà affichées sur le site (titres, dates et liens des textes officiels,
 * variations des indices de prix, échéances des guides). Rien n'est rédigé ni inventé pour la lettre.
 * Calendrier : aperçu envoyé à l'éditeur la veille, puis envoi le premier mardi du mois pour le mois écoulé.
 */

/** Information affichée à l'inscription, enregistrée avec l'adresse (preuve du consentement). */
export const NEWSLETTER_CONSENT =
  "En vous inscrivant, vous acceptez de recevoir la lettre de veille de ShiftScope, une fois par mois. Désinscription en un clic dans chaque lettre. Votre adresse n'est ni revendue ni utilisée à d'autres fins.";

/** Une inscription non confirmée est supprimée après ce délai (en jours). */
export const PENDING_DAYS = 30;
/** Envois par exécution de la tâche (limite de durée sur l'hébergeur) ; la suite part au passage suivant. */
export const BATCH = 200;

// ---------------------------------------------------------------- Liens signés (confirmation, désinscription)

type Purpose = "confirmer" | "desinscrire" | "secteur";

function secret(): string {
  const s = process.env.NEWSLETTER_SECRET || process.env.CRON_SECRET;
  if (!s) throw new Error("Variable NEWSLETTER_SECRET (ou CRON_SECRET) absente : liens de la lettre impossibles à signer.");
  return s;
}

/** Jeton d'un lien (HMAC de l'identifiant) : rien à stocker, impossible à deviner sans la clé du serveur. */
export function newsletterToken(purpose: Purpose, id: string, key = secret()): string {
  return createHmac("sha256", key).update(`lettre:${purpose}:${id}`).digest("base64url").slice(0, 32);
}

export function checkNewsletterToken(purpose: Purpose, id: unknown, token: unknown, key = secret()): id is string {
  if (typeof id !== "string" || typeof token !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return false;
  const a = Buffer.from(newsletterToken(purpose, id, key));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

const link = (base: string, path: string, purpose: Purpose, id: string, key?: string) => `${base}${path}?id=${id}&t=${newsletterToken(purpose, id, key)}`;
export const confirmUrl = (base: string, id: string, key?: string) => link(base, "/lettre/confirmer", "confirmer", id, key);
export const unsubscribeUrl = (base: string, id: string, key?: string) => link(base, "/lettre/desinscription", "desinscrire", id, key);
/** Choix ou changement du secteur d'activité, depuis chaque lettre (sans compte ni mot de passe). */
export const sectorUrl = (base: string, id: string, key?: string) => link(base, "/lettre/secteur", "secteur", id, key);
/** Désinscription en un clic depuis la messagerie (en-tête List-Unsubscribe, RFC 8058). */
export const oneClickUrl = (base: string, id: string, key?: string) => link(base, "/api/lettre/desinscription", "desinscrire", id, key);

// ---------------------------------------------------------------- Calendrier

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const monthKey = (year: number, month0: number) => {
  const d = new Date(Date.UTC(year, month0, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};

/** Premier mardi d'un mois (UTC). */
export function firstTuesday(year: number, month0: number): Date {
  const d = new Date(Date.UTC(year, month0, 1));
  d.setUTCDate(1 + ((2 - d.getUTCDay() + 7) % 7));
  return d;
}

/** « octobre 2026 » */
export const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Que faire aujourd'hui (fonction pure, testée) : « apercu » la veille du premier mardi, « envoi » à partir du premier
 * mardi (reprise les jours suivants si besoin), pour le numéro du mois écoulé. Sinon rien.
 */
export function newsletterPhase(now: Date): { phase: "apercu" | "envoi"; month: string; sendOn: string } | null {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const today = ymd(now);
  // Aperçu : la veille du premier mardi de ce mois-ci ou du mois prochain (le 1er peut être un mardi).
  for (const offset of [0, 1]) {
    const ft = firstTuesday(y, m + offset);
    const eve = new Date(ft.getTime() - 86_400_000);
    if (ymd(eve) === today) return { phase: "apercu", month: monthKey(y, m + offset - 1), sendOn: ymd(ft) };
  }
  const ft = firstTuesday(y, m);
  if (today >= ymd(ft)) return { phase: "envoi", month: monthKey(y, m - 1), sendOn: ymd(ft) };
  return null;
}

// ---------------------------------------------------------------- Contenu

export type IssueText = { title: string; date: string | null; source: string; url: string };
export type IssuePrice = { label: string; slug: string; pct3: number; period: string | null; pct12?: number | null; /** Identifiant du catalogue (éditions par secteur). */ id?: string };
export type IssueDeadline = { slug: string; title: string; quand: string; isNew: boolean; /** Prochaine date citée (AAAA-MM-JJ). */ date?: string | null; /** Titre court. */ short?: string };
export type IssueContent = {
  month: string;
  label: string;
  totalTexts: number;
  themes: Array<{ slug: string; title: string; texts: IssueText[] }>;
  /** `key` : repères fixes (acier, aluminium, cuivre, plastiques, papier-carton, énergie), en plus des plus fortes variations. */
  prices: {
    up: IssuePrice[]; down: IssuePrice[]; key?: IssuePrice[];
    /** Toutes les matières du mois, pour composer les éditions par secteur. */ all?: IssuePrice[];
    /** Édition par secteur : les matières de l'abonné, dans l'ordre de son métier. */ mine?: IssuePrice[];
  };
  deadlines: IssueDeadline[];
  /** Guides publiés pendant le mois. */
  newGuides?: Array<{ slug: string; title: string; description: string }>;
  /** Édition par secteur (absente : édition générale). */
  sector?: { id: string; label: string };
};

/** Sources des textes de la lettre : pas les conventions collectives (propres à chaque branche) ni les États-Unis. */
const LETTER_SOURCES = ["legifrance", "eurlex", "bofip"];
const TEXTS_PER_THEME = 3;

/**
 * Textes sans intérêt pour une PME industrielle, constatés sur les données réelles (octobre 2026) : organisation de la
 * fonction publique, nominations, décisions visant une société nommément (« relatif à … la société Air Austral »),
 * aviation, pêche, vins et appellations, homologations de pesticides.
 * Ajouts du 30/11/2026 (aperçu de novembre) : pluriels (« services aériens »), extensions d'accords de branche (propres à
 * une profession), accords internationaux à approuver, agriculture et élevage, activités hippiques, agréments d'agents.
 */
const NOT_FOR_SME = /(?<!\p{L})(comit[eé]s? sociaux d.administration|fonction publique|agents? (publics|contractuels)|statut particulier|concours|nominations?|d[eé]l[eé]gation de signature|a[eé]ronefs?|a[eé]riens?|a[eé]riennes?|aviation|p[eê]che|vins?|viticoles?|viticulture|appellations? d.origine|indications? g[eé]ographiques?|substances? actives?|phytopharmaceutiques?|[eé]tablissements? d.enseignement|portant extension d.(un |une |des )?(accords?|avenants?)|autorisant l.approbation|autorisant la ratification|exploitations? agricoles?|polyculture|[eé]levages?|hippiques?|oiseaux|sous-produits animaux|agr[eé]ment des (agents|personnels)|outre-mer|bonification indiciaire|indemnit[eé]s? temporaires? de mobilit[eé]|emplois (ouvrant|susceptibles)|extension d.(un |une |des )?(accords?|avenants?)|maritimes?|service express r[eé]gional|renseignement|criminalit[eé]|portant publication de l.(avenant|accord|convention))(?!\p{L})/iu;

/** Décision visant une entreprise nommément (« la société Air Austral ») ; pas « la société européenne ». */
const NAMED_COMPANY = /la soci[eé]t[eé] \p{Lu}/u;

/** Textes retenus pour un thème (fonction pure, testée) : hors sujet écartés, pas de texte déjà cité, `n` au plus. */
export function pickTexts<T extends { title: string; url: string }>(candidates: T[], seen: Set<string>, n = TEXTS_PER_THEME): T[] {
  const out: T[] = [];
  for (const c of candidates) {
    if (out.length >= n) break;
    if (seen.has(c.url) || NOT_FOR_SME.test(c.title) || NAMED_COMPANY.test(c.title)) continue;
    seen.add(c.url);
    out.push(c);
  }
  return out;
}

/** Repères affichés chaque mois, quelle que soit leur variation (lettre v2, 30/11/2026). */
export const KEY_MATERIALS = ["acier", "aluminium", "cuivre", "plastiques_primaires", "papier_carton", "emballages_carton", "electricite_gaz"];

const round1 = (v: number | null | undefined) => (v == null ? null : Math.round(v * 10) / 10);

/**
 * Plus fortes hausses et baisses sur 3 mois, puis repères (fonction pure, testée) : séries arrêtées et variations absentes
 * exclues ; un repère déjà cité parmi les plus fortes variations n'est pas répété.
 */
export function pickPrices(views: MaterialView[], n = 3, keyIds = KEY_MATERIALS): IssueContent["prices"] {
  const rows = views
    .filter((v) => v.series && !v.series.stopped && v.variation.pct3 != null)
    .map((v) => ({ id: v.material.id, label: v.material.label, slug: materialSlug(v.material), pct3: round1(v.variation.pct3)!, pct12: round1(v.variation.pct12), period: v.series!.lastPeriod }));
  const up = rows.filter((r) => r.pct3 > 0).sort((a, b) => b.pct3 - a.pct3).slice(0, n);
  const down = rows.filter((r) => r.pct3 < 0).sort((a, b) => a.pct3 - b.pct3).slice(0, n);
  const cited = new Set([...up, ...down].map((r) => r.id));
  const key = keyIds.map((id) => rows.find((r) => r.id === id)).filter((r): r is (typeof rows)[number] => !!r && !cited.has(r.id));
  const strip = ({ id: _id, ...r }: (typeof rows)[number]) => r;
  return { up: up.map(strip), down: down.map(strip), key: key.map(strip), all: rows };
}

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const DATE_FR = new RegExp(`\\b(1er|[12]?\\d|3[01]) (${MOIS.join("|")}) (20\\d\\d)\\b`, "g");

/** Dates citées dans un texte (« 1er septembre 2027 » → 2027-09-01), dans l'ordre (fonction pure, testée). */
export function datesIn(text: string): string[] {
  return [...text.matchAll(DATE_FR)].map((m) => `${m[3]}-${pad(MOIS.indexOf(m[2]) + 1)}-${pad(m[1] === "1er" ? 1 : Number(m[1]))}`);
}

/** Nombre de jours entre deux dates AAAA-MM-JJ. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/**
 * Échéances des guides (fonction pure, testée) : seulement les guides dont l'encadré cite une année, les nouveaux en
 * premier. `date` : première date citée après la fin du mois de la lettre (la date d'envoi), pour un classement par date.
 */
export function pickDeadlines(month: string, guides = GUIDES): IssueContent["deadlines"] {
  const [y, m] = month.split("-").map(Number);
  const after = `${monthKey(y, m)}-01`;
  return guides
    .filter((g) => /\b20\d\d\b/.test(g.essentiel.quand))
    .map((g) => ({
      slug: g.slug, title: g.title, quand: g.essentiel.quand, isNew: g.published.startsWith(month),
      date: datesIn(g.essentiel.quand).filter((d) => d >= after).sort()[0] ?? null,
      short: (g as { seoTitle?: string }).seoTitle ?? g.title,
    }))
    .sort((a, b) => Number(b.isNew) - Number(a.isNew));
}

/**
 * Édition d'un numéro pour un secteur (fonction pure, testée) : les matières du métier d'abord (à la place des repères
 * généraux), les thèmes dans l'ordre du métier, les échéances de ses guides en premier. Mêmes données, autre ordre.
 */
export function tailorIssue(c: IssueContent, sector: LetterSector | null): IssueContent {
  if (!sector) return c;
  const all = c.prices.all ?? [];
  const mine = sector.materials.map((id) => all.find((r) => r.id === id)).filter((r): r is IssuePrice => !!r).slice(0, 8);
  const mineIds = new Set(mine.map((r) => r.id));
  const notMine = (r: IssuePrice) => !r.id || !mineIds.has(r.id);
  const rank = (slug: string) => { const i = sector.themes.indexOf(slug); return i < 0 ? 99 : i; };
  const favoured = (slug: string) => sector.guides.includes(slug);
  return {
    ...c,
    sector: { id: sector.id, label: sector.label },
    themes: [...c.themes].sort((a, b) => rank(a.slug) - rank(b.slug)),
    prices: { ...c.prices, mine, key: [], up: c.prices.up.filter(notMine), down: c.prices.down.filter(notMine) },
    deadlines: [...c.deadlines].sort((a, b) => Number(favoured(b.slug)) - Number(favoured(a.slug))),
    newGuides: [...(c.newGuides ?? [])].sort((a, b) => Number(favoured(b.slug)) - Number(favoured(a.slug))),
  };
}

/** Guides publiés pendant le mois de la lettre (fonction pure). */
export const pickNewGuides = (month: string, guides = GUIDES) =>
  guides.filter((g) => g.published.startsWith(month)).map((g) => ({ slug: g.slug, title: g.title, description: g.description }));

/** Contenu du numéro d'un mois, lu dans la base (textes officiels publiés ce mois-là) et le catalogue des prix. */
export async function loadIssueContent(db: SupabaseClient, month: string): Promise<IssueContent> {
  const [y, m] = month.split("-").map(Number);
  const from = `${month}-01`;
  const to = `${monthKey(y, m)}-01`;
  const { count, error } = await db.from("external_events").select("id", { count: "exact", head: true })
    .in("source_id", [...OFFICIAL_TEXT_SOURCES]).gte("published_at", from).lt("published_at", to);
  if (error) throw new Error(error.message);
  const candidates = await Promise.all(THEME_PAGES.map(async (t) => {
    const { data, error: e } = await db.from("external_events").select("title, published_at, source_id, source_url")
      .contains("themes", [t.id]).in("source_id", LETTER_SOURCES).gte("published_at", from).lt("published_at", to)
      .order("severity", { ascending: false }).order("published_at", { ascending: false }).limit(25);
    if (e) throw new Error(e.message);
    return (data ?? []).map((r) => ({ title: r.title as string, date: r.published_at as string | null, source: SOURCE_LABEL[r.source_id] ?? r.source_id, url: r.source_url as string }));
  }));
  // Un texte classé dans deux thèmes n'apparaît qu'une fois (dans le premier).
  const seen = new Set<string>();
  const themes = THEME_PAGES.map((t, i) => ({
    slug: t.slug,
    title: t.title,
    texts: pickTexts(candidates[i], seen).map((x) => ({ ...x, title: x.title.length > 220 ? `${x.title.slice(0, 217)}…` : x.title })),
  }));
  let prices: IssueContent["prices"] = { up: [], down: [] };
  try {
    prices = pickPrices(await loadAllMaterials());
  } catch (e) {
    console.error("[lettre] prix indisponibles :", (e as Error).message);
  }
  return { month, label: monthLabel(month), totalTexts: count ?? 0, themes: themes.filter((t) => t.texts.length), prices, deadlines: pickDeadlines(month), newGuides: pickNewGuides(month) };
}

// ---------------------------------------------------------------- E-mails

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const frDate = (iso: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }) : "");
export const pct = (v: number) => `${v > 0 ? "+" : ""}${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lowerFirst = (s: string) => (/^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
/** Nom court d'une matière : « Cuivre (cours LME, € par tonne) » → « Cuivre ». */
const shortLabel = (label: string) => label.split(" (")[0].split(",")[0].trim();
/** Plus forte variation sur 3 mois, à la hausse ou à la baisse. */
const topMove = (c: IssueContent) => [...(c.prices.mine?.length ? c.prices.mine : [...c.prices.up, ...c.prices.down])].sort((a, b) => Math.abs(b.pct3) - Math.abs(a.pct3))[0];

/** Objet du numéro (fonction pure, testée) : le mois, le nombre de textes lus et la plus forte variation de prix. */
export const issueSubject = (c: IssueContent) => {
  const parts = [c.totalTexts ? `${c.totalTexts.toLocaleString("fr-FR")} textes officiels lus` : "", topMove(c) ? `${lowerFirst(shortLabel(topMove(c)!.label))} ${pct(topMove(c)!.pct3)} en 3 mois` : ""].filter(Boolean);
  return parts.length ? `${cap(c.label)} : ${parts.join(", ")}` : `Ce qui a changé pour l'industrie en ${c.label}`;
};

/** E-mail de confirmation d'inscription (fonction pure, testée). */
export function confirmationEmail(to: string, url: string): Email {
  const text = `Bonjour,\n\nPour recevoir la lettre de veille ShiftScope (une fois par mois : textes officiels, prix des matières et échéances pour l'industrie), confirmez votre inscription :\n${url}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : sans confirmation, votre adresse est supprimée sous ${PENDING_DAYS} jours.\n\nShiftScope`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;color:#18181b;font-size:15px;line-height:1.55">
<p>Bonjour,</p><p>Pour recevoir la <strong>lettre de veille ShiftScope</strong> (une fois par mois : textes officiels, prix des matières et échéances pour l'industrie), confirmez votre inscription :</p>
<p><a href="${esc(url)}" style="display:inline-block;background:#126bfa;color:#fff;padding:11px 18px;border-radius:999px;text-decoration:none;font-weight:bold">Confirmer mon inscription</a></p>
<p style="font-size:13px;color:#71717a">Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : sans confirmation, votre adresse est supprimée sous ${PENDING_DAYS} jours.</p></div>`;
  return { to, subject: "Confirmez votre inscription à la lettre de veille ShiftScope", text, html };
}

export type NoticeKind = "nouvelle" | "renvoi" | "deja_inscrit" | "confirmee";
const NOTICE: Record<NoticeKind, string> = {
  nouvelle: "Nouvelle inscription à la lettre de veille (en attente de confirmation)",
  renvoi: "Inscription redemandée (confirmation renvoyée, pas encore confirmée)",
  deja_inscrit: "Adresse déjà abonnée, saisie à nouveau",
  confirmee: "Inscription confirmée à la lettre de veille",
};

/** Avis à l'éditeur à chaque saisie et à chaque confirmation (fonction pure, testée). */
export function editorNotice(p: { to: string; kind: NoticeKind; email: string; source: string | null; confirmed: number | null; at?: Date }): Email {
  const when = (p.at ?? new Date()).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });
  const lines = [
    NOTICE[p.kind],
    "",
    `Adresse : ${p.email}`,
    `Page : ${p.source ?? "inconnue"}`,
    `Date : ${when}`,
    ...(p.confirmed != null ? [`Abonnés confirmés : ${p.confirmed}`] : []),
  ];
  const text = lines.join("\n");
  return { to: p.to, subject: `[ShiftScope] Lettre : ${p.kind === "confirmee" ? "inscription confirmée" : "nouvelle saisie"} (${p.email})`, text, html: `<pre style="font-family:Arial,sans-serif;font-size:14px">${esc(text)}</pre>` };
}

/**
 * Numéro de la lettre pour un abonné (fonction pure, testée) : lien de désinscription et en-têtes « un clic ».
 * Version 2 (30/11/2026) : encadré « En bref », prix sur 3 mois et un an avec des repères fixes, échéances classées par
 * date avec le délai restant, nouveaux guides du mois, deux appels à l'action. Toujours sans texte rédigé à la main : chaque
 * phrase est construite à partir des données publiques déjà affichées sur le site.
 */
export function issueEmail(c: IssueContent, p: { to: string; base: string; unsubscribe: string; oneClick: string; /** Lien signé pour choisir son secteur. */ sector?: string }): Email {
  const subject = issueSubject(c);
  const [y, m] = c.month.split("-").map(Number);
  const sendDay = `${monthKey(y, m)}-01`;
  const keptTexts = c.themes.reduce((n, t) => n + t.texts.length, 0);
  const top = topMove(c);
  // Édition par secteur : les échéances des guides du métier passent avant les autres (puis par date).
  const sectorGuides = new Set(letterSector(c.sector?.id)?.guides ?? []);
  // Édition par secteur : seulement les échéances des guides du métier, complétées par les autres s'il y en a moins de 3.
  const byDate = c.deadlines.filter((d) => d.date).sort((a, b) => (a.date! < b.date! ? -1 : 1));
  const own = byDate.filter((d) => sectorGuides.has(d.slug));
  const picked = c.sector ? (own.length >= 3 ? own : [...own, ...byDate.filter((d) => !sectorGuides.has(d.slug)).slice(0, 3 - own.length)]) : byDate;
  const dated = picked.filter((d, i, all) => all.findIndex((x) => x.date === d.date) === i).slice(0, 6)
    .sort((a, b) => (a.date! < b.date! ? -1 : 1));
  const next = dated[0];
  const when = (d: IssueDeadline) => `${frDate(d.date!).replace(/^1 /, "1er ")} ${d.date!.slice(0, 4)}`;
  /** Ce qui arrive à cette date : la phrase de l'encadré « Quand » qui la cite. */
  const what = (d: IssueDeadline) => {
    const words = when(d);
    let part = (d.quand.split(/(?<=[.;])\s+|\s*;\s*/).find((x) => x.includes(words)) ?? "").replace(/[.;]\s*$/, "").trim();
    if (part.length > 90) {
      // Phrase longue : seulement le morceau (entre virgules) qui cite la date, avec un sigle qui le précède (« PME, TPE… »).
      const bits = part.split(/,\s+/);
      const i = bits.findIndex((x) => x.includes(words));
      part = i > 0 && bits[i - 1].length <= 5 ? `${bits[i - 1]}, ${bits[i]}` : (bits[i] ?? "");
    }
    return part.length > 120 ? "" : cap(part);
  };
  const inDays = (d: IssueDeadline) => {
    const n = daysBetween(sendDay, d.date!);
    return n <= 0 ? "ce mois-ci" : n < 60 ? `dans ${n} jours` : `dans ${Math.round(n / 30.4)} mois`;
  };
  const priceUrl = (r: IssuePrice) => `${p.base}/prix/${r.slug}`;
  const pct12 = (r: IssuePrice) => (r.pct12 == null ? "—" : pct(r.pct12));

  // ---- En bref (3 lignes au plus).
  const brief: Array<{ text: string; html: string }> = [];
  if (c.totalTexts) {
    const t = `${c.totalTexts.toLocaleString("fr-FR")} textes officiels publiés en ${c.label} ont été lus et classés ; ${keptTexts} sont retenus ci-dessous pour les PME industrielles.`;
    brief.push({ text: t, html: esc(t) });
  }
  if (top) {
    const t = `${c.prices.mine?.length ? "Vos matières : plus forte variation sur 3 mois" : "Plus forte variation des prix sur 3 mois"} : ${shortLabel(top.label)}, ${pct(top.pct3)}.`;
    brief.push({ text: `${t} ${priceUrl(top)}`, html: `${esc(t.slice(0, -1))} (<a href="${esc(priceUrl(top))}" style="color:#126bfa">voir la courbe</a>).` });
  }
  if (next) {
    const t = `Prochaine échéance : ${when(next)}, ${next.short ?? next.title} (${inDays(next)}).`;
    brief.push({ text: `${t} ${p.base}/guides/${next.slug}`, html: `${esc(`Prochaine échéance : ${when(next)}, `)}<a href="${esc(`${p.base}/guides/${next.slug}`)}" style="color:#126bfa">${esc(next.short ?? next.title)}</a> ${esc(`(${inDays(next)}).`)}` });
  }

  const edition = c.sector ? ` · ÉDITION ${c.sector.label.toUpperCase()}` : "";
  const audience = c.sector ? `les entreprises du secteur « ${c.sector.label} »` : "les PME industrielles";
  const t: string[] = [`LA LETTRE DE VEILLE SHIFTSCOPE · ${c.label.toUpperCase()}${edition}`, "", "Bonjour,", "", `Voici l'essentiel de ${c.label} pour ${audience} : textes officiels, prix des matières et échéances.`, ""];
  if (brief.length) t.push("== En bref ==", ...brief.map((b) => `- ${b.text}`), "");

  // Styles communs (e-mail : styles en ligne uniquement).
  const H2 = (s: string) => `<h2 style="font-size:18px;color:#0a1633;margin:32px 0 10px;padding-bottom:6px;border-bottom:2px solid #126bfa">${esc(s)}</h2>`;
  const H3 = (s: string, href: string) => `<h3 style="font-size:15px;color:#0a1633;margin:18px 0 6px"><a href="${esc(href)}" style="color:#0a1633;text-decoration:none">${esc(s)}</a></h3>`;
  const small = (s: string) => `<span style="font-size:12px;color:#71717a">${s}</span>`;
  const h: string[] = [];

  // ---- Textes officiels.
  if (c.themes.length) {
    t.push("== Les textes officiels du mois ==");
    h.push(H2("Les textes officiels du mois"));
    for (const th of c.themes) {
      const name = th.title.replace(/^Veille réglementaire /i, "");
      const all = `${p.base}/veille-reglementaire/${th.slug}`;
      t.push(`-- ${cap(name)} --`);
      th.texts.forEach((x) => t.push(`- ${x.title} (${[frDate(x.date), x.source].filter(Boolean).join(", ")})\n  ${x.url}`));
      t.push(`  Tous les textes du thème : ${all}`, "");
      h.push(
        H3(cap(name), all),
        `<ul style="padding-left:18px;margin:0">${th.texts.map((x) => `<li style="margin:0 0 9px"><a href="${esc(x.url)}" style="color:#18181b">${esc(x.title)}</a><br>${small(esc([frDate(x.date), x.source].filter(Boolean).join(" · ")))}</li>`).join("")}</ul>`,
        `<p style="margin:2px 0 0;font-size:13px"><a href="${esc(all)}" style="color:#126bfa">Tous les textes du thème →</a></p>`,
      );
    }
  }

  // ---- Prix des matières.
  const { up, down } = c.prices;
  const key = c.prices.key ?? [];
  const mine = c.prices.mine ?? [];
  if (up.length || down.length || key.length || mine.length) {
    t.push("== Prix des matières (indices officiels) ==");
    const line = (r: IssuePrice) => `- ${r.label} : ${pct(r.pct3)} sur 3 mois, ${pct12(r)} sur un an  ${priceUrl(r)}`;
    if (mine.length) t.push("Vos matières :", ...mine.map(line));
    if (up.length) t.push(`Plus fortes hausses sur 3 mois${mine.length ? " (toutes matières)" : ""} :`, ...up.map(line));
    if (down.length) t.push(`Plus fortes baisses sur 3 mois${mine.length ? " (toutes matières)" : ""} :`, ...down.map(line));
    if (key.length) t.push("Repères :", ...key.map(line));
    t.push("");
    const color = (v: number | null | undefined) => (v == null ? "#71717a" : v > 0 ? "#b45309" : v < 0 ? "#047857" : "#52525b");
    const row = (r: IssuePrice) =>
      `<tr><td style="padding:6px 8px 6px 0;border-bottom:1px solid #f4f4f5"><a href="${esc(priceUrl(r))}" style="color:#0a1633">${esc(shortLabel(r.label))}</a></td>` +
      `<td style="padding:6px 0;border-bottom:1px solid #f4f4f5;text-align:right;font-weight:bold;color:${color(r.pct3)}">${esc(pct(r.pct3))}</td>` +
      `<td style="padding:6px 0 6px 12px;border-bottom:1px solid #f4f4f5;text-align:right;color:${color(r.pct12)}">${esc(pct12(r))}</td></tr>`;
    const group = (title: string, rows: IssuePrice[]) => (rows.length ? `<tr><td colspan="3" style="padding:12px 0 4px;font-size:12px;font-weight:bold;color:#52525b;text-transform:none">${esc(title)}</td></tr>${rows.map(row).join("")}` : "");
    h.push(
      H2("Prix des matières"),
      `<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px"><tr><td></td><td style="text-align:right;font-size:12px;color:#71717a">3 mois</td><td style="text-align:right;font-size:12px;color:#71717a;padding-left:12px">1 an</td></tr>` +
        group("Vos matières", mine) + group(mine.length ? "Plus fortes hausses, toutes matières" : "Plus fortes hausses", up) + group(mine.length ? "Plus fortes baisses, toutes matières" : "Plus fortes baisses", down) + group("Repères", key) + `</table>`,
      `<p style="font-size:12px;color:#71717a;margin:8px 0 0">Indices officiels (INSEE et autres sources publiques), dernier relevé publié. Un indice donne une tendance, pas le prix négocié avec vos fournisseurs.</p>`,
    );
  }

  // ---- Échéances.
  if (dated.length) {
    t.push("== Prochaines échéances ==");
    dated.forEach((d) => t.push(`- ${when(d)} (${inDays(d)}) : ${d.short ?? d.title}${what(d) ? ` (${what(d)})` : ""}\n  ${p.base}/guides/${d.slug}`));
    t.push("");
    h.push(
      H2("Prochaines échéances"),
      `<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px">${dated.map((d) => `<tr><td style="padding:7px 12px 7px 0;vertical-align:top;white-space:nowrap;border-bottom:1px solid #f4f4f5"><strong style="color:#0a1633">${esc(when(d))}</strong><br>${small(esc(inDays(d)))}</td><td style="padding:7px 0;vertical-align:top;border-bottom:1px solid #f4f4f5"><a href="${esc(`${p.base}/guides/${d.slug}`)}" style="color:#0a1633;font-weight:bold">${esc(d.short ?? d.title)}</a>${what(d) ? `<br><span style="font-size:13px;color:#52525b">${esc(what(d))}</span>` : ""}</td></tr>`).join("")}</table>`,
    );
  }

  // ---- Nouveaux guides.
  const allFresh = c.newGuides ?? [];
  const fresh = allFresh.slice(0, 5);
  const more = allFresh.length - fresh.length;
  if (fresh.length) {
    t.push(`== Nouveaux guides publiés en ${c.label} ==`);
    fresh.forEach((g) => t.push(`- ${g.title}\n  ${p.base}/guides/${g.slug}`));
    if (more > 0) t.push(`Et ${more} autres : ${p.base}/guides`);
    t.push("");
    h.push(
      H2(`Nouveaux guides de ${c.label}`),
      `<ul style="padding-left:18px;margin:0">${fresh.map((g) => `<li style="margin:0 0 10px"><a href="${esc(`${p.base}/guides/${g.slug}`)}" style="color:#0a1633;font-weight:bold">${esc(g.title)}</a><br>${small(esc(g.description))}</li>`).join("")}</ul>`,
      more > 0 ? `<p style="margin:2px 0 0;font-size:13px"><a href="${esc(`${p.base}/guides`)}" style="color:#126bfa">Et ${more} autres guides →</a></p>` : "",
    );
  }

  // ---- Appel à l'action, partage, pied.
  const cta = "Recevoir seulement ce qui concerne votre entreprise (vos matières, vos fournisseurs, vos textes) : essai gratuit 14 jours, sans carte bancaire.";
  const report = "Ou, sans inscription : le rapport gratuit de votre entreprise à partir de son numéro SIREN.";
  t.push(cta, `${p.base}/inscription`, report, `${p.base}/rapport-gratuit`, "");
  const share = "Un collègue pourrait être intéressé ? Transférez-lui cette lettre ; l'inscription est gratuite :";
  t.push(share, `${p.base}/lettre`, "");
  const footer = `Vous recevez cette lettre car vous vous êtes inscrit sur shiftscope.fr. Synthèse informative, à vérifier dans le texte officiel ; ne constitue pas un conseil juridique. Éditeur : ${LEGAL.editor.name}, ${LEGAL.editor.address}.`;
  const choose = c.sector ? `Édition « ${c.sector.label} ». Changer de secteur :` : "Recevez une édition adaptée à votre activité (vos matières, vos échéances) : indiquez votre secteur en un clic :";
  if (p.sector) t.push(choose, p.sector, "");
  t.push(footer, `Se désinscrire : ${p.unsubscribe}`);

  const preheader = brief.map((b) => b.text.split(" http")[0]).join(" ").slice(0, 160);
  const button = (href: string, label: string, bg: string, fg: string) => `<a href="${esc(href)}" style="display:inline-block;background:${bg};color:${fg};padding:11px 18px;border-radius:999px;text-decoration:none;font-weight:bold;margin:0 8px 8px 0">${esc(label)}</a>`;
  const html = `<div style="background:#f4f4f5;padding:24px 12px">
<span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden">${esc(preheader)}</span>
<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;color:#18181b;font-size:14px;line-height:1.55">
<div style="background:#0a1633;color:#ffffff;padding:20px 24px">
<p style="margin:0;font-size:12px;letter-spacing:.04em;color:#9db7ff">LA LETTRE DE VEILLE SHIFTSCOPE · ${esc(c.label.toUpperCase())}${esc(edition)}</p>
<h1 style="margin:6px 0 0;font-size:21px;line-height:1.3;color:#ffffff">L'essentiel de ${esc(c.label)} pour ${esc(audience)}</h1>
</div>
<div style="padding:8px 24px 24px">
<p style="margin-top:18px">Bonjour,</p>
<p>Voici les textes officiels, les prix des matières et les échéances qui ont compté ce mois-ci.</p>
${brief.length ? `<div style="background:#eef4ff;border-radius:10px;padding:14px 16px;margin:16px 0 4px"><p style="margin:0 0 6px;font-weight:bold;color:#0a1633">En bref</p><ul style="margin:0;padding-left:18px">${brief.map((b) => `<li style="margin:0 0 6px">${b.html}</li>`).join("")}</ul></div>` : ""}
${h.join("\n")}
<div style="margin:32px 0 0;padding:20px;border-radius:12px;background:#0a1633;color:#ffffff">
<p style="margin:0 0 14px">${esc(cta)}</p>
${button(`${p.base}/inscription`, "Essai gratuit 14 jours", "#126bfa", "#ffffff")}${button(`${p.base}/rapport-gratuit`, "Rapport gratuit de mon entreprise", "#ffffff", "#0a1633")}
</div>
<p style="margin:20px 0 0;font-size:13px">${esc(share)} <a href="${esc(`${p.base}/lettre`)}" style="color:#126bfa">shiftscope.fr/lettre</a></p>
${p.sector ? `<p style="margin:12px 0 0;font-size:13px">${esc(choose)} <a href="${esc(p.sector)}" style="color:#126bfa">${c.sector ? "changer de secteur" : "choisir mon secteur"}</a></p>` : ""}
<p style="font-size:12px;color:#71717a;margin-top:20px">${esc(footer)} <a href="${esc(p.unsubscribe)}" style="color:#71717a">Se désinscrire</a>.</p>
</div></div></div>`;
  return { to: p.to, subject, text: t.join("\n"), html, headers: { "List-Unsubscribe": `<${p.oneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } };
}

// ---------------------------------------------------------------- Tâche planifiée

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Tâche quotidienne « lettre » : purge des inscriptions non confirmées, aperçu à l'éditeur la veille, puis envoi à partir
 * du premier mardi. Idempotente : chaque abonné garde le dernier numéro reçu, un envoi interrompu reprend sans doublon.
 */
export async function runNewsletter(db: SupabaseClient, opts: { mailer?: Mailer; base: string; now?: Date; delayMs?: number }) {
  const now = opts.now ?? new Date();
  const mailer = opts.mailer ?? defaultMailer;
  const { count: purged, error: ep } = await db.from("newsletter_subscribers").delete({ count: "exact" })
    .eq("status", "en_attente").lt("created_at", new Date(now.getTime() - PENDING_DAYS * 86_400_000).toISOString());
  // Migration 20261112090000_newsletter.sql pas encore appliquée : rien à faire, sans faire échouer les tâches du matin.
  if (ep && /42P01|PGRST205|does not exist|schema cache/.test(`${ep.code ?? ""} ${ep.message}`)) return { ignoree: "tables de la lettre absentes (migration à appliquer)" };
  if (ep) throw new Error(ep.message);
  const plan = newsletterPhase(now);
  if (!plan) return { purged, phase: null };
  const { data: issue, error: ei } = await db.from("newsletter_issues").select("month, status, content").eq("month", plan.month).maybeSingle();
  if (ei) throw new Error(ei.message);
  if (issue?.status === "envoyee") return { purged, phase: plan.phase, month: plan.month, deja: "envoyée" };

  const { count: audience } = await db.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("status", "confirme");
  const editor = process.env.DEMO_NOTIFY_EMAIL || LEGAL.editor.email;

  if (plan.phase === "apercu") {
    if (issue) return { purged, phase: "apercu", month: plan.month, deja: "aperçu envoyé" };
    const content = await loadIssueContent(db, plan.month);
    const { error } = await db.from("newsletter_issues").insert({ month: plan.month, subject: issueSubject(content), content, status: "apercu" });
    if (error) throw new Error(error.message);
    if (editor) {
      const mail = issueEmail(content, { to: editor, base: opts.base, unsubscribe: `${opts.base}/lettre`, oneClick: `${opts.base}/lettre` });
      await mailer({ ...mail, subject: `[Aperçu] ${mail.subject} : envoi le ${frDate(plan.sendOn)} à ${audience ?? 0} abonné(s)` });
    }
    return { purged, phase: "apercu", month: plan.month, abonnes: audience ?? 0 };
  }

  // Envoi : contenu à jour au premier passage, puis figé (une reprise envoie exactement la même lettre).
  let content = issue?.status === "envoi" ? (issue.content as IssueContent) : await loadIssueContent(db, plan.month);
  if (!content.totalTexts) {
    // Collecte des textes en panne : rien n'est envoyé, l'éditeur est prévenu (une lettre vide ne part jamais).
    if (!issue) await db.from("newsletter_issues").insert({ month: plan.month, subject: issueSubject(content), content, status: "apercu" });
    if (editor && !issue) await mailer({ to: editor, subject: `[ShiftScope] Lettre de ${content.label} non envoyée : aucun texte officiel collecté`, text: "Aucun texte officiel n'a été collecté pour ce mois : vérifiez la tâche « radar ». La lettre repartira au prochain passage.", html: "<p>Aucun texte officiel n'a été collecté pour ce mois : vérifiez la tâche « radar ». La lettre repartira au prochain passage.</p>" }).catch(() => undefined);
    return { purged, phase: "envoi", month: plan.month, envoyes: 0, raison: "aucun texte" };
  }
  if (issue?.status !== "envoi") {
    const { error } = await db.from("newsletter_issues").upsert({ month: plan.month, subject: issueSubject(content), content, status: "envoi" });
    if (error) throw new Error(error.message);
  } else content = issue.content as IssueContent;

  const pending = (cols: string) => db.from("newsletter_subscribers").select(cols)
    .eq("status", "confirme").or(`last_issue.is.null,last_issue.neq.${plan.month}`).order("created_at").limit(BATCH);
  let { data: subs, error: es } = await pending("id, email, sector");
  // Migration 20261130100000_newsletter_sector.sql pas encore appliquée : édition générale pour tous.
  if (es && /42703|PGRST204|sector/.test(`${es.code ?? ""} ${es.message}`)) ({ data: subs, error: es } = await pending("id, email"));
  if (es) throw new Error(es.message);
  let sent = 0;
  let failed = 0;
  for (const s of (subs ?? []) as unknown as Array<{ id: string; email: string; sector?: string | null }>) {
    try {
      const edition = tailorIssue(content, letterSector(s.sector));
      await mailer(issueEmail(edition, { to: s.email, base: opts.base, unsubscribe: unsubscribeUrl(opts.base, s.id), oneClick: oneClickUrl(opts.base, s.id), sector: sectorUrl(opts.base, s.id) }));
      await db.from("newsletter_subscribers").update({ last_issue: plan.month }).eq("id", s.id);
      sent += 1;
    } catch (e) {
      failed += 1;
      console.error("[lettre] envoi impossible :", (e as Error).message);
    }
    await pause(opts.delayMs ?? 600); // Débit limité de l'envoyeur d'e-mails.
  }
  const finished = (subs?.length ?? 0) < BATCH && !failed;
  if (finished) {
    const { count: recipients } = await db.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("last_issue", plan.month);
    await db.from("newsletter_issues").update({ status: "envoyee", recipients: recipients ?? sent, sent_at: now.toISOString() }).eq("month", plan.month);
  }
  return { purged, phase: "envoi", month: plan.month, envoyes: sent, echecs: failed, termine: finished };
}

/** Numéros envoyés, du plus récent au plus ancien (archives publiques). */
export async function loadSentIssues(db: SupabaseClient): Promise<Array<{ month: string; subject: string; content: IssueContent }>> {
  const { data, error } = await db.from("newsletter_issues").select("month, subject, content").eq("status", "envoyee").order("month", { ascending: false }).limit(60);
  if (error) return [];
  return (data ?? []) as Array<{ month: string; subject: string; content: IssueContent }>;
}
