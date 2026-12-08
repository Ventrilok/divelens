# Versions bêta — conception

Date : 2026-12-08. Décisions du propriétaire du produit prises ce jour, en complément de la spécification (`docs/spec-v1.md` : F13, section 9, « Tranché »), réécrite en premier. La spécification fait foi pour les règles et les textes ; ce document dit comment les construire. Ce qui est noté « choix du constructeur » n'a pas été décidé par le propriétaire.

## Intention

Le propriétaire veut faire essayer une version avant sa sortie par les plongeurs qui le souhaitent, sans que les autres la reçoivent, et que ces testeurs puissent revenir à la version stable de façon fiable.

Réussite :

- un plongeur coche « Recevoir les versions bêta », reçoit la bêta par le bandeau habituel et l'installe comme une mise à jour ;
- il reçoit la bêta suivante, puis la version finale, sans retourner sur GitHub ;
- depuis une bêta, « Revenir à la 2.2.0 » remet la version stable en un clic, avec les réglages et les décalages d'horloge mémorisés qu'elle connaît ;
- un plongeur qui n'a pas coché la case ne voit jamais de bêta.

## Décidé par le propriétaire (2026-12-08)

- Des versions bêta existent, à la demande du plongeur. Remplace « versions stables seulement » du 2026-11-15.
- La case est visible par tous, dans Réglages › Mises à jour.
- Approche A : l'application lit la liste des versions publiées sur GitHub (ci-dessous).
- Un retour fiable à la version stable est exigé.
- Une correction urgente de la version stable peut sortir pendant une bêta, par une branche de correction partie de la dernière version stable publiée (partie 2 ci-dessous).

Les textes, l'emplacement exact, le comportement de la case au retour et les règles de publication sont **[Proposé]** dans la spécification : choix du constructeur, à confirmer par le propriétaire.

## Non-objectifs et interdits

- Pas de testeurs réservés, pas de code d'activation.
- Pas de fichier ni d'adresse « dernière bêta » à tenir à jour, pas de nouvelle étape dans la publication.
- Pas de copie des réglages avant une bêta : la règle de format suffit (plus bas).
- Le retour ne défait rien dans le catalogue Lightroom. Pas de retour d'une version stable vers une stable plus ancienne, pas de choix de la version de retour : toujours la dernière stable publiée.
- Pas de branche bêta permanente : nouveautés, bêtas et versions finales partent de `main`, comme aujourd'hui. Une branche de correction n'existe que le temps d'une urgence.
- Rien ne change dans la partie Lightroom : `PROTOCOL`, `schemaVersion`, champs et collections inchangés.

## Approches

1. **A — Lire la liste des versions publiées sur GitHub (retenue par le propriétaire).** L'interface publique de GitHub donne les versions publiées (jamais les brouillons) ; l'application prend la plus récente, bêta comprise, puis lit son `latest.json`. Rien de plus à publier : publier le brouillon d'une bêta la propose. Contrainte : 60 lectures par heure et par connexion sans compte, très au-delà d'une vérification par jour.
2. **B — Une adresse fixe « dernière bêta »**, mise à jour par un automatisme à la publication (un brouillon ne doit jamais être proposé). Écartée : une pièce de plus, et une fausse « version » sur la page GitHub.
3. **C — Héberger la liste des bêtas sur querton.com.** Écartée d'emblée : la spécification place les mises à jour sur GitHub Releases, et ce serait une étape manuelle à chaque bêta.

Corriger la version stable pendant une bêta (`main` contient déjà la bêta et les nouveautés depuis la dernière version publiée) :

1. **Branche de correction à la demande (retenue par le propriétaire).** Partie de l'étiquette de la dernière version stable, seulement en cas d'urgence ; la publication accepte de partir de cette branche. Coût : adapter la publication une fois. Le cas s'est déjà présenté (2.1.1, heure MacDive).
2. **Rien de plus** : la correction attend la bêta suivante ou la version finale. Écartée : les utilisateurs stables attendraient la correction, ou recevraient des nouveautés pas testées.
3. **Branche bêta permanente**, `main` toujours égale à la dernière version publiée. Écartée : chaque nouveauté vise une autre branche, chaque bêta se publie d'ailleurs, chaque correction est fusionnée deux fois avec un conflit de numéro de version.

## Ce qui existe déjà

