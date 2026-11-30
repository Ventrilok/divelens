# Plongée sans site — plan d'implémentation (BlueDive, lot 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une plongée sans site se nomme « 707 - <Site inconnu> » en collection et « 707 Site inconnu » dans l'application, pour toutes les applications de plongée.

**Architecture:** Le texte vient de la clé existante `detail.unknownSite` ; l'interface, seule à connaître la langue résolue, l'envoie avec « Appliquer ». Le moteur ajoute les chevrons. L'interface calcule le même nom pour l'exemple de l'étape 4.

**Tech Stack:** Rust 2024 / Tauri 2, TypeScript / React (Vitest), Lua 5.1 (testé sous mlua).

**Spec:** `docs/spec-v1.md` (section 4, F5), `docs/superpowers/specs/2026-11-30-bluedive-design.md` (lot 1).

## Global Constraints

- Branche `feat/no-site-collection-name`, créée depuis `docs/bluedive-spec` : la spécification et `CLAUDE.md` partent avec cette pull request. Titre `feat(app): name dives without a site`. Pas de push ni de pull request sans demande du propriétaire. Ne pas toucher à `output/`.
- Textes exacts : « Site inconnu », « Unknown site », « Unbekannter Tauchplatz » (clé existante, inchangée). Collection : `<numéro> - <<texte>>`, ou `YYYY-MM-DD HH:MM - <<texte>>` sans numéro.
- « Sans site » = le site n'a pas de nom (`site.name` nul), même avec un GPS. La collection garde le nom de la plongée quand « Autre site » est choisi.
- Les champs de lieu des photos ne reçoivent jamais ce texte. Aucune collection existante n'est renommée ni supprimée. `PROTOCOL` inchangé (7).
- Données de test fictives. Vérifications de `CLAUDE.md` avant chaque commit (cœur, app, front).

## Review Focus

1. Plongée sans site avec « Autre site » choisi : la collection reste « 14 - <Site inconnu> », les photos reçoivent l'autre site (Task 1).
2. Plongée avec GPS sans nom de site : collection « 15 - <Site inconnu> », les photos reçoivent le GPS, ni pays ni lieu inventés (Task 1).
3. Seconde application sur la même plongée dans la même langue : la collection « <Site inconnu> » existante est complétée, pas dupliquée (Task 1).
4. Langue changée dans Réglages avec l'étape 4 ouverte : l'exemple affiché et la collection écrite disent la même chose (Task 2).
5. Plongée sans numéro ni site dans un avertissement ou le récapitulatif : « Site inconnu », jamais un vide ni « — » (Task 2).

---

### Task 1: le nom de collection côté moteur

**Files:**
- Modify: `core/src/collections.rs` (`collection_name` et son test), `app/src-tauri/src/collections.rs`, `app/src-tauri/src/collections/plan.rs`, `app/src-tauri/src/tag.rs`, `app/src-tauri/src/tag/rules.rs`
- Test: ces mêmes fichiers, `app/src-tauri/tests/plugin_collections.rs`

**Interfaces:**
- Produces: `collections::collection_name(dive: &Dive, no_site: &str) -> String` (`no_site` sans chevrons) ; `Session::write_request(&self, log, choices, units, no_site: &str)` et `Session::request(.., no_site: &str, profile)` ; `collection_place(collections: bool, dive: Option<&Dive>, no_site: &str, settings)` ; `TagChoice.no_site: String` (JSON `noSite`) ; commande `apply_collections(.., no_site: String)` (JSON `noSite`).

- [ ] **Step 1: tests qui échouent** — dans `core/src/collections.rs`, remplacer les attentes de `collection_names` :

```rust
assert_eq!(collection_name(&d, "Site inconnu"), "700 - Coral Garden");
d.site.name = None;
assert_eq!(collection_name(&d, "Site inconnu"), "700 - <Site inconnu>");
assert_eq!(collection_name(&d, "Unknown site"), "700 - <Unknown site>");
d.number = None;
assert_eq!(collection_name(&d, "Unbekannter Tauchplatz"), "2025-12-30 09:00 - <Unbekannter Tauchplatz>");
d.site.name = Some("Coral Garden".into());
assert_eq!(collection_name(&d, "Site inconnu"), "2025-12-30 09:00 - Coral Garden");
```

  Dans `collections/plan.rs`, `request_names_a_dive_without_a_site` : une session dont une plongée n'a pas de site (numéro 14) donne `collection == Some("14 - <Site inconnu>")` et `location` aux champs pays, ville et lieu vides ; le même avec un site GPS seul (numéro 15) garde le GPS. Dans `collections.rs` ou là où `planned` est testé, `another_site_keeps_the_dive_collection_name` : avec `other`, la collection reste « 14 - <Site inconnu> ». Dans `tag/rules.rs`, `collection_place(true, Some(&d), "Site inconnu", settings)` d'une plongée sans site donne `name: "14 - <Site inconnu>"`.

