// Jeu de DÉMONSTRATION (CDC : « en démo, identifier clairement les données fictives »).
//
// Crée (ou recrée) un compte et une organisation de démonstration marquée `is_demo` : un bandeau le
// signale sur toutes les pages. Fournisseurs, articles, stocks, achats et actions sont FICTIFS (suffixe
// « (fictif) »). Aucun événement n'est inventé : le Radar utilise les vrais textes collectés (EUR-Lex) ;
// les catégories d'achat fictives sont choisies pour croiser des publications réelles récentes.
//
// Local par défaut. Sur un environnement distant (préproduction), exiger DEMO_ALLOW_REMOTE=1 et un
// DEMO_PASSWORD d'au moins 12 caractères.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Renseignez NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans .env.local");
const local = /127\.0\.0\.1|localhost/.test(url);
if (!local && process.env.DEMO_ALLOW_REMOTE !== "1") throw new Error("Supabase distant : ajoutez DEMO_ALLOW_REMOTE=1 (jamais en production).");
if (!local && (process.env.DEMO_PASSWORD ?? "").length < 12) throw new Error("Supabase distant : DEMO_PASSWORD (12 caractères minimum) est obligatoire.");

const EMAIL = process.env.DEMO_EMAIL ?? "demo@changeradar.test";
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
const org = must(await db.from("organizations").insert({
  name: "Équipements Rhône Démo (fictive)", industry: "Métallurgie et mécanique", country: "FR", employee_count: "250-999",
  functions: ["Achats", "Qualité / QHSE", "Supply chain"], is_demo: true,
}).select("id").single(), "organisation");
const O = org.id;
must(await db.from("profiles").insert({ id: user.id, organization_id: O, email: EMAIL, role: "admin", full_name: "Compte démo", job_function: "Achats" }), "profil");

// 3. Sites
const sites = must(await db.from("industrial_sites").insert([
  { organization_id: O, name: "Usine de Vénissieux (fictive)", city: "Vénissieux", country: "FR", activity: "Usinage et assemblage", external_reference: "DEMO-S1" },
  { organization_id: O, name: "Atelier de Valenciennes (fictif)", city: "Valenciennes", country: "FR", activity: "Traitement de surface", external_reference: "DEMO-S2" },
]).select("id, name"), "sites");
const [lyon, vals] = sites;

// 4. Fournisseurs (catégories alignées sur des publications EUR-Lex réelles d'octobre 2026)
const SUPPLIERS = [
  { ref: "F01", name: "Shenzhou Silicon Trading (fictif)", country: "CN", cat: "silicium", crit: "haute", strat: "strategique", annual: 420000, lead: 70 },
  { ref: "F02", name: "Polymères Delta Asia (fictif)", country: "CN", cat: "polychlorure de vinyle", crit: "haute", strat: "important", annual: 310000, lead: 60 },
  { ref: "F03", name: "Hanseong Chemical (fictif)", country: "KR", cat: "éthers de cellulose", crit: "moyenne", strat: "standard", annual: 95000, lead: 45 },
  { ref: "F04", name: "Anatolia Kablo (fictif)", country: "TR", cat: "câbles en acier", crit: "haute", strat: "important", annual: 180000, lead: 35 },
  { ref: "F05", name: "Zhejiang Nonwoven (fictif)", country: "CN", cat: "filé-lié", crit: "moyenne", strat: "standard", annual: 60000, lead: 55 },
  { ref: "F06", name: "Stahlwerk Ruhr (fictif)", country: "DE", cat: "tôles d'acier", crit: "haute", strat: "strategique", annual: 520000, lead: 21 },
  { ref: "F07", name: "Cuscinetti Lombardi (fictif)", country: "IT", cat: "roulements", crit: "moyenne", strat: "important", annual: 140000, lead: 28 },
  { ref: "F08", name: "Cartonnages du Rhône (fictif)", country: "FR", cat: "emballages carton", crit: "faible", strat: "standard", annual: 45000, lead: 7 },
];
const suppliers = must(await db.from("suppliers").insert(SUPPLIERS.map((s) => ({
  organization_id: O, external_reference: `DEMO-${s.ref}`, name: s.name, country: s.country, purchase_category: s.cat, category: "Fournisseur direct",
  criticality: s.crit, strategic_status: s.strat, annual_purchase_amount: s.annual, lead_time_days: s.lead, monitored: false,
}))).select("id, external_reference"), "fournisseurs");
const supplierId = (ref) => suppliers.find((s) => s.external_reference === `DEMO-${ref}`).id;

