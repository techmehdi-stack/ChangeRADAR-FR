import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

/** Image d'aperçu (LinkedIn, e-mail, réseaux) aux couleurs de ShiftScope : rubrique, titre, sous-titre. */
export function ogCard({ kicker, title, subtitle }: { kicker: string; title: string; subtitle?: string }) {
  const size = title.length > 90 ? 50 : title.length > 60 ? 58 : 66;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", background: "#071a3a", color: "#ffffff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 52, height: 52, borderRadius: 26, border: "7px solid #39a0ff", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 14, height: 14, borderRadius: 7, background: "#39a0ff" }} />
          </div>
          <div style={{ fontSize: 34, fontWeight: 700 }}>ShiftScope</div>
          <div style={{ marginLeft: 20, fontSize: 24, color: "#85b8ff", textTransform: "uppercase", letterSpacing: 2 }}>{kicker}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontSize: size, fontWeight: 700, lineHeight: 1.12 }}>{title}</div>
          {subtitle ? <div style={{ fontSize: 28, color: "#b9d5ff", lineHeight: 1.3 }}>{subtitle}</div> : null}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, color: "#85b8ff" }}>
          <div>Veille réglementaire pour les PME industrielles</div>
          <div>www.shiftscope.fr</div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