- `npm run release -- 2.3.0-beta.1` et `-- prerelease` fabriquent une bêta ; le brouillon est marqué préversion ; chaque version publiée porte son propre `latest.json`, signé, à `releases/download/v<version>/latest.json`. Le lien « dernière version » (`releases/latest`) ignore les préversions. **Aucun changement de la publication.**
- L'application refuse aujourd'hui toute bêta (`is_offered`), même à une bêta, mais propose la version stable à ses bêtas.
- L'installation accepte déjà une version plus ancienne : rien ne compare à la version installée. La signature porte la version annoncée (`requireSignedVersion`, vérifiée au téléchargement, deux systèmes). Mac : le paquet est en plus vérifié contre la version annoncée (`check_package`, Info.lua), puis échange de dossiers. Windows : l'installateur Inno Setup est lancé sans fenêtre, sans regarder dedans ; il n'a pas de garde de version (`ignoreversion`). Installateur Mac : `BundleIsVersionChecked` à faux, donc pas de refus d'une version plus ancienne. À confirmer par un essai réel (section 9 de la spécification).
- Réglages : chaque champ se lit à part (`lenient`), un champ inconnu est ignoré ; mais un fichier entier illisible donne les réglages par défaut (`read_json`), et la version stable le réécrit à la première modification. D'où la règle de format.
- À son premier enregistrement, la version stable réécrit les fichiers (réglages, décalages, `update.json`) avec ses seuls champs : un réglage apporté par la bêta est perdu. Exemple réel : le choix du plongeur (#83, après la 2.2.0) disparaît au retour vers la 2.2.0 et sera redemandé à la version suivante. Accepté (choix du constructeur, le plus simple) ; le texte du retour et le guide le disent. Garder les champs inconnus dans une version stable ne protégerait que les retours vers des versions stables futures.

## Partie 1 — Case bêta et retour

### Réglage

- Nouveau champ des réglages, à côté de « Vérifier automatiquement », décoché par défaut, lu à part comme les autres. `CURRENT_VERSION` reste 4 : une version plus ancienne ignore le champ. Exporté et importé avec le reste (F11), comme `check_updates`.
- Cocher la case lance une vérification **sans attendre le délai d'un jour** (la vérification automatique d'aujourd'hui serait presque toujours sautée, une ayant eu lieu au lancement), même si « Vérifier automatiquement » est décoché ; un échec n'affiche rien, comme une vérification automatique ; rien sur une version de développement. La décocher n'installe rien et efface une bêta proposée mais non installée. Choix du constructeur, cohérent avec la spécification.

### Trouver la version à proposer

- Case décochée et version installée stable : chemin d'aujourd'hui, inchangé.
- Sinon (case cochée, ou version installée bêta) : lire la liste des versions publiées (`GET https://api.github.com/repos/Ventrilok/divelens/releases`, sans compte, en-tête `User-Agent` générique « DiveLens », sans rien d'identifiant). Ne garder que les versions publiées dont l'étiquette est `v<numéro semver>`. En tirer, par une fonction pure testée :
  - **proposée** : la plus récente plus récente que la version installée, parmi toutes (case cochée) ou parmi les stables (case décochée) ;
  - **retour** : si la version installée est une bêta, la plus récente stable, quand elle est plus ancienne que la version installée.
- La version retenue est lue à son `latest.json` (`releases/download/v<version>/latest.json`) par le module de mise à jour, comme aujourd'hui : même signature, même vérification de la version annoncée. Seule la règle de comparaison change pour accepter la version retenue (bêta, ou plus ancienne pour le retour).
- Échec de la liste (hors ligne, limite de GitHub atteinte) : traité comme un échec réseau d'aujourd'hui (rien en automatique, message « GitHub n'a pas pu être joint » pour « Vérifier maintenant »).
- Essais locaux : une variable d'environnement remplace l'adresse de la liste, comme `DIVELENS_UPDATE_URL` remplace celle de `latest.json` aujourd'hui. Nom et forme : choix du constructeur.

### Retour à la version stable

- L'état des mises à jour donné à l'écran gagne la version de retour, quand il y en a une. Elle est **gardée entre deux lancements** (dans `update.json`, à côté de la dernière vérification) : juste après l'installation d'une bêta, l'application redémarre sans vérifier (la dernière vérification date de quelques minutes), et la ligne de retour doit pourtant être là. Elle est oubliée quand la version installée n'est plus une bêta. Le clic relit le `latest.json` de cette version, puis installe : pas de contact réseau en plus au lancement.
- Le bouton [Revenir à la 2.2.0] décoche la case, puis installe cette version par le chemin d'installation existant (refus pendant une écriture dans Lightroom, progression, redémarrage sur Réglages, bandeau « Redémarrez Lightroom »). Une commande à part ou un paramètre de la commande d'installation : choix du constructeur.
- Copie qui ne peut pas se mettre à jour : « Télécharger depuis GitHub », comme pour une mise à jour.

### Écran

Réglages › Mises à jour, maquette proposée (textes de la spécification) :

```
Mises à jour
  [x] Vérifier automatiquement
      Au lancement, au plus une fois par jour. Rien ne s'installe sans votre accord.
  [x] Recevoir les versions bêta
      Versions d'essai, avant leur sortie : elles peuvent contenir des erreurs.
      Ce qu'une bêta écrit sur vos photos y reste si vous revenez à la version stable.
  Dive Lens 2.3.0-beta.2 · vérifié aujourd'hui à 9:12          [Vérifier maintenant]
  Revenir à la version stable                                [Revenir à la 2.2.0]
      Installe Dive Lens 2.2.0 à la place de cette bêta. Vos réglages sont gardés.
```

Bandeau et ligne « Version … disponible » : inchangés, la version s'affiche avec son étiquette.

### Textes et documentation

- Textes de l'application en anglais, français et allemand (spécification, F13).
- Guide (`docs/user/`, trois langues), section Mises à jour : la case, le retour, et le recours si une bêta ne démarre plus (installer la version stable par-dessus avec l'installateur de GitHub). Paragraphe sur ce que Dive Lens envoie : avec la case, GitHub reçoit aussi la demande de la liste des versions.
- `docs/contributing/lightroom-checks.md` : un essai à la main « bêta puis retour » (installer une bêta par la mise à jour, revenir, Lightroom redémarré, réglages et décalages intacts), et les deux vérifications de la section 9 de la spécification, aux moments qu'elle dit.
- `CLAUDE.md`, section Versions : une ligne pour la règle de format (une bêta ne change jamais les fichiers de réglages et de décalages d'une façon que la version stable précédente ne sait pas lire) et pour la vérification Lightroom avant une bêta qui touche aux champs. Choix du constructeur, à confirmer par le propriétaire (le fichier est le sien).

### Tests

- Fonction de choix : liste vide, brouillon absent, étiquettes invalides ignorées, bêta plus récente qu'une stable et l'inverse, `2.3.0-beta.10` après `2.3.0-beta.9`, retour seulement depuis une bêta et seulement vers plus ancien, case décochée sur une bêta.
- Réglages : un fichier sans le champ se lit case décochée ; un fichier écrit avec le champ se lit par la version 4 actuelle.
- Écran : les états de la section (case, ligne de retour présente ou non, copie non modifiable).

## Partie 2 — Branche de correction

Pour le propriétaire : en cas d'urgence, il crée la branche de correction, y fait fusionner la correction, lance `npm run release -- patch` sur elle et publie le brouillon, comme pour `main`. Rien ne change pour les plongeurs.

- Branche `release/<majeur>.<mineur>` (ex. `release/2.2`), créée depuis l'étiquette de la dernière version stable publiée (`v2.2.0`). Nom : choix du constructeur. Elle reçoit la même protection que `main` (vérifications obligatoires), sans quoi la fusion automatique de la pull request de version n'attendrait pas les vérifications. Les vérifications tournent déjà sur toute pull request, quelle que soit sa branche de destination.
- Commande de publication : acceptée sur `main` ou sur une branche `release/*`. Sur une branche `release/*`, seulement `patch`, seulement si la version de la branche est la dernière version stable publiée (sinon la version corrective ne serait pas la plus récente) ; la pull request de version vise la branche elle-même. Le reste est inchangé.
- Fabrication sur GitHub : déclenchée aussi par un changement de version sur `release/**`, traité comme sur `main` (brouillon visant le commit de la branche, refus d'une version déjà publiée). La version corrective devient « Latest » à sa publication, ce qui est juste : c'est la plus récente stable.
- Report dans `main` : une pull request ordinaire reprend la même correction.
- Documentation : en-têtes de la commande et de la fabrication, et `CLAUDE.md` (sections Versions et Git & GitHub : branches `release/*`, la procédure). Le fichier est celui du propriétaire : à confirmer.
- Essai : la pull request qui change la fabrication en fait une fabrication d'essai, sans rien publier ; la commande se relit et se teste à blanc. La première vraie utilisation reste la première urgence.

## Ordre

Deux pull requests indépendantes : partie 1 (case bêta et retour, avec la spécification, la conception, le plan, le code, les textes et le guide), puis partie 2 (branche de correction). Ordre proposé : partie 1 d'abord. La case n'existe que dans les versions qui la contiennent : la première bêta arrive après la version stable qui l'apporte, ou s'installe à la main depuis GitHub. Avant la première bêta, l'essai des installateurs vers une version plus ancienne (section 9).

## Laissé au constructeur

Nombre de versions lues dans la liste, forme exacte de l'état donné à l'écran, découpage des commandes, nom de la variable d'essai, structure des composants de l'écran.
