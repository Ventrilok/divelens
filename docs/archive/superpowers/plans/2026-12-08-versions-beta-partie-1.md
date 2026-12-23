# Versions bêta, partie 1 (case bêta et retour) — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Le plongeur qui coche « Recevoir les versions bêta » reçoit les bêtas par la mise à jour habituelle, et revient à la dernière version stable en un clic.

**Architecture:** Une fonction pure choisit, dans la liste des versions publiées sur GitHub, la version à proposer et la version de retour. Le module de mise à jour garde son chemin d'aujourd'hui (signature, téléchargement, installation) ; il lit seulement le `latest.json` de la version choisie au lieu de celui de la dernière version. La version de retour est gardée dans `update.json` et donnée à l'écran.

**Tech Stack:** Rust 2024 / Tauri 2 (`tauri-plugin-updater` 2.14, `reqwest` 0.13, `semver`), TypeScript / React (Vitest).

**Spec:** `docs/spec-v1.md` (F13 « Versions bêta », « Hébergement », section 9), `docs/superpowers/specs/2026-12-08-versions-beta-design.md` (partie 1).

## Global Constraints

- Worktree `.worktrees/beta-updates`, branche `feat/beta-updates`. Titre de la pull request : `feat(app): offer beta versions and a way back to stable`.
- Case décochée par défaut. Sans la case, une bêta n'est jamais proposée : le chemin d'une copie stable sans la case ne change pas (lien `releases/latest`, `is_offered`).
- Liste des versions : `https://api.github.com/repos/Ventrilok/divelens/releases?per_page=30`, sans compte, `User-Agent: DiveLens`, rien d'autre d'envoyé. Une version = une version publiée (`draft` faux) dont l'étiquette est `v` + un numéro semver ; une bêta = un numéro avec étiquette (`2.3.0-beta.1`). Le titre de la version n'est jamais lu.
- `latest.json` d'une version : `https://github.com/Ventrilok/divelens/releases/download/v<version>/latest.json`. Signature et version annoncée vérifiées comme aujourd'hui.
- Textes de F13 mot pour mot, dans `en.ts`, `fr.ts`, `de.ts`.
- `CURRENT_VERSION` des réglages reste 4 (champ ajouté, ignoré par les versions plus anciennes). `PROTOCOL`, `schemaVersion`, plug-in, fabrication sur GitHub : inchangés.
- Vérifications de `CLAUDE.md` avant chaque commit (format, `npm test`, `npm run build`, lint et tests de l'app).

## Review Focus

1. La version finale 2.3.0 est publiée pendant qu'un testeur a la 2.3.0-beta.2 : elle lui est proposée, case cochée ou non, et la ligne de retour disparaît (Task 1, Task 3).
2. « Revenir à la 2.2.0 » pendant une écriture dans Lightroom : refusé comme une installation (« Lightroom is being written to »), la case reste cochée (Task 4).
3. `update.json` garde une version de retour alors que la version installée est redevenue stable (mise à jour vers la finale) : aucune ligne de retour (Task 3).
4. Bêta installée avec le zip dans un dossier non modifiable : la ligne de retour propose « Télécharger depuis GitHub », vers la page de la version stable (Task 5).
5. Liste GitHub injoignable ou limite atteinte : rien en automatique ; « Vérifier maintenant » dit « GitHub n'a pas pu être joint » (Task 3).

---

### Task 1: choisir dans la liste des versions publiées

**Files:**
- Create: `app/src-tauri/src/update/releases.rs`
- Modify: `app/src-tauri/src/update.rs` (`mod releases;`), `app/src-tauri/Cargo.toml`

**Interfaces:**
- Produces:

```rust
/// A release as GitHub's list gives it; other fields are ignored.
#[derive(Debug, Clone, Deserialize)]
pub struct Release { pub tag_name: String, pub draft: bool }

/// What a check found among the published releases.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct Choice {
    /// Newer than this copy: any (beta box ticked) or stable only.
    pub offered: Option<semver::Version>,
    /// This copy is a beta: the latest stable, when older than it.
    pub back: Option<semver::Version>,
}

pub const LIST_URL: &str = "https://api.github.com/repos/Ventrilok/divelens/releases?per_page=30";
/// Replaces LIST_URL, to try against a local server.
pub const LIST_VARIABLE: &str = "DIVELENS_RELEASES_URL";
pub fn choose(current: &semver::Version, releases: &[Release], beta: bool) -> Choice;
pub fn manifest_url(version: &semver::Version) -> String;
pub async fn published() -> Result<Vec<Release>, reqwest::Error>;
```

- [ ] **Step 1: tests qui échouent** dans `releases.rs` (`r(tag)` = `Release { tag_name: tag.into(), draft: false }`, `v(s)` = `semver::Version::parse(s)`) :
  - `stable_copy_without_the_box_gets_no_beta` : `choose(v("2.2.0"), [v2.3.0-beta.1, v2.2.0, v2.1.1], false)` → `Choice::default()`.
  - `the_box_offers_the_latest_beta` : même liste, `true` → `offered == Some(2.3.0-beta.1)`, `back == None`.
  - `a_beta_gets_the_next_beta_and_a_way_back` : `choose(2.3.0-beta.1, [v2.3.0-beta.2, v2.3.0-beta.1, v2.2.0], true)` → `offered 2.3.0-beta.2`, `back 2.2.0` ; avec `false` → `offered None`, `back 2.2.0`.
  - `the_final_version_reaches_its_betas` : `choose(2.3.0-beta.2, [v2.3.0, v2.3.0-beta.2, v2.2.0], b)` pour `b` vrai et faux → `offered 2.3.0`, `back None`.
  - `a_correction_is_the_way_back` : `choose(2.3.0-beta.1, [v2.2.1, v2.3.0-beta.1, v2.2.0], false)` → `back 2.2.1`.
  - `labels_compare_by_number` : `choose(2.3.0-beta.9, [v2.3.0-beta.10], true)` → `offered 2.3.0-beta.10`.
  - `drafts_and_odd_tags_are_ignored` : brouillon `v9.0.0`, étiquettes `latest`, `2.4.0` (sans `v`), `v2.x` → rien de retenu ; liste vide → `Choice::default()`.
  - `reads_github_s_list` : `serde_json::from_str::<Vec<Release>>` d'un extrait fictif avec `tag_name`, `draft`, `prerelease`, `name`, `assets` → deux `Release`.
  - `manifest_url(v("2.3.0-beta.1"))` → `https://github.com/Ventrilok/divelens/releases/download/v2.3.0-beta.1/latest.json`.
- [ ] **Step 2:** `cargo test -p divelens releases` → ne compile pas (fonctions absentes).
- [ ] **Step 3:** implémenter `choose` et `manifest_url`. `published()` : `reqwest` 0.13 ajouté avec les mêmes options que `tauri-plugin-updater` (`default-features = false`, `rustls-no-provider`, `system-proxy`, plus `json`) ; avant la requête, installer le fournisseur `ring` comme le fait l'updater (`if rustls::crypto::CryptoProvider::get_default().is_none() { let _ = rustls::crypto::ring::default_provider().install_default(); }`, `rustls` 0.23 sans options par défaut, option `ring`) ; `User-Agent: DiveLens` ; `error_for_status()` ; adresse remplacée par `LIST_VARIABLE` si elle est définie.
- [ ] **Step 4:** `cargo test -p divelens releases` → passe ; `cargo clippy -p divelens --all-targets -- -D warnings` → propre.
- [ ] **Step 5:** commit `feat(app): choose an update among the published releases`.

### Task 2: la case dans les réglages

**Files:**
- Modify: `app/src-tauri/src/settings/file.rs`, `app/src/types.ts`, `app/src/settings/save.test.ts` (objet de réglages complet)

**Interfaces:**
- Produces: `Settings.beta_updates: bool` (JSON `betaUpdates`, défaut `false`, lu avec `lenient`) ; `Settings.betaUpdates: boolean` côté TypeScript.

- [ ] **Step 1: tests qui échouent** dans `file.rs` : `beta_updates_are_off_by_default` (`Settings::default()` et un fichier sans `betaUpdates` → `false`) ; `reads_the_beta_box` (`"betaUpdates":true` → `true` ; `"betaUpdates":"yes"` → `false`, le reste du fichier lu) ; dans le test d'export existant, `betaUpdates` est exporté et réimporté.
- [ ] **Step 2:** `cargo test -p divelens settings` → échoue.
- [ ] **Step 3:** ajouter le champ après `check_updates` (commentaire : « Offer beta versions too (spec F13). »), `beta_updates: false` dans `Default`, `CURRENT_VERSION` inchangé ; `betaUpdates: boolean` dans `Settings` (TS) avec le même commentaire.
- [ ] **Step 4:** `cargo test -p divelens settings` et `npm test` → passent.
- [ ] **Step 5:** commit `feat(app): keep the beta updates choice`.

### Task 3: vérifier avec la liste, garder la version de retour

**Files:**
- Modify: `app/src-tauri/src/update.rs`, `app/src-tauri/src/settings.rs` (`change_settings`), `app/src-tauri/src/lib.rs` (vérification au lancement)

**Interfaces:**
- Consumes: Task 1 (`published`, `choose`, `manifest_url`), Task 2 (`beta_updates`).
- Produces:

```rust
/// Which check: at launch (setting on, installed copy, a day old), right after
/// the beta box changed (installed copy, failure shows nothing), or "Check now".
pub(crate) enum Check { Launch, Quiet, Asked }
pub(crate) async fn check(app: AppHandle, kind: Check);
/// The way back shown: only on a beta, only to an older version.
pub fn shown_back(current: &semver::Version, back: Option<&str>) -> Option<String>;
/// The update of exactly `version`, read at its own latest.json.
async fn fetch_version(app: &AppHandle, version: &semver::Version) -> Result<Option<Update>, tauri_plugin_updater::Error>;
```
- `State.back: Option<String>` (JSON `back`), `Status.back: Option<String>` (JSON `back`, = `shown_back(version de l'app, state.back)`).
- La commande `check_update(app, automatic)` garde sa forme : `automatic` → `Check::Launch`, sinon `Check::Asked`.

- [ ] **Step 1: tests qui échouent** dans `update.rs` : `shows_the_way_back_only_from_a_beta` (`shown_back(2.3.0-beta.1, Some("2.2.0"))` → `Some("2.2.0")` ; `shown_back(2.3.0, Some("2.2.0"))` → `None` ; `shown_back(2.3.0-beta.1, Some("2.4.0"))` → `None` ; `Some("pas une version")` → `None` ; `None` → `None`) ; `keeps_the_last_check_and_the_closed_notice` complété avec `back: Some("2.2.0")`, et un `update.json` sans `back` se lit avec `back: None`.
- [ ] **Step 2:** `cargo test -p divelens update` → échoue.
- [ ] **Step 3:** `find_update` : si la case est décochée et la version installée stable, chemin d'aujourd'hui inchangé, `back = None`. Sinon : `published()` (son erreur devient `tauri_plugin_updater::Error::Reqwest`, donc `failure_of` → réseau), `choose`, puis `fetch_version` pour `offered` (point d'accès `manifest_url`, ou `DIVELENS_UPDATE_URL` s'il est défini ; règle de comparaison : `remote.version == version`). Une vérification réussie enregistre `back` dans `update.json` avec `last_check`. `check(Quiet)` : copie installée seulement, sans délai d'un jour, échec silencieux comme `Launch`. `change_settings` : quand `beta_updates` change (dans un sens ou l'autre), lancer `check(app, Check::Quiet)` ; l'appel existant pour `check_updates` passe à `Check::Launch`. Commentaire du module : retirer « never a pre-release », décrire la case et le retour.
- [ ] **Step 4:** `cargo test -p divelens update` → passe ; lint de l'app propre.
- [ ] **Step 5:** commit `feat(app): look for betas and remember the way back`.

