# BlueDive dans Dive Lens — conception

Date : 2026-11-30, validée par le propriétaire le même jour. Décisions du propriétaire du produit prises ce jour, en complément de celles de la spécification (`docs/spec-v1.md` : section 4, F1, F2, F4, F5, F11, section 8 « BlueDive »), réécrite en premier. La spécification fait foi pour les règles et les textes ; ce document dit comment les construire et dans quel ordre. Ce qui est noté « choix du constructeur » n'a pas été décidé par le propriétaire.

## Intention

Un plongeur qui tient son carnet dans BlueDive (Mac) relie ses photos Lightroom à ses plongées comme avec MacDive ou Subsurface : mêmes écrans, mêmes valeurs que celles de son application, sans export ni manipulation. L'auteur de BlueDive a accepté une lecture seule de sa base, limitée aux plongées.

Réussite : le carnet BlueDive du propriétaire s'ouvre avec l'application signée, ses plongées portent l'heure de l'ordinateur de plongée, et les photos tombent dans les bonnes plongées.

## Non-objectifs et interdits

- Rien n'est écrit dans BlueDive, ni à côté de sa base. Aucune autre table que les plongées n'est lue.
- Pas de signets, pas de photos rattachées dans BlueDive, pas de Windows, pas d'import de fichier BlueDive.
- Pas de règle de confiance sur l'heure brute au-delà de la spécification (décodage complet, modèle exact), pas de correction des marques en deux mots (Heinrichs Weikamp, Deep Six) : écartés par le propriétaire le 2026-11-30, personne ne les a rencontrés.
- Pas de seuil d'écart d'heure, pas de détection des corrections d'heure : écartés par le propriétaire, rien ne les justifie.
- Pas de « Tous les plongeurs », pas de choix du plongeur pour Subsurface.
- Aucune collection existante renommée, déplacée ou supprimée. Noms « numéro - site », ensemble « Dive Lens », identifiants des champs : inchangés. `PROTOCOL` et `schemaVersion` : inchangés.
- Bouton « Ouvrir Réglages Système » sur l'écran de base refusée : décidé par le propriétaire le 2026-12-01 (ouvre la page Fichiers et dossiers). Pas de mesure pour le cas « réglages BlueDive non autorisés » au-delà du repli m et °C.
- Aucune donnée réelle dans le dépôt : données fictives seulement. La base du propriétaire se lit en local, sur une copie, avec `verify_log`.

## Approches

1. **Lecteur direct de la base (retenu).** Même forme que le lecteur MacDive, avec le décodeur d'ordinateurs existant pour l'heure de début. Coût : une autorisation macOS à donner une fois.
2. **Lire un export de BlueDive (UDDF ou XML).** Aucune autorisation macOS, mais un export à refaire après chaque plongée, et l'UDDF n'a ni les données brutes ni la source. Écarté : la spécification prévoit la lecture directe.
3. **Trier les plongeurs dans chaque lecteur** plutôt qu'à un seul endroit : même règle écrite deux fois. Écarté.

Découpage en trois pull requests, dans cet ordre (décidé) : chacune est utile seule, et 1 et 2 servent aussi MacDive. La mise à jour de la spécification et de `CLAUDE.md` part avec le lot 1.

## Contraintes constatées