- [ ] **Step 2:** `cargo test -p divelens-core collection_names` → échec de compilation (argument manquant).
- [ ] **Step 3:** implémenter les signatures ci-dessus ; les chevrons sont ajoutés dans `collection_name` seulement.
- [ ] **Step 4: plug-in** — dans `plugin_collections.rs`, `a_name_with_angle_brackets` : un groupe `"14 - <Site inconnu>"` crée la collection de ce nom exact ; la collection déjà présente, `created == false` et pas de doublon. Aucun changement Lua attendu.
- [ ] **Step 5:** `cargo fmt --all --check`, les deux lint, `cargo test -p divelens-core`, `cargo test -p divelens` → tout passe.
- [ ] **Step 6:** commit `feat(core): name the collection of a dive without a site`.

### Task 2: les écrans

**Files:**
- Modify: `app/src/journey/texts.ts` (`diveLabel`), `app/src/journey/review.ts` (`collectionName`, `siteRadios`), `app/src/journey/DivePreview.tsx`, `app/src/journey/ReviewStep.tsx`, `app/src/api.ts` (`applyCollections`), `app/src/types.ts` (`TagChoice`)
- Test: `texts.test.ts`, `review.test.ts`, et les tests qui attendent « — » ou « 14 »

**Interfaces:**
- Consumes: `noSite` de la Task 1.
- Produces: `siteName(site: Site): string` dans `texts.ts` (nom, sinon `t("detail.unknownSite")`), utilisé par `diveLabel`, `collectionName` (entre chevrons), `DivePreview`, `DiveList`, `DiveDetail`.

- [ ] **Step 1: tests qui échouent**

```ts
// texts.test.ts — pour chaque langue : en "Unknown site", fr "Site inconnu", de "Unbekannter Tauchplatz"
expect(diveLabel(dive("d", 14, null))).toBe(`14 ${unknown}`);
expect(diveLabel(dive("d", null, null))).toBe(unknown);
// review.test.ts — idem dans les trois langues
expect(collectionName(d3)).toBe(`14 - <${unknown}>`);
expect(collectionName(d4)).toBe(`15 - <${unknown}>`);           // GPS sans nom
expect(collectionName({ ...d3, number: null })).toBe(`2026-01-02 08:00 - <${unknown}>`);
expect(siteRadios(selectionOf(d4), log.dives).diveSite.label).toBe(t("journey.site.diveSite", { name: unknown }));
```

  Ajouter dans le test d'avertissement d'une plongée sans photo (`rules/summary.test.ts` ou `summary.test.ts`) : plongée sans numéro ni site → le texte contient « Site inconnu ».
- [ ] **Step 2:** `npx vitest run src/journey/review.test.ts src/journey/texts.test.ts` → échecs attendus.
- [ ] **Step 3:** implémenter ; `ReviewStep` envoie `noSite: t("detail.unknownSite")` dans les deux chemins, lu au moment du clic. Le texte « cette plongée n'a pas de site » reste pour un site sans identifiant.
- [ ] **Step 4:** `npm test`, `npm run build` → tout passe.
- [ ] **Step 5:** commit `feat(app): show dives without a site as such everywhere`.

### Task 3: guide et vérifications Lightroom

**Files:** `docs/user/fr.md`, `en.md`, `de.md` (section 5), `docs/contributing/lightroom-checks.md`

- [ ] **Step 1:** remplacer « Une plongée sans site est nommée par son seul numéro » (et EN, DE) par les phrases de la conception, lot 1 ; garder la suite (plongée sans numéro).
- [ ] **Step 2:** dans `lightroom-checks.md`, ajouter au contrôle des collections une plongée fictive sans site : collection « … - <Unknown site> » créée, puis « Annuler » en une fois la retire.
- [ ] **Step 3:** commit `docs: describe the collection of a dive without a site`.
- [ ] **Step 4:** avant la pull request : essai du propriétaire dans Lightroom ; remplir « Visible choices » avec les choix du lot 1.
