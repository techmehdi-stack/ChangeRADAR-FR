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
 * Titre d'un texte officiel raccourci pour la lettre (fonction pure, testée) : formules administratives retirées
 * (« du Parlement européen et du Conseil », « Texte présentant de l'intérêt pour l'EEE », périphrase REACH), puis coupe
 * entre deux mots. Rien n'est ajouté : le titre complet reste à un clic, sur la source officielle.
 */
export function shortTitle(title: string, max = 170): string {
  let t = title
    // Auteur et date de signature juste après le numéro de l'acte (la date de publication est affichée à côté).
    .replace(/^((?:Règlement|Règlement d['’]exécution|Règlement délégué|Directive|Décision(?: d['’]exécution)?(?: \(PESC\))?) \([A-Z]+\) (?:n[°o] )?\d{4}\/\d+)(?: de la Commission| du Conseil| du Parlement européen et du Conseil)? du \d{1,2}(?:er)? \p{L}+ \d{4}/u, "$1")
    .replace(/^((?:Décret|Arrêté|Ordonnance|Loi|LOI)(?: n° [\d-]+)?) du \d{1,2}(?:er)? \p{L}+ \d{4}/u, "$1")
    .replace(/\s*\(Texte présentant de l['’]intérêt pour l['’]EEE\)/gi, "")
    .replace(/\s+du Parlement européen et du Conseil/gi, "")
    .replace(/\s+concernant l['’]enregistrement, l['’]évaluation et l['’]autorisation des substances chimiques, ainsi que les restrictions applicables à ces substances \(REACH\)/gi, " (REACH)")
    .replace(/\s*\(\d\)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length > max) {
    const cut = t.slice(0, max - 1);
    t = `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:–-]+$/, "")}…`;
  }
  return t;
}

/** Nom court d'une source officielle pour l'étiquette (« Légifrance (Journal officiel) » → « Journal officiel »). */
const sourceTag = (s: string) => (/eur-?lex/i.test(s) ? "Journal officiel UE" : /bofip/i.test(s) ? "BOFiP" : /l[ée]gifrance|journal officiel/i.test(s) ? "Journal officiel" : s);

/**
 * Numéro de la lettre pour un abonné (fonction pure, testée) : lien de désinscription et en-têtes « un clic ».
 * Version 3 (30/11/2026) : mise en page professionnelle (logo, chiffres clés, cartes, étiquettes de source, prix avec
 * flèches, calendrier des échéances, pied complet), construite en tableaux et styles en ligne pour Gmail, Outlook et
 * mobiles. Toujours sans texte rédigé à la main : chaque phrase vient des données publiques déjà affichées sur le site.
 */
export function issueEmail(c: IssueContent, p: { to: string; base: string; unsubscribe: string; oneClick: string; /** Lien signé pour choisir son secteur. */ sector?: string }): Email {
  const subject = issueSubject(c);
  const [y, m] = c.month.split("-").map(Number);
  const sendDay = `${monthKey(y, m)}-01`;
  const keptTexts = c.themes.reduce((n, t) => n + t.texts.length, 0);
  const top = topMove(c);
  // Édition par secteur : seulement les échéances des guides du métier, complétées par les autres s'il y en a moins de 3.
  const sectorGuides = new Set(letterSector(c.sector?.id)?.guides ?? []);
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
      const bits = part.split(/,\s+/);
      const i = bits.findIndex((x) => x.includes(words));
      part = i > 0 && bits[i - 1].length <= 5 ? `${bits[i - 1]}, ${bits[i]}` : (bits[i] ?? "");
    }
    return part.length > 120 ? "" : cap(part);
  };
  const days = (d: IssueDeadline) => daysBetween(sendDay, d.date!);
  const inDays = (d: IssueDeadline) => {
    const n = days(d);
    return n <= 0 ? "ce mois-ci" : n < 60 ? `dans ${n} jours` : `dans ${Math.round(n / 30.4)} mois`;
  };
  const priceUrl = (r: IssuePrice) => `${p.base}/prix/${r.slug}`;
  const guideUrl = (slug: string) => `${p.base}/guides/${slug}`;
  const pct12 = (r: IssuePrice) => (r.pct12 == null ? "—" : pct(r.pct12));
  const { up, down } = c.prices;
  const key = c.prices.key ?? [];
  const mine = c.prices.mine ?? [];
  const allFresh = c.newGuides ?? [];
  const fresh = allFresh.slice(0, 4);
  const more = allFresh.length - fresh.length;
  const edition = c.sector ? `Édition ${c.sector.label}` : "";
  const audience = c.sector ? `les entreprises du secteur « ${c.sector.label} »` : "les PME industrielles";
  const cta = "Recevoir seulement ce qui concerne votre entreprise (vos matières, vos fournisseurs, vos textes) : essai gratuit 14 jours, sans carte bancaire.";
  const share = "Un collègue pourrait être intéressé ? Transférez-lui cette lettre ; l'inscription est gratuite :";
  const choose = c.sector ? `Édition « ${c.sector.label} ». Changer de secteur :` : "Recevez une édition adaptée à votre activité (vos matières, vos échéances) : indiquez votre secteur en un clic :";
  const footer = `Vous recevez cette lettre car vous vous êtes inscrit sur shiftscope.fr. Synthèse informative, à vérifier dans le texte officiel ; ne constitue pas un conseil juridique. Éditeur : ${LEGAL.editor.name}, ${LEGAL.editor.address}.`;

  // ================================================================ Version texte
  const t: string[] = [`LA LETTRE DE VEILLE SHIFTSCOPE · ${c.label.toUpperCase()}${edition ? ` · ${edition.toUpperCase()}` : ""}`, "", "Bonjour,", "", `Voici l'essentiel de ${c.label} pour ${audience} : textes officiels, prix des matières et échéances.`, ""];
  const brief: string[] = [];
  if (c.totalTexts) brief.push(`${c.totalTexts.toLocaleString("fr-FR")} textes officiels publiés en ${c.label} ont été lus et classés ; ${keptTexts} sont retenus ci-dessous pour ${audience}.`);
  if (top) brief.push(`${mine.length ? "Vos matières : plus forte variation sur 3 mois" : "Plus forte variation des prix sur 3 mois"} : ${shortLabel(top.label)}, ${pct(top.pct3)}. ${priceUrl(top)}`);
  if (next) brief.push(`Prochaine échéance : ${when(next)}, ${next.short ?? next.title} (${inDays(next)}). ${guideUrl(next.slug)}`);
  if (brief.length) t.push("== En bref ==", ...brief.map((b) => `- ${b}`), "");
  if (c.themes.length) {
    t.push("== Les textes officiels du mois ==");
    for (const th of c.themes) {
      t.push(`-- ${cap(th.title.replace(/^Veille réglementaire /i, ""))} --`);
      th.texts.forEach((x) => t.push(`- ${shortTitle(x.title)} (${[frDate(x.date), x.source].filter(Boolean).join(", ")})\n  ${x.url}`));
      t.push(`  Tous les textes du thème : ${p.base}/veille-reglementaire/${th.slug}`, "");
    }
  }
  if (up.length || down.length || key.length || mine.length) {
    t.push("== Prix des matières (indices officiels) ==");
    const line = (r: IssuePrice) => `- ${r.label} : ${pct(r.pct3)} sur 3 mois, ${pct12(r)} sur un an  ${priceUrl(r)}`;
    if (mine.length) t.push("Vos matières :", ...mine.map(line));
    if (up.length) t.push(`Plus fortes hausses sur 3 mois${mine.length ? " (toutes matières)" : ""} :`, ...up.map(line));
    if (down.length) t.push(`Plus fortes baisses sur 3 mois${mine.length ? " (toutes matières)" : ""} :`, ...down.map(line));
    if (key.length) t.push("Repères :", ...key.map(line));
    t.push("");
  }
  if (dated.length) {
    t.push("== Prochaines échéances ==");
    dated.forEach((d) => t.push(`- ${when(d)} (${inDays(d)}) : ${d.short ?? d.title}${what(d) ? ` (${what(d)})` : ""}\n  ${guideUrl(d.slug)}`));
    t.push("");
  }
  if (fresh.length) {
    t.push(`== Nouveaux guides publiés en ${c.label} ==`);
    fresh.forEach((g) => t.push(`- ${g.title}\n  ${guideUrl(g.slug)}`));
    if (more > 0) t.push(`Et ${more} autres : ${p.base}/guides`);
    t.push("");
  }
  t.push(cta, `${p.base}/inscription`, "Ou, sans inscription : le rapport gratuit de votre entreprise à partir de son numéro SIREN.", `${p.base}/rapport-gratuit`, "");
  t.push(share, `${p.base}/lettre`, "");
  if (p.sector) t.push(choose, p.sector, "");
  t.push(footer, `Se désinscrire : ${p.unsubscribe}`);

  // ================================================================ Version HTML
  const NAVY = "#071a3a", BLUE = "#126bfa", SKY = "#39a0ff", INK = "#18181b", MUTED = "#6b7280", LINE = "#e5e7eb", BG = "#eef1f6";
  const FONT = "font-family:'Segoe UI',Helvetica,Arial,sans-serif";
  const a = (href: string, label: string, style: string) => `<a href="${esc(href)}" style="${style}">${label}</a>`;
  const section = (over: string, title: string, body: string) =>
    `<tr><td style="padding:34px 32px 0"><p style="margin:0;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${BLUE}">${esc(over)}</p><h2 style="margin:4px 0 16px;font-size:20px;line-height:1.3;color:${NAVY}">${esc(title)}</h2>${body}</td></tr>`;
  const button = (href: string, label: string, bg: string, fg: string, border = bg) =>
    `<a href="${esc(href)}" style="display:inline-block;background:${bg};color:${fg};border:1px solid ${border};padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px;margin:0 8px 10px 0">${esc(label)}</a>`;
  const arrow = (v: number | null | undefined) => (v == null ? "" : v > 0 ? "▲ " : v < 0 ? "▼ " : "");
  const pill = (v: number | null | undefined, strong = true) => {
    const [bg, fg] = v == null ? ["#f3f4f6", MUTED] : v > 0 ? ["#fef3c7", "#92400e"] : v < 0 ? ["#d1fae5", "#065f46"] : ["#f3f4f6", "#374151"];
    return `<span style="display:inline-block;min-width:64px;text-align:center;background:${bg};color:${fg};border-radius:999px;padding:3px 10px;font-size:13px;${strong ? "font-weight:700;" : ""}white-space:nowrap">${esc(arrow(v) + (v == null ? "—" : pct(v)))}</span>`;
  };

  // Chiffres clés.
  const tiles: Array<[string, string, string?]> = [];
  if (c.totalTexts) tiles.push([c.totalTexts.toLocaleString("fr-FR"), "textes officiels lus et classés ce mois-ci"]);
  if (top) tiles.push([pct(top.pct3), `${shortLabel(top.label)}, sur 3 mois${mine.length ? " (vos matières)" : ""}`, priceUrl(top)]);
  if (next) tiles.push([days(next) > 0 ? `J-${days(next)}` : "Ce mois-ci", `${next.short ?? next.title}, ${when(next)}`, guideUrl(next.slug)]);
  const tileHtml = tiles.length
    ? `<tr><td style="padding:24px 32px 0"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:0"><tr>${tiles.map(([big, small, href], i) =>
        `<td valign="top" width="${Math.floor(100 / tiles.length)}%" style="padding:${i ? "0 0 0 8px" : "0"}"><div style="background:#f5f8ff;border:1px solid #dbe6ff;border-radius:10px;padding:16px 14px"><p style="margin:0;font-size:24px;line-height:1.1;font-weight:800;color:${NAVY}">${esc(big)}</p><p style="margin:6px 0 0;font-size:12px;line-height:1.4;color:#4b5563">${href ? a(href, esc(small), `color:#4b5563;text-decoration:none`) : esc(small)}</p></div></td>`).join("")}</tr></table></td></tr>`
    : "";

  // Textes officiels : une carte par thème.
  const textsHtml = c.themes.length
    ? section("Réglementation", "Les textes officiels du mois", c.themes.map((th) => {
        const name = cap(th.title.replace(/^Veille réglementaire /i, ""));
        const all = `${p.base}/veille-reglementaire/${th.slug}`;
        return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 14px;border:1px solid ${LINE};border-radius:10px;border-collapse:separate"><tr><td style="padding:14px 16px 4px;border-left:4px solid ${BLUE};border-radius:10px 0 0 0"><p style="margin:0 0 8px;font-size:15px;font-weight:700;color:${NAVY}">${esc(name)}</p>${th.texts.map((x) =>
          `<div style="padding:10px 0;border-top:1px solid #f1f2f4"><span style="display:inline-block;background:#eef2ff;color:#3730a3;border-radius:4px;padding:1px 7px;font-size:11px;font-weight:700">${esc(sourceTag(x.source))}</span> <span style="font-size:12px;color:${MUTED}">${esc(frDate(x.date))}</span><br>${a(x.url, esc(shortTitle(x.title)), `color:${INK};text-decoration:none;font-size:14px;line-height:1.45`)}</div>`).join("")}<p style="margin:4px 0 10px;font-size:13px">${a(all, "Tous les textes du thème →", `color:${BLUE};text-decoration:none;font-weight:600`)}</p></td></tr></table>`;
      }).join(""))
    : "";

  // Prix des matières.
  const priceRow = (r: IssuePrice) =>
    `<tr><td style="padding:9px 8px 9px 0;border-bottom:1px solid #f1f2f4;font-size:14px">${a(priceUrl(r), esc(shortLabel(r.label)), `color:${NAVY};text-decoration:none;font-weight:600`)}</td><td align="right" style="padding:9px 0;border-bottom:1px solid #f1f2f4">${pill(r.pct3)}</td><td align="right" style="padding:9px 0 9px 8px;border-bottom:1px solid #f1f2f4">${pill(r.pct12, false)}</td></tr>`;
  const priceGroup = (title: string, rows: IssuePrice[]) => (rows.length ? `<tr><td colspan="3" style="padding:16px 0 6px;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:${MUTED}">${esc(title)}</td></tr>${rows.map(priceRow).join("")}` : "");
  const pricesHtml = up.length || down.length || key.length || mine.length
    ? section("Marchés", "Prix des matières", `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse"><tr><td></td><td align="right" style="font-size:11px;color:${MUTED};padding-bottom:2px">3 mois</td><td align="right" style="font-size:11px;color:${MUTED};padding:0 0 2px 8px">1 an</td></tr>${
        priceGroup("Vos matières", mine) + priceGroup(mine.length ? "Plus fortes hausses, toutes matières" : "Plus fortes hausses", up) + priceGroup(mine.length ? "Plus fortes baisses, toutes matières" : "Plus fortes baisses", down) + priceGroup("Repères", key)
      }</table><p style="margin:12px 0 0;font-size:12px;color:${MUTED}">Indices officiels (INSEE et autres sources publiques), dernier relevé publié. Un indice donne une tendance, pas le prix négocié avec vos fournisseurs.</p>`)
    : "";

  // Échéances : calendrier.
  const MOIS_COURT = ["JANV.", "FÉVR.", "MARS", "AVR.", "MAI", "JUIN", "JUIL.", "AOÛT", "SEPT.", "OCT.", "NOV.", "DÉC."];
  const deadlinesHtml = dated.length
    ? section("Agenda", "Prochaines échéances", `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">${dated.map((d) => {
        const [yy, mm, dd] = d.date!.split("-");
        return `<tr><td valign="top" width="64" style="padding:0 14px 14px 0"><div style="width:58px;border-radius:8px;overflow:hidden;text-align:center;border:1px solid #dbe6ff"><div style="background:${NAVY};color:#fff;font-size:10px;font-weight:700;padding:3px 0;letter-spacing:.06em;white-space:nowrap">${MOIS_COURT[Number(mm) - 1]}</div><div style="font-size:22px;line-height:1;font-weight:800;color:${NAVY};padding:6px 0 2px">${Number(dd)}</div><div style="font-size:10px;color:${MUTED};padding:0 0 5px">${yy}</div></div></td><td valign="top" style="padding:2px 0 14px">${a(guideUrl(d.slug), esc(d.short ?? d.title), `color:${NAVY};text-decoration:none;font-weight:700;font-size:15px`)}<br><span style="font-size:13px;color:#4b5563">${esc([what(d), inDays(d)].filter(Boolean).join(" · "))}</span></td></tr>`;
      }).join("")}</table>`)
    : "";

  // Nouveaux guides.
  const guidesHtml = fresh.length
    ? section("Guides pratiques", `Nouveaux guides de ${c.label}`, `${fresh.map((g) => `<div style="padding:12px 0;border-top:1px solid #f1f2f4">${a(guideUrl(g.slug), esc(g.title), `color:${NAVY};text-decoration:none;font-weight:700;font-size:14px;line-height:1.4`)}<br><span style="font-size:13px;color:#4b5563;line-height:1.5">${esc(g.description)}</span></div>`).join("")}${more > 0 ? `<p style="margin:8px 0 0;font-size:13px">${a(`${p.base}/guides`, `Et ${more} autres guides →`, `color:${BLUE};text-decoration:none;font-weight:600`)}</p>` : ""}`)
    : "";

  const preheader = brief.map((b) => b.split(" http")[0]).join(" ").slice(0, 160);
  const html = `<!-- Lettre de veille ShiftScope ${esc(c.month)} -->