### Task 4: revenir à la version stable

**Files:**
- Modify: `app/src-tauri/src/update.rs`, `app/src-tauri/src/lib.rs` (commande enregistrée)

**Interfaces:**
- Consumes: Task 3 (`shown_back`, `fetch_version`, `State.back`).
- Produces: commande `go_back(app: AppHandle)` ; `install_update` et `go_back` partagent `async fn install_found(app: AppHandle, going_back: bool)`.

- [ ] **Step 1:** déplacer le corps de `install_update` dans `install_found(app, false)` sans changer son comportement ; `cargo test -p divelens update` → passe toujours.
- [ ] **Step 2:** `go_back` : `shown_back` sinon rien ; `fetch_version` de cette version (introuvable → `Phase::Failed { reason: Network, version: Some(back) }`) ; la ranger dans `Updates.found` ; `install_found(app, true)`. Avec `going_back`, la case est décochée (`change_settings(&app, |s| s.beta_updates = false)`) une fois le téléchargement vérifié, juste avant `spawn_blocking`, donc pas si l'installation est refusée avant (copie non modifiable, écriture dans Lightroom, téléchargement). Le reste (refus pendant une écriture, progression, redémarrage sur Réglages, ancienne version cachée à côté) est celui de la mise à jour.
- [ ] **Step 3:** `cargo test -p divelens` et lint de l'app → passent.
- [ ] **Step 4:** commit `feat(app): go back from a beta to the stable version`.

