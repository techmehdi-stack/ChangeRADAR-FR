/** Démonstration publique configurée (compte partagé en lecture seule, voir app/demo/route.ts). */
export const demoConfigured = () => !!process.env.DEMO_PUBLIC_EMAIL && !!process.env.DEMO_PUBLIC_PASSWORD;
