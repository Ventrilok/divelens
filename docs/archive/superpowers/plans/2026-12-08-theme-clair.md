# Thème clair — plan de mise en œuvre

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** un réglage Apparence (Automatique / Clair / Sombre) et un thème clair tiré du logo, le thème sombre restant identique.

**Architecture:** le choix est un champ des réglages (Rust, fichier version 4 inchangée). Le front le résout en `light` ou `dark` (Automatique : préférence du système, suivie en direct), pose `data-theme` sur `<html>` et le thème de la fenêtre Tauri. Toutes les couleurs de `App.css` deviennent des variables, redéfinies sous `:root[data-theme="light"]`. La carte et son repère suivent le thème résolu.

**Tech Stack:** Rust (serde), React + TypeScript, Vitest, CSS, Tauri 2 (`getCurrentWindow().setTheme`), maplibre-gl.

**Spec:** `docs/spec-v1.md` (F2 « Apparence », F4 « Détails de la carte », section 6 « Listes déroulantes ») et `docs/superpowers/specs/2026-12-08-theme-clair-design.md` (table des valeurs claires).

## Global Constraints

- Thème sombre identique au pixel près : chaque variable nouvelle prend en sombre la valeur littérale qu'elle remplace.
- Textes visibles en anglais, français et allemand (`app/src/i18n/en.ts`, `fr.ts`, `de.ts`, guide `docs/user/*.md`) ; textes exacts dans la spec, F2 « Apparence ».
- Fichier de réglages : `CURRENT_VERSION` reste 4 ; un fichier sans le champ, ou avec une valeur inconnue, se lit « Automatique ».
- Rien ne change côté Lightroom : `PROTOCOL`, `schemaVersion`, plug-in.
- Commits Conventional Commits, portée `app` (ou `spec` pour la doc de conception).

## Review Focus

- Système qui passe de clair à sombre, application ouverte en Automatique : elle suit sans relance (vérification à la main, tâche 2).
- « Clair » imposé sur un système sombre : barre de titre, menus ouverts des listes et fenêtres de fichiers clairs aussi ; retour à Automatique : de nouveau le système (à la main, tâche 2).
- Lancement en Automatique sur un système clair : pas d'éclair sombre avant les réglages (thème posé avant le premier rendu, tâche 2).
- Réglages exportés par une version précédente, ou valeur inconnue venue d'une version future : Automatique (tests Rust, tâche 1).
- Carte en clair : contrôles lisibles, message « hors ligne » lisible, carte recréée au changement de thème sans perdre le repère (à la main, tâche 4).

---

### Task 1 : le réglage dans le fichier

**Files:**
- Modify: `app/src-tauri/src/settings/file.rs` (enum, champ, `Default`, commentaire de `CURRENT_VERSION`, tests)
- Modify: `app/src/types.ts` (type `Settings`)

**Interfaces:**
- Produces : Rust `pub enum Appearance { #[default] System, Light, Dark }` (`serde(rename_all = "camelCase")`), champ `pub appearance: Appearance` avec `#[serde(deserialize_with = "lenient")]` ; JSON `"appearance": "system" | "light" | "dark"`. TS : `appearance: "system" | "light" | "dark"` dans `Settings`, et `export type Appearance = Settings["appearance"]`.

- [ ] **Step 1 : tests Rust** dans le module de tests de `file.rs`, sur le modèle de `beta_updates_are_off_by_default` / `reads_the_beta_box` :
  - `appearance_is_automatic_by_default` : `Settings::default().appearance == Appearance::System` ; `{"version":4,"language":"fr"}` se lit `System`.
  - `reads_the_appearance` : `"appearance":"light"` → `Light` ; `"dark"` → `Dark` ; `"sepia"` → `System` et `"language":"fr"` lu quand même.
  - `appearance_is_patched_and_exported` : `s.patch(&json!({"appearance":"dark"}))` → `Dark` ; `to_export()` contient `"appearance": "dark"` ; `from_export` le relit.
- [ ] **Step 2 :** `cargo test -p divelens appearance` → échec de compilation (`Appearance` inconnu).
- [ ] **Step 3 :** ajouter l'enum (doc : « Light or dark interface (spec F2); System follows the system's mode. »), le champ après `language`, sa valeur par défaut ; compléter le commentaire de `CURRENT_VERSION` : l'apparence aussi est ajoutée sans nouvelle version. Ajouter le champ au type TS.
- [ ] **Step 4 :** `cargo test -p divelens appearance` → PASS ; `cargo test -p divelens` → PASS ; `npm run build` (dans `app/`) → OK.
- [ ] **Step 5 :** commit `feat(app): keep the appearance chosen in the settings`.

### Task 2 : résoudre et poser le thème

**Files:**
- Create: `app/src/ui/theme.ts`, `app/src/ui/theme.test.ts`
- Modify: `app/src/main.tsx`, `app/src/App.tsx`, `app/src-tauri/capabilities/default.json`

**Interfaces:**
- Consumes : `Appearance` (tâche 1).
- Produces :
  - `export type Theme = "light" | "dark"`
  - `export function resolveTheme(choice: Appearance, systemLight: boolean): Theme` (pure)
  - `export function setAppearance(choice: Appearance): void` — résout, pose `document.documentElement.dataset.theme`, appelle `getCurrentWindow().setTheme(choice === "system" ? null : choice)` (erreur ignorée, journalisée en console), et tant que le choix est `system` suit `matchMedia("(prefers-color-scheme: light)")` ; ne refait rien si le choix n'a pas changé.
  - `export function currentTheme(): Theme` et `export function useTheme(): Theme` (`useSyncExternalStore` sur les changements de thème résolu).