### Task 5: l'écran

**Files:**
- Modify: `app/src/types.ts` (`UpdateStatus.back: string | null`), `app/src/api.ts`, `app/src/updates/updates.ts`, `app/src/updates/updates.test.ts`, `app/src/settings/SettingsScreen.tsx` (`UpdatesSection`), `app/src/i18n/en.ts`, `fr.ts`, `de.ts`

**Interfaces:**
- Consumes: commande `go_back`, `Status.back`, `Settings.betaUpdates`.
- Produces: `goBack = () => invoke<void>("go_back")` dans `api.ts` ; dans `updates.ts` :

```ts
/** The stable version to go back to, or null. */
export function backVersion(status: UpdateStatus | null): string | null;
/** The download, install or failure under way is the way back's: shown on its row. */
export function isGoingBack(status: UpdateStatus | null): boolean;
```

- [ ] **Step 1: tests qui échouent** dans `updates.test.ts` (fixture `status` complétée avec `back: null`) : `backVersion(null)` → `null` ; `back: "2.2.0"` → `"2.2.0"` ; `isGoingBack` vrai pour `downloading`, `installing` et `failed` de version `"2.2.0"` avec `back: "2.2.0"`, faux pour `available` `"2.3.0-beta.2"` et pour `downloading` `"2.3.0-beta.2"` ; `noticeVersion` d'un statut `back: "2.2.0"`, `available` `"2.3.0-beta.2"` → `"2.3.0-beta.2"`.
- [ ] **Step 2:** `npx vitest run src/updates/updates.test.ts` → échoue.
- [ ] **Step 3:** clés, mot pour mot :

