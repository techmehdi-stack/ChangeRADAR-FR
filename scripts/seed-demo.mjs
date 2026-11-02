// Jeu de DÉMONSTRATION (CDC : « en démo, identifier clairement les données fictives »).
//
// Crée (ou recrée) un compte et une organisation de démonstration marquée `is_demo` : un bandeau le
// signale sur toutes les pages. Fournisseurs, articles, stocks, achats et actions sont FICTIFS (suffixe
// « (fictif) »). Aucun événement n'est inventé : le Radar utilise les vrais textes collectés (EUR-Lex,
// Légifrance) ; les catégories d'achat fictives sont choisies pour croiser des publications réelles récentes.
//
// Profils : `npm run seed:demo` (métallurgie) ou `npm run seed:demo:plasturgie`. Les deux coexistent (comptes distincts).
// Local par défaut. Sur un environnement distant (préproduction), exiger DEMO_ALLOW_REMOTE=1 et un
// DEMO_PASSWORD d'au moins 12 caractères.
//
// Démonstration PUBLIQUE (bouton « Voir la démo » de la page d'accueil, production comprise) : DEMO_PUBLIC=1,
// DEMO_EMAIL et DEMO_PASSWORD (12 caractères minimum). Le compte est en lecture seule (aucune modification possible,
// ni dans l'application ni en base), membre et non administrateur, sans aucun e-mail. Reporter ensuite les mêmes
// valeurs dans DEMO_PUBLIC_EMAIL et DEMO_PUBLIC_PASSWORD (Vercel). Relancer le script remet la démo à zéro.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Renseignez NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans .env.local");
const local = /127\.0\.0\.1|localhost/.test(url);
const publicDemo = process.env.DEMO_PUBLIC === "1";
if (publicDemo && !process.env.DEMO_EMAIL) throw new Error("Démonstration publique : DEMO_EMAIL est obligatoire.");
if (!local && process.env.DEMO_ALLOW_REMOTE !== "1" && !publicDemo) throw new Error("Supabase distant : ajoutez DEMO_ALLOW_REMOTE=1 (jamais en production) ou DEMO_PUBLIC=1 (démonstration publique en lecture seule).");
if (!local && (process.env.DEMO_PASSWORD ?? "").length < 12) throw new Error("Supabase distant : DEMO_PASSWORD (12 caractères minimum) est obligatoire.");

