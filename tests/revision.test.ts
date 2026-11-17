import { describe, expect, it } from "vitest";
import { computeRevision, parseAmount } from "@/lib/revision";

describe("calculateur de révision de prix", () => {
  it("retrouve l'exemple chiffré du guide (acier, 15 % fixe)", () => {
    const r = computeRevision(1000, 15, 96.4, 107.9)!;
    expect(r.price).toBe(1101.4);
    expect(r.pricePct).toBe(10.1);
    expect(r.indexPct).toBe(11.9);
    expect(r.fullyIndexed).toBe(1119.29);
  });

  it("suit une baisse, et une partie fixe de 100 % fige le prix", () => {
    expect(computeRevision(500, 0, 100, 90)!.price).toBe(450);
    expect(computeRevision(500, 100, 100, 90)!.price).toBe(500);
  });

  it("refuse les valeurs impossibles", () => {
    expect(computeRevision(0, 15, 100, 110)).toBeNull();
    expect(computeRevision(1000, 120, 100, 110)).toBeNull();
    expect(computeRevision(1000, 15, 0, 110)).toBeNull();
  });

  it("lit les montants saisis à la française", () => {
    expect(parseAmount("1 000,50 €")).toBe(1000.5);
    expect(parseAmount("96.4")).toBe(96.4);
    expect(parseAmount("15 %")).toBe(15);
    expect(parseAmount("abc")).toBeNull();
  });
});