| Clé | en | fr | de |
|---|---|---|---|
| `settings.beta` | Get beta versions | Recevoir les versions bêta | Beta-Versionen erhalten |
| `settings.betaHint` | Trial versions, before their release: they may contain errors. What a beta writes on your photos stays there if you go back to the stable version. | Versions d'essai, avant leur sortie : elles peuvent contenir des erreurs. Ce qu'une bêta écrit sur vos photos y reste si vous revenez à la version stable. | Testversionen vor ihrer Veröffentlichung: Sie können Fehler enthalten. Was eine Beta auf Ihre Fotos schreibt, bleibt dort, wenn Sie zur stabilen Version zurückkehren. |
| `update.back` | Go back to the stable version | Revenir à la version stable | Zur stabilen Version zurückkehren |
| `update.backHint` | Installs Dive Lens {version} in place of this beta. Your settings are kept, except those {version} does not have yet. | Installe Dive Lens {version} à la place de cette bêta. Vos réglages sont gardés, sauf ceux que la {version} n'a pas encore. | Installiert Dive Lens {version} anstelle dieser Beta. Ihre Einstellungen bleiben erhalten, außer denen, die {version} noch nicht kennt. |
| `update.backButton` | Go back to {version} | Revenir à la {version} | Zurück zu {version} |