// Achats, articles et stocks : [référence, désignation, catégorie, origine, fournisseur, prix, unité, criticité, site, disponible, sécurité, conso/mois, délai]
const PROFILES = {
  metallurgie: {
    email: "demo@changeradar.test",
    user: { full_name: "Compte démo", job_function: "Achats" },
    org: {
      name: "Équipements Rhône Démo (fictive)", industry: "Métallurgie et mécanique", employee_count: "250-999", functions: ["Achats", "Qualité / QHSE", "Supply chain"],
      // Profil de veille : convention collective nationale de la métallurgie (IDCC 3248).
      idcc: "3248", tax_regime: "is", icpe: true, hazardous_substances: false, transport_activity: "compte_propre",
    },
    sites: [
      ["Usine de Vénissieux (fictive)", "Vénissieux", "Usinage et assemblage"],
      ["Atelier de Valenciennes (fictif)", "Valenciennes", "Traitement de surface"],
    ],
    suppliers: [
      ["F01", "Shenzhou Silicon Trading (fictif)", "CN", "silicium", "haute", "strategique", 420000, 70],
      ["F02", "Polymères Delta Asia (fictif)", "CN", "polychlorure de vinyle", "haute", "important", 310000, 60],
      ["F03", "Hanseong Chemical (fictif)", "KR", "éthers de cellulose", "moyenne", "standard", 95000, 45],
      ["F04", "Anatolia Kablo (fictif)", "TR", "câbles en acier", "haute", "important", 180000, 35],
      ["F05", "Zhejiang Nonwoven (fictif)", "CN", "filé-lié", "moyenne", "standard", 60000, 55],
      ["F06", "Stahlwerk Ruhr (fictif)", "DE", "tôles d'acier", "haute", "strategique", 520000, 21],
      ["F07", "Cuscinetti Lombardi (fictif)", "IT", "roulements", "moyenne", "important", 140000, 28],
      ["F08", "Cartonnages du Rhône (fictif)", "FR", "emballages carton", "faible", "standard", 45000, 7],
    ],
    products: [
      ["SIL-553", "Silicium métal grade 553", "silicium", "CN", "F01", 2.6, "kg", "haute", 0, 18000, 20000, 9000, 70],
      ["PVC-210", "Granulés PVC rigide", "polychlorure de vinyle", "CN", "F02", 1.35, "kg", "haute", 0, 6000, 15000, 7000, 60],
      ["HPMC-31", "Éther de cellulose HPMC", "éthers de cellulose", "KR", "F03", 7.9, "kg", "moyenne", 1, 1200, 800, 300, 45],
      ["CAB-06G", "Câble acier galvanisé 6 mm", "câbles en acier", "TR", "F04", 1.1, "m", "haute", 0, 4000, 10000, 5500, 35],
      ["NT-PET80", "Non-tissé filé-lié PET 80 g", "filé-lié", "CN", "F05", 0.42, "m²", "moyenne", 1, 30000, 12000, 6000, 55],
      ["TOL-S235", "Tôle acier S235 3 mm", "tôles d'acier", "DE", "F06", 1.05, "kg", "haute", 0, 42000, 25000, 14000, 21],
      ["ROU-6204", "Roulement à billes 6204", "roulements", "IT", "F07", 3.2, "u", "moyenne", 0, 2600, 1500, 900, 28],
      ["EMB-DC60", "Carton double cannelure 60x40", "emballages carton", "FR", "F08", 0.95, "u", "faible", 1, 3500, 2000, 2500, 7],
    ],
    actions: [
      ["Qualifier un second fournisseur de silicium hors Chine (fictif)", "haute", "en_cours", 12, "F01", "SIL-553", null],
      ["Sécuriser le stock de câble acier avant l'enregistrement des importations (fictif)", "critique", "a_traiter", -3, "F04", "CAB-06G", 0],
      ["Mettre à jour la fiche fournisseur Polymères Delta (fictif)", "moyenne", "termine", null, "F02", null, null],
    ],
  },
  plasturgie: {
    email: "dg-plasturgie@changeradar.test",
    user: { full_name: "Camille Rey (DG, démo)", job_function: "Direction générale" },
    org: {
      name: "Plastiques du Haut-Jura Démo (fictive)", industry: "Chimie et plasturgie", employee_count: "50-249", functions: ["Direction générale", "Achats", "Qualité / QHSE", "Production"],
      // Profil de veille : convention collective de la plasturgie (IDCC 292), ICPE, additifs classés.
      idcc: "292", tax_regime: "is", icpe: true, hazardous_substances: true, transport_activity: "compte_propre",
    },
    sites: [
      ["Usine d'Oyonnax (fictive)", "Oyonnax", "Injection d'emballages alimentaires"],
      ["Atelier de Saint-Claude (fictif)", "Saint-Claude", "Extrusion et thermoformage"],
    ],
    suppliers: [
      ["P01", "Hanwha Polymer Trading (fictif)", "KR", "polychlorure de vinyle", "haute", "strategique", 380000, 50],
      ["P02", "Ningbo PVC Resins (fictif)", "CN", "polychlorure de vinyle", "haute", "important", 260000, 60],
      ["P03", "Zhejiang Nonwoven (fictif)", "CN", "filé-lié", "moyenne", "standard", 70000, 55],
      ["P04", "Shandong Cellulose (fictif)", "CN", "éthers de cellulose", "moyenne", "standard", 40000, 45],
      ["P05", "Polyoléfines du Rhône (fictif)", "FR", "polypropylène", "haute", "strategique", 520000, 10],
      ["P06", "Masterbatch Bayern (fictif)", "DE", "colorants et mélanges maîtres", "moyenne", "important", 120000, 15],
      ["P07", "Stampi Precisione (fictif)", "IT", "moules d'injection", "moyenne", "important", 90000, 90],
      ["P08", "Cartonnages de l'Ain (fictif)", "FR", "emballages carton", "faible", "standard", 35000, 7],
    ],
    products: [
      ["PVC-K65", "Résine PVC rigide K65", "polychlorure de vinyle", "KR", "P01", 1.4, "kg", "haute", 1, 9000, 20000, 12000, 50],
      ["PVC-S70", "Compound PVC souple shore 70", "polychlorure de vinyle", "CN", "P02", 1.6, "kg", "haute", 1, 14000, 10000, 6000, 60],
      ["NT-PET60", "Non-tissé filé-lié PET 60 g", "filé-lié", "CN", "P03", 0.38, "m²", "moyenne", 1, 25000, 10000, 8000, 55],
      ["HPMC-15", "Éther de cellulose HPMC (additif)", "éthers de cellulose", "CN", "P04", 8.2, "kg", "moyenne", 0, 400, 300, 150, 45],
      ["PP-H120", "Polypropylène homopolymère pour pots alimentaires", "matière plastique au contact des denrées alimentaires", "FR", "P05", 1.25, "kg", "haute", 0, 60000, 40000, 35000, 10],
      ["MB-BL05", "Mélange maître blanc 5 %", "colorants et mélanges maîtres", "DE", "P06", 4.5, "kg", "moyenne", 0, 2500, 1500, 1200, 15],
      ["MOU-P250", "Moule 8 empreintes pot 250 ml", "moules d'injection", "IT", "P07", 48000, "u", "haute", 0, 2, 1, 0, 90],
      ["EMB-CA40", "Carton d'expédition 40x30", "emballages carton", "FR", "P08", 0.7, "u", "faible", 0, 6000, 3000, 4000, 7],
    ],
    actions: [
      ["Qualifier un fournisseur de PVC européen (fictif)", "haute", "en_cours", 20, "P01", "PVC-K65", null],
      ["Vérifier la conformité des pots PP au règlement 10/2011 modifié (fictif)", "critique", "a_traiter", 14, "P05", "PP-H120", 0],
      ["Mettre à jour les fiches de données de sécurité des additifs (fictif)", "moyenne", "a_traiter", -5, "P04", "HPMC-15", null],
    ],
  },
};