// 5. Articles, liens fournisseur, stocks
const PRODUCTS = [
  { ref: "SIL-553", name: "Silicium métal grade 553", cat: "silicium", origin: "CN", sup: "F01", price: 2.6, unit: "kg", crit: "haute", stock: [lyon, 18000, 20000, 9000, 70] },
  { ref: "PVC-210", name: "Granulés PVC rigide", cat: "polychlorure de vinyle", origin: "CN", sup: "F02", price: 1.35, unit: "kg", crit: "haute", stock: [lyon, 6000, 15000, 7000, 60] },
  { ref: "HPMC-31", name: "Éther de cellulose HPMC", cat: "éthers de cellulose", origin: "KR", sup: "F03", price: 7.9, unit: "kg", crit: "moyenne", stock: [vals, 1200, 800, 300, 45] },
  { ref: "CAB-06G", name: "Câble acier galvanisé 6 mm", cat: "câbles en acier", origin: "TR", sup: "F04", price: 1.1, unit: "m", crit: "haute", stock: [lyon, 4000, 10000, 5500, 35] },
  { ref: "NT-PET80", name: "Non-tissé filé-lié PET 80 g", cat: "filé-lié", origin: "CN", sup: "F05", price: 0.42, unit: "m²", crit: "moyenne", stock: [vals, 30000, 12000, 6000, 55] },
  { ref: "TOL-S235", name: "Tôle acier S235 3 mm", cat: "tôles d'acier", origin: "DE", sup: "F06", price: 1.05, unit: "kg", crit: "haute", stock: [lyon, 42000, 25000, 14000, 21] },
  { ref: "ROU-6204", name: "Roulement à billes 6204", cat: "roulements", origin: "IT", sup: "F07", price: 3.2, unit: "u", crit: "moyenne", stock: [lyon, 2600, 1500, 900, 28] },
  { ref: "EMB-DC60", name: "Carton double cannelure 60x40", cat: "emballages carton", origin: "FR", sup: "F08", price: 0.95, unit: "u", crit: "faible", stock: [vals, 3500, 2000, 2500, 7] },
];
const products = must(await db.from("products").insert(PRODUCTS.map((p) => ({
  organization_id: O, reference: p.ref, name: p.name, category: p.cat, country_of_origin: p.origin, purchase_price: p.price, unit: p.unit,
  criticality: p.crit, primary_supplier_id: supplierId(p.sup),
}))).select("id, reference"), "articles");
const productId = (ref) => products.find((p) => p.reference === ref).id;
must(await db.from("supplier_products").insert(PRODUCTS.map((p) => ({ organization_id: O, supplier_id: supplierId(p.sup), product_id: productId(p.ref), relationship_type: "principal" }))), "liens");
const today = new Date().toISOString().slice(0, 10);
must(await db.from("stock_records").insert(PRODUCTS.map((p) => {
  const [site, available, safety, conso, lead] = p.stock;
  return { organization_id: O, product_id: productId(p.ref), site_id: site.id, available_quantity: available, safety_stock: safety, average_consumption: conso, lead_time_days: lead, snapshot_date: today };
})), "stocks");

// 6. Achats mensuels sur 12 mois (variation déterministe, reproductible)
let seed = 42;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const purchases = [];
for (let m = 11; m >= 0; m--) {
  const d = new Date(); d.setUTCDate(15); d.setUTCMonth(d.getUTCMonth() - m);
  for (const p of PRODUCTS) {
    const s = SUPPLIERS.find((x) => x.ref === p.sup);
    const amount = Math.round((s.annual / 12) * (0.8 + rand() * 0.4));
    purchases.push({ organization_id: O, supplier_id: supplierId(p.sup), product_id: productId(p.ref), site_id: p.stock[0].id, amount, quantity: Math.round(amount / p.price), purchase_date: d.toISOString().slice(0, 10), category: p.cat });
  }
}
must(await db.from("purchases").insert(purchases), "achats");

// 7. Actions (une en retard, une en cours, une terminée)
const inDays = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
must(await db.from("action_plans").insert([
  { organization_id: O, title: "Qualifier un second fournisseur de silicium hors Chine (fictif)", priority: "haute", status: "en_cours", due_date: inDays(12), source: "manuelle", supplier_id: supplierId("F01"), product_id: productId("SIL-553"), owner_id: user.id, created_by: user.id },
  { organization_id: O, title: "Sécuriser le stock de câble acier avant l'enregistrement des importations (fictif)", priority: "critique", status: "a_traiter", due_date: inDays(-3), source: "manuelle", supplier_id: supplierId("F04"), product_id: productId("CAB-06G"), site_id: lyon.id, owner_id: user.id, created_by: user.id },
  { organization_id: O, title: "Mettre à jour la fiche fournisseur Polymères Delta (fictif)", priority: "moyenne", status: "termine", source: "manuelle", supplier_id: supplierId("F02"), owner_id: user.id, created_by: user.id },
]), "actions");

// 8. Source de démonstration (document fictif versionné, pour montrer la détection de changements)
must(await db.from("sources").insert({
  organization_id: O, template_id: "demo", name: "Document de démonstration ChangeRadar", connector: "demo", url: "demo://reglement-qhse", category: "Démonstration", status: "active",
}), "source");

console.log(`Démonstration prête : ${EMAIL}${local ? ` / ${PASSWORD} (local uniquement)` : " (mot de passe : DEMO_PASSWORD)"}`);
console.log(`${SUPPLIERS.length} fournisseurs, ${PRODUCTS.length} articles, ${purchases.length} lignes d'achat, 3 actions — tous fictifs.`);
console.log("Étape suivante : connectez-vous au compte démo, puis Radar → « Recalculer les analyses » pour croiser ces données avec les événements réels collectés.");
