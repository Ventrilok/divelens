# Choix du plongeur — plan d'implémentation (BlueDive, lot 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dive Lens montre les plongées d'un seul plongeur à la fois, choisi dans Réglages ou à la demande (MacDive maintenant, BlueDive au lot 3).

**Architecture:** Le format commun porte le nom du plongeur ; chaque lecteur déclare s'il en donne. Un module pur décide du plongeur en service et trie, à un seul endroit, après la lecture du carnet. Le plongeur choisi dans les réglages entre dans l'identité du carnet, donc dans tous les contrôles existants.

**Tech Stack:** Rust 2024 / Tauri 2, TypeScript / React (Vitest).

**Spec:** `docs/spec-v1.md` (F1, F2 « Plongeur », F11), `docs/superpowers/specs/2026-11-30-bluedive-design.md` (lot 2).

## Global Constraints

- Branche `feat/diver-choice`, depuis `main` une fois le lot 1 fusionné. Titre `feat(app): choose the diver whose dives are shown`. Pas de push ni de pull request sans demande. Ne pas toucher à `output/`.
- Textes : ceux de F1 et F2, mot pour mot, dans `en.ts`, `fr.ts`, `de.ts`. Le nom d'un plongeur réel n'apparaît jamais dans le dépôt.
- `CURRENT_VERSION` des réglages reste 4 : champ ajouté, les anciennes versions l'ignorent. Les décalages d'horloge ne changent pas.
- Un plongeur est identifié par son nom (espaces de bord ôtés) ; vide = pas de plongeur. Plongées sans plongeur toujours visibles. Plongeurs sans plongée jamais proposés.
- Subsurface : aucun changement visible.
- Vérifications de `CLAUDE.md` avant chaque commit.

## Review Focus

1. Plongeur choisi, puis renommé dans MacDive : un seul plongeur restant → le sien est montré ; plusieurs → « Quel plongeur ? » ; le choix mémorisé n'est pas effacé (Task 2).
2. Changement de plongeur pendant une écriture : refusé en entier, aucun réglage changé ; un import qui change le plongeur aussi (Task 3).
3. Courbe d'une plongée demandée après un changement de plongeur : refusée comme « carnet changé », pas d'erreur inexpliquée ; `useProfile` transmet bien le plongeur (Task 4).
4. Carnet dont toutes les plongées sont sans plongeur : toutes visibles, pas de ligne « Plongeur », pas de question (Task 2).
5. Passage à une application dont le plongeur n'a jamais été choisi, puis retour : chaque application garde le sien (Task 3).

---

### Task 1: le plongeur dans le format commun

**Files:**
- Modify: `core/src/model.rs`, `core/src/macdive.rs`, `core/src/subsurface.rs`, `core/src/skeleton.rs`, `core/src/conformance.rs`, `core/src/conformance/reference.rs`, les `tests.rs` de ces lecteurs, `docs/contributing/reference-log.md`, tous les constructeurs de `Dive` et `Capabilities` (cœur et app)

**Interfaces:**
- Produces: `Dive.diver: Option<String>` ; `Capabilities.diver: bool` (JSON `diver`) ; `reference::Dive.diver: Option<&'static str>`.

- [ ] **Step 1: tests qui échouent** — `check_dive` compare `d.diver.as_deref()` à `declared(caps.diver, r.diver)`. Carnet de référence : « Ada Coral » pour 100, 101, 102, 104, 106, 108, 109 ; « Max Lagoon » pour 103 et 107 ; aucun pour la plongée sans numéro. MacDive et l'exemple déclarent `diver: true`, Subsurface `false`. Test MacDive propre, `diver_names` : prénom seul → « Ada » ; nom seul → « Coral » ; les deux vides ou en blanc → `None` ; espaces de bord ôtés ; relation absente → `None`.
- [ ] **Step 2:** `cargo test -p divelens-core` → échecs attendus.
- [ ] **Step 3:** MacDive : `LEFT JOIN ZDIVER V ON D.ZRELATIONSHIPDIVER = V.Z_PK`, nom = prénom et nom non vides, joints par une espace ; `ZDIVER` ajoutée au schéma fictif avec les vraies colonnes (`Z_PK, ZFIRSTNAME, ZLASTNAME, ZUUID`…). Exemple : colonne `dives.diver`. Décrire le plongeur dans `reference-log.md`.
- [ ] **Step 4:** `cargo test -p divelens-core` → passe, à UTC+14 compris.
- [ ] **Step 5:** commit `feat(core): read the diver of each dive`.

### Task 2: le plongeur en service

**Files:**
- Create: `app/src-tauri/src/divers.rs`
- Modify: `app/src-tauri/src/lib.rs` (module)

**Interfaces:**
- Consumes: `Dive.diver`.
- Produces:

```rust
/// A diver of the log and how many dives are theirs (those without a diver not counted).
pub struct Diver { pub name: String, pub dives: usize }            // JSON {name, dives}
pub struct Shown { pub divers: Vec<Diver>, pub diver: Option<String>, pub choose: bool, pub total: usize, pub dives: Vec<Dive> }
pub fn show(dives: Vec<Dive>, chosen: Option<&str>) -> Shown
```

