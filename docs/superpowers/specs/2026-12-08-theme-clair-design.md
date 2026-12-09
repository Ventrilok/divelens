# Thème clair — conception

Date : 2026-12-08. Décisions du propriétaire du produit prises ce jour, inscrites d'abord dans la spécification (`docs/spec-v1.md` : F2 « Apparence », F4 carte, section 6 listes déroulantes, section 10 « Tranché »). La spécification fait foi pour les règles et les textes ; ce document dit comment les construire. Ce qui est noté « choix du constructeur » n'a pas été décidé par le propriétaire.

## Intention

Offrir un thème clair, tiré du logo, à côté du thème sombre actuel, sans rien changer à ce dernier.

Réussite :

- avec « Automatique », Dive Lens est clair quand le système est clair, sombre sinon, et bascule en direct quand le système change ;
- « Clair » ou « Sombre » s'impose quel que soit le système, barre de titre comprise ;
- le thème sombre est identique, au pixel près, à celui d'avant ;
- tous les écrans restent lisibles en clair (textes à 4,5:1 au moins sur leur fond).

## Décidé par le propriétaire (2026-12-08)

- Piste A « Surface » parmi trois maquettes de l'écran Plongées (A tout clair ; B en-tête et barre d'état marine ; A avec le centre marine).
- Un réglage dans Réglages : Automatique / Clair / Sombre, Automatique par défaut.

## Choix du constructeur

- Ligne « Apparence » sous « Langue », en trois boutons comme les unités ; textes en spec, **[Proposé]**.
- Carte claire : style « Positron » d'OpenFreeMap (même fournisseur, même autorisation réseau) ; repère bleu-vert foncé.
- La barre de titre suit le choix (thème de la fenêtre), pour que menus des listes et fenêtres de fichiers soient du même ton.
- Le thème est posé avant le premier affichage d'après le système, puis corrigé dès les réglages lus : pas d'éclair sombre au lancement pour un système clair en Automatique.

## Mécanisme

Toutes les couleurs de la feuille de style passent par des variables. Le thème sombre garde exactement ses valeurs ; le thème clair les redéfinit quand l'élément racine porte `data-theme="light"`. Le choix « Automatique » se résout en clair ou sombre d'après la préférence du système (`prefers-color-scheme`), suivie en direct. Les deux seules couleurs hors feuille de style (repère de la carte, style de la carte) suivent le thème résolu.

Une variable de plus que le thème sombre n'avait pas besoin de distinguer : `--accent-strong`, la couleur d'accent pour un texte, une icône, une case ou un contour, à côté de `--accent` pour un fond avec texte `--accent-ink`. En sombre les deux valent `#69b7bf`. De même `--warn-strong` (orange en texte) à côté de `--warn` (orange en fond ou en bord).

## Valeurs du thème clair

| Rôle | Variable | Clair |
|---|---|---|
| Fond général | `--bg` | `#f3f7f8` |
| En-tête, barre d'état | `--bg-side` | `#ffffff` |
| Champs | `--bg-input` | `#ffffff` |
| En-têtes de tableau, groupes | `--bg-head` | `#f7fafb` |
| Cartes, surfaces élevées, boutons secondaires | `--card`, `--raised`, `--btn`, `--chip` | `#ffffff` |
| Survol d'un bouton ou d'une option | `--btn-hover` | `#eaf1f3` |
| Bords | `--line` / `--line-soft` / `--line-strong` | `#dde6e9` / `#e9eff1` / `#c9d6db` |
| Bords des encarts (courbe, carte, appareils), piste des barres | `--line-2` | `#dde6e9` |
| Bord d'une liste survolée | `--line-hover` | `#9fb3ba` |
| Fond creux (colonnes de choix, encarts) | `--well` | `#f7fafb` |
| Textes | `--text` / `--text-2` / `--text-3` / `--muted` / `--dim` | `#1e2a3b` / `#33435d` / `#4a5a70` / `#5d6b7e` / `#7a8796` |
| Accent en fond (bouton principal, étape en cours, interrupteur, barre de progression, pastille) | `--accent` / survol `--accent-hover` | `#62acb6` / `#4f9ea9` |
| Texte sur l'accent | `--accent-ink` | `#1e2a3b` |
| Accent en texte, icône, case, contour, flèche des listes | `--accent-strong` | `#1d7480` |
| Accent pâle (choix actif, notices) / très pâle (lignes cochées) / ligne en focus | `--accent-soft` / `--accent-faint` / `--accent-focus` | `#dff0f2` / `#eef7f8` / `#d6ecef` |
| Texte sur accent pâle | `--accent-text` | `#135f69` |
| Survol d'une ligne | `--row-hover` | `#f5f9fa` |
| Orange en fond ou en bord / en texte | `--warn` / `--warn-strong`, `--warn-text` | `#f1752a` / `#b4501a` |
| Bord orange pâle | `--warn-line` | `#f3b48c` |
| Fonds orange (notice, pastille, ligne, halo de pastille) | `--warn-soft` / `--warn-badge` / `--warn-faint` / `--warn-ring` | `#fdebe0` / `#fde4d4` / `#fef4ee` / `#fbd9c4` |
| Étoiles / étoiles éteintes | `--star` / `--star-off` | `#c48a12` / `#cfd8dd` |
| Températures froide / chaude | `--temp-low` / `--temp-high` | `#305884` / `#b4501a` |
| Courbe : eau en surface / au fond / tracé / grille | `--water-top` / `--water-bottom` / `--profile-line` / `--profile-grid` | `rgba(98,172,182,0.28)` / `rgba(48,88,132,0.62)` / `#305884` / `#e3eaed` |
| Vignettes en attente / « +n » | `--thumb-a`, `--thumb-b` / `--thumb-more` | `#cfe0e5`, `#a9c3cc` / `#e9eff1` |
| Bouton d'interrupteur | `--switch-knob` | `#ffffff` |
| Ombre des fenêtres surgissantes | `--shadow` | `0 8px 24px rgba(30,42,59,0.14)` |
| Icônes des boutons de la carte | `--map-icon-filter` | `none` |
| Schéma des contrôles du système | `color-scheme` | `light` |

En sombre, chaque nouvelle variable prend la valeur littérale qu'elle remplace (par exemple `--line-2: #2c2e33`, `--water-top` et `--water-bottom: rgba(105,183,191,0.16)`, `--map-icon-filter: invert(0.9)`).

## Non-objectifs

- Pas de changement du thème sombre, des textes existants, de l'icône de l'application, ni de la partie Lightroom (`PROTOCOL`, `schemaVersion`, champs, collections).
- Pas de troisième thème, pas de couleur d'accent au choix.
- Le fichier de réglages garde la version 4 : le champ s'ajoute sans nouvelle version, comme le plongeur choisi.
