# Lecteur BlueDive — plan d'implémentation (BlueDive, lot 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dive Lens lit le carnet BlueDive du Mac, avec l'heure de l'ordinateur de plongée quand elle est connue.

**Architecture:** Un lecteur SQLite de plus, décrit comme les autres ; le kit commun apprend quatre choses (unités en texte, accès refusé, application sans liste de sites, heure affichée par l'application). L'heure de début vient du décodeur existant, auquel on ajoute seulement l'heure.

**Tech Stack:** Rust 2024 (rusqlite, chrono avec `clock`, serde_json), libdivecomputer (sous-module épinglé, inchangé), TypeScript / React, Vitest.

**Spec:** `docs/spec-v1.md` (F1, F2, F4, F5 étape 2, section 8 « BlueDive »), `docs/superpowers/specs/2026-11-30-bluedive-design.md` (lot 3).

## Global Constraints

- Branche `feat/bluedive-reader`, depuis `main` une fois le lot 2 fusionné. Titre `feat(bluedive): read bluedive dive logs` (portée `bluedive` ajoutée à la liste de `CLAUDE.md`). Pas de push ni de pull request sans demande. Ne pas toucher à `output/`.
- Seule la table `ZDIVE` est lue. Rien n'est écrit, aucun fichier créé à côté de la base (`crate::sqlite::open_read_only`).
- Identifiants définitifs : application `blueDive`, nom `BlueDive`, décalages `clock-offsets-bluedive.json`. Dernière de `ALL`, macOS seulement.
- Aucun écran ne nomme BlueDive en dur : textes avec `{app}`.
- Données fictives seulement. La base du propriétaire : lecture locale d'une copie avec `verify_log`, sortie jamais versée. `*.store` ajouté à `.gitignore`.
- Pas de règle au-delà de la spécification : ni seuil d'écart, ni décodage complet exigé, ni correction des marques en deux mots.
- Vérifications de `CLAUDE.md` avant chaque commit. `core` gagne la fonction `clock` de chrono et la dépendance `serde_json` (aujourd'hui de test seulement).

## Review Focus

1. Base ouverte par BlueDive, dernières plongées encore dans `-wal` : elles sont lues, et seul `-shm` peut changer (Tasks 4 et 8).
2. Base BlueDive d'une version plus ancienne, sans `ZDURATIONSECONDS` : erreur « impossible de lire », jamais de valeur fausse ni de plantage (Task 4).
3. Données brutes tronquées ou illisibles, ou date impossible : la plongée est listée avec l'heure de BlueDive, les autres plongées ne sont pas touchées (Tasks 3 et 4).
4. Plongée pendant l'heure répétée ou sautée du changement d'heure, sans données brutes : une heure, jamais de panique (Task 4).
5. Réglages BlueDive refusés par macOS, base lue : m et °C, aucun message ; puis accordés : unités à jour à la lecture suivante (Tasks 1 et 2).

---

### Task 1: réglages d'unités en texte

**Files:** Modify: `core/src/apps.rs`, `core/src/macdive/app.rs`, `core/src/subsurface/app.rs`, `app/src-tauri/src/settings/units.rs`

**Interfaces:**
- Produces: `pub enum Preference { Number(i64), Text(String) }` avec `number(&self) -> Option<i64>` (un texte numérique compte, comme Qt l'écrit) et `text(&self) -> Option<&str>` ; `PreferenceValue<'a> = dyn Fn(&str) -> Option<Preference> + 'a`.

- [ ] **Step 1: tests qui échouent** — `units.rs` : une application de test dont `depthUnit = "feet"` et `temperatureUnit = "fahrenheit"` dans `Library/Containers/<domaine>/Data/Library/Preferences/<domaine>.plist` donne pieds et °F ; fichier illisible (droits ôtés, Unix) → m et °C. Les tests MacDive et Subsurface existants passent sans changer leurs valeurs attendues.
- [ ] **Step 2 à 4:** échec, implémentation, `cargo test -p divelens-core` et `cargo test -p divelens units` passent.
- [ ] **Step 5:** commit `refactor(core): read unit preferences kept as text`.

### Task 2: accès refusé

**Files:** Modify: `core/src/error.rs`, `core/src/sqlite.rs`, `core/src/apps.rs` (`error_kinds` des tests), `app/src-tauri/src/dive_log.rs`, `app/src/types.ts`

**Interfaces:**
- Produces: `Error::AccessDenied(PathBuf)` (JSON `accessDenied`), rendue par `open_read_only` quand le fichier existe mais que l'ouvrir échoue avec `ErrorKind::PermissionDenied` (macOS : EPERM). Dans `SourceError.tsx`, elle se comporte comme `database` (« Réessayer » proposé).

- [ ] **Step 1: tests qui échouent** — `sqlite.rs` (Unix) : une base dont les droits de lecture sont ôtés donne `AccessDenied` (test sauté pour root), pas `NotADiveLog`. Front : `errorKind` d'une application sans texte `accessDenied` rend `database`.
- [ ] **Step 2 à 4:** échec, implémentation, passe. `load_dives` lit aussi `source_units` quand la base est refusée (résultat ignoré), pour que macOS ajoute les deux lignes en une fois.
- [ ] **Step 5:** commit `feat(core): tell a log the system refuses access to`. Signalé dans « Visible choices » : une base MacDive refusée par macOS dit maintenant « Impossible de lire la base MacDive », et non « Ce fichier n'est pas une base MacDive ».

### Task 3: l'heure de début des données brutes

**Files:** Modify: `libdivecomputer-sys/src/lib.rs`, `core/src/divecomputer.rs`

**Interfaces:**
- Produces: `dc_datetime_t`, `dc_parser_get_datetime`, `dc_descriptor_get_type`, `dc_descriptor_get_model` dans `libdivecomputer-sys` ; `Catalog::start_time(&self, model: Model, raw: &[u8]) -> Option<NaiveDateTime>`.

- [ ] **Step 1: tests qui échouent** — avec un téléchargement SP2 fictif dont les octets 2 à 7 valent jour, mois, année − 2000, seconde, minute, heure : `start_time == 2025-06-14T09:30:00`. `None` pour : mois 13, données vides ou de 3 octets, modèle sans heure fiable. `reliable_clock` :

| Modèle | Fiable |
|---|---|
| Shearwater Perdix 2, Mares Genius, Scubapro G2, Aladin A2, Suunto D5 | oui |
| Uwatec Smart Pro, Smart Com, Smart Tec, Smart Z (famille Smart, modèles 0x10, 0x14, 0x18, 0x1C) | non |
| Uwatec Aladin et Memomouse, Reefnet (trois familles), Cochran, Halcyon Symbios, Ratio / DiveSystem iDive | non |

  Shearwater : un relevé fictif non compressé (enregistrements de 32 octets, ouverture `10` à `14`, fermeture) dont la longueur est multiple de 288, et le même compressé par `pack`, donnent la même heure. Si le format minimal accepté par le décodeur ne peut pas être fabriqué, l'écrire dans le test et vérifier sur la copie locale (Task 8).
- [ ] **Step 2 à 4:** échec, implémentation, passe. Shearwater : les octets tels quels d'abord ; décompressés seulement si le décodeur refuse ou ne donne pas de date. `profile` n'est pas modifié (les données MacDive sont toutes compressées).
- [ ] **Step 5:** commit `feat(core): read the start time of a raw download`.

### Task 4: le lecteur et sa copie du carnet de référence

**Files:**
- Create: `core/src/bluedive.rs`, `core/src/bluedive/sites.rs`, `core/src/bluedive/stored.rs`, `core/src/bluedive/tests.rs`
- Modify: `core/src/lib.rs`, `core/src/model.rs`, `core/src/conformance.rs`, `core/Cargo.toml`, `.gitignore`, tous les constructeurs de `Dive` et de `Run`

**Interfaces:**
- Consumes: `Catalog::start_time`, `Error::AccessDenied`, `Dive.diver`.
- Produces: `Dive.shown_start: Option<NaiveDateTime>` (JSON `shownStart`) ; `Run.unused_sites: bool` (vrai pour MacDive, Subsurface, l'exemple ; faux pour BlueDive : Blue Lagoon n'est alors pas attendu) ; `BlueDive::open(path) -> Result<Self>` ; `stored::read(blob, base: &Path) -> Option<Vec<u8>>` ; `shown_by_bluedive<Tz: TimeZone>(core_data_s: f64, zone: &Tz) -> NaiveDateTime` ; `sites::site(..) -> Site`.

Règles, colonnes de `ZDIVE` (spécification, section 8) :

| Donnée | Colonnes | Règle |
|---|---|---|
| identifiant | `ZID` | 16 octets, en hexadécimal |
| début sans heure brute | `ZTIMESTAMP` | secondes depuis 2001-01-01 UTC, dans le fuseau de l'ordinateur (`chrono::Local`) |
| durée | `ZDURATIONSECONDS`, `ZDURATION` | secondes si > 0 et `(s + 30) / 60 == ZDURATION`, sinon `ZDURATION * 60` |
| profondeur, unité | `ZMAXDEPTH`, `ZIMPORTDISTANCEUNIT` | 0 = aucune ; `feet` → mètres (0,3048) |
| températures, unité | `ZMINTEMPERATURE`, `ZMAXTEMPERATURE`, `ZIMPORTTEMPERATUREUNIT` | `°f`, `fahrenheit`, `°k`, `kelvin`, sans casse ; autre = °C |
| site | `ZSITENAME`, `ZLOCATION`, `ZSITECOUNTRY` | textes de site et lieu inconnus de la spécification, espaces de bord ôtés, sans casse |
| GPS | `ZSITELATITUDE/LONGITUDE`, sinon `ZEXITLATITUDE/LONGITUDE` | les deux ou rien ; 0/0 = rien |
| plongeur | `ZDIVERNAME` | espaces de bord ôtés, vide = aucun |
| courbe | `ZPROFILEDATA` | octet `01` puis JSON, `time` en minutes ; `02` puis nom de fichier ; `[]` = pas de courbe |
| heure brute | `ZRAWDIVECOMPUTERDATA`, `ZCOMPUTERNAME` | `Catalog::find` puis `start_time` |
| reste | `ZDIVENUMBER`, `ZRATING`, `ZNOTES` | note 1 à 5 sinon aucune ; `clean_notes` |

- [ ] **Step 1: tests qui échouent** — `reference_log` construit la base en SQL (WAL, fermée), runs de `conformance` avec `temperature, rating, gps, profile, diver: true`, `marks_invalid: false`, `unused_sites: false`. Plongées avec courbe : données brutes SP2 portant la date de référence, courbe en JSON. 101 : `ZTIMESTAMP` une heure plus tard (l'heure brute l'emporte). 102 : pieds et °F. Plongée sans numéro : site « SITE INCONNU », lieu « Inconnu ». 109 : GPS de sortie seul. 106 : courbe rangée à part (octet `02`). 100, 103, 104 : sans données brutes, `ZTIMESTAMP` calculé dans le fuseau local au moment d'écrire, donc aussi à UTC+14. Tests propres :
  - `shown_start_only_when_the_minute_differs` : 20 s d'écart → `None` ; une heure → l'heure de BlueDive.
  - `unknown_site_in_every_language` : les six textes et les six lieux, casse et espaces variés.
  - `seconds_that_disagree_with_minutes_are_ignored`.
  - `raw_data_that_does_not_decode_falls_back`.
  - `sites_come_from_dives` : une ligne par nom, lieu et pays ; GPS de la plongée la plus récente qui en a un ; ni plongée sans nom ni site sans plongée.
  - `external_data_missing` : pas de courbe, plongée listée.
  - `a_clock_change_is_no_panic` : `shown_by_bluedive` avec `chrono_tz::Europe::Zurich`, instants autour des deux changements d'heure de 2025 (2025-03-30 00:59:59 et 01:00:00 UTC → 01:59:59 et 03:00:00 ; 2025-10-26 00:30 et 01:30 UTC → 02:30 les deux).
  - `an_older_database` : colonne absente → `Error::Database`.
  - `reads_dives_still_in_the_wal` : base gardée ouverte en écriture par une autre connexion.
- [ ] **Step 2 à 4:** échec, implémentation, `cargo test -p divelens-core` passe. Le format du nom rangé à part (octet `02`) n'a pas d'exemple réel : vérifier sur une base d'essai écrite par Core Data si l'outil est disponible, sinon suivre la forme `02` + nom UUID + zéro final et le dire dans la pull request.
- [ ] **Step 5:** commit `feat(bluedive): read the bluedive database`.

### Task 5: la description

**Files:** Create: `core/src/bluedive/app.rs`. Modify: `core/src/apps.rs` (`ALL`, tests des identifiants et de l'application par défaut), `app/src-tauri/src/dive_log.rs` (test qui prend `blueDive` pour un identifiant inconnu : prendre `noSuchApp`)

- [ ] **Step 1: tests qui échouent** — `(APP.preferences.units)` : `meters`/`celsius`, `feet`/`fahrenheit`, `kelvin` → °C, absents → m et °C. Emplacement standard : `<home>/Library/Group Containers/group.app.bluedive.universal/Library/Application Support/default.store`. MacDive reste l'application par défaut sur macOS.
- [ ] **Step 2 à 4:** échec, implémentation, passe : domaine `app.bluedive.universal`, extension `store`, textes de la spécification en trois langues, dont `accessDenied`.
- [ ] **Step 5:** commit `feat(bluedive): offer bluedive in settings`.

### Task 6: l'heure différente à l'écran

**Files:** Modify: `app/src/types.ts`, `app/src/dives/DiveDetail.tsx`, `app/src/journey/choose.ts`, `DivesStep.tsx`, `app/src/i18n/en.ts`, `fr.ts`, `de.ts`, `App.css`. Create: `app/src/dives/shownTime.ts` (+ test)

**Interfaces:**
- Produces: `shownTimeLine(dive, app): string | null` ; `shownTimeNotice(dives, app): string | null` (pluriel `tn`) ; `guideUrl(lang): string` = `https://github.com/Ventrilok/divelens/blob/main/docs/user/<lang>.md#<ancre>`.

- [ ] **Step 1: tests qui échouent**, dans les trois langues : `shownStart` à 15:00 le même jour → « heure de l'ordinateur de plongée · BlueDive affiche 15:00 » ; autre jour → avec la date (`formatDay`) ; `null` → aucune ligne. Barre : 0, 1 et 2 plongées concernées, chemins « catalogue » (cochées) et « sélection » (choisie ; rien pour « Aucune plongée »). L'ancre du guide existe dans les trois fichiers de `docs/user/` (test qui les lit).
- [ ] **Step 2 à 4:** échec, implémentation (barre du bas, ton neutre, lien par `openUrl`), passe.
- [ ] **Step 5:** commit `feat(app): tell when the dive application shows another time`.

### Task 7: guide et documentation

**Files:** `docs/user/fr.md`, `en.md`, `de.md` (application BlueDive, synchronisation, autorisations, dépannage des heures, champ Source), `docs/contributing/reference-log.md` (copie BlueDive, nouveautés du kit), `CLAUDE.md` (applications, portée `bluedive`), `README.md` (carnets lus)
- [ ] **Step 1:** écrire, avec les phrases de la conception ; l'ancre de la Task 6 est le titre du paragraphe de dépannage.
- [ ] **Step 2:** `npm test` (ancre), commit `docs: describe bluedive`.

### Task 8: vérification sur la base du propriétaire et avec l'application signée

- [ ] **Step 1:** `cargo run --release -p divelens-core --example verify_log -- --app BlueDive <copie>` : aucune courbe en échec, aucun fichier changé ; comparer en local heures, profondeurs et durées avec MacDive. Ne rien verser.
- [ ] **Step 2:** avec l'application signée, par le propriétaire : refus, les deux lignes apparaissent ensemble, accord, réouverture ; BlueDive ouvert puis fermé ; aucun fichier créé à côté de la base.
- [ ] **Step 3:** rapporter le résultat, sans donnée personnelle, dans la pull request.
