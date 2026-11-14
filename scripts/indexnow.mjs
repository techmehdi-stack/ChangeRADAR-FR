// Signale les pages du site aux moteurs compatibles IndexNow (Bing, et donc la recherche de ChatGPT et Copilot, Yandex, Seznam…).
// Usage : node scripts/indexnow.mjs            → toutes les adresses du plan du site
//         node scripts/indexnow.mjs /guides/x  → seulement les adresses données
// La clé est publiée dans public/<clé>.txt : elle prouve que la demande vient bien du propriétaire du site.
const HOST = "www.shiftscope.fr";
const KEY = "8ba37faf137db2e64582cd36970391a1";
const base = `https://${HOST}`;

const args = process.argv.slice(2);
let urls;
if (args.length) {
  urls = args.map((p) => (p.startsWith("http") ? p : base + p));
} else {
  const xml = await (await fetch(`${base}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

const keyCheck = await fetch(`${base}/${KEY}.txt`);
if (!keyCheck.ok || (await keyCheck.text()).trim() !== KEY) {
  console.error(`La clé n'est pas en ligne sur ${base}/${KEY}.txt : mettre le site en ligne avant de signaler les pages.`);
  process.exit(1);
}

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${base}/${KEY}.txt`, urlList: urls }),
});
console.log(`${urls.length} adresses envoyées à IndexNow : réponse ${res.status} ${res.statusText}`);
if (![200, 202].includes(res.status)) console.log(await res.text());
