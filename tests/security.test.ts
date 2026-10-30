import { describe, expect, it } from "vitest";
import { isBlockedAddress } from "@/lib/collect/ip";
import { safeFetch, validateCollectUrl } from "@/lib/collect/safe-fetch";
import { isPathAllowed } from "@/lib/collect/robots";

describe("protection SSRF", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.10", "169.254.169.254", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1"])(
    "bloque l'adresse %s",
    (ip) => expect(isBlockedAddress(ip)).toBe(true),
  );

  it.each(["8.8.8.8", "185.24.184.1", "2a01:4f8::1"])("autorise l'adresse publique %s", (ip) => {
    expect(isBlockedAddress(ip)).toBe(false);
  });

  it.each([
    "file:///etc/passwd",
    "ftp://exemple.fr/doc",
    "http://localhost/admin",
    "http://127.0.0.1/",
    "http://[::1]/",
    "http://169.254.169.254/latest/meta-data",
    "https://user:pass@exemple.fr/",
    "https://exemple.fr:8443/",
    "pas une url",
  ])("refuse %s", (url) => {
    expect(() => validateCollectUrl(url)).toThrow();
  });

  it("accepte une URL publique standard", () => {
    expect(validateCollectUrl("https://www.legifrance.gouv.fr/jorf/id/X").hostname).toBe("www.legifrance.gouv.fr");
  });

  it("refuse la collecte d'une adresse locale même via safeFetch", async () => {
    await expect(safeFetch("http://127.0.0.1:80/")).rejects.toThrow(/interdite/);
  });
});

describe("robots.txt", () => {
  const robots = `User-agent: *\nDisallow: /prive/\nAllow: /prive/public\n\nUser-agent: AutreBot\nDisallow: /`;
  it("respecte les interdictions", () => {
    expect(isPathAllowed(robots, "/prive/doc")).toBe(false);
    expect(isPathAllowed(robots, "/prive/public/doc")).toBe(true);
    expect(isPathAllowed(robots, "/textes/1")).toBe(true);
  });
  it("applique un groupe spécifique à notre robot", () => {
    expect(isPathAllowed("User-agent: ChangeRadarBot\nDisallow: /\n", "/x")).toBe(false);
  });
});
