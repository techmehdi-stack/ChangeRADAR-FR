# Vidéo « ShiftScope en 90 secondes » : script de tournage

**Version en ligne (12 novembre 2026)** : vidéo **animée, commentée en voix off et sous-titrée**
(`public/video/shiftscope-90s.mp4`, 90 s, 1080p). Huit scènes : accroche, tri des textes, texte officiel (câbles en
acier), prix des matières, fournisseurs, appels d'offres (BOAMP), actions, essai gratuit. Exemples fictifs signalés à
l'écran ; textes et sources réels.

Fabrication, hors du dépôt, dans `Documents/shiftscope-video` :
- voix off : Piper (local, gratuit), voix française `fr_FR-siwis-medium`, script `gen_voix.py` (texte de chaque scène,
  vitesse, prononciation de « ShiftScope ») ;
- animation : Remotion (`src/scenes.tsx`), chaque animation calée sur la phrase correspondante ;
- rendu : `npx remotion render src/index.ts ShiftScope90 out/shiftscope-90s.mp4 --codec=h264 --crf=23`, puis copier le
  fichier ici et l'image d'aperçu dans `public/video/shiftscope-90s-apercu.jpg`.

Le tableau ci-dessous est le script d'origine, qui peut toujours servir pour un enregistrement d'écran commenté à la main.

Enregistrement d'écran de la **démonstration publique** (bouton « Voir la démo » de la page d'accueil), commenté en
voix off. Aucune donnée réelle de client à l'écran : l'organisation de démonstration est fictive (bandeau visible).

**Matériel** : enregistreur d'écran gratuit (Xbox Game Bar sous Windows : `Windows + Alt + R`, ou OBS Studio), micro
de casque, fenêtre du navigateur en 1920 × 1080, zoom à 110 %. Montage simple (Clipchamp, inclus dans Windows).

| Temps | À l'écran | Voix off |
|---|---|---|
| 0:00 – 0:08 | Page d'accueil, titre | « Un texte officiel, une hausse de matière, un fournisseur en difficulté : qui, dans une PME, a le temps de tout surveiller ? » |
| 0:08 – 0:20 | Clic « Voir la démo » → tableau de bord, bloc « À traiter maintenant » | « ShiftScope lit chaque jour le Journal officiel, les textes européens, les prix des matières et la presse, et ne garde que ce qui concerne votre entreprise. » |
| 0:20 – 0:35 | Ouvrir le texte sur les câbles en acier : « Pourquoi vous », « À faire » | « Ici, l'Europe enregistre les importations de câbles en acier de Turquie. ShiftScope l'a rapproché de votre fournisseur turc, et propose l'action à mener. » |
| 0:35 – 0:50 | Prix des matières : courbe d'un indice, variation sur 3 mois | « Le prix de vos matières, d'après les indices officiels, avec les événements qui peuvent les faire bouger. » |
| 0:50 – 1:05 | Veille fournisseurs : fiche d'un fournisseur, chronologie, score de risque | « L'actualité de vos fournisseurs, notée selon votre exposition, et une alerte le jour même si c'est grave. » |
| 1:05 – 1:15 | Centre d'actions : une action avec responsable et échéance | « Chaque information devient une action, avec un responsable et une échéance. » |
| 1:15 – 1:30 | Retour à l'accueil, bouton « Essai gratuit 14 jours » | « Tapez le nom de votre entreprise : votre veille est prête en quelques minutes. Essai gratuit quatorze jours, sans carte bancaire. » |

**Mise en ligne sur le site**

1. Exporter en MP4 (1080p, moins de 30 Mo si possible) et nommer le fichier `shiftscope-90s.mp4`.
2. Le placer dans `public/video/shiftscope-90s.mp4`.
3. Dans Vercel, ajouter la variable `NEXT_PUBLIC_LANDING_VIDEO=/video/shiftscope-90s.mp4`, puis redéployer.

La vidéo apparaît alors dans la section « Exemples concrets » de la page d'accueil. Le fichier est servi par le site
lui-même : pas de YouTube, donc ni traceur ni bandeau de consentement supplémentaire.
