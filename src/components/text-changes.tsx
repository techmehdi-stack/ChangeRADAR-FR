import { Card } from "@/components/ui";
import { formatDate } from "@/lib/labels";
import type { ArticleChange, DiffPart } from "@/lib/radar/changes";

function Side({ title, parts, hide, tone }: { title: string; parts: DiffPart[]; hide: DiffPart["kind"]; tone: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-200 p-3">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</p>
      <p className="text-sm leading-6 text-slate-800">
        {parts.filter((p) => p.kind !== hide).map((p, i) => (
          <span key={i}>{i > 0 && " "}{p.kind === "same" ? p.text : <mark className={`rounded px-0.5 ${tone}`}>{p.text}</mark>}</span>
        ))}
      </p>
    </div>
  );
}

/** « Ce qui change » : articles de codes modifiés par le texte, avant et après, mots modifiés surlignés. */
export function TextChanges({ changes }: { changes: ArticleChange[] }) {
  if (!changes.length) return null;
  return (
    <Card>
      <h2 className="font-semibold text-navy-900">Ce qui change</h2>
      <p className="text-xs text-ink-muted">Comparaison automatique des versions officielles de Légifrance, mot pour mot, sans reformulation. Seuls les passages modifiés et leur contexte sont affichés : reportez-vous au texte complet.</p>
      <div className="mt-3 space-y-5">
        {changes.map((c) => (
          <section key={c.num + c.code}>
            <h3 className="text-sm font-semibold text-navy-900">
              <a href={c.url} target="_blank" rel="noopener noreferrer" className="underline decoration-slate-300 hover:text-brand-700">Article {c.label} du {c.code}</a>
              {c.from && <span className="ml-2 text-xs font-normal text-ink-muted">version en vigueur à partir du {formatDate(c.from, false)}</span>}
            </h3>
            <div className="mt-2 grid gap-2 md:grid-cols-2">
              <Side title="Avant" parts={c.parts} hide="add" tone="bg-risk-50 text-risk-700 line-through" />
              <Side title="Après" parts={c.parts} hide="del" tone="bg-positive-50 text-positive-700" />
            </div>
          </section>
        ))}
      </div>
    </Card>
  );
}
