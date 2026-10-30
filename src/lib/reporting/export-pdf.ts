import "server-only";
import PDFDocument from "pdfkit";
import { ACTION_STATUS } from "@/lib/impact/labels";
import { CATEGORY_LABEL } from "@/lib/radar/types";
import { LEVEL_LABEL, LEVELS, type Level, type Report } from "./build";

// Polices standard PDF (Helvetica) : encodage WinAnsi. Les caractères hors de cet encodage sont
// remplacés par un équivalent lisible plutôt que d'apparaître corrompus.
const WIN_ANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const REPLACE: Record<string, string> = { "≥": ">=", "≤": "<=", "→": "->", "←": "<-", " ": " ", " ": " ", "‑": "-", "≈": "~", "×": "x" };
export function pdfText(s: string | null | undefined): string {
  return [...(s ?? "").normalize("NFC")]
    .map((c) => {
      const code = c.codePointAt(0)!;
      if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.includes(c) || c === "\n") return c;
      return REPLACE[c] ?? "?";
    })
    .join("");
}

const NAVY = "#0b1b3f", MUTED = "#6b7280", LINE = "#e5e7eb";
const LEVEL_FILL: Record<Level, string> = { critique: "#dc2626", eleve: "#f59e0b", modere: "#4f7df5", faible: "#d4d4d8" };
const date = (s: string | null | undefined) => (s ? new Date(`${s.slice(0, 10)}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "-");
const money = (n: number | null) => (n == null ? "-" : `${Math.round(n).toLocaleString("fr-FR")} €`);

type Col = { label: string; width: number; align?: "left" | "right" };

export async function reportToPdf(r: Report): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margins: { top: 50, bottom: 60, left: 45, right: 45 }, bufferPages: true, info: { Title: pdfText(`ChangeRadar - ${r.period.label}`), Author: "ChangeRadar" } });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));
  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;
  const bottom = () => doc.page.height - doc.page.margins.bottom;
  const ensure = (h: number) => { if (doc.y + h > bottom()) doc.addPage(); };

  const h2 = (t: string) => {
    ensure(60);
    doc.moveDown(0.8).font("Helvetica-Bold").fontSize(12).fillColor(NAVY).text(pdfText(t), left, doc.y, { width });
    doc.moveDown(0.3);
  };
  const muted = (t: string) => doc.font("Helvetica").fontSize(9).fillColor(MUTED).text(pdfText(t), left, doc.y, { width });

  function table(cols: Col[], rows: string[][]) {
    const pad = 4;
    const drawRow = (cells: string[], bold: boolean) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8.5);
      const h = Math.max(...cells.map((c, i) => doc.heightOfString(pdfText(c), { width: cols[i].width - pad * 2 }))) + pad * 2;
      if (doc.y + h > bottom()) { doc.addPage(); if (!bold) drawRow(cols.map((c) => c.label), true); }
      const y = doc.y;
      let x = left;
      cells.forEach((c, i) => {
        doc.fillColor(bold ? MUTED : "#111827").text(pdfText(c), x + pad, y + pad, { width: cols[i].width - pad * 2, align: cols[i].align ?? "left" });
        x += cols[i].width;
      });
      doc.moveTo(left, y + h).lineTo(left + width, y + h).strokeColor(LINE).lineWidth(0.5).stroke();
      doc.y = y + h;
    };
    drawRow(cols.map((c) => c.label), true);
    if (!rows.length) { muted("Aucune donnée sur la période."); return; }
    rows.forEach((row) => drawRow(row, false));
    doc.x = left;
  }

  // En-tête
  doc.font("Helvetica-Bold").fontSize(9).fillColor("#2456eb").text("CHANGERADAR", left, 50);
  doc.font("Helvetica-Bold").fontSize(18).fillColor(NAVY).text(pdfText(`Synthèse ${r.period.kind === "semaine" ? "hebdomadaire" : "mensuelle"}`), left, doc.y + 4);
  doc.font("Helvetica").fontSize(11).fillColor("#111827").text(pdfText(`${r.organization} — ${r.period.label}`));
  muted(`Généré le ${new Date(r.generatedAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} à partir des données de l'organisation.`);

  // Indicateurs (4 colonnes x 2 lignes)
  const k = r.kpis;
  const sign = (x: { diff: number; pct: number | null }) => (x.diff === 0 ? "stable" : `${x.diff > 0 ? "+" : ""}${x.diff}${x.pct != null ? ` (${x.pct > 0 ? "+" : ""}${x.pct} %)` : ""}`);
  const tiles: Array<[string, number, string]> = [
    ["Événements analysés", k.analysed.value, sign(k.analysed)],
    ["Risques élevés/critiques", k.highCritical.value, sign(k.highCritical)],
    ["Fournisseurs exposés", k.exposedSuppliers, "niveau modéré ou plus"],
    ["Alertes des sources", k.newAlerts.value, sign(k.newAlerts)],
    ["Actions créées", k.actionsCreated.value, sign(k.actionsCreated)],
    ["Actions terminées", k.actionsCompleted.value, sign(k.actionsCompleted)],
    ["Actions ouvertes", k.openActions, "à ce jour"],
    ["Actions en retard", k.overdueActions, "à ce jour"],
  ];
  doc.moveDown(1);
  const tileW = (width - 18) / 4, tileH = 52;
  const top = doc.y;
  tiles.forEach(([label, value, sub], i) => {
    const x = left + (i % 4) * (tileW + 6), y = top + Math.floor(i / 4) * (tileH + 6);
    doc.roundedRect(x, y, tileW, tileH, 4).strokeColor(LINE).lineWidth(0.8).stroke();
    doc.font("Helvetica").fontSize(7.5).fillColor(MUTED).text(pdfText(label), x + 7, y + 6, { width: tileW - 14 });
    doc.font("Helvetica-Bold").fontSize(16).fillColor(NAVY).text(String(value), x + 7, y + 18, { width: tileW - 14 });
    doc.font("Helvetica").fontSize(7).fillColor(MUTED).text(pdfText(sub), x + 7, y + 38, { width: tileW - 14 });
  });
  doc.y = top + 2 * (tileH + 6);
  muted("Écarts calculés par rapport à la période précédente de même durée.");

  // Évolution : barres empilées par niveau
  h2(`Évolution des risques (${r.period.kind === "semaine" ? "8 dernières semaines" : "6 derniers mois"})`);
  ensure(150);
  const chartTop = doc.y + 4, chartH = 100, axisX = left + 24;
  const max = Math.max(1, ...r.evolution.map((e) => LEVELS.reduce((t, l) => t + e[l], 0)));
  const step = (width - 24) / r.evolution.length, barW = Math.min(30, step - 10);
  doc.font("Helvetica").fontSize(7).fillColor(MUTED);
  [0, max].forEach((t) => {
    const y = chartTop + chartH - (chartH * t) / max;
    doc.moveTo(axisX, y).lineTo(left + width, y).strokeColor(LINE).lineWidth(0.5).stroke();
    doc.text(String(t), left, y - 3, { width: 20, align: "right" });
  });
  r.evolution.forEach((e, i) => {
    const x = axisX + i * step + (step - barW) / 2;
    let y = chartTop + chartH;
    LEVELS.forEach((l) => {
      if (!e[l]) return;
      const h = (chartH * e[l]) / max;
      y -= h;
      doc.rect(x, y + 1, barW, Math.max(0.8, h - 1)).fill(LEVEL_FILL[l]);
    });
    const total = LEVELS.reduce((t, l) => t + e[l], 0);
    if (total) doc.font("Helvetica").fontSize(7).fillColor("#374151").text(String(total), x - 5, y - 10, { width: barW + 10, align: "center" });
    doc.fontSize(7).fillColor(MUTED).text(pdfText(e.label), x - 8, chartTop + chartH + 4, { width: barW + 16, align: "center" });
  });
  let lx = axisX;
  const ly = chartTop + chartH + 18;
  LEVELS.forEach((l) => {
    doc.rect(lx, ly, 7, 7).fill(LEVEL_FILL[l]);
    doc.fontSize(7.5).fillColor("#374151").text(pdfText(LEVEL_LABEL[l]), lx + 10, ly, { lineBreak: false });
    lx += 70;
  });
  doc.y = ly + 16;
  doc.x = left;
  table(
    [{ label: "Niveau (période)", width: 120 }, { label: "Événements", width: 80, align: "right" }],
    LEVELS.map((l) => [LEVEL_LABEL[l], String(r.levels[l])]),
  );
  if (r.categories.length) {
    doc.moveDown(0.5);
    table([{ label: "Catégorie", width: 120 }, { label: "Événements", width: 80, align: "right" }], r.categories.map((c) => [CATEGORY_LABEL[c.category as keyof typeof CATEGORY_LABEL] ?? c.category, String(c.count)]));
  }

  h2("Événements prioritaires");
  table(
    [{ label: "Score", width: 38, align: "right" }, { label: "Niveau", width: 55 }, { label: "Événement", width: width - 38 - 55 - 80 - 60 }, { label: "Catégorie", width: 80 }, { label: "Publié le", width: 60 }],
    r.events.slice(0, 15).map((e) => [String(e.score), LEVEL_LABEL[e.level], e.title.length > 220 ? `${e.title.slice(0, 220)}…` : e.title, CATEGORY_LABEL[e.category as keyof typeof CATEGORY_LABEL] ?? e.category, date(e.published_at)]),
  );
  if (r.events.length > 15) muted(`… et ${r.events.length - 15} autre(s) événement(s), détaillés dans l'export Excel.`);

  h2("Fournisseurs exposés");
  table(
    [{ label: "Fournisseur", width: 140 }, { label: "Pays", width: 35 }, { label: "Évén.", width: 38, align: "right" }, { label: "Niveau max.", width: 70 }, { label: "Achats annuels", width: 80, align: "right" }, { label: "Événement le plus fort", width: width - 140 - 35 - 38 - 70 - 80 }],
    r.suppliers.slice(0, 20).map((s) => [s.name, s.country ?? "-", String(s.events), `${LEVEL_LABEL[s.maxLevel]} (${s.maxScore})`, money(s.annual), s.topEvent.length > 120 ? `${s.topEvent.slice(0, 120)}…` : s.topEvent]),
  );

  h2(`Actions en retard (${r.overdue.length})`);
  table(
    [{ label: "Action", width: width - 70 - 110 - 70 }, { label: "Échéance", width: 70 }, { label: "Responsable", width: 110 }, { label: "Statut", width: 70 }],
    r.overdue.slice(0, 25).map((a) => [a.title, date(a.due_date), a.owner, ACTION_STATUS[a.status as keyof typeof ACTION_STATUS]?.label ?? a.status]),
  );
  muted(`Actions créées sur la période : ${r.created.length} ; terminées : ${r.completed.length}.`);

  h2(`Signaux fournisseurs de la période (${r.signals.length})`);
  table(
    [{ label: "Date", width: 65 }, { label: "Fournisseur", width: 140 }, { label: "Signal", width: width - 65 - 140 - 60 }, { label: "Gravité", width: 60 }],
    r.signals.slice(0, 25).map((s) => [date(s.date), s.supplier, s.title, s.severity]),
  );

  h2("Méthode et limites");
  r.notes.forEach((n) => { muted(`• ${n}`); doc.moveDown(0.2); });
  muted("Synthèse informative, à vérifier dans les textes officiels ; ChangeRadar ne constitue pas un conseil juridique.");

  // Pied de page numéroté
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    // Le pied de page est sous la marge basse : sans cela, pdfkit ouvrirait une page supplémentaire.
    doc.page.margins.bottom = 0;
    const y = doc.page.height - 40;
    doc.font("Helvetica").fontSize(7.5).fillColor(MUTED)
      .text(pdfText(`ChangeRadar — ${r.organization} — ${r.period.label}`), left, y, { width: width - 60, lineBreak: false, height: 10 })
      .text(`Page ${i + 1} / ${range.count}`, left + width - 60, y, { width: 60, align: "right", lineBreak: false, height: 10 });
  }
  doc.end();
  return done;
}
