import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const mw = readFileSync("src/middleware.ts", "utf8");
const listed = (name: string) => JSON.parse(mw.split(`const ${name} = `)[1].split(";")[0]) as string[];

describe("adresses inconnues : vraie 404 (audit SEO du 12/11/2026)", () => {
  it("chaque page de l'application est protégée (renvoi vers la connexion sans session)", () => {
    const appDir = "src/app/(app)";
    const pages = readdirSync(appDir).filter((d) => statSync(join(appDir, d)).isDirectory()).map((d) => `/${d}`);
    expect(pages.filter((p) => !listed("PROTECTED_PATHS").includes(p))).toEqual([]);
  });

  it("seules les pages protégées renvoient vers la connexion", () => {
    expect(mw).toContain("if (!user && isProtected)");
    expect(mw).not.toContain("if (!user && !isPublic)");
  });

  it("aucune adresse n'est à la fois publique et protégée", () => {
    const pub = listed("PUBLIC_PATHS");
    expect(listed("PROTECTED_PATHS").filter((p) => pub.includes(p))).toEqual([]);
  });

  it("la page 404 n'est pas indexée", () => {
    expect(readFileSync("src/app/not-found.tsx", "utf8")).toMatch(/robots: \{ index: false/);
  });
});
