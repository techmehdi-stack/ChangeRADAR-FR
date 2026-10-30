export type RefType = "evenement" | "fournisseur" | "article" | "action" | "alerte" | "recommandation" | "indicateurs";
export type Reference = { key: string; type: RefType; id: string; label: string; href: string };

const PREFIX: Record<RefType, string> = { evenement: "E", fournisseur: "F", article: "A", action: "AC", alerte: "AL", recommandation: "R", indicateurs: "I" };

/**
 * Registre des objets réellement renvoyés par les outils pendant une réponse. Clés courtes et
 * stables (E1, F2…) : le modèle cite ces clés, le serveur ne garde que celles qui existent.
 */
export class RefRegistry {
  private byKey = new Map<string, Reference>();
  private byObject = new Map<string, string>();
  private counters = new Map<RefType, number>();

  add(type: RefType, id: string, label: string, href: string): string {
    const known = this.byObject.get(`${type}:${id}`);
    if (known) return known;
    const n = (this.counters.get(type) ?? 0) + 1;
    this.counters.set(type, n);
    const key = `${PREFIX[type]}${n}`;
    this.byKey.set(key, { key, type, id, label: label.slice(0, 200), href });
    this.byObject.set(`${type}:${id}`, key);
    return key;
  }

  get(key: string): Reference | undefined {
    return this.byKey.get(key.trim().toUpperCase());
  }

  get size() {
    return this.byKey.size;
  }
}