- [ ] **Step 1 : tests** `theme.test.ts` (environnement node, sans DOM) : `resolveTheme("system", true) === "light"`, `("system", false) === "dark"`, `("light", false) === "light"`, `("dark", true) === "dark"`.
- [ ] **Step 2 :** `npx vitest run src/ui/theme.test.ts` → échec (module absent).
- [ ] **Step 3 :** écrire `theme.ts`. Le code qui touche `document`, `window.matchMedia` ou Tauri n'est appelé que par `setAppearance` (les tests n'importent que `resolveTheme`, sans effet de bord au chargement). Ajouter `"core:window:allow-set-theme"` aux permissions. Dans `main.tsx`, appeler `setAppearance("system")` en tout premier (avant la lecture des réglages), puis `setAppearance(settings.appearance)` à côté de `setLanguage`. Dans `App.tsx`, `setAppearance(settings.appearance)` à côté de `setLanguage(settings.language)`.
- [ ] **Step 4 :** `npx vitest run src/ui/theme.test.ts` → PASS ; `npm test`, `npm run build` → OK ; `cargo clippy -p divelens --all-targets -- -D warnings` → OK.
- [ ] **Step 5 :** commit `feat(app): follow the appearance chosen or the system's`.

### Task 3 : les couleurs en variables, le thème clair

**Files:**
- Modify: `app/src/App.css`, `app/src/dives/ProfileChart.tsx`

**Interfaces:**
- Consumes : `data-theme` posé par la tâche 2.
- Produces : les variables de la table du document de conception, lues par la tâche 4 (`--accent-strong`).

- [ ] **Step 1 :** dans `:root`, ajouter les variables nouvelles avec la valeur sombre qu'elles remplacent ; remplacer chaque couleur littérale des règles par sa variable (`grep -nE "#[0-9a-fA-F]{3,6}|rgba?\(" app/src/App.css` ne doit plus rien trouver hors des deux blocs de variables et de `--select-arrow`). Usages : accent en texte, icône, case (`accent-color`), contour de focus, cercle d'étape faite, flèche des listes, icône du résultat → `--accent-strong` ; accent en fond → `--accent` inchangé ; `.set-warn`, `.set-error` en texte → `--warn-strong`. La flèche des listes devient `--select-arrow: url("data:…")`, une valeur par thème.
- [ ] **Step 2 :** bloc `:root[data-theme="light"]` avec les valeurs de la table et `color-scheme: light`.
- [ ] **Step 3 :** `ProfileChart.tsx` : un dégradé vertical (`<linearGradient>` d'identifiant unique par graphique, `useId`) dont les arrêts lisent `var(--water-top)` et `var(--water-bottom)` (attribut `style`), appliqué à `.profile-area` ; tracé `stroke: var(--profile-line)`, grille `var(--profile-grid)`.
- [ ] **Step 4 :** `npm test`, `npm run build` → OK. Vérification visuelle dans la fenêtre de développement (`npm run tauri dev`), en sombre puis en clair : en sombre, comparer avec la version de `main` (capture avant / après) sur Plongées, Horloges, Vérifier et appliquer, Réglages ; en clair, chaque écran lisible.
- [ ] **Step 5 :** commit `feat(app): add the light theme`.

### Task 4 : la carte

**Files:**
- Modify: `app/src/dives/DiveMap.tsx`

**Interfaces:**
- Consumes : `useTheme()` (tâche 2).

- [ ] **Step 1 :** `STYLES: Record<Theme, string>` = `fiord` (sombre), `positron` (clair), sous `https://tiles.openfreemap.org/styles/` ; repère `#69b7bf` (sombre), `#1d7480` (clair). Le thème entre dans les dépendances de l'effet qui crée la carte : elle est recréée au changement de thème ; la relance « en ligne » reprend le style du thème courant.
- [ ] **Step 2 :** `npm test`, `npm run build` → OK ; à la main : fiche d'une plongée avec GPS, bascule Clair ↔ Sombre, Wi-Fi coupé puis rétabli.
- [ ] **Step 3 :** commit `feat(app): show a light map with the light theme`.

### Task 5 : la ligne Apparence et le guide

**Files:**
- Modify: `app/src/settings/SettingsScreen.tsx`, `app/src/i18n/en.ts`, `fr.ts`, `de.ts`, `docs/user/en.md`, `fr.md`, `de.md`

- [ ] **Step 1 :** clés `settings.appearance`, `settings.appearanceHint`, `settings.appearanceSystem`, `settings.appearanceLight`, `settings.appearanceDark`, textes exacts de la spec F2 dans les trois langues (`fr.ts` et `de.ts` sont typés `Record<Key, string>` : `npm run build` échoue tant qu'une langue manque).
- [ ] **Step 2 :** dans la section Affichage, sous Langue, une `Row` avec `Segmented` (`system`, `light`, `dark`) qui appelle `onChange({ appearance })`.
- [ ] **Step 3 :** guide, liste des réglages d'Affichage, après « Langue » : « **Apparence** : Automatique suit le mode clair ou sombre du système ; Clair et Sombre s'imposent. » (EN « **Appearance**: Automatic follows the system's light or dark mode; Light and Dark override it. », DE « **Erscheinungsbild**: Automatisch folgt dem hellen oder dunklen Modus des Systems; Hell und Dunkel legen ihn fest. ») ; et « l'apparence » ajoutée à la liste du contenu de l'export (après la langue).
- [ ] **Step 4 :** `npm test`, `npm run build`, `cargo fmt --all --check`, `cargo clippy -p divelens --all-targets -- -D warnings`, `cargo test -p divelens` → OK.
- [ ] **Step 5 :** commit `feat(app): choose the appearance in Settings`.
