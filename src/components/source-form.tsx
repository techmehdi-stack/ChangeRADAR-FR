import { Button, Field, Input, Select } from "@/components/ui";
import { CATEGORIES, FREQUENCY } from "@/lib/labels";
import { connectors } from "@/lib/connectors";

type SourceValues = {
  name?: string; connector?: string; url?: string | null; external_id?: string | null; category?: string; frequency?: string;
};

export function SourceForm({ action, values = {}, submitLabel, editing = false }: {
  action: (formData: FormData) => Promise<void>; values?: SourceValues; submitLabel: string; editing?: boolean;
}) {
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label="Nom de la source"><Input name="name" defaultValue={values.name} required minLength={2} maxLength={160} /></Field>
      </div>
      <Field label="Type de connecteur" hint={editing ? "Non modifiable après création." : undefined}>
        {editing ? (
          <>
            <input type="hidden" name="connector" value={values.connector} />
            <Input value={connectors[values.connector as keyof typeof connectors]?.label ?? values.connector} disabled />
          </>
        ) : (
          <Select name="connector" defaultValue={values.connector ?? "url"}>
            {Object.entries(connectors).map(([id, c]) => (
              <option key={id} value={id} disabled={!c.available}>{c.label}{c.available ? "" : " — bientôt"}</option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Catégorie">
        <Select name="category" defaultValue={values.category ?? "Réglementation"}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="URL de la page à surveiller" hint="Page publique en http(s), accessible légalement. Ignorée pour la démonstration. Les PDF ne sont pas encore pris en charge.">
          <Input name="url" type="url" defaultValue={values.url?.startsWith("http") ? values.url : ""} placeholder="https://…" />
        </Field>
      </div>
      <Field label="Identifiant externe (optionnel)" hint="Réservé aux futurs connecteurs officiels.">
        <Input name="external_id" defaultValue={values.external_id ?? ""} maxLength={200} />
      </Field>
      <Field label="Fréquence de contrôle" hint="Choisissez la fréquence la plus faible utile : pas de collecte agressive.">
        <Select name="frequency" defaultValue={values.frequency ?? "daily"}>
          {Object.entries(FREQUENCY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </Field>
      <div className="sm:col-span-2"><Button type="submit">{submitLabel}</Button></div>
    </form>
  );
}
