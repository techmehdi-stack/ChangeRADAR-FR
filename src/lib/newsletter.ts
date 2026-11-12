import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultMailer, type Email, type Mailer } from "@/lib/email";
import { GUIDES } from "@/lib/guides";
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

type Purpose = "confirmer" | "desinscrire";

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
export type IssuePrice = { label: string; slug: string; pct3: number; period: string | null };
export type IssueContent = {
  month: string;
  label: string;
  totalTexts: number;
  themes: Array<{ slug: string; title: string; texts: IssueText[] }>;
  prices: { up: IssuePrice[]; down: IssuePrice[] };
  deadlines: Array<{ slug: string; title: string; quand: string; isNew: boolean }>;
};

/** Sources des textes de la lettre : pas les conventions collectives (propres à chaque branche) ni les États-Unis. */
const LETTER_SOURCES = ["legifrance", "eurlex", "bofip"];
const TEXTS_PER_THEME = 3;

/**
 * Textes sans intérêt pour une PME industrielle, constatés sur les données réelles (octobre 2026) : organisation de la
 * fonction publique, nominations, décisions visant une société nommément (« relatif à … la société Air Austral »),
 * aviation, pêche, vins et appellations, homologations de pesticides.
 */
const NOT_FOR_SME = /(?<!\p{L})(comit[eé]s? sociaux d.administration|fonction publique|agents? (publics|contractuels)|statut particulier|concours|nomination|d[eé]l[eé]gation de signature|a[eé]ronefs?|a[eé]rien|aviation|p[eê]che|vins?|viticoles?|appellations? d.origine|indications? g[eé]ographiques?|substances? actives?|phytopharmaceutiques?|[eé]tablissements? d.enseignement)(?!\p{L})/iu;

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

/** Plus fortes hausses et baisses sur 3 mois (fonction pure, testée) : séries arrêtées et variations absentes exclues. */
export function pickPrices(views: MaterialView[], n = 3): IssueContent["prices"] {
  const rows = views
    .filter((v) => v.series && !v.series.stopped && v.variation.pct3 != null)
    .map((v) => ({ label: v.material.label, slug: materialSlug(v.material), pct3: Math.round(v.variation.pct3! * 10) / 10, period: v.series!.lastPeriod }));
  return {
    up: rows.filter((r) => r.pct3 > 0).sort((a, b) => b.pct3 - a.pct3).slice(0, n),
    down: rows.filter((r) => r.pct3 < 0).sort((a, b) => a.pct3 - b.pct3).slice(0, n),
  };
}

/** Échéances des guides (fonction pure, testée) : seulement les guides dont l'encadré cite une année. */
export function pickDeadlines(month: string, guides = GUIDES): IssueContent["deadlines"] {
  return guides
    .filter((g) => /\b20\d\d\b/.test(g.essentiel.quand))
    .map((g) => ({ slug: g.slug, title: g.title, quand: g.essentiel.quand, isNew: g.published.startsWith(month) }))
    .sort((a, b) => Number(b.isNew) - Number(a.isNew));
}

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
  return { month, label: monthLabel(month), totalTexts: count ?? 0, themes: themes.filter((t) => t.texts.length), prices, deadlines: pickDeadlines(month) };
}

// ---------------------------------------------------------------- E-mails

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const frDate = (iso: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }) : "");
export const pct = (v: number) => `${v > 0 ? "+" : ""}${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
export const issueSubject = (c: IssueContent) => `Ce qui a changé pour l'industrie en ${c.label}`;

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

