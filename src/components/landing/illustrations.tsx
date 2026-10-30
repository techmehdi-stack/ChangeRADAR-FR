/** Illustrations vectorielles (aucune photo) pour les sections sombres de la page d'accueil. */

/** Écran d'ordinateur portable affichant un aperçu de tableau de bord (données fictives). */
export function LaptopDashboard() {
  const bars = [22, 30, 18, 42, 35, 48, 40, 56];
  return (
    <div className="relative mx-auto w-full max-w-[560px]" role="img" aria-label="Illustration d'un tableau de bord ChangeRadar (données fictives)">
      <div className="rounded-t-2xl border border-white/10 bg-navy-800 p-3 shadow-[0_30px_80px_rgba(0,0,0,0.5)]">
        <div className="rounded-lg bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[13px] font-semibold text-zinc-900">Vue d&apos;ensemble</p>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] text-zinc-500">Exemple fictif</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[["Nouvelles alertes", "3", "text-red-600"], ["Actions ouvertes", "8", "text-amber-600"], ["Fournisseurs à surveiller", "2", "text-brand-600"]].map(([l, v, c]) => (
              <div key={l} className="rounded-md border border-zinc-100 p-2">
                <p className="text-[9px] text-zinc-500">{l}</p>
                <p className={`text-lg font-semibold ${c}`}>{v}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-5 gap-3">
            <div className="col-span-3 rounded-md border border-zinc-100 p-2">
              <p className="mb-1 text-[10px] font-medium text-zinc-700">Alertes par semaine</p>
              <svg viewBox="0 0 160 60" className="h-16 w-full" aria-hidden="true">
                {bars.map((h, i) => <rect key={i} x={4 + i * 19.5} y={58 - h} width="12" height={h} rx="2" className="fill-brand-500" />)}
              </svg>
            </div>
            <div className="col-span-2 rounded-md border border-zinc-100 p-2">
              <p className="mb-1 text-[10px] font-medium text-zinc-700">Où regarder</p>
              {[["Emballages", "w-4/5"], ["Transport", "w-3/5"], ["Usinage", "w-2/5"]].map(([l, w]) => (
                <div key={l} className="mb-1">
                  <p className="text-[9px] text-zinc-500">{l}</p>
                  <div className={`h-1.5 rounded-full bg-brand-400 ${w}`} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="mx-auto h-3 w-[108%] -translate-x-[3.7%] rounded-b-2xl bg-gradient-to-b from-zinc-300 to-zinc-500" />
    </div>
  );
}

/** Scène logistique stylisée : conteneurs, grue et camion. */
export function LogisticsScene() {
  const colors = ["#2456eb", "#1d39ab", "#3a6ff6", "#24386e", "#5f93fa", "#1a2b5a"];
  return (
    <svg viewBox="0 0 600 260" className="h-full w-full" aria-hidden="true" preserveAspectRatio="xMaxYMax slice">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#112047" stopOpacity="0" /><stop offset="1" stopColor="#2456eb" stopOpacity="0.25" /></linearGradient>
      </defs>
      <rect width="600" height="260" fill="url(#sky)" />
      {/* Grue portuaire */}
      <g stroke="#93b8fd" strokeOpacity="0.55" strokeWidth="3" fill="none">
        <path d="M470 230V40M510 230V40M470 40h120M450 40h20M470 80l40-40M510 80l-40-40M470 140l40-40M510 140l-40-40" />
        <path d="M560 40v70" strokeWidth="1.5" />
      </g>
      <rect x="548" y="110" width="26" height="14" fill="#5f93fa" opacity="0.7" />
      {/* Piles de conteneurs */}
      {Array.from({ length: 4 }, (_, row) =>
        Array.from({ length: 7 - row }, (_, col) => (
          <rect key={`${row}-${col}`} x={170 + col * 44 + row * 10} y={208 - row * 22} width="40" height="19" rx="1.5" fill={colors[(row * 3 + col) % colors.length]} opacity={0.85 - row * 0.12} />
        )),
      )}
      {/* Camion */}
      <g>
        <rect x="40" y="186" width="120" height="40" rx="3" fill="#dbe8fe" opacity="0.9" />
        <path d="M160 196h26l14 16v14h-40z" fill="#eff5ff" />
        <circle cx="70" cy="230" r="9" fill="#0a1633" stroke="#93b8fd" strokeWidth="2" />
        <circle cx="140" cy="230" r="9" fill="#0a1633" stroke="#93b8fd" strokeWidth="2" />
        <circle cx="182" cy="230" r="9" fill="#0a1633" stroke="#93b8fd" strokeWidth="2" />
      </g>
      <rect y="238" width="600" height="22" fill="#050d24" opacity="0.6" />
    </svg>
  );
}
