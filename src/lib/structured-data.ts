/**
 * Données structurées (schema.org, format JSON-LD) des pages publiques, lues par les moteurs de recherche. Fonctions
 * pures, testées. Elles ne décrivent que ce qui est visible sur la page : pas de prix, pas d'avis inventé.
 */
export const siteBase = () => (process.env.APP_URL ?? "https://www.shiftscope.fr").replace(/\/$/, "");

export type Crumb = { href?: string; label: string };

export function organizationLd(base: string, email: string) {
  return {
    "@type": "Organization",
    "@id": `${base}/#organisation`,
    name: "ShiftScope",
    url: `${base}/`,
    logo: `${base}/apple-icon.png`,
    email,
    address: { "@type": "PostalAddress", addressLocality: "Tours", postalCode: "37100", addressCountry: "FR" },
  };
}

export function websiteLd(base: string) {
  return { "@type": "WebSite", "@id": `${base}/#site`, name: "ShiftScope", url: `${base}/`, inLanguage: "fr-FR", publisher: { "@id": `${base}/#organisation` } };
}

export function softwareLd(base: string, description: string) {
  return {
    "@type": "SoftwareApplication",
    name: "ShiftScope",
    url: `${base}/`,
    description,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "fr-FR",
    publisher: { "@id": `${base}/#organisation` },
  };
}

export function faqLd(items: Array<{ q: string; a: string }>) {
  return { "@type": "FAQPage", mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })) };
}

/** Article de fond (guide) : titre, description et date de mise à jour visibles sur la page. */
export function articleLd(base: string, a: { path: string; title: string; description: string; updated: string; published?: string }) {
  return {
    "@type": "Article",
    headline: a.title,
    description: a.description,
    url: `${base}${a.path}`,
    mainEntityOfPage: `${base}${a.path}`,
    ...(a.published ? { datePublished: a.published } : {}),
    dateModified: a.updated,
    inLanguage: "fr-FR",
    author: { "@id": `${base}/#organisation` },
    publisher: { "@id": `${base}/#organisation` },
  };
}

/** Fil d'Ariane : la dernière étape (la page elle-même) n'a pas de lien, comme à l'écran. */
export function breadcrumbLd(base: string, crumbs: Crumb[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, ...(c.href ? { item: `${base}${c.href === "/" ? "/" : c.href}` } : {}) })),
  };
}

/** Texte à placer dans la balise : « < » échappé pour qu'un contenu ne puisse pas fermer la balise. */
export const toJsonLd = (graph: object[]) => JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