Puis `backVersion`, `isGoingBack`, et `UpdatesSection` : sous « Vérifier automatiquement », une ligne `settings.beta` / `settings.betaHint` avec le même interrupteur (`aria-label` = `settings.beta`, `onChange({ betaUpdates })`). Quand `backVersion` existe, une dernière ligne `update.back` / `update.backHint` avec le bouton `update.backButton` (`goBack()`, désactivé pendant une écriture ou `isBusy`) ; copie non modifiable : « Télécharger depuis GitHub » vers la page de cette version (`releasesUrl` + `/tag/v<version>`). Quand `isGoingBack`, la progression ou l'échec s'affiche sur la ligne de retour, et la ligne de la version n'annonce pas « Version … disponible ».
- [ ] **Step 4:** `npm test` et `npm run build` → passent ; `npm run tauri dev` : la section s'affiche dans les trois langues (copie de développement : pas de vérification automatique, c'est attendu).
- [ ] **Step 5:** commit `feat(app): show the beta box and the way back in settings`.

### Task 6: guide, essais à la main, instructions

**Files:**
- Modify: `docs/user/en.md`, `fr.md`, `de.md` (section Mises à jour et paragraphe sur ce que Dive Lens envoie), `docs/contributing/lightroom-checks.md`, `CLAUDE.md` (section Versions)

- [ ] **Step 1:** guide, trois langues, même contenu : la case et son avertissement ; ce qui est proposé avec et sans elle ; la ligne « Revenir à la version stable », les réglages gardés sauf ceux que la version stable n'a pas encore, ce qui reste dans Lightroom ; si une bêta ne démarre plus, installer la version stable par-dessus avec l'installateur de GitHub (renvoi à la section 1). Paragraphe sur ce qui est envoyé : avec la case, ou sur une bêta, GitHub reçoit aussi la demande de la liste des versions publiées.
- [ ] **Step 2:** `lightroom-checks.md` : essai `SET-08 · A beta, then back to stable` (écrit rien dans le catalogue) : copie installée stable, cocher la case → bêta proposée ; l'installer, redémarrer Lightroom → bêta en service, ligne « Revenir à la … » présente dès le redémarrage ; un réglage connu de la version stable changé pendant la bêta ; revenir → version stable en service après redémarrage de Lightroom, case décochée, réglage changé gardé, décalages d'horloge intacts. Puis, sur Mac et sur Windows, installer l'installateur de la version stable par-dessus une bêta : il l'accepte (section 9 de la spécification). Ligne `SET-08` dans le tableau des résultats.
- [ ] **Step 3:** `CLAUDE.md`, section Versions, une ligne : « A beta is a version with a label (`2.3.0-beta.1`), published like any other and offered only to divers who tick "Get beta versions". A beta never changes the settings or offsets files in a way the previous stable version cannot read; before publishing a beta that adds or changes a Dive Lens field, check in Lightroom that going back to the stable version keeps the values (spec F13, section 9). »
- [ ] **Step 4:** commit `docs: describe beta versions and the way back`.

### Task 7: vérifications finales et pull request

- [ ] **Step 1:** `cargo fmt --all --check`, `cargo clippy -p divelens --all-targets -- -D warnings`, `cargo test -p divelens`, `npm test`, `npm run build` → tous passent.
- [ ] **Step 2:** essai local de bout en bout avec un serveur local (`DIVELENS_RELEASES_URL` pour la liste, `DIVELENS_UPDATE_URL` pour le `latest.json`, clé d'essai jetable comme pour l'essai de F13) : case cochée → bêta proposée ; sur une bêta → ligne de retour.
- [ ] **Step 3:** push de `feat/beta-updates`, pull request avec le modèle du dépôt ; « Visible choices » : les textes et choix **[Proposé, 2026-12-08]** de F13.