const PROFILE = process.argv[2] ?? process.env.DEMO_PROFILE ?? "metallurgie";
const P = PROFILES[PROFILE];
if (!P) throw new Error(`Profil inconnu : ${PROFILE} (${Object.keys(PROFILES).join(", ")})`);
const EMAIL = process.env.DEMO_EMAIL ?? P.email;
const PASSWORD = local ? (process.env.DEMO_PASSWORD ?? "Demo-Pilote-Local-2026") : process.env.DEMO_PASSWORD;
const db = createClient(url, key, { auth: { persistSession: false } });
const must = (r, what) => { if (r.error) throw new Error(`${what} : ${r.error.message}`); return r.data; };

// 1. Compte de démonstration
const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
let user = list.users.find((u) => u.email === EMAIL);
if (!user) user = must(await db.auth.admin.createUser({ email: EMAIL, password: PASSWORD, email_confirm: true }), "compte").user;
else must(await db.auth.admin.updateUserById(user.id, { password: PASSWORD }), "mot de passe");

// 2. Organisation : recréée à chaque exécution (données toujours dans le même état initial).
const { data: oldProfile } = await db.from("profiles").select("organization_id").eq("id", user.id).maybeSingle();
if (oldProfile) {
  const { data: oldOrg } = await db.from("organizations").select("is_demo").eq("id", oldProfile.organization_id).single();
  if (!oldOrg?.is_demo) throw new Error(`${EMAIL} appartient à une organisation réelle : abandon.`);
  must(await db.from("organizations").delete().eq("id", oldProfile.organization_id), "nettoyage");
}
// Démonstration : abonnement actif (pas de fin d'essai pendant une présentation).
const O = must(await db.from("organizations").insert({ ...P.org, country: "FR", is_demo: true, subscription_status: "actif", trial_ends_at: null }).select("id").single(), "organisation").id;
must(await db.from("profiles").insert({
  id: user.id, organization_id: O, email: EMAIL, ...P.user,
  // Démonstration publique : lecture seule, aucun e-mail (adresse partagée, souvent fictive).
  ...(publicDemo
    ? { role: "member", read_only: true, notification_preferences: { email_alerts: false, weekly_digest: false, immediate_alerts: false, min_severity: "critique" } }
    : { role: "admin" }),
}), "profil");

