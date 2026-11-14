"use client";

/**
 * Animations qui montrent le produit au travail (page d'accueil, 14/11/2026) :
 * le tri des textes selon le profil, les scores d'une actualité fournisseur, les trois étapes de démarrage.
 * Elles se jouent une fois, quand la partie entre à l'écran ; le HTML contient toujours l'état final
 * et rien ne bouge si l'utilisateur a demandé moins d'animations.
 */
import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { IconCheck, IconX } from "./icons";

const EASE = [0.16, 1, 0.3, 1] as const;

type Tri = { kept: boolean; title: string; why: string };

/** Exemple de tri : les textes retenus sont cochés un à un, les textes écartés sont barrés un à un. */
export function TriList({ items }: { items: Tri[] }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLUListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const on = !!reduce || inView;
  return (
    <ul ref={ref} className="mt-5 divide-y divide-zinc-100 text-sm">
      {items.map((x, i) => {
        const delay = reduce ? 0 : 0.3 + i * 0.35;
        return (
          <li key={x.title} className="flex items-start gap-3 py-3">
            <motion.span
              aria-hidden="true"
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${x.kept ? "bg-emerald-50 text-emerald-600" : "bg-zinc-100 text-zinc-400"}`}
              initial={reduce ? false : { scale: 0, opacity: 0 }}
              animate={on ? { scale: 1, opacity: 1 } : undefined}
              transition={{ type: "spring", stiffness: 480, damping: 20, delay }}
            >
              {x.kept ? <IconCheck width={14} height={14} strokeWidth={3} /> : <IconX width={14} height={14} strokeWidth={3} />}
            </motion.span>
            <span className="min-w-0 flex-1">
              <span className="relative block font-medium">
                <motion.span
                  initial={reduce ? false : { color: "#071a3a" }}
                  animate={on ? { color: x.kept ? "#071a3a" : "#71717a" } : undefined}
                  transition={{ duration: 0.4, delay: delay + 0.2 }}
                  className="relative"
                >
                  {x.title}
                  {!x.kept && (
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-1/2 h-px origin-left bg-zinc-500"
                      initial={reduce ? false : { scaleX: 0 }}
                      animate={on ? { scaleX: 1 } : undefined}
                      transition={{ duration: 0.5, ease: EASE, delay: delay + 0.1 }}
                    />
                  )}
                </motion.span>
              </span>
              <motion.span
                className="block text-xs text-zinc-500"
                initial={reduce ? false : { opacity: 0 }}
                animate={on ? { opacity: 1 } : undefined}
                transition={{ duration: 0.4, delay: delay + 0.25 }}
              >
                <span className="sr-only">{x.kept ? "Retenu. " : "Écarté. "}</span>
                {x.why}
              </motion.span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Score d'une actualité fournisseur qui monte de 0 à sa valeur quand il entre à l'écran. */
export function ScoreBadge({ label, value, delay = 0 }: { label: string; value: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 1 });
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!inView || reduce || !ref.current) return;
    const el = ref.current;
    el.textContent = "0";
    const c = animate(0, value, { duration: 1.2, delay, ease: EASE, onUpdate: (v) => { el.textContent = String(Math.round(v)); } });
    return () => c.stop();
  }, [inView, reduce, value, delay]);
  return (
    <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
      {label} <span ref={ref} className="tabular-nums">{value}</span>
    </span>
  );
}

/** Bloc qui arrive après les autres, comme une alerte (l'action suggérée de la carte fournisseur). */
export function LateReveal({ children, className, delay = 1.4 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.8 }}
      transition={{ duration: 0.55, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Les trois étapes : un trait bleu court le long du haut des cartes, de la première à la dernière,
 * et chaque numéro s'allume quand le trait l'atteint.
 */
export function StepsList({ steps }: { steps: [string, string][] }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const on = !!reduce || inView;
  const STEP = 0.55;
  return (
    <ol ref={ref} className="mt-12 grid gap-6 md:grid-cols-3">
      {steps.map(([t, d], i) => (
        <li key={t} className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white p-6">
          <motion.span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 origin-left bg-brand-600"
            initial={reduce ? false : { scaleX: 0 }}
            animate={on ? { scaleX: 1 } : undefined}
            transition={{ duration: STEP, ease: "linear", delay: 0.2 + i * STEP }}
          />
          <motion.span
            className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold"
            initial={reduce ? false : { backgroundColor: "#e4e4e7", color: "#71717a", scale: 0.85 }}
            animate={on ? { backgroundColor: "#126bfa", color: "#ffffff", scale: 1 } : undefined}
            transition={{ duration: 0.35, delay: 0.2 + i * STEP + STEP * 0.6, scale: { type: "spring", stiffness: 500, damping: 15, delay: 0.2 + i * STEP + STEP * 0.6 } }}
          >
            {i + 1}
          </motion.span>
          <h3 className="mt-4 font-semibold text-navy-900">{t}</h3>
          <p className="mt-2 text-sm leading-6 text-zinc-600">{d}</p>
        </li>
      ))}
    </ol>
  );
}

/** Grille de cartes qui apparaissent l'une après l'autre au défilement. */
export function RevealList({ children, className, as = "ul" }: { children: React.ReactNode; className?: string; as?: "ul" | "div" }) {
  const reduce = useReducedMotion();
  if (reduce) {
    const Plain = as;
    return <Plain className={className}>{children}</Plain>;
  }
  const Tag = as === "ul" ? motion.ul : motion.div;
  return (
    <Tag className={className} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }} variants={{ hidden: {}, show: { transition: { staggerChildren: 0.09 } } }}>
      {children}
    </Tag>
  );
}

export function RevealItem({ children, className, as = "li" }: { children: React.ReactNode; className?: string; as?: "li" | "div" | "article" }) {
  const reduce = useReducedMotion();
  if (reduce) {
    const Plain = as;
    return <Plain className={className}>{children}</Plain>;
  }
  const Tag = as === "li" ? motion.li : as === "article" ? motion.article : motion.div;
  return (
    <Tag className={className} variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }}>
      {children}
    </Tag>
  );
}

/** Fiche d'impact : les quatre cases se remplissent une à une, comme si l'analyse se faisait en direct. */
export function ImpactGrid({ cells }: { cells: [string, string][] }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const on = !!reduce || inView;
  return (
    <div ref={ref} className="mt-4 grid grid-cols-2 gap-3 text-sm">
      {cells.map(([k, v], i) => (
        <motion.div
          key={k}
          className="rounded-lg bg-zinc-50 p-3"
          initial={reduce ? false : { backgroundColor: "#fafafa" }}
          animate={on && !reduce ? { backgroundColor: ["#fafafa", "#eef5ff", "#fafafa"] } : undefined}
          transition={{ duration: 1.1, delay: 0.2 + i * 0.4, times: [0, 0.3, 1] }}
        >
          <p className="text-xs text-zinc-500">{k}</p>
          <motion.p
            className="mt-1 font-medium text-zinc-900"
            initial={reduce ? false : { opacity: 0, x: -6 }}
            animate={on ? { opacity: 1, x: 0 } : undefined}
            transition={{ duration: 0.45, ease: EASE, delay: 0.3 + i * 0.4 }}
          >
            {v}
          </motion.p>
        </motion.div>
      ))}
    </div>
  );
}