- [ ] **Step 1: tests qui échouent** dans `divers.rs` :
  - `chosen_diver` : choisi « Ada » parmi « Ada » (2) et « Max » (1), une sans plongeur → `diver == Some("Ada")`, `choose == false`, 3 plongées, `total == 4`.
  - `only_diver` : un seul, rien de choisi → en service, toutes ses plongées et les sans-plongeur.
  - `no_diver` : aucun → `diver == None`, `choose == false`, toutes les plongées, `divers` vide.
  - `several_none_chosen` et `chosen_gone` (choisi « Zoé » absente) → `choose == true`, `dives` vide, `divers` triés par nom.
  - `chosen_gone_one_left` → ce plongeur, `choose == false`.
- [ ] **Step 2:** `cargo test -p divelens divers` → échec. **Step 3:** implémenter. **Step 4:** passe.
- [ ] **Step 5:** commit `feat(app): decide whose dives are shown`.

### Task 3: réglages, identité du carnet, lecture

**Files:**
- Modify: `app/src-tauri/src/settings/file.rs`, `app/src-tauri/src/dive_log.rs`, `app/src-tauri/src/collections/plan.rs` (tests), `app/src/types.ts`
- Test: ces fichiers

**Interfaces:**
- Consumes: `divers::show`.
- Produces: `Source.divers: BTreeMap<String, String>` (JSON `source.divers`), `Source::diver(app) -> Option<&str>`, `Source::set_diver(app, Option<String>)` ; `SourceInfo.diver: Option<String>` et `LogId.diver: Option<String>` (`#[serde(default)]`), comparés par `LogId::check` ; `DiveLog` gagne `divers: Vec<Diver>`, `diver: Option<String>`, `choose_diver: bool`, `total_dives: usize` (camelCase) et ses `dives` viennent de `show`.

- [ ] **Step 1: tests qui échouent**
  - `file.rs` : un fichier de version 4 sans `divers` se lit, vide ; un plongeur par application est gardé et exporté ; une valeur qui n'est pas du texte est ignorée sans perdre les autres.
  - `dive_log.rs` : `check` refuse un `LogId` dont le plongeur diffère ; `guarded_change(true, ..)` refuse un changement de plongeur de l'application en service et laisse les réglages intacts, import compris ; il accepte celui d'une autre application ; un `LogId` sans champ `diver` se lit `None`.
- [ ] **Step 2 à 4:** échec, implémentation (tri dans `load_dives` seulement : les autres lectures cherchent par identifiant), passe.
- [ ] **Step 5:** commit `feat(app): keep the chosen diver with the dive log`.

### Task 4: les écrans

**Files:**
- Create: `app/src/settings/WhichDiver.tsx`, `app/src/settings/divers.ts`, `app/src/settings/divers.test.ts`
- Modify: `app/src/App.tsx`, `app/src/settings/SettingsScreen.tsx`, `app/src/ui/statusBar.ts`, `app/src/diveLog.ts`, `app/src/dives/DiveDetail.tsx` (`useProfile`), `app/src/sourceText.ts` (`withDiver`), `app/src/types.ts`, `app/src/App.css`, `app/src/i18n/en.ts`, `fr.ts`, `de.ts`
- Test: `statusBar.test.ts`, `diveLog.test.ts`, `divers.test.ts`

**Interfaces:**
- Consumes: champs de la Task 3 ; `LogRef` et `SourceInfo` gagnent `diver: string | null`.
- Produces: `withDiver(source, app, name)` ; clés `status.diver`, `settings.diver`, `settings.diverHint`, `diver.title`, `diver.text`, `diver.continue` ; `diverRow(log: DiveLog): { kind: "none" } | { kind: "name"; name: string } | { kind: "list"; names: string[]; chosen: string | null }` ; `divesInLog(log): number` (`totalDives` si `chooseDiver`, sinon `dives.length`).

- [ ] **Step 1: tests qui échouent**
  - `logItems` : avec plongeur → `["Dive log app: MacDive", "Diver: Ada Coral", "Dives logged: 12"]` ; sans plongeur → comme aujourd'hui ; `chooseDiver` → seulement l'application.
  - `sameLogSetting` : plongeur de l'application en service changé → `false` ; d'une autre application → `true`. `logWatch` : un autre `diver` → nouveau carnet.
  - `logRef` transmet `diver`.
  - `diverRow` : aucun, un, plusieurs, `chooseDiver` (`chosen: null`).
- [ ] **Step 2:** échecs. **Step 3:** implémenter : `WhichDiver` remplace le parcours quand `state.log.chooseDiver` (parcours gardé monté et caché) ; une radio par plongeur avec `tn("source.dives")`, rien de présélectionné, « Continuer » grisé jusqu'au choix, puis `updateSettings` avec `withDiver`. Réglages : ligne sous la base, liste désactivée pendant une écriture, premier choix `settings.choose` tant que rien n'est choisi. `useProfile` dépend aussi de `log.diver`.
- [ ] **Step 4:** `npm test`, `npm run build`, lint et tests de l'app → passent.
- [ ] **Step 5:** commit `feat(app): choose the diver`.

### Task 5: guide

**Files:** `docs/user/fr.md`, `en.md`, `de.md`
- [ ] **Step 1:** section 2 (barre d'état), section 9 (ligne « Plongeur », « Un seul carnet à la fois », contenu de l'export), première ouverture avec plusieurs plongeurs ; textes exacts des écrans.
- [ ] **Step 2:** commit `docs: describe the diver choice`. Dans la pull request, « Visible choices » dit que les plongées des autres plongeurs de MacDive ne sont plus mêlées.