// 3. Sites
const sites = must(await db.from("industrial_sites").insert(P.sites.map(([name, city, activity], i) => ({
  organization_id: O, name, city, country: "FR", activity, external_reference: `DEMO-S${i + 1}`,
}))).select("id, external_reference"), "sites");
const siteId = (i) => sites.find((s) => s.external_reference === `DEMO-S${i + 1}`).id;

// 4. Fournisseurs
const suppliers = must(await db.from("suppliers").insert(P.suppliers.map(([ref, name, country, cat, crit, strat, annual, lead]) => ({
  organization_id: O, external_reference: `DEMO-${ref}`, name, country, purchase_category: cat, category: "Fournisseur direct",
  criticality: crit, strategic_status: strat, annual_purchase_amount: annual, lead_time_days: lead, monitored: false,
}))).select("id, external_reference"), "fournisseurs");
const supplierId = (ref) => suppliers.find((s) => s.external_reference === `DEMO-${ref}`).id;
const annualOf = (ref) => P.suppliers.find((s) => s[0] === ref)[6];

// 5. Articles, liens fournisseur, stocks
const products = must(await db.from("products").insert(P.products.map(([ref, name, cat, origin, sup, price, unit, crit]) => ({
  organization_id: O, reference: ref, name, category: cat, country_of_origin: origin, purchase_price: price, unit, criticality: crit, primary_supplier_id: supplierId(sup),
}))).select("id, reference"), "articles");
const productId = (ref) => products.find((p) => p.reference === ref).id;
must(await db.from("supplier_products").insert(P.products.map((p) => ({ organization_id: O, supplier_id: supplierId(p[4]), product_id: productId(p[0]), relationship_type: "principal" }))), "liens");
const today = new Date().toISOString().slice(0, 10);
must(await db.from("stock_records").insert(P.products.map((p) => ({
  organization_id: O, product_id: productId(p[0]), site_id: siteId(p[8]), available_quantity: p[9], safety_stock: p[10], average_consumption: p[11], lead_time_days: p[12], snapshot_date: today,
}))), "stocks");

// 6. Achats mensuels sur 12 mois (variation déterministe, reproductible)
let seed = 42;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const purchases = [];
for (let m = 11; m >= 0; m--) {
  const d = new Date(); d.setUTCDate(15); d.setUTCMonth(d.getUTCMonth() - m);
  for (const p of P.products) {
    const amount = Math.round((annualOf(p[4]) / 12) * (0.8 + rand() * 0.4));
    purchases.push({ organization_id: O, supplier_id: supplierId(p[4]), product_id: productId(p[0]), site_id: siteId(p[8]), amount, quantity: Math.max(1, Math.round(amount / p[5])), purchase_date: d.toISOString().slice(0, 10), category: p[2] });
  }
}
must(await db.from("purchases").insert(purchases), "achats");

// 7. Actions
const inDays = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
must(await db.from("action_plans").insert(P.actions.map(([title, priority, status, due, sup, prod, site]) => ({
  organization_id: O, title, priority, status, due_date: due == null ? null : inDays(due), source: "manuelle",
  supplier_id: sup ? supplierId(sup) : null, product_id: prod ? productId(prod) : null, site_id: site == null ? null : siteId(site), owner_id: user.id, created_by: user.id,
}))), "actions");

// 8. Source de démonstration (document fictif versionné, pour montrer la détection de changements)
must(await db.from("sources").insert({
  organization_id: O, template_id: "demo", name: "Document de démonstration ChangeRadar", connector: "demo", url: "demo://reglement-qhse", category: "Démonstration", status: "active",
}), "source");

console.log(`Démonstration « ${PROFILE} » prête : ${EMAIL}${local ? ` / ${PASSWORD} (local uniquement)` : " (mot de passe : DEMO_PASSWORD)"}`);
console.log(`${P.suppliers.length} fournisseurs, ${P.products.length} articles, ${purchases.length} lignes d'achat, ${P.actions.length} actions — tous fictifs.`);
console.log("Étape suivante : connectez-vous, puis Radar → « Recalculer mes analyses » pour croiser ces données avec les événements réels collectés.");
