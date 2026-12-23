# Versions bêta, partie 2 : branche de correction — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** publier une version corrective (2.3.1) depuis une branche `release/<majeur>.<mineur>` pendant qu'une bêta est en cours sur `main`, avec la même commande et la même fabrication que pour `main`.

**Architecture:** la commande de publication accepte `main` ou une branche `release/*` ; ses règles (quelle demande sur quelle branche) passent dans un petit module pur, testé. La fabrication sur GitHub traite un changement de version sur `release/**` comme sur `main`. La protection GitHub de `release/*` copie celle de `main`.

**Tech Stack:** Node (scripts `.mjs`), Vitest, GitHub Actions, GitHub CLI.

**Spec:** `docs/superpowers/specs/2026-12-08-versions-beta-design.md` (« Partie 2 — Branche de correction ») ; `docs/spec-v1.md`, section 3, « Correction urgente ».

## Global Constraints

- Sur `main`, la commande et la fabrication se comportent comme avant : mêmes demandes acceptées, mêmes refus.
- Sur une branche `release/*` : seulement `patch`, et seulement si la version de la branche est la dernière version stable publiée (« Latest » sur GitHub, jamais une préversion).
- La pull request de version vise la branche d'où la commande est lancée ; la commande revient sur cette branche à la fin.
- Un changement de version poussé sur `release/**` fabrique et prépare le brouillon comme sur `main` (brouillon visant le commit de la branche, refus d'une version déjà publiée).
- Rien ne change pour les plongeurs.
- Code, commentaires, messages de la commande et commits en anglais.

## Review Focus

- Sur `main`, `patch` depuis 2.3.0 reste accepté, `prerelease` sur une version stable et la version déjà en place restent refusés avec les mêmes messages.
- Deuxième correction sur la même branche (2.3.1 → 2.3.2) pendant que la 2.3.1 est la dernière stable : acceptée.
- Une version stable plus récente publiée entre-temps (2.4.0) : la branche `release/2.3` est refusée.
- Un numéro donné à la main sur une branche de correction (`2.3.1`) : refusé, seulement `patch`.
- Lancée depuis une branche de travail (`feat/x`), la commande refuse avant de toucher au dépôt.

---

### Task 1: la commande sur une branche de correction

**Files:**
- Create: `app/scripts/release-rules.mjs`
- Create: `app/scripts/release-rules.test.mjs`
- Modify: `app/scripts/release.mjs`

**Interfaces:**
- Produces: `isCorrectionBranch(branch: string): boolean` (vrai pour un nom qui commence par `release/`) ; `releaseProblem({ branch, request, from, latestStable }): string | null` — `request` tel que passé à la commande, `from` la version actuelle, `latestStable` la dernière version stable publiée sans `v` (seulement sur une branche de correction, sinon `null`). Renvoie le message de refus, ou `null`.

Messages exacts, dans cet ordre de vérification :
1. autre branche que `main` ou `release/*` : `` switch to main, or to a correction branch release/<major>.<minor> ``
2. `prerelease` sur une version sans étiquette (toute branche) : `` `${from} is not a pre-release: give the version, for example 2.1.0-beta.1` `` (inchangé)
3. `request === from` (toute branche) : `` `the version is already ${from}` `` (inchangé)
4. branche de correction, demande autre que `patch` : `` on a correction branch, only a patch: npm run release -- patch ``
5. branche de correction, `from !== latestStable` : `` `${branch} holds ${from}, but the latest published stable version is ${latestStable}: a correction from here would not be the newest` ``

- [ ] **Step 1: Write the failing tests** (`app/scripts/release-rules.test.mjs`, Vitest)

```js
const ok = (o) => expect(releaseProblem(o)).toBeNull();
const refused = (o, part) => expect(releaseProblem(o)).toContain(part);

it("keeps main as before", () => {
  ok({ branch: "main", request: "patch", from: "2.3.0", latestStable: null });
  ok({ branch: "main", request: "2.4.0-beta.1", from: "2.3.0", latestStable: null });
  ok({ branch: "main", request: "prerelease", from: "2.4.0-beta.1", latestStable: null });
  refused({ branch: "main", request: "prerelease", from: "2.3.0", latestStable: null }, "is not a pre-release");
  refused({ branch: "main", request: "2.3.0", from: "2.3.0", latestStable: null }, "the version is already 2.3.0");
});

it("accepts a patch on a correction branch holding the latest stable", () => {
  ok({ branch: "release/2.3", request: "patch", from: "2.3.0", latestStable: "2.3.0" });
  ok({ branch: "release/2.3", request: "patch", from: "2.3.1", latestStable: "2.3.1" });
});

it("refuses anything but a patch on a correction branch", () => {
  for (const request of ["minor", "major", "prerelease", "2.3.1"]) {
    refused({ branch: "release/2.3", request, from: "2.3.0", latestStable: "2.3.0" }, "only a patch");
  }
});

it("refuses a correction branch behind the latest stable", () => {
  refused(
    { branch: "release/2.3", request: "patch", from: "2.3.1", latestStable: "2.4.0" },
    "the latest published stable version is 2.4.0",
  );
});

it("refuses any other branch", () => {
  refused({ branch: "feat/x", request: "patch", from: "2.3.0", latestStable: null }, "switch to main");
});

it("tells correction branches apart", () => {
  expect(isCorrectionBranch("release/2.3")).toBe(true);
  expect(isCorrectionBranch("main")).toBe(false);
  expect(isCorrectionBranch("build/release-2.3.1")).toBe(false);
});
```

- [ ] **Step 2:** `npx vitest run scripts/release-rules.test.mjs` (depuis `app/`) → échoue (module absent).

- [ ] **Step 3: Implement `app/scripts/release-rules.mjs`** : les deux fonctions, les messages ci-dessus. En-tête : ce que le module décide, renvoi à la section 3 de la spécification, ligne de licence comme `release.mjs`.

- [ ] **Step 4:** `npx vitest run scripts/release-rules.test.mjs` → passe ; `npm test` → tout passe.

- [ ] **Step 5: Modify `app/scripts/release.mjs`**
  - Lire la branche courante. Avant toute autre vérification sur le dépôt : `from` (version actuelle), `latestStable` seulement si `isCorrectionBranch(branch)` (`gh release view --json tagName --jq .tagName`, sans étiquette : la dernière version publiée non préversion, `v` retiré), puis `releaseProblem` ; un refus appelle `fail` et ne touche à rien.
  - Les vérifications existantes portent sur la branche courante au lieu de `main` : changements non enregistrés (`` `${branch} has uncommitted changes: commit or set them aside first` ``), `git fetch --quiet origin <branch> --tags`, même commit que `origin/<branch>` (`` `${branch} is not the same as GitHub's: run \`git pull\` (and push nothing to ${branch} directly)` ``).
  - Les deux vérifications de `from` déjà présentes disparaissent du script (elles sont dans `releaseProblem`).
  - Pull request : `--base` la branche courante ; à la fin, `git switch --quiet <branch>`.
  - En-tête : la commande se lance sur `main` ou sur une branche de correction `release/<major>.<minor>` (seulement `patch`, seulement quand la branche porte la dernière version stable publiée), la pull request vise cette branche.

- [ ] **Step 6: Essai à blanc** (depuis `app/`, sur la branche de ce travail) : `npm run release -- patch` → `release: switch to main, or to a correction branch release/<major>.<minor>`, code de sortie 1 ; `git status --porcelain` vide ensuite. `npm run release` sans argument → le message d'usage existant.

- [ ] **Step 7: Commit** — `build: release from a correction branch`

### Task 2: la fabrication sur une branche de correction, et la procédure

**Files:**
- Modify: `.github/workflows/release.yml`
- Modify: `CLAUDE.md`

- [ ] **Step 1: `release.yml`**
  - `on.push.branches` : `[main, "release/**"]` (le filtre `paths: [app/package.json]` reste).
  - Job `decide` : une exécution sur `refs/heads/main` ou `refs/heads/release/*` est traitée comme aujourd'hui sur `main` (version inchangée → rien ; version déjà publiée → erreur ; sinon publication) ; toute autre branche et toute pull request restent une fabrication d'essai.
  - Commentaires : l'en-tête (premier et deuxième points : « main or a correction branch release/<major>.<minor> » ; lancement à la main sur l'une ou l'autre), le commentaire de `concurrency` et celui de `decide`. Le reste du fichier ne change pas.

- [ ] **Step 2:** si `actionlint` est installé, `actionlint .github/workflows/release.yml` → aucun message. Sinon, la fabrication d'essai de la pull request le vérifie (le fichier changé la déclenche).

- [ ] **Step 3: `CLAUDE.md`** (texte exact)
  - Section Versions, après la ligne de `npm run release` :
    `- An urgent fix of the latest stable version, while main holds newer work (a beta), goes through a correction branch release/<major>.<minor> created from that version's tag (release/2.3 from v2.3.0): the fix reaches it through a pull request, \`npm run release -- patch\` run on that branch publishes the corrective version (only a patch, only while the branch holds the latest published stable version), and the same fix goes to main through an ordinary pull request (spec, section 3).`
    (avec `main`, `release/<major>.<minor>`, `release/2.3` et `v2.3.0` en code, comme le reste du fichier)
  - Section Git & GitHub, première ligne : `Never work on \`main\`.` devient `Never work on \`main\` or on a correction branch \`release/<major>.<minor>\`: both change only through pull requests.` (la suite de la ligne ne change pas).

- [ ] **Step 4:** `cargo fmt --all --check` → OK (seule vérification qui s'applique à ces fichiers ; `npm test` déjà passé à la tâche 1).

- [ ] **Step 5: Commit** — `ci: build releases from correction branches` (workflow) puis `docs: describe the correction branch` (CLAUDE.md).

## Après la fusion (contrôleur, avec l'accord de pb)

- Protection de `release/*` comme celle de `main` : règle de protection de branche (même mécanisme que `main`), motif `release/*`, vérifications obligatoires `Core tests (macos-latest)`, `Core tests (windows-latest)`, `App build (macos-latest)`, `App build (windows-latest)`, non strictes, administrateurs non contraints, ni poussée forcée ni suppression. Par `gh api graphql` (`createBranchProtectionRule`). Sans elle, la fusion automatique de la pull request de version n'attendrait pas les vérifications.
- Première utilisation : l'issue 86. `release/2.3` créée depuis `v2.3.0` et poussée ; la correction arrive par une pull request vers `release/2.3` ; `npm run release -- patch` sur cette branche, après la publication de la 2.4.0-beta.1.
