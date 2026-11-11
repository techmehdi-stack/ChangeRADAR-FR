import Link from "next/link";
import type { GuideBlock } from "@/lib/guides";
import { parseInline } from "@/lib/guides";

/** Texte d'un guide avec **gras** et liens ; les liens externes s'ouvrent dans un nouvel onglet. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((p, i) =>
        p.kind === "bold" ? (
          <strong key={i} className="font-semibold text-navy-900">{p.value}</strong>
        ) : p.kind === "link" ? (
          p.href.startsWith("/") ? (
            <Link key={i} href={p.href} className="text-brand-700 underline-offset-2 hover:underline">{p.value}</Link>
          ) : (
            <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline-offset-2 hover:underline">{p.value}</a>
          )
        ) : (
          <span key={i}>{p.value}</span>
        ),
      )}
    </>
  );
}

export function GuideBlockView({ block }: { block: GuideBlock }) {
  switch (block.type) {
    case "p":
      return <p className="mt-3 text-zinc-700"><RichText text={block.text} /></p>;
    case "note":
      return <p className="mt-3 text-sm text-zinc-600"><RichText text={block.text} /></p>;
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag className={`mt-3 space-y-1.5 pl-6 text-zinc-700 ${block.ordered ? "list-decimal" : "list-disc"}`}>
          {block.items.map((it, i) => <li key={i}><RichText text={it} /></li>)}
        </Tag>
      );
    }
    case "table":
      return (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 text-zinc-500">
              <tr>{block.head.map((h) => <th key={h} scope="col" className="py-2 pr-4 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {block.rows.map((r, i) => (
                <tr key={i} className="align-top">
                  {r.map((c, j) => <td key={j} className={`py-3 pr-4 ${j === 0 ? "font-medium text-navy-900" : "text-zinc-700"}`}><RichText text={c} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "steps":
      return (
        <ol className="mt-4 space-y-4">
          {block.items.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">{i + 1}</span>
              <div><p className="font-medium text-navy-900">{s.title}</p><p className="mt-0.5 text-sm text-zinc-600"><RichText text={s.text} /></p></div>
            </li>
          ))}
        </ol>
      );
    case "quote":
      return (
        <figure className="mt-4 border-l-4 border-brand-300 bg-zinc-50 px-4 py-3">
          <blockquote className="text-sm italic text-zinc-700">« {block.text} »</blockquote>
          <figcaption className="mt-2 text-xs text-zinc-500">
            <cite className="not-italic"><a href={block.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-zinc-700">{block.cite}</a></cite>
          </figcaption>
        </figure>
      );
  }
}
