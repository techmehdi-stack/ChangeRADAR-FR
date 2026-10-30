import { redirect } from "next/navigation";

/** Redirige vers `path` avec un message d'erreur ou de succès affiché par <Flash />. */
export function back(path: string, kind: "erreur" | "ok", message: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${kind}=${encodeURIComponent(message)}`);
}

export type Search = Promise<Record<string, string | string[] | undefined>>;

export async function readFlash(searchParams: Search) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return { error: one(sp.erreur), ok: one(sp.ok), sp, one };
}
