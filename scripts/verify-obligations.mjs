// Vérifie chaque obligation du référentiel contre l'article EN VIGUEUR sur Légifrance (API PISTE) :
// l'article doit exister, être en vigueur et contenir le seuil ou le terme attendu.
// Résultat : src/lib/obligations/verification.json (affiché dans l'application avec la date de vérification).
// Usage : npm run verify:obligations   (identifiants PISTE lus dans .env.local, jamais affichés)
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const env = Object.fromEntries(
  fs.readFileSync(path.join(root, ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
const API = env.PISTE_API_URL || "https://api.piste.gouv.fr/dila/legifrance/lf-engine-app";
const refs = JSON.parse(fs.readFileSync(path.join(root, "src/lib/obligations/references.json"), "utf8"));
const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const tokRes = await fetch(env.PISTE_OAUTH_URL || "https://oauth.piste.gouv.fr/api/oauth/token", {
  method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.PISTE_CLIENT_ID ?? "", client_secret: env.PISTE_CLIENT_SECRET ?? "", scope: "openid" }),
});
if (!tokRes.ok) throw new Error(`Authentification PISTE refusée (HTTP ${tokRes.status}).`);
const { access_token } = await tokRes.json();
const call = async (p, body) => {
  const r = await fetch(API + p, { method: "POST", headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status} sur ${p}`);
  return r.json();
};

const out = {};
for (const ref of refs) {
  try {
    const s = await call("/search", {
      fond: "CODE_DATE",
      recherche: {
        champs: [{ typeChamp: "NUM_ARTICLE", criteres: [{ typeRecherche: "EXACTE", valeur: ref.article, operateur: "ET" }], operateur: "ET" }],
        filtres: [{ facette: "NOM_CODE", valeurs: [ref.code] }, { facette: "DATE_VERSION", singleDate: Date.now() }],
        pageNumber: 1, pageSize: 5, sort: "PERTINENCE", typePagination: "ARTICLE", operateur: "ET",
      },
    });
    const extract = s.results?.flatMap((r) => r.sections ?? []).flatMap((x) => x.extracts ?? []).find((e) => e.num === ref.article && e.legalStatus === "VIGUEUR");
    if (!extract) throw new Error("article introuvable ou non en vigueur");
    const a = (await call("/consult/getArticle", { id: extract.id })).article;
    const text = fold(a.texte ?? "");
    const ok = text.includes(fold(ref.expect));
    const at = text.indexOf(fold(ref.expect));
    out[ref.id] = {
      ok, legiarti: extract.id, code: ref.code, article: ref.article, checked_at: new Date().toISOString().slice(0, 10),
      url: `https://www.legifrance.gouv.fr/codes/article_lc/${extract.id}`,
      excerpt: ok ? (a.texte ?? "").replace(/\s+/g, " ").slice(0, 400) : `Terme attendu absent : « ${ref.expect} »`,
      at,
    };
    console.log(`${ok ? "OK " : "KO "} ${ref.id.padEnd(24)} ${ref.code} ${ref.article}${ok ? "" : ` — « ${ref.expect} » absent`}`);
  } catch (e) {
    out[ref.id] = { ok: false, code: ref.code, article: ref.article, checked_at: new Date().toISOString().slice(0, 10), excerpt: e.message };
    console.log(`ERR ${ref.id.padEnd(24)} ${ref.code} ${ref.article} — ${e.message}`);
  }
}
const file = path.join(root, "src/lib/obligations/verification.json");
fs.writeFileSync(file + ".tmp", JSON.stringify(out, null, 2) + "\n");
fs.renameSync(file + ".tmp", file);
console.log(`\n${Object.values(out).filter((x) => x.ok).length}/${refs.length} articles vérifiés → ${path.relative(root, file)}`);
