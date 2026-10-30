import { diffLines } from "diff";

export type DiffPart = { type: "added" | "removed" | "context"; text: string };

export type DiffResult = {
  parts: DiffPart[];
  added: number;
  removed: number;
  /** false si le texte est trop volumineux pour une comparaison fiable. */
  reliable: boolean;
};

const MAX_COMPARE_CHARS = 400_000;
const CONTEXT_LINES = 2;

/** Comparaison ligne à ligne, réduite aux zones modifiées et à un peu de contexte. */
export function computeDiff(oldText: string, newText: string): DiffResult {
  if (oldText.length + newText.length > MAX_COMPARE_CHARS) {
    return { parts: [], added: 0, removed: 0, reliable: false };
  }
  const changes = diffLines(oldText.endsWith("\n") ? oldText : oldText + "\n", newText.endsWith("\n") ? newText : newText + "\n");
  const parts: DiffPart[] = [];
  let added = 0;
  let removed = 0;

  changes.forEach((c, i) => {
    const lines = c.value.replace(/\n$/, "").split("\n");
    if (c.added) {
      added += lines.length;
      parts.push({ type: "added", text: lines.join("\n") });
    } else if (c.removed) {
      removed += lines.length;
      parts.push({ type: "removed", text: lines.join("\n") });
    } else {
      const hasPrev = i > 0;
      const hasNext = i < changes.length - 1;
      let keep: string[];
      if (lines.length <= CONTEXT_LINES * 2) keep = lines;
      else {
        // Garde quelques lignes autour des modifications, remplace le reste par « … ».
        const head = hasPrev ? lines.slice(0, CONTEXT_LINES) : [];
        const tail = hasNext ? lines.slice(-CONTEXT_LINES) : [];
        keep = [...head, "…", ...tail];
      }
      if (keep.length) parts.push({ type: "context", text: keep.join("\n") });
    }
  });

  return { parts, added, removed, reliable: true };
}

/** Texte compact des seules différences, utilisé comme entrée du résumé IA. */
export function diffAsText(diff: DiffResult): string {
  return diff.parts
    .filter((p) => p.type !== "context")
    .map((p) => p.text.split("\n").map((l) => `${p.type === "added" ? "+" : "-"} ${l}`).join("\n"))
    .join("\n");
}