- Étape 0, application signée 2.2.0, macOS 27.2.1 : base (`~/Library/Group Containers/group.app.bluedive.universal/Library/Application Support/default.store`) et réglages (`~/Library/Containers/app.bluedive.universal/Data/Library/Preferences/app.bluedive.universal.plist`) refusés au départ : lire échoue avec « Operation not permitted », alors que l'existence du fichier se voit. Après autorisation dans Réglages Système, lus, et encore lus après fermeture. Deux autorisations distinctes. Une app lancée en dehors d'un paquet (`cargo run`, tests) n'a pas d'identité pour l'obtenir : le contrôle réel se fait avec l'application signée.
- BlueDive (code lu, commit 35d517a) : SwiftData, donc SQLite en mode WAL, table `ZDIVE`. Dates en secondes depuis le 2001-01-01 UTC. `ZID` : identifiant, 16 octets. Grandes données (`ZPROFILEDATA`, `ZRAWDIVECOMPUTERDATA`) précédées d'un octet : `01` = en place ; `02` = nom d'un fichier de `.default_SUPPORT/_EXTERNAL_DATA/` (aucun exemple dans la base du propriétaire au 2026-11-30 ; le format du nom est à vérifier sur une base d'essai écrite par Core Data).
- Courbe : tableau JSON ; `time` en minutes, `depth` dans l'unité de la plongée, `temperature` facultative. Vide (`[]`) = pas de courbe.
- libdivecomputer donne l'heure de début (`dc_parser_get_datetime`), pas encore liée par `libdivecomputer-sys`. Le sous-module ne bouge pas.

## Lot 1 — Plongée sans site (toutes les applications)

Pour le plongeur : collection « 707 - <Site inconnu> » ; « 707 Site inconnu » partout ailleurs où une plongée est nommée, y compris « Site de la plongée : … » quand le site a une position mais pas de nom ; aperçu par plongée « Site inconnu ».

- Une plongée est « sans site » quand son site n'a pas de nom.
- Le nom vient du texte existant de la fiche (« Site inconnu », « Unknown site », « Unbekannter Tauchplatz »). Le côté Rust ne connaît pas la langue résolue (« système » l'est par la fenêtre) : l'interface l'envoie avec « Appliquer » (choix du constructeur : le texte lui-même, dans la demande d'écriture des deux chemins). L'aperçu du nom à l'étape 4, calculé par l'interface, et le nom écrit doivent être identiques dans les trois langues : testé.
- Les champs de lieu des photos ne reçoivent jamais ce texte.
- Le texte d'erreur « cette plongée n'a pas de site » (étape 4, chemin « sélection ») reste.
- Guide : la phrase sur la plongée sans site (section 5), dans les trois langues :
  - FR « Une plongée sans site est nommée « numéro - <Site inconnu> », dans la langue de Dive Lens. Une collection déjà créée sous un autre nom reste telle quelle : une nouvelle est créée à côté. »
  - EN “A dive without a site is named "<dive number> - <Unknown site>", in Dive Lens's language. A collection already created under another name stays as it is: a new one is created beside it.”
  - DE „Ein Tauchgang ohne Tauchplatz wird „<Tauchgangsnummer> - <Unbekannter Tauchplatz>“ genannt, in der Sprache von Dive Lens. Eine unter anderem Namen bereits angelegte Sammlung bleibt unverändert: Daneben wird eine neue angelegt.“
- Kit commun : aucun changement.

## Lot 2 — Choix du plongeur (MacDive d'abord)

Pour le plongeur : voir F1 (barre d'état) et F2 (ligne de Réglages, écran « Quel plongeur ? »), avec les textes des trois langues.

- Format commun : une plongée peut porter le nom de son plongeur ; un lecteur déclare s'il en donne (nouvelle capacité). Le nom est ramené (espaces de bord ôtés) ; vide = pas de plongeur.
- MacDive : `ZDIVE.ZRELATIONSHIPDIVER` → `ZDIVER.ZFIRSTNAME`, `ZLASTNAME`. « Prénom Nom », un seul des deux s'il manque l'autre.
- Réglages : un plongeur par application, à côté des emplacements, dans la même partie du fichier (choix du constructeur : le format `CURRENT_VERSION` reste 4, une version plus ancienne ignore le champ). Exporté et importé comme le reste.
- Plongeur en service : le choix mémorisé s'il a des plongées ; sinon le seul plongeur du carnet ; sinon aucun, et l'écran « Quel plongeur ? » s'affiche. Un choix qui ne se trouve plus dans le carnet n'est pas effacé.
- Tri à un seul endroit, après la lecture du carnet : plongées du plongeur en service et plongées sans plongeur. Tant qu'il faut choisir : aucune plongée n'est donnée à l'écran. Un carnet sans aucun plongeur : toutes les plongées. Liste des plongeurs : par nom, avec leur nombre de plongées. Le nombre total de plongées est donné à part, pour l'état de la base tant que rien n'est choisi.
- Le plongeur **choisi dans les réglages** (pas le plongeur en service, connu seulement après lecture du carnet) fait partie de l'identité du carnet que chaque action vérifie : même refus, même remise à zéro, même blocage pendant une écriture que pour l'application et l'emplacement. Changer le plongeur d'une autre application que celle en service ne relit rien.
- Décalages d'horloge : inchangés, par application.
- Guide : section Réglages (plongeur), barre d'état, contenu de l'export, dans les trois langues.
- Kit commun : le carnet de référence a deux plongeurs fictifs et une plongée sans plongeur (celle sans numéro). MacDive et le lecteur d'exemple le portent ; Subsurface déclare ne pas en donner, et ses plongées n'en ont pas.

## Lot 3 — Lecteur BlueDive

Règles : section 8 « BlueDive » de la spécification.

**Lecture**
- Description : id `blueDive`, nom « BlueDive », Mac seulement, dernière de la liste, fichier des décalages `clock-offsets-bluedive.json`, extension `store`.
- Identifiant de plongée : `ZID`. Identifiant de site : construit du nom, du lieu et du pays (ou de la position seule, quand il n'y a rien d'autre) ; stable d'une lecture à l'autre.
- Textes de site inconnu et lieux inconnus : les listes de la spécification, comparées sans majuscules et sans espaces de bord.
- Unités par plongée : seules les deux colonnes citées comptent ; toute autre valeur = mètres, °C.
- Durée : secondes si présentes et si leurs minutes arrondies (30 s vers le haut) sont celles de BlueDive ; sinon les minutes.
- Heure : données brutes décodées avec le modèle trouvé d'après le nom de l'ordinateur ; les données Shearwater existent sous deux formes dans une même base, déjà décompressées (Bluetooth) ou compressées (venues de MacDive par le script de BlueDive) : elles sont décodées telles quelles d'abord, et décompressées seulement si cela échoue (le test actuel, « longueur multiple de 9 », confond les deux ; les deux formes ont été constatées dans une même base le 2026-11-30). Les deux formes sont testées avec des données fictives. Décoder toutes les plongées à chaque lecture est sans coût sensible (mesuré sur un grand carnet). Date illisible ou absente, modèle inconnu, modèle sans heure fiable (liste de la spécification, par famille et numéro de modèle de libdivecomputer) : l'instant de BlueDive dans le fuseau du Mac (règles d'heure d'été comprises).
- Heure affichée par BlueDive : donnée seulement quand elle diffère, à la minute, de l'heure utilisée. La fiche et l'étape Plongées ne nomment aucune application en dur : elles prennent le nom de l'application en service.
- Données rangées à part de la base (octet `02`) : écartées le 2026-12-01, jamais rencontrées (règle « Simplicity » de `CLAUDE.md`) ; une donnée qui ne commence pas par `01` compte comme absente.

**Accès refusé** : nouvelle sorte d'erreur des lecteurs, pour un fichier qui existe mais que le système interdit de lire. Elle se distingue de « ce n'est pas un carnet ». Les applications sans texte pour elle gardent leur message « impossible de lire ». La tentative de lecture des réglages de l'application de plongée a lieu même quand la base est refusée.

**Kit commun**
- Un run des tests communs déclare si l'application donne les sites sans plongée ; sinon Blue Lagoon n'est pas attendu. Le lecteur ne peut pas se l'accorder lui-même.
- Les réglages d'unités d'une application peuvent être du texte (`feet`), en plus des nombres.
- Une seule source de réglages : déjà le cas (un domaine, dans son dossier habituel ou dans celui de l'application) ; rien à ajouter.
- Carnet de référence BlueDive construit en SQL dans les tests. Les plongées avec courbe ont une heure brute ; au moins une a, côté BlueDive, une heure décalée, pour prouver que l'heure brute l'emporte. Les plongées sans données brutes sont écrites dans le fuseau de l'ordinateur, comme BlueDive le fait : le même résultat est attendu à UTC+14. Au moins une plongée en pieds et °F, une sans site par son texte, et un GPS de sortie seul.
- `docs/contributing/reference-log.md`, `CLAUDE.md` (liste des applications) et le README suivent.

**Guide** (trois langues) : application BlueDive, synchronisation, autorisations, heures (dépannage, cible de « En savoir plus »), avec les textes ci-dessous.
- FR « Une plongée importée sur l'iPhone n'apparaît dans Dive Lens qu'une fois BlueDive à jour sur le Mac. » EN “A dive imported on the iPhone only appears in Dive Lens once BlueDive is up to date on the Mac.” DE „Ein auf dem iPhone importierter Tauchgang erscheint in Dive Lens erst, wenn BlueDive auf dem Mac aktuell ist.“
- FR « Avec seulement la ligne de la base, les unités sont le mètre et le °C ; vous pouvez les forcer dans les Réglages. » EN “With only the database's line on, units are metres and °C; you can force them in Settings.” DE „Ist nur die Zeile der Datenbank aktiviert, gelten Meter und °C; in den Einstellungen können Sie andere Einheiten erzwingen.“
- FR « BlueDive garde l'heure d'une plongée selon le fuseau du Mac ou de l'iPhone. Quand les données de l'ordinateur de plongée donnent une heure, Dive Lens prend celle-là. Sinon, il prend celle que BlueDive affiche, qui change avec le fuseau du Mac. » EN “BlueDive keeps a dive's time according to the time zone of the Mac or iPhone. When the dive computer's data gives a time, Dive Lens uses it. Otherwise it uses the time BlueDive shows, which changes with the Mac's time zone.” DE „BlueDive speichert die Uhrzeit eines Tauchgangs nach der Zeitzone des Mac oder iPhone. Geben die Daten des Tauchcomputers eine Uhrzeit an, verwendet Dive Lens diese. Andernfalls verwendet Dive Lens die Uhrzeit, die BlueDive zeigt; sie ändert sich mit der Zeitzone des Mac.“

## Vérifications

- Chaque lot : contrôles de `CLAUDE.md` pour ce qui change ; tests automatiques de chaque règle visible.
- Lot 1, dans Lightroom, par le propriétaire : une collection « … - <Site inconnu> » créée, puis « Annuler » en une fois.
- Lot 3, en local : `verify_log --app BlueDive` sur la copie de la base du propriétaire, comparé à MacDive (heures, profondeurs, courbes). Avec l'application signée, par le propriétaire : accès refusé puis accordé ; lecture BlueDive ouvert et fermé, et aucun fichier créé ou changé à côté de la base (hors `-shm` quand BlueDive est ouvert).

## Risques connus

- macOS 14 à 26 : fenêtre d'accord non constatée.
- BlueDive peut changer sa base : une table ou une colonne absente donne « ce n'est pas une base BlueDive » ou « impossible de lire », jamais de valeur fausse.
