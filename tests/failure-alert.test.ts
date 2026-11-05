import { describe, expect, it } from "vitest";
import { cleanRunUrl, cleanTasks, failureEmail } from "@/lib/pipeline/failure-alert";

describe("alerte en cas d'échec d'une tâche", () => {
  it("nomme les tâches et donne le lien vers le détail", () => {
    const m = failureEmail({ to: "a@b.fr", tasks: ["presse", "veille"], url: "https://github.com/o/r/actions/runs/1" });
    expect(m.subject).toBe("[ShiftScope] Tâche en échec : presse, veille");
    expect(m.text).toContain("https://github.com/o/r/actions/runs/1");
    expect(m.html).toContain("<strong>presse, veille</strong>");
  });
  it("reste utile sans nom de tâche ni lien", () => {
    expect(failureEmail({ to: "a@b.fr", tasks: [], url: null }).text).toContain("tâche inconnue");
  });
  it("écarte ce qui n'est pas un nom de tâche", () => {
    expect(cleanTasks(" presse <b>x</b> veille ")).toEqual(["presse", "veille"]);
    expect(cleanTasks(undefined)).toEqual([]);
  });
  it("n'accepte qu'un lien vers une exécution GitHub", () => {
    expect(cleanRunUrl("https://github.com/o/r/actions/runs/12")).toBe("https://github.com/o/r/actions/runs/12");
    expect(cleanRunUrl("https://evil.example/actions/runs/12")).toBeNull();
    expect(cleanRunUrl("javascript:alert(1)")).toBeNull();
  });
});
