import { describe, expect, it } from "vitest";
import { affectsSupply, aggregateStock, coverageDays, isTension, materialAlert, materialsOfProduct, productAlert, sortAlerts, tensionPress, type MarketSignal, type ProductInput, type StockPosition } from "@/lib/supply-alerts/engine";
import { onlyKnownNumbers } from "@/lib/supply-alerts/brief";

const now = new Date("2026-11-04T08:00:00Z");
const product = (extra: Partial<ProductInput> = {}): ProductInput => ({ id: "p1", name: "Granulés PP copolymère", category: "Matières plastiques", unit: "t", criticality: "moyenne", purchasePrice: 1000, supplier: { name: "Polymères SA", riskLevel: null }, ...extra });
const stock = (extra: Partial<StockPosition> = {}): StockPosition => ({ available: 30, safety: 10, monthly: 30, leadDays: 45, snapshotDate: "2026-11-01", ...extra });
const market = (extra: Partial<MarketSignal> = {}): MarketSignal => ({ materialId: "pp", label: "Polypropylène", pct3: 12, period: "2026-09-01", official: [], press: [], ...extra });
const article = (title: string, domain: string) => ({ title, url: `https://${domain}/a`, domain, seen_at: "2026-11-02T08:00:00Z" });

describe("alertes achats : stock", () => {
  it("la consommation est mensuelle : 30 t pour 30 t par mois font 30 jours", () => {
    expect(coverageDays(30, 30)).toBe(30);
    expect(coverageDays(30, 0)).toBeNull();
    expect(coverageDays(30, null)).toBeNull();
  });
  it("garde le dernier relevé de chaque site, puis additionne les sites", () => {
    const r = (site: string, date: string, q: number, lead: number) => ({ product_id: "p1", site_id: site, available_quantity: q, safety_stock: 5, average_consumption: 10, lead_time_days: lead, snapshot_date: date });
    const p = aggregateStock([r("a", "2026-10-01", 99, 10), r("a", "2026-11-01", 20, 10), r("b", "2026-10-20", 30, 40)]).get("p1")!;
    expect(p).toMatchObject({ available: 50, safety: 10, monthly: 20, leadDays: 40, snapshotDate: "2026-10-20" });
  });
});

describe("alertes achats : matières d'un article", () => {
  it("reconnaît le sigle PP en capitales, et le préfère à la famille", () => {
    expect(materialsOfProduct("Granulés PP copolymère", null)[0].id).toBe("pp");
    expect(materialsOfProduct("Polypropylène injection", "Résines")[0].id).toBe("pp");
  });
  it("ne prend pas un mot ordinaire pour un sigle", () => {
    expect(materialsOfProduct("Support pp usine", null).some((m) => m.id === "pp")).toBe(false);
  });
  it("reconnaît le carton", () => {
    expect(materialsOfProduct("Caisses carton double cannelure", null).map((m) => m.id)).toContain("emballages_carton");
  });
});

describe("alertes achats : presse", () => {
  it("repère une tension en français et en anglais, sans prendre une détente pour une tension", () => {
    expect(isTension("Pénurie de polypropylène en Europe")).toBe(true);
    expect(isTension("Force majeure declared on PP plant")).toBe(true);
    expect(isTension("Hausse des prix du carton")).toBe(true);
    expect(isTension("Fin de la pénurie de polypropylène")).toBe(false);
    expect(isTension("Nouveau site de recyclage du carton")).toBe(false);
  });
  it("ignore les articles anciens", () => {
    expect(tensionPress([{ ...article("Pénurie de PP", "a.fr"), seen_at: "2026-09-01T00:00:00Z" }], now)).toEqual([]);
  });
});

