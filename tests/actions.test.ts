import { describe, expect, it } from "vitest";
import { ACTION_STATUS, OPEN_STATUSES, PRIORITY, isOverdue } from "@/lib/impact/labels";

describe("statuts et retards (CDC V1.0, module 5)", () => {
  it("statuts du cahier des charges", () => {
    expect(Object.keys(ACTION_STATUS)).toEqual(["a_traiter", "en_cours", "en_attente", "termine", "abandonne"]);
    expect(Object.values(ACTION_STATUS).map((s) => s.label)).toEqual(["À traiter", "En cours", "En attente", "Terminé", "Abandonné"]);
    expect(Object.keys(PRIORITY)).toEqual(["basse", "moyenne", "haute", "critique"]);
  });

  it("en retard : échéance passée et action encore ouverte (y compris « en attente »)", () => {
    const today = "2026-10-30";
    for (const s of OPEN_STATUSES) expect(isOverdue("2026-10-29", s, today)).toBe(true);
    expect(isOverdue("2026-10-29", "termine", today)).toBe(false);
    expect(isOverdue("2026-10-29", "abandonne", today)).toBe(false);
    expect(isOverdue("2026-10-30", "a_traiter", today)).toBe(false);
    expect(isOverdue(null, "a_traiter", today)).toBe(false);
  });
});