/** Numéro de la lettre pour un abonné (fonction pure, testée) : lien de désinscription et en-têtes « un clic ». */
export function issueEmail(c: IssueContent, p: { to: string; base: string; unsubscribe: string; oneClick: string }): Email {
  const subject = issueSubject(c);
  const intro = `Voici les textes officiels et les prix des matières qui ont compté pour les PME industrielles en ${c.label}.${c.totalTexts ? ` ${c.totalTexts.toLocaleString("fr-FR")} textes officiels publiés ce mois-ci ont été lus et classés ; voici les plus importants par thème.` : ""}`;
  const t: string[] = ["Bonjour,", "", intro, ""];
  const h: string[] = [];
  const H2 = (s: string) => `<h2 style="font-size:17px;color:#0a1633;margin:28px 0 8px;border-bottom:1px solid #e4e4e7;padding-bottom:6px">${esc(s)}</h2>`;
  for (const th of c.themes) {
    t.push(`== ${th.title} ==`);
    th.texts.forEach((x) => t.push(`- ${x.title} (${[frDate(x.date), x.source].filter(Boolean).join(", ")})\n  ${x.url}`));
    t.push(`  Tous les textes du thème : ${p.base}/veille-reglementaire/${th.slug}`, "");
    h.push(H2(th.title), `<ul style="padding-left:18px;margin:0">${th.texts.map((x) => `<li style="margin:0 0 10px"><a href="${esc(x.url)}" style="color:#0a1633">${esc(x.title)}</a><br><span style="font-size:12px;color:#71717a">${esc([frDate(x.date), x.source].filter(Boolean).join(" · "))}</span></li>`).join("")}</ul>`, `<p style="margin:4px 0 0;font-size:13px"><a href="${esc(`${p.base}/veille-reglementaire/${th.slug}`)}" style="color:#126bfa">Tous les textes du thème</a></p>`);
  }
  const { up, down } = c.prices;
  if (up.length || down.length) {
    t.push("== Prix des matières : plus fortes variations sur 3 mois (indices officiels) ==");
    [...up, ...down].forEach((r) => t.push(`- ${r.label} : ${pct(r.pct3)}  ${p.base}/prix/${r.slug}`));
    t.push("");
    const row = (r: IssuePrice) => `<tr><td style="padding:5px 0"><a href="${esc(`${p.base}/prix/${r.slug}`)}" style="color:#0a1633">${esc(r.label)}</a></td><td style="padding:5px 0;text-align:right;font-weight:bold;color:${r.pct3 > 0 ? "#b45309" : "#047857"}">${esc(pct(r.pct3))}</td></tr>`;
    h.push(H2("Prix des matières : plus fortes variations sur 3 mois"), `<table style="width:100%;border-collapse:collapse;font-size:14px">${[...up, ...down].map(row).join("")}</table>`, `<p style="font-size:12px;color:#71717a;margin:6px 0 0">Indices officiels (INSEE, office statistique allemand, Commission européenne).</p>`);
  }
  if (c.deadlines.length) {
    t.push("== Échéances à retenir ==");
    c.deadlines.forEach((d) => t.push(`- ${d.isNew ? "[Nouveau guide] " : ""}${d.title} : ${d.quand}\n  ${p.base}/guides/${d.slug}`));
    t.push("");
    h.push(H2("Échéances à retenir"), `<ul style="padding-left:18px;margin:0">${c.deadlines.map((d) => `<li style="margin:0 0 10px">${d.isNew ? '<strong style="color:#126bfa">Nouveau guide · </strong>' : ""}<a href="${esc(`${p.base}/guides/${d.slug}`)}" style="color:#0a1633;font-weight:bold">${esc(d.title)}</a><br><span style="font-size:13px;color:#52525b">${esc(d.quand)}</span></li>`).join("")}</ul>`);
  }
  const cta = "Voir seulement ce qui concerne votre entreprise : essai gratuit 14 jours, sans carte bancaire, avec un appel de démarrage offert.";
  t.push(cta, `${p.base}/inscription`, "");
  const footer = `Vous recevez cette lettre car vous vous êtes inscrit sur shiftscope.fr. Synthèse informative, à vérifier dans le texte officiel ; ne constitue pas un conseil juridique. Éditeur : ${LEGAL.editor.name}, ${LEGAL.editor.address}.`;
  t.push(footer, `Se désinscrire : ${p.unsubscribe}`);
  const html = `<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#18181b;font-size:14px;line-height:1.55">
<p style="font-size:12px;color:#71717a;margin:0">La lettre de veille ShiftScope · ${esc(c.label)}</p>
<h1 style="font-size:22px;color:#0a1633;margin:6px 0 14px">${esc(subject)}</h1>
<p>Bonjour,</p><p>${esc(intro)}</p>
${h.join("\n")}
<div style="margin:30px 0 0;padding:18px;border-radius:12px;background:#0a1633;color:#fff"><p style="margin:0 0 12px">${esc(cta)}</p><a href="${esc(`${p.base}/inscription`)}" style="display:inline-block;background:#126bfa;color:#fff;padding:10px 16px;border-radius:999px;text-decoration:none;font-weight:bold">Essayer gratuitement</a></div>
<p style="font-size:12px;color:#71717a;margin-top:24px">${esc(footer)} <a href="${esc(p.unsubscribe)}" style="color:#71717a">Se désinscrire</a>.</p></div>`;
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

  const { data: subs, error: es } = await db.from("newsletter_subscribers").select("id, email")
    .eq("status", "confirme").or(`last_issue.is.null,last_issue.neq.${plan.month}`).order("created_at").limit(BATCH);
  if (es) throw new Error(es.message);
  let sent = 0;
  let failed = 0;
  for (const s of subs ?? []) {
    try {
      await mailer(issueEmail(content, { to: s.email, base: opts.base, unsubscribe: unsubscribeUrl(opts.base, s.id), oneClick: oneClickUrl(opts.base, s.id) }));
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