describe("alertes achats : niveaux", () => {
  it("critique : le stock ne couvre pas le délai et l'indice monte", () => {
    const a = productAlert(product(), stock(), market(), now)!;
    expect(a.level).toBe("critique");
    expect(a.type).toBe("securiser");
    expect(a.toSecure).toEqual({ quantity: 45, unit: "t", amount: 45000 });
    expect(a.stockoutOn).toBe("2026-12-04");
    expect(a.orderBy).toBeNull();
    expect(a.monthlyImpact).toBe(3600);
  });
  it("élevée sans signal : le stock court reste un risque, mais pas critique", () => {
    expect(productAlert(product(), stock(), market({ pct3: 2 }), now)!.level).toBe("eleve");
  });
  it("le risque d'un fournisseur compte comme un signal fiable", () => {
    expect(productAlert(product({ supplier: { name: "X", riskLevel: "eleve" } }), stock(), null, now)!.level).toBe("critique");
  });
  it("un article peu critique n'est jamais critique", () => {
    expect(productAlert(product({ criticality: "faible" }), stock(), market(), now)!.level).toBe("eleve");
  });
  it("la presse seule, même sur deux médias, ne dépasse jamais « modéré »", () => {
    const press = [article("Pénurie de polypropylène", "a.fr"), article("PP shortage in Europe", "b.com")];
    const a = productAlert(product(), stock({ available: 70 }), market({ pct3: 2, press }), now)!;
    expect(a.level).toBe("modere");
    expect(a.caveats.join(" ")).toContain("non vérifié");
  });
  it("un seul média ne suffit pas", () => {
    expect(productAlert(product(), stock({ available: 200 }), market({ pct3: 2, press: [article("Pénurie de polypropylène", "a.fr")] }), now)).toBeNull();
  });
  it("marge confortable et hausse : à surveiller, avec une date limite de commande si besoin", () => {
    const a = productAlert(product(), stock({ available: 200 }), market(), now)!;
    expect(a.level).toBe("faible");
    expect(a.toSecure).toBeNull();
  });
  it("hausse et marge courte : date limite de commande", () => {
    const a = productAlert(product(), stock({ available: 60 }), market(), now)!;
    expect(a.level).toBe("eleve");
    expect(a.orderBy).toBe("2026-11-19");
  });
  it("article critique bien couvert : à anticiper, jamais « sécuriser » ni date de commande sans quantité", () => {
    const a = productAlert(product({ criticality: "haute" }), stock({ available: 90 }), market(), now)!;
    expect(a).toMatchObject({ level: "modere", type: "anticiper", toSecure: null, orderBy: null });
    expect(a.action).toContain("suffisante");
  });
  it("couverture inconnue : ne dit jamais qu'elle est suffisante", () => {
    const a = productAlert(product(), stock({ available: 200, safety: null, leadDays: null }), market(), now)!;
    expect(a.action).toContain("Renseignez");
  });
  it("rien à signaler : pas d'alerte", () => {
    expect(productAlert(product(), stock({ available: 200 }), market({ pct3: 1 }), now)).toBeNull();
  });
  it("baisse nette et stock suffisant : négocier", () => {
    const a = productAlert(product(), stock({ available: 200 }), market({ pct3: -14 }), now)!;
    expect(a.type).toBe("negocier");
    expect(a.action).toContain("Polymères SA");
  });
  it("relevé ancien : jamais critique, et le signale", () => {
    const a = productAlert(product(), stock({ snapshotDate: "2026-08-01" }), market(), now)!;
    expect(a.level).toBe("eleve");
    expect(a.caveats.join(" ")).toContain("à actualiser");
  });
  it("sans consommation ni délai : pas de chiffre inventé", () => {
    const a = productAlert(product(), stock({ monthly: null, leadDays: null }), market(), now)!;
    expect(a.coverageDays).toBeNull();
    expect(a.toSecure).toBeNull();
    expect(a.stockoutOn).toBeNull();
    expect(a.caveats.join(" ")).toContain("manquant");
  });
  it("l'alerte du mois garde sa clé : pas d'e-mail répété à chaque collecte", () => {
    expect(productAlert(product(), stock(), market(), now)!.key).toBe(productAlert(product(), stock({ available: 25 }), market(), now)!.key);
  });
});

describe("alertes achats : matière sans stock", () => {
  it("hausse sur une matière de vos achats : modérée, avec un appel à renseigner le stock", () => {
    const a = materialAlert(market(), "achats", now)!;
    expect(a).toMatchObject({ type: "completer", level: "modere" });
  });
  it("matière seulement courante du secteur : à surveiller, et dit comme tel", () => {
    const a = materialAlert(market(), "secteur", now)!;
    expect(a.level).toBe("faible");
    expect(a.caveats.join(" ")).toContain("pas forcément");
  });
  it("aucun signal : pas d'alerte", () => {
    expect(materialAlert(market({ pct3: 3 }), "achats", now)).toBeNull();
  });
});

describe("alertes achats : ordre et garde-fou de l'IA", () => {
  it("les plus urgentes d'abord, puis la marge la plus courte", () => {
    const a = productAlert(product({ id: "a", name: "A" }), stock({ available: 40 }), market(), now)!;
    const b = productAlert(product({ id: "b", name: "B" }), stock({ available: 10 }), market(), now)!;
    const c = materialAlert(market(), "secteur", now)!;
    expect(sortAlerts([c, a, b]).map((x) => x.title)).toEqual([b.title, a.title, c.title]);
  });
  const alert = productAlert(product(), stock(), market(), now)!;
  const brief = (synthese: string) => ({ synthese, pourquoi_maintenant: "Le délai dépasse la couverture.", options: [{ action: "Commander", avantage: "Sécurise", limite: "Immobilise" }], a_verifier: [] });
  it("accepte une explication qui reprend les chiffres de l'alerte", () => {
    expect(onlyKnownNumbers(brief("Il reste 30 jours pour 45 jours de délai, indice +12 %."), alert)).toBe(true);
    expect(onlyKnownNumbers(brief("Environ 45 000 € à engager."), alert)).toBe(true);
  });
  it("rejette une explication qui invente un chiffre", () => {
    expect(onlyKnownNumbers(brief("Les prix pourraient monter de 25 % d'ici mars."), alert)).toBe(false);
  });
});

describe("alertes achats : textes officiels retenus", () => {
  const eu = { category: "commercial", source_id: "eurlex" };
  it("une mesure de l'Union européenne compte", () => {
    expect(affectsSupply({ ...eu, title: "Règlement d'exécution (UE) instituant un droit antidumping définitif" })).toBe(true);
  });
  it("une mesure américaine ne touche pas un acheteur français", () => {
    expect(affectsSupply({ category: "commercial", source_id: "federal_register", title: "Corrugated Boxes: Initiation of Countervailing Duty Investigation" })).toBe(false);
  });
  it("une abrogation allège au lieu de tendre", () => {
    expect(affectsSupply({ ...eu, title: "Règlement portant abrogation du droit compensateur définitif" })).toBe(false);
  });
  it("un texte qui n'est ni commercial ni géopolitique ne compte pas", () => {
    expect(affectsSupply({ category: "regulatory", source_id: "eurlex", title: "Règlement" })).toBe(false);
  });
});
