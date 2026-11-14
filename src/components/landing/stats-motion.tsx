"use client";

/**
 * Bandeau des chiffres et des sources de la page d'accueil, animé à l'entrée à l'écran (14/11/2026) :
 * les colonnes apparaissent l'une après l'autre, chaque chiffre défile jusqu'à sa valeur réelle et un trait bleu
 * se trace dessous ; les sources s'affichent ensuite une à une. Le HTML contient toujours les vraies valeurs
 * (moteurs de recherche) et rien ne bouge si l'utilisateur a demandé moins d'animations.
 */
import Link from "next/link";
import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

const EASE = [0.16, 1, 0.3, 1] as const;

function CountUp({ value, delay }: { value: number; delay: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!inView || reduce || !ref.current) return;
    const el = ref.current;
    el.textContent = "0";
    const c = animate(0, value, { duration: 1.6, delay, ease: EASE, onUpdate: (v) => { el.textContent = Math.round(v).toLocaleString("fr-FR"); } });
    return () => c.stop();
  }, [inView, reduce, value, delay]);
  return <span ref={ref}>{value.toLocaleString("fr-FR")}</span>;
}

type Stat = { label: string; value: number; href?: string };

export function StatsGrid({ stats }: { stats: Stat[] }) {
  const reduce = useReducedMotion();
  return (
    <motion.dl
      className="grid grid-cols-2 gap-y-8 lg:grid-cols-4 lg:divide-x lg:divide-zinc-200"
      initial={reduce ? false : "hidden"}
      whileInView="show"
      viewport={{ once: true, amount: 0.4 }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.12 } } }}
    >
      {stats.map((s, i) => (
        <motion.div
          key={s.label}
          className="px-2 text-center lg:px-6"
          variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }}
        >
          <dt className="sr-only">{s.label}</dt>
          <dd>
            <span className="block text-4xl font-semibold tabular-nums tracking-tight text-navy-900 sm:text-5xl">
              <CountUp value={s.value} delay={i * 0.12} />
            </span>
            <motion.span
              aria-hidden="true"
              className="mx-auto mt-3 block h-0.5 w-8 origin-center rounded-full bg-brand-600"
              variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1, transition: { duration: 0.7, ease: EASE, delay: 0.5 + i * 0.12 } } }}
            />
            <span className="mx-auto mt-3 block max-w-[15rem] text-sm leading-5 text-zinc-600">
              {s.href ? <Link href={s.href} className="hover:text-brand-700 hover:underline">{s.label}</Link> : s.label}
            </span>
          </dd>
        </motion.div>
      ))}
    </motion.dl>
  );
}

export function SourcesList({ names }: { names: string[] }) {
  const reduce = useReducedMotion();
  return (
    <motion.ul
      className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 text-center sm:grid-cols-4 lg:grid-cols-8"
      initial={reduce ? false : "hidden"}
      whileInView="show"
      viewport={{ once: true, amount: 0.5 }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07 } } }}
    >
      {names.map((n) => (
        <motion.li
          key={n}
          className="text-[15px] font-semibold text-zinc-600 transition-colors hover:text-navy-900"
          variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } } }}
        >
          {n}
        </motion.li>
      ))}
    </motion.ul>
  );
}

/** Petit point vert « à jour » : la collecte tourne chaque jour. */
export function LiveDot() {
  return (
    <span className="relative mr-2 inline-flex h-2 w-2 align-middle" aria-hidden="true">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-positive-500 opacity-50 motion-reduce:animate-none" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-positive-500" />
    </span>
  );
}