<div style="margin:0;padding:0;background:${BG}">
<span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;max-height:0;overflow:hidden">${esc(preheader)}</span>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${BG};${FONT}"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;border-collapse:collapse">
<tr><td style="padding:0 4px 10px;font-size:12px;color:${MUTED}" align="right">${a(`${p.base}/lettre`, "Lire en ligne", `color:${MUTED}`)}</td></tr>
<tr><td style="background:${NAVY};border-radius:14px 14px 0 0;padding:22px 32px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
<td valign="middle"><a href="${esc(p.base)}" style="text-decoration:none"><img src="${esc(`${p.base}/email/logo-shiftscope.png`)}" width="36" height="36" alt="" style="vertical-align:middle;border-radius:8px;border:0"> <span style="vertical-align:middle;font-size:21px;font-weight:800;color:#ffffff;letter-spacing:-.01em">Shift<span style="color:${SKY}">Scope</span></span></a></td>
<td valign="middle" align="right" style="font-size:12px;color:#a9bde6;line-height:1.4">Lettre de veille<br><strong style="color:#ffffff">${esc(cap(c.label))}</strong></td>
</tr></table></td></tr>
<tr><td style="background:#ffffff;padding:0">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="${FONT};color:${INK};font-size:14px;line-height:1.55">
<tr><td style="padding:30px 32px 0">${edition ? `<p style="margin:0 0 8px"><span style="display:inline-block;background:#e0ecff;color:${BLUE};border-radius:999px;padding:3px 12px;font-size:12px;font-weight:700">${esc(edition)}</span></p>` : ""}<h1 style="margin:0;font-size:27px;line-height:1.25;color:${NAVY}">L'essentiel de ${esc(c.label)}</h1><p style="margin:8px 0 0;font-size:15px;color:#4b5563">Textes officiels, prix des matières et échéances pour ${esc(audience)}.</p></td></tr>
${tileHtml}
${textsHtml}
${pricesHtml}
${deadlinesHtml}
${guidesHtml}
<tr><td style="padding:34px 32px 0"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${NAVY};border-radius:12px"><tr><td style="padding:26px 26px 16px"><p style="margin:0 0 6px;font-size:18px;font-weight:700;color:#ffffff">Seulement ce qui concerne votre entreprise</p><p style="margin:0 0 18px;font-size:14px;color:#c7d4f0">Vos matières, vos fournisseurs, vos textes : essai gratuit 14 jours, sans carte bancaire. Ou, sans inscription, le rapport gratuit de votre entreprise à partir de son numéro SIREN.</p>${button(`${p.base}/inscription`, "Essai gratuit 14 jours", BLUE, "#ffffff")}${button(`${p.base}/rapport-gratuit`, "Rapport gratuit de mon entreprise", NAVY, "#ffffff", "#5b6f99")}</td></tr></table></td></tr>
<tr><td style="padding:22px 32px 30px;font-size:13px;color:#4b5563">${esc(share)} ${a(`${p.base}/lettre`, "shiftscope.fr/lettre", `color:${BLUE}`)}${p.sector ? `<br>${esc(choose)} ${a(p.sector, c.sector ? "changer de secteur" : "choisir mon secteur", `color:${BLUE};font-weight:600`)}` : ""}</td></tr>
</table></td></tr>
<tr><td style="background:#f8fafc;border-top:1px solid ${LINE};border-radius:0 0 14px 14px;padding:22px 32px;${FONT};font-size:12px;line-height:1.6;color:${MUTED}">
<p style="margin:0 0 8px"><strong style="color:${NAVY}">ShiftScope</strong> · veille réglementaire et marché pour les PME industrielles · ${a(p.base, "shiftscope.fr", `color:${MUTED}`)}</p>
<p style="margin:0 0 8px">${esc(footer)}</p>
<p style="margin:0">${a(p.unsubscribe, "Se désinscrire", `color:${MUTED};text-decoration:underline`)} · ${a(`${p.base}/confidentialite`, "Confidentialité", `color:${MUTED};text-decoration:underline`)}</p>
</td></tr>
</table></td></tr></table></div>`;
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
