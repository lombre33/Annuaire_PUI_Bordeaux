# Changelog

## 1.47.2 — « À traiter » : un champ de recherche, et « Masquer » pour les fiches sans établissement qui n'ont pas à figurer dans l'annuaire

Retour d'Antoine du 14 décembre 2026, sur la 1.47.1 : « un champ de recherche dans les à traiter ? » et « ne pas faire apparaître ceux dont on décoche la colonne qui définit si une carte est visible ou pas depuis la BDD, avec un bouton associé en plus de Rattacher, genre "Masquer" ».

- **Un champ de recherche** en haut de la fenêtre (`requests-ui.js`, `searchField()` de `dom.js`) : il filtre les trois listes (demandes, fiches à rattacher, fiches masquées) sur le **nom, l'adresse, la fonction et l'établissement**, casse et accents ignorés, chaque mot tapé devant se trouver quelque part (« voisin léo » trouve « Léo Voisin »). Les titres disent « 2 sur 5 », une ligne annonce le nombre de résultats (« Aucun résultat »), le sous-titre garde les totaux. La recherche porte sur **toutes** les fiches, pas seulement les 50 dessinées. Elle ouvre la section repliée quand elle y trouve quelqu'un, qui se referme ensuite comme avant. Le champ ne se redessine pas : il garde le focus pendant la frappe, et la recherche survit à une décision.
- **« Masquer »** à côté de « Rattacher », sur les fiches à rattacher (`requests.js` : `hideFiche()`) : **une seule écriture**, `Accepte_apparaitre: false` sur cette ligne de `BDD`, et rien d'autre (ni l'établissement, ni la suppression de la ligne). La fiche quitte « Fiches à rattacher » et la **pastille**, et passe dans la section repliée, rebaptisée « **Fiches masquées** sans établissement » ; le nombre de contacts ne bouge pas (une fiche sans établissement n'apparaissait de toute façon pas). Le widget relit la ligne avant d'écrire : rien n'est écrit si la fiche a été rattachée, masquée, supprimée ou est une demande en attente entre-temps. Pas de confirmation : rien n'est supprimé, et la case se recoche dans Grist (ou par la personne, avec son interrupteur « Apparaître dans l'annuaire »).
- **Choix à confirmer avec Antoine.** J'ai lu « ne pas faire apparaître ceux que l'on décoche » comme : une fiche masquée **sort de la liste principale et de la pastille**. Je l'ai gardée dans la section repliée en bas (au lieu de la faire disparaître de la fenêtre) : sans elle, une ligne ajoutée à la main dont la case est vide redeviendrait introuvable pour un administrateur, ce qui est le défaut corrigé en 1.47.1. Si elle préfère ne plus la voir du tout, c'est la suppression d'une section.
- **Tests.** `tests/requests.test.mjs` (`hideFiche` : une écriture, contacts inchangés, déjà traitée, refus de Grist), `tests/e2e-validation.test.mjs` (la recherche dans Chromium : casse, accents, plusieurs mots, adresse, établissement, section repliée, aucun résultat, focus, décision depuis une liste filtrée ; « Masquer » de bout en bout : écriture unique, pastille, contacts). La suite compte 1 559 tests.
- **Ce que cette version ne garantit pas.** Rien n'est essayé dans le Grist d'Antoine. Il faut que les règles d'accès laissent un administrateur écrire `Accepte_apparaitre` d'une autre personne (c'est déjà le cas pour la case de la fenêtre de fiche, 1.38.0).
- Fichiers : `constants.js` (`VERSION`), `requests.js`, `requests-ui.js`, `main.js`, `dialogs.css`.

## 1.47.1 — « À traiter » retrouve aussi les fiches sans établissement dont la personne n'a pas accepté d'apparaître

Retour d'Antoine du 14 décembre 2026, sur la 1.47.0 : sur la ligne de la personne d'un laboratoire, `En_attente_validation` et `Etablissement` sont **vides**. C'est donc une fiche **validée** (pas une demande) sans établissement, ajoutée à la main ou importée : exactement ce que la section « Fiches à rattacher » de la 1.47.0 doit montrer, **mais seulement quand la case `Accepte_apparaitre` est cochée**. Une ligne ajoutée à la main l'a souvent vide : l'administrateur ne l'aurait pas vue.

- **Une section repliée « Autres fiches sans établissement (N) »** (`requests-ui.js`, `grist-data.js` : `unlinkedWithoutConsent()`). Mêmes entrées, même sélecteur, même « Rattacher » qui n'écrit **que** `Etablissement` ; une note dit que la personne n'a pas (encore) accepté d'apparaître et que sa fiche restera masquée tant que la case n'est pas cochée. Le sous-titre de la fenêtre la compte (« … · 1 autre fiche sans établissement »), **pas la pastille** de « Mode admin » : un import peut en laisser des centaines. Au plus 50 sont dessinées, comme les autres.
- **Inchangé** : une demande en attente (case `En_attente_validation` cochée) reste une demande, même sans établissement (elle ne se valide qu'après un choix, 1.47.0) ; une fiche rattachée à une structure « autres » n'est listée nulle part.
- **Le nombre de contacts et l'établissement de chaque fiche.** Les tests vérifient qu'après le rattachement d'une fiche sans accord le nombre de contacts **ne bouge pas** (elle reste masquée), qu'**un contact de plus** apparaît quand la personne accepte, et que la seule écriture est `Etablissement` de cette ligne.
- **Tests.** `tests/people.test.mjs` (la liste et ses exclusions), `tests/requests.test.mjs` (la ligne ajoutée à la main, la demande sans établissement), `tests/e2e-validation.test.mjs` (la section repliée dans Chromium) ; `tests/fixtures.mjs` : `withoutUnlinked()` retire Eve et Fred de ces listes (plus de nom). La suite compte 1 555 tests.
- **Ce que cette version ne garantit pas.** Rien n'est essayé dans le Grist d'Antoine. La section peut être longue au premier lancement si un import a laissé beaucoup de lignes sans établissement.
- Fichiers : `constants.js` (`VERSION`), `grist-data.js`, `requests.js`, `requests-ui.js`, `main.js`, `dialogs.css`.

## 1.47.0 — Fenêtre « À traiter » : corriger l'établissement en validant, rattacher une fiche sans établissement, repérer un doublon ; un laboratoire reconnu sans établissement du PUI a un écran clair

Demande d'Antoine du 14 décembre 2026 : « une personne a pu se connecter et créer sa fiche mais n'apparaît pas car pas reliée à un établissement : elle travaille dans un labo UB, le domaine de son e-mail est celui du labo, pas de l'UB. Comment traiter le cas le plus proprement possible, en anticipant d'autres cas ? » Puis : « sa fiche est en doublon (une ligne sous un autre e-mail était peut-être déjà là) et sa fiche n'apparaît pas dans les fiches à valider côté admin. »

**Ce que le code disait de ce cas** (rejoué sur des données d'essai, pas sur le Grist d'Antoine) :
- Le **domaine n'est contrôlé que pour créer** une fiche, jamais pour se connecter : dès qu'une ligne **validée** de `BDD` porte l'adresse du compte, l'annuaire s'ouvre (`gate.js`). Une ligne ajoutée à la main ou importée suffit.
- « Créer ma fiche » **impose** l'établissement et pose `En_attente_validation`. Une fiche sans établissement et absente des demandes **n'a donc pas été créée par le widget** : c'est une ligne validée, mais invisible. Aucun écran ne la montrait à un administrateur, et un doublon sous une **autre adresse** n'était détecté nulle part (seulement deux lignes à la même adresse, en console).
- **Impasse trouvée** : si le domaine d'un laboratoire est écrit sur une ligne d'`Etablissements` qui n'est ni fondatrice ni partenaire (« autres »), la personne arrivait sur « Créer ma fiche » avec une liste d'établissements **vide**.
- `Etablissement2` n'est plus lue depuis la 1.8.0 : l'établissement d'une fiche est la référence `BDD.Etablissement`, c'est elle que les tests vérifient.

- **La fenêtre « À traiter »** (`requests-ui.js`, `index.html`, `account-ui.js`, `dialogs.css`) remplace « Demandes à valider » (même emplacement, mode admin). Deux sections : les **demandes à valider**, et les **fiches à rattacher**. La pastille de « Mode admin » compte les deux (« Mode admin, 3 éléments à traiter »).
- **Corriger l'établissement en validant** (`requests.js`, `approveRequest()`). Chaque demande a une liste déroulante à recherche (les mêmes établissements qu'un formulaire de profil : fondateurs et partenaires), qui part de l'établissement demandé. Changer le choix puis « Valider » écrit, dans **la même action** (tout ou rien), `En_attente_validation: false` et `Etablissement`. Sans changement, rien d'autre que la case n'est écrit (comme avant). Une demande dont l'établissement n'existe plus **ne peut pas être validée sans en choisir un** (sinon : une fiche que personne ne voit), et un établissement absent d'`Etablissements` au moment d'écrire est refusé, sans rien écrire.
- **Rattacher une fiche** (`requests.js`, `attachFiche()`, `grist-data.js`, `unlinkedFiches()`). Les fiches **validées**, nommées, dont la personne a **accepté d'apparaître** et dont la référence `Etablissement` est vide ou désigne une ligne qui n'existe pas : un sélecteur et « Rattacher », qui n'écrit **que** `Etablissement` (relecture juste avant : si un autre administrateur l'a déjà fait, ou si la ligne a disparu, la fenêtre le dit et rien n'est écrit). Une fiche rattachée à une structure « autres » ou à un établissement non validé n'en fait pas partie : c'est voulu, pas une erreur. Au plus 50 sont dessinées à la fois.
- **Doublons possibles** (`grist-data.js`, `nameKey()`, `twinsOf()`). Une autre ligne qui porte le même prénom et le même nom (ordre, casse, accents, tirets et apostrophes ignorés ; un prénom seul ou un nom seul ne compte pas) est signalée sous la demande ou la fiche, avec son adresse, son établissement et son état. **Rien n'est fusionné ni supprimé** : l'administrateur décide (refuser la demande, supprimer une ligne dans Grist, ou changer l'adresse de la bonne fiche en mode admin).
- **Un laboratoire reconnu sans établissement du PUI** (`gate.js`, écran `unlisted`). Quand le domaine de l'adresse n'est celui que de structures ni fondatrices ni partenaires, la personne lit « Votre structure n'est pas un établissement du PUI » et un administrateur à contacter, sans bouton « Créer ma fiche » qui ne mènerait nulle part. Le domaine d'un laboratoire se **déclare sur la ligne de son établissement** (`nom_de_domaine` : plusieurs domaines séparés par une espace ou une virgule, `GRIST_SETUP.md`) : la personne se voit alors proposer cet établissement. Essayé dans les tests (le sous-domaine d'un domaine déclaré passe, un nom qui ne fait que se terminer pareil non).
- **Ce que cette version ne fait pas** : plusieurs adresses pour une même personne (les règles d'accès comparent une seule adresse), fusion automatique de doublons, assouplissement du choix d'établissement pour un domaine de laboratoire ou d'organisme (CNRS, Inserm…) : un administrateur ajoute ou rattache la fiche.
- **Le nombre de contacts et l'établissement de chaque fiche.** Les tests vérifient qu'un rattachement ou une validation corrigée ajoute **un contact** (et aucun autre), que la colonne `Etablissement` de **chaque autre fiche** est identique avant et après, et que la seule écriture est celle décrite ci-dessus.
- **Tests.** `tests/requests.test.mjs` (correction à la validation, garde « aucun établissement », rattachement, doublons, 9 tests de plus), `tests/gate.test.mjs` (écran `unlisted`, domaines d'un laboratoire sur la ligne de son établissement), `tests/people.test.mjs` (`nameKey`, `twinsOf`, `unlinkedFiches`), `tests/e2e-validation.test.mjs` (la fenêtre dans Chromium) ; `tests/fixtures.mjs` : `withoutUnlinked()`. La suite compte 1 551 tests.
- **Ce que cette version ne garantit pas.** Rien n'est essayé dans le Grist d'Antoine ni avec une personne réelle. Le widget écrit `Etablissement` sur la ligne d'**une autre personne** : c'est déjà ce que fait le mode admin (1.15.0), les règles d'accès actuelles le permettent donc aux administrateurs, mais à vérifier une fois. Dans cet environnement, un test de la fenêtre « Documentation » (`docs-viewer`, « un lien d'un document ouvre l'autre ») échoue déjà sur la version précédente, indépendamment de cette version.
- Fichiers : `constants.js` (`VERSION`), `grist-data.js`, `requests.js`, `requests-ui.js`, `gate.js`, `profile.js` (`etablissementChoices()`), `main.js`, `account-ui.js`, `index.html`, `dialogs.css`.

## 1.46.1 — Le départ d'un·e collègue décoche « Accepte_apparaitre » : plus de colonne `Fiche_desactivee`, moins de règles d'accès

Retour d'Antoine du 19 novembre 2026, sur la 1.46.0 : « là tu as fait un gros chantier avec une option fiche désactivée, mais il y avait déjà un booléen pour apparaître, il suffit de le désactiver. Là on démultiplie les colonnes et les permissions pour rien », et : « si la personne ne travaille plus là elle ne pourra pas se réactiver, car elle ne pourra pas se connecter avec le bon e-mail ». C'est exact : le risque qui justifiait la colonne (la personne partie recochant elle-même sa case) n'existe pas, puisqu'elle n'a plus son adresse professionnelle. La fenêtre « Départ d'un·e collègue », la copie des valeurs sans doublon et l'action unique de la 1.46.0 restent ; seule la façon de « désactiver » change.

- **Le départ décoche `Accepte_apparaitre`, « Réactiver » la recoche** (`departure-save.js`). Une seule action Grist, toujours : les listes de la personne qui reprend (si le responsable en a demandé la copie), puis `{ Accepte_apparaitre: false }` sur la fiche qui part. **Aucune colonne de plus** : `Fiche_desactivee` n'existe plus nulle part dans le widget, le widget ne la crée plus, ne la lit plus, et une colonne que la 1.46.0 aurait pu créer dans un document est simplement ignorée (elle peut être supprimée). Rien n'est supprimé : la fiche reste dans `BDD` avec toutes ses valeurs.
- **Ce qui disparaît** : `DEACTIVATED_COLUMN` (`constants.js`), `createDeactivatedColumn()` (`schema.js`), `isDeactivatedRow()`, `deactivatedOf()` et `hasDeactivatedColumn` (`grist-data.js`), l'écran « Votre fiche est désactivée » (`gate.js`), `describeDeactivated()` (`presence.js`), la création automatique de la colonne et le message « la colonne n'existe pas » de la fenêtre. Une personne partie qui se connecterait encore est une personne qui n'a pas accepté d'apparaître : aucun écran à part.
- **Ce que la liste « Réactiver » montre désormais** : « Fiches qui n'apparaissent pas (N) ». La case ne dit pas pourquoi elle est décochée : la liste contient donc les personnes parties, mais aussi celles de l'établissement qui n'ont **jamais répondu ou ont refusé** d'apparaître (`people.withoutConsentOf()`, `grist-data.js`). Comme recocher la case revient à donner l'accord de la personne, « Réactiver » **le rappelle avant de confirmer** (« Cela coche « Apparaître dans l'annuaire » sur sa fiche : ne le faites que si la personne vous a donné son accord. »). La liste a une recherche à partir de huit fiches, comme celle des collègues. Une **demande de fiche en attente** n'est jamais ni masquée ni réactivée par le départ : un administrateur la valide.
- **Une erreur qui ne se voyait pas, corrigée.** Quand Grist refusait une réactivation, la fenêtre n'affichait pas le message (il s'accrochait à une ligne pas encore posée dans la liste) ; il se lit maintenant sous la personne, et `tests/e2e-departure.test.mjs` le vérifie.
- **Les règles d'accès** (`GRIST_SETUP.md`, étape 4, « Le départ d'un·e collègue ») sont réduites au strict nécessaire, établies avec le fil des permissions : laisser le responsable d'un établissement modifier `Accepte_apparaitre` et les listes des fiches de son établissement. Plus de bloc de colonne `Fiche_desactivee`, plus de condition à ajouter au bloc `Avatar` ni au groupe « Toutes ». **Essayées dans un Grist local, pas dans celui d'Antoine ni avec le widget.**
- **Le nombre de contacts et l'établissement de chaque fiche.** Les tests vérifient qu'après un départ il y a **un contact de moins**, que la colonne `Etablissement` de chaque fiche n'a pas bougé, et que le document n'a gagné aucune colonne ; `Etablissement2` n'est plus lue depuis la 1.8.0.
- **Tests.** La suite compte 1 530 tests (1 539 avant : les cas propres à la colonne et à l’écran « fiche désactivée » sont retirés), tous verts. `tests/departure.test.mjs`, `tests/departure-save.test.mjs` et `tests/e2e-departure.test.mjs` sont refaits pour la nouvelle façon de désactiver (dont : décocher la case est tout ce que le départ change dans l'annuaire ; aucune colonne n'est ajoutée ; une demande en attente n'est jamais réactivée) ; les cas de `tests/gate.test.mjs` et `tests/presence.test.mjs` propres à la 1.46.0 sont retirés avec l'écran qu'ils couvraient.
- Fichiers : `constants.js` (`VERSION`), `grist-data.js` (`withoutConsentOf()`), `departure.js`, `departure-save.js`, `departure-ui.js`, `etablissement-form.js`, `main.js`, `gate.js`, `presence.js`, `schema.js` (revenus à leur état d'avant la 1.46.0), la documentation (`GRIST_SETUP.md`, `TESTING.md` section 33, `docs/`, `grist_structure.txt`, `specs.md`) et les tests.

## 1.46.0 — Le départ d'un·e collègue : un responsable d'établissement désactive la fiche d'une personne qui part (elle reste dans Grist, plus visible dans le widget) et lui transfère ses valeurs

Demande d'Antoine du 19 novembre 2026 : « peut-on faire en sorte qu'une personne qui est gestionnaire d'un établissement puisse supprimer la fiche d'un·e collègue de cet établissement (cas d'usage : le départ d'une personne) ? Et possibilité, pour gagner du temps, d'avoir un moyen de "migrer les valeurs" vers une autre personne (pour transférer les compétences, GT, instances, actions…), à faire je pense dans la modale de gestion établissement ? », précisé : « et pour ne rien perdre ça désactive la fiche mais ça ne la supprime pas de la BDD (juste plus visible dans le widget) ».

- **Rien n'est supprimé : la fiche est désactivée** (`BDD.Fiche_desactivee`, `departure-save.js`). La **colonne utilisée est nouvelle** : `Fiche_desactivee`, une case à cocher de `BDD`, vide ou fausse pour toutes les fiches existantes (rien à migrer). **Pourquoi pas `Accepte_apparaitre`** : c'est le choix de la personne (l'interrupteur « Ma présence » de sa fiche), qu'un responsable ne doit ni écrire ni effacer ; et la personne partie pourrait la recocher elle-même, puisqu'elle écrit sa propre ligne : la décocher ne la retirerait pas de l'annuaire. Avec une colonne à part, que seuls un administrateur ou un responsable de l'établissement écrivent (règles d'accès), la fiche reste dans `BDD` avec toutes ses valeurs, et **réactivée, la personne retrouve exactement son choix d'apparaître**. Comme `En_attente_validation`, le widget l'ajoute au document quand un administrateur ouvre l'annuaire et qu'elle manque (`createDeactivatedColumn()`, `schema.js`) ; sans les droits sur la structure, la fenêtre du départ dit comment la créer à la main (`GRIST_SETUP.md`, étape 1).
- **La fenêtre « Départ d'un·e collègue »** (`departure-ui.js`, `index.html` : `#departDialog`), ouverte depuis « Mon établissement » (nouvelle section « Départ d'un·e collègue » de la fiche de l'établissement, avec le nombre de fiches désactivées). Trois écrans : **la liste** des personnes de l'établissement (celles que l'annuaire montre) avec « Départ… » — pas pour la personne connectée, marquée « vous » — et les **fiches désactivées** avec « Réactiver » puis « Confirmer la réactivation » ; **le choix** de la personne qui reprend (liste déroulante à recherche, « Ne rien transférer » par défaut) et des rubriques à transférer (instances, GT, compétences, communautés, actions, rôle : le rôle, personnel, n'est pas coché d'avance) ; **la confirmation**, comme la relecture d'une fiche : « Avant N valeurs → après M valeurs », ce qui s'ajoute, la responsabilité des actions qui passe aussi, ce que la personne a déjà. Aucune validation par un administrateur, aucun historique tenu par le widget.
- **⚠ Fusion sans doublon par défaut, pas remplacement** (décision à confirmer). Les valeurs de la personne qui part **s'ajoutent** à celles de la personne qui reprend, comparées par libellé (deux lignes de la table de référence qui se lisent pareil comptent pour une) ; la personne qui reprend **garde les siennes** et la fiche qui part **garde les siennes** (c'est une **copie** : rien ne se perd, et une réactivation rend la fiche telle qu'elle était). La responsabilité d'une action passe avec l'action, sauf si la personne l'a déjà. Les rôles « Membre d'une action » et « Responsable d'une action », que le widget déduit des actions, ne sont jamais recopiés. Remplacer les valeurs de la personne qui reprend serait un autre choix ; dites-le si vous le préférez.
- **Une seule action Grist, tout ou rien** (`applyDeparture()`) : la copie sur la fiche qui reprend, puis la désactivation de la fiche qui part. Le widget relit `BDD` avant d'écrire, refuse si l'une des deux fiches a changé depuis la relecture (« Relisez, puis confirmez à nouveau »), et relit après pour dire si Grist n'a pas gardé tout ce qui était demandé. Fermé par défaut : sans être responsable de l'établissement, rien n'est lu ni écrit ; les deux fiches doivent être de l'établissement, **validées** (jamais une demande en attente), et la personne connectée ne désactive pas sa propre fiche. Un refus de Grist (règle d'accès) est dit en français, sans rien changer.
- **Ce que voit la personne désactivée** (`gate.js`, `presence.js`). Son annuaire est fermé : l'écran « Votre fiche est désactivée » dit à qui s'adresser, et elle ne peut pas créer une nouvelle fiche. Un administrateur ou un responsable d'établissement garde l'annuaire ouvert ; la relecture d'une fiche désactivée dit « Cette fiche est désactivée : la personne a quitté l'établissement ».
- **Les règles d'accès** (`GRIST_SETUP.md`, étape 4, « Départ d'un·e collègue »), établies avec le fil des permissions et **essayées dans un Grist local (1.7.22), un compte par profil**, pas dans le Grist d'Antoine et pas avec le widget 1.46.0 : un bloc de colonne sur `Fiche_desactivee` (administrateur ou propriétaire ; responsable pour les fiches validées de son établissement ; personne d'autre, la personne elle-même comprise), un bloc sur les sept colonnes de listes que le responsable recopie, une modification du bloc `Avatar` (**sans elle, un membre lit encore la photo d'une fiche désactivée** : le fil des permissions l'a constaté) et quatre lignes du groupe « Toutes » de `BDD` (lecture, modification et création sans fiche désactivée, plus la lecture des fiches désactivées par le responsable). Comparer deux références (`rec.Etablissement == user.myUser.Responsable_de_l_Etablissement`) marche tel quel ; un lot d'écritures est accepté ou refusé en entier, ce qui garantit le « tout ou rien » côté Grist.
- **Après le changement : le nombre de contacts et les établissements.** Les tests vérifient qu'une fiche non désactivée est affichée comme avant (le jeu de test garde ses cinq contacts, dont quatre fondateurs, tant que `Fiche_desactivee` est vide ou absente), qu'un départ retire **un** contact et **aucun autre**, et que la colonne `Etablissement` de chaque fiche est **identique avant et après** (le widget n'écrit que la fiche qui part, `Fiche_desactivee`, et les listes de la personne qui reprend). Rappel : l'ancienne colonne `Etablissement2` n'est plus lue depuis la 1.8.0 ; l'établissement d'une fiche vient de la référence `Etablissement`.
- **Ce que cette version ne garantit pas.** (1) **Rien n'a été essayé dans le Grist d'Antoine** : ni la création de la colonne, ni les règles, ni le parcours avec ses données. (2) **Le widget ne ferme que ce qu'il dessine** : sans les règles d'accès, n'importe quel Éditeur peut cocher `Fiche_desactivee` depuis la console. (3) **Un responsable de plusieurs établissements n'a ces droits que pour le premier** (un attribut d'utilisateur ne donne qu'une ligne de `ACL`). (4) **Un responsable peut désactiver sa propre fiche depuis la console** (le widget ne le propose pas). (5) **La désactivation n'est pas une protection de confidentialité** : la fiche reste dans le document, lisible d'un administrateur et du propriétaire, et dans l'historique de Grist. (6) **Si la personne qui part est responsable de l'établissement**, la fenêtre le dit : il faut la retirer de la liste des responsables dans la fiche de l'établissement (le départ ne touche pas à `ACL`).
- **Tests.** La suite passe de 1 470 à 1 539 tests, tous verts. `tests/departure.test.mjs` (nouveau : les fiches désactivées dans l'annuaire, les collègues, `transferOf()`, la colonne créée ; 19 tests), `tests/departure-save.test.mjs` (nouveau : chaque refus, l'action unique, le conflit, le tout ou rien, la réactivation ; 25 tests), `tests/e2e-departure.test.mjs` (nouveau, dans Chromium : 14 tests), et des cas de plus dans `tests/gate.test.mjs` et `tests/presence.test.mjs` ; `tests/people.test.mjs`, `tests/validation.test.mjs` et `tests/e2e.test.mjs` sont mis à jour pour la nouvelle clé `deactivated` de l'état de visibilité ; `tests/e2e-etablissement.test.mjs` cible la section des responsables par son identifiant (la fenêtre a une section de plus).
- Fichiers : `constants.js` (`VERSION`, `DEACTIVATED_COLUMN`, `DEPARTURE_GROUPS`), `departure.js`, `departure-save.js`, `departure-ui.js` (nouveaux), `grist-data.js`, `gate.js`, `presence.js`, `profile.js` (`listEntriesOf()` exportée), `schema.js`, `etablissement-form.js`, `etablissement-ui.js`, `main.js`, `index.html`, `dialogs.css`, la documentation et les tests.

## 1.45.6 — La page sécurité décrit les six écritures de la 1.45 : demande de fiche en attente, validation ou refus par un administrateur

Demande d'Antoine du 19 novembre 2026, relayée par le coordinateur, dans la suite de la 1.45.5 : la ligne du tableau des risques de `docs/securite.md` qui compte les écritures du widget disait encore « cinq cas » et « la création de sa propre fiche ».

- **Ce qui change** (`docs/securite.md` seulement, aucun code).
  - Le tableau des risques (« Écriture involontaire ou détournée dans le document ») dit **six cas** : s'ajoutent la colonne `En_attente_validation` créée quand elle manque, la demande de fiche (une ligne « en attente » qu'un administrateur valide ; un administrateur crée la sienne sans validation) et la validation ou le refus d'une demande par un administrateur.
  - La réponse « Le widget écrit-il dans le document Grist ? » (cas 4) et l'inventaire des écritures (point 4, `createProfile()`) ne disent plus « Publier ma fiche » pour tout le monde ni « ni validation par un administrateur » : une personne ordinaire clique sur « Envoyer ma demande », sa ligne porte `En_attente_validation` vrai et le widget vérifie le domaine de son adresse.
  - « Dans le doute, il n'écrit pas » : une personne que le widget n'identifie pas ne voit plus « l'annuaire comme avant » (fermé par défaut depuis la 1.45.2 : un écran dit pourquoi).
  - Le bouton « Créer ma fiche » n'est proposé qu'à une adresse dont le domaine est celui d'un établissement (sauf à un administrateur) ; l'essai « Créer ma fiche » de la liste des points à vérifier parle d'une demande en attente.
- **Ce qui ne change pas.** Les titres et leurs ancres ; aucun code.
- **Ce que cette version ne garantit pas.** Les textes sont relus d'après le code (`profile-save.js`, `gate.js`) : rien n'a été essayé dans le Grist d'Antoine.
- Fichiers : `constants.js` (`VERSION`), `docs/securite.md`, `CHANGELOG.md`, `VERSION.md`.

## 1.45.5 — Le guide utilisateur décrit le parcours de la 1.45 : demande de fiche, validation par un administrateur, annuaire fermé

Demande d'Antoine du 19 novembre 2026, relayée par le coordinateur : les questions fréquentes du guide parlaient encore de « Publier ma fiche » ; les mettre à jour avec le parcours de la 1.45.

- **Ce qui change** (`docs/utilisateurs.md` seulement, aucun code). Les passages qui décrivaient l'annuaire d'avant la 1.45.0 sont corrigés :
  - la question « Je n'ai pas de fiche : puis-je en créer une ? » (quatre étapes : l'écran « Vous n’êtes pas encore dans l’annuaire », **Créer ma fiche**, **Envoyer ma demande**, la validation d'un administrateur, puis le rechargement de la page) ; un administrateur, lui, publie sa fiche tout de suite ;
  - une nouvelle question « Pourquoi l'annuaire ne m'affiche-t-il aucune carte ? » qui liste les écrans de l'annuaire fermé ;
  - « Mes coordonnées sont-elles visibles par tout le monde ? » (l'annuaire n'est plus visible de toute personne qui ouvre la page Grist) ;
  - « Pourquoi n'ai-je pas de bandeau « Ma présence » ? », « Pourquoi n'ai-je pas de bouton Modifier ? », « Pas de bandeau ? » et « Un bandeau sans interrupteur ? » (une personne sans fiche ne voit plus l'annuaire ; le bandeau « Compte absent de l'annuaire » n'est lu que par un administrateur ou un responsable d'établissement) ;
  - la présentation du guide (« Pas encore de fiche ? Demandez-la »), le tableau « Où cliquer » et la liste de **Ma présence** ;
  - « D'où viennent les informations ? » : l'annuaire écrit dans six cas (la demande de fiche, qui attend sa validation, et la validation ou le refus par un administrateur s'ajoutent), et crée aussi la colonne `En_attente_validation` quand elle manque.
- **Ce qui ne change pas.** Les titres et leurs ancres, les captures, les messages cités (mot pour mot : `tests/docs.test.mjs` les compare au code).
- **Ce que cette version ne garantit pas.** (1) Rien n'a été essayé dans le Grist d'Antoine : les textes sont relus d'après le code (`gate.js`, `presence.js`, `profile-review.js`, `main.js`). (2) `docs/securite.md`, document réservé aux administrateurs, garde dans un tableau (ligne « Écriture involontaire ou détournée dans le document ») une ancienne formulation des écritures (« cinq cas », « Publier ma fiche ») : non retouchée ici.
- Fichiers : `constants.js` (`VERSION`), `docs/utilisateurs.md`, `CHANGELOG.md`, `VERSION.md`.

## 1.45.4 — Le guide utilisateur est plus digeste : paragraphes découpés en phrases courtes et en listes, captures et messages cités gardés

Demande d'Antoine du 19 novembre 2026 : « peut-on faire un guide un peu plus digeste ? Il reste très chargé à lire pour un humain. On garde tout, les captures etc., c'est top, mais des fois les paragraphes sont super longs. »

- **Ce qui change** (`docs/utilisateurs.md` seulement, aucun code). Les 71 paragraphes et éléments de liste de plus de 450 caractères sont découpés : une idée par paragraphe, des phrases courtes, des listes là où le texte énumérait des cas. Le plus long, la réponse « L'annuaire est-il accessible ? » (3 100 caractères d'un seul bloc), est rangée sous quatre repères (au clavier, les filtres, ce que lit un lecteur d'écran, lisibilité) ; « Envoyer la demande », « Quand un logo manque », « Les administrateurs peuvent-ils modifier ma fiche ? » et les autres suivent le même principe. Hors tableaux, plus aucun paragraphe ne dépasse 470 caractères (il y en avait de 1 000 à 3 100).
- **Ce qui ne change pas.** Les 29 captures, tous les titres et leurs ancres (le sommaire et les liens internes marchent comme avant), tous les messages cités entre guillemets, mot pour mot (les tests de `tests/docs.test.mjs` les comparent au code), les tableaux, et le fond : aucune information retirée ni ajoutée.
- **« Pages liées » remplacé.** La ligne qui listait le README, la sécurité, la maintenance et la documentation développeur (documents que seul un administrateur ouvre depuis la 1.45.3) dit maintenant qu'ils sont réservés aux administrateurs et qu'il faut s'adresser à l'un d'eux quand le guide y renvoie.
- **Ce que cette version ne garantit pas.** (1) Le guide garde ses tableaux et une quinzaine de paragraphes de 400 à 470 caractères : ils sont lisibles, mais un second passage resterait possible si Antoine le souhaite. (2) Plusieurs passages décrivent encore ce que fait l'annuaire avant la 1.45.0 (par exemple « Publier ma fiche » dans les questions fréquentes) : le fond n'a volontairement pas été retouché ici.
- Fichiers : `constants.js` (`VERSION`), `docs/utilisateurs.md`, `CHANGELOG.md`, `VERSION.md`.

## 1.45.3 — La fenêtre « Documentation » : un administrateur lit tous les documents, les autres le guide utilisateur seulement ; plus de bouton « Ouvrir sur GitHub » en bas

Demande d'Antoine du 19 novembre 2026 : « onglet documentation possible de ne garder que pour les admins les éléments installation, sécurité et tout le reste ? Les users ne voient que [le] guide utilisateur ? » (précisé : la présentation aussi est réservée aux administrateurs), et « retirer le bouton ouvrir sur GitHub en bas ».

- **Qui lit quoi** (`docs-source.js`, `docs-ui.js`, `main.js`). Chaque document de `DOC_PAGES` dit s'il est `adminOnly` ; seul `docs/utilisateurs.md` ne l'est pas. Un **administrateur** (`ACL.admin`, la même notion que le « mode admin », mais sans qu'il l'ait allumé) voit les neuf documents, comme avant, et la fenêtre s'ouvre sur la présentation. **Toute autre personne** (un membre, un responsable d'établissement, un visiteur sans compte, un document en lecture seule, ou une identité pas encore lue : fermé par défaut) ouvre la fenêtre sur le **guide utilisateur**, sans barre de documents (un seul document). Le rôle est lu à **chaque ouverture** de la fenêtre.
- **Rien d'autre ne s'ouvre.** `fetchDocument()` ne demande pas un document réservé à qui n'est pas administrateur (refusé avant toute requête), `resolveLink()` en fait du texte (un lien du guide vers la sécurité n'est plus un lien), et `open()` retombe sur le guide si on lui demande une page qu'on ne voit pas.
- **Les messages qui citent le guide d'installation** (`dom.js`, `setDocOpener(opener, canOpen)`). Le passage « guide d'installation Grist, étape 4 « Règles d'accès » » n'est un lien que pour un administrateur ; pour une autre personne (un responsable d'établissement qui voit « la liste des responsables n'a pas pu être lue (voir le guide…) »), le message reste lisible, en texte.
- **« Ouvrir sur GitHub » retiré du pied de la fenêtre.** Il ne reste que « ← Retour » et « Fermer ». Sur l'écran d'échec (un document qui ne se charge pas), « Ouvrir la documentation sur GitHub » n'est plus proposé qu'à un administrateur ; une autre personne lit « Ce document n'est pas disponible dans cette fenêtre. », sans mention de GitHub.
- **Ce que cette version ne garantit pas.** (1) **C'est un choix d'affichage, pas une protection** : les fichiers `.md` restent publiés avec le widget (GitHub Pages) ; quiconque connaît l'adresse de `GRIST_SETUP.md` la lit, et la page du dépôt GitHub reste publique tant que le dépôt l'est (`docs/securite.md` le dit). (2) **Rien n'a été essayé dans le Grist d'Antoine** : ni avec un compte administrateur ni avec un autre ; le rôle vient de l'identité que le widget lit déjà (`identity.js`).
- **Documentation.** Guide utilisateur (« Lire la documentation »), `README.md`, `docs/securite.md` (« Qui lit quoi »), `docs/developpeurs.md`, `docs/maintenance.md`, `TESTING.md` (section 29, et la liste des tests).
- **Tests.** `tests/docs-roles.test.mjs` (nouveau, dans Chromium) : un membre, un visiteur sans compte et un document en lecture seule ne voient que le guide, sans barre ni lien vers GitHub, ne font demander aucun autre `.md`, et un guide qui manque ne parle pas de GitHub ; `tests/docs-source.test.mjs` (+2 : qui lit quoi, liens et lecture refusés) ; `tests/docs-viewer.test.mjs` passe en administrateur et vérifie qu'il n'y a plus de bouton en bas ; `tests/e2e-etablissement.test.mjs` (+1 : le message d'une personne qui n'administre pas n'est pas un lien).
- Fichiers : `constants.js` (`VERSION`), `docs-source.js`, `docs-ui.js`, `dom.js`, `main.js`, la documentation et les tests.

## 1.45.2 — L'annuaire est fermé par défaut : un compte que le widget n'a pas reconnu ne le voit plus, et chaque cause a son écran

Retours d'Antoine du 19 novembre 2026, après la 1.45.0 : « quelqu'un qui arrive en étant log mais non présent dans l'annuaire ne voit pas le bouton pour créer sa fiche » (il voyait l'annuaire, sans aucun bouton), puis « si log et que son nom de domaine est reconnu bouton créer ma fiche, si log nom de domaine email non reconnu → ne voit pas l'annuaire et message qui dit pourquoi » et « à fix sans cas » (sans attendre la console). Le fil des permissions a trouvé la cause dans un Grist local avec le vrai widget 1.45.0 : la règle par défaut « tout refusé sauf au propriétaire » refuse `listTables()` à tout non-propriétaire, la lecture de l'identité échouait (« lecture impossible : Blocked by table read access rules »), et le widget, qui ne fermait l'annuaire qu'à une identité connue, le laissait **ouvert** à un compte qu'il ne reconnaissait pas, sans bandeau ni bouton.

- **Fermé par défaut** (`gate.js`, `main.js`). L'annuaire ne s'ouvre plus qu'à un administrateur, un responsable d'établissement ou une personne dont une fiche **validée** porte l'adresse. Tout le reste est fermé, avec un écran qui dit pourquoi : « Vérification de votre accès » (l'identité n'est pas encore lue ; l'écran paraît dès l'ouverture de la page), « Compte non reconnu » (identité illisible : sonde, délai de 20 secondes dépassé), « Compte en lecture seule » (cadre `readonly=true` : Grist ne dit pas qui est connecté), « Annuaire illisible » (Grist refuse la lecture de l'annuaire à ce compte), « Vérification impossible » aussi quand `BDD` n'a pas de colonne `email` lisible pour le compte. Les écrans de la 1.45.0 (« Vous n'êtes pas encore dans l'annuaire » avec « Créer ma fiche », « Annuaire réservé », « Votre demande est en attente », « Connexion requise ») sont inchangés : un compte connecté dont le domaine est reconnu a le bouton, un compte dont le domaine ne l'est pas lit pourquoi. La console dit la raison (`[IDENTITE] L'annuaire n'est pas montré à cette personne (unidentified ; identité : …)`), jamais l'adresse. **Cela ferme ce que la 1.45.0 laissait ouvert « pour ne pas bloquer à l'aveugle »** : un compte Lecteur n'a plus l'annuaire dans ce widget (voir le point 5 des limites).
- **Un délai sur l'identité** (`IDENTITY_WAIT_MS`, `constants.js`, 20 s). Une réponse de Grist qui ne vient jamais ne laisse pas « Vérification de votre accès » pour toujours : la personne est « non reconnue », et si l'identité arrive ensuite, elle prend la place de l'écran.
- **La sonde ne dépend plus de `listTables()`** (`identity.js`). Quand Grist refuse la liste des tables (règle par défaut qui cache `_grist_Tables`), le widget essaie la ligne de la sonde directement ; il ne crée la table que si Grist répond qu'elle n'existe pas. Le compte du cas ci-dessus est donc reconnu, ce qui permettra de refermer la règle par défaut. La console le dit (`[IDENTITE] la liste des tables est illisible pour ce compte (…)`).
- **Un visiteur sans compte ne lit plus l'annuaire** (`main.js`) : pas de lecture inutile, et le bandeau rouge « Impossible de charger l'annuaire » ne reste plus derrière la fenêtre de connexion.
- **Ni bandeau ni place réservée sous un écran fermé.** Les cartes et le bandeau « Ma présence » arrivent ensemble : la copie grisée qui gardait la place du bandeau (1.35.0) ne se montre plus sous l'écran d'attente.
- **Tests.** `tests/e2e-closed-default.test.mjs` (9 tests dans Chromium : attente puis ouverture, sonde illisible, lecture seule, `BDD` sans colonne `email`, annuaire refusé, identité qui ne vient jamais puis arrive, liste des tables refusée, visiteur sans compte), `tests/gate.test.mjs` et `tests/identity.test.mjs` (4 tests de plus). Le harnais des tests donne, sans autre précision, la première fiche de `BDD` comme personne connectée (les tests qui voulaient une page sans identité lisent maintenant l'écran « Compte non reconnu ») ; `tests/account-room.test.mjs` est réécrit pour l'arrivée simultanée des cartes et du bandeau.
- **Ce que cette version ne garantit pas.** (1) **Rien n'a été essayé dans le Grist d'Antoine** : seul le fil des permissions a joué le widget 1.45.0 dans un Grist local (`TESTING.md`, section 32). (2) Le widget ne ferme que ce qu'il dessine : Grist donne ou refuse les lignes selon ses règles d'accès (`GRIST_SETUP.md`, étape 4). (3) Si les règles refusent `Etablissements` ou les listes de référence à un compte hors annuaire, il lit « Annuaire illisible » et non « Créer ma fiche » : ces tables doivent lui être lisibles. (4) La colonne `email` de `BDD` doit être lisible par un compte hors annuaire (au moins sans ligne) : sinon « Vérification impossible ». (5) Un compte **Lecteur** (cadre en lecture seule) ne peut pas être identifié : l'annuaire lui est fermé tant que le widget ne sait pas qui il est.

## 1.45.1 — La fenêtre de connexion des visiteurs est celle de l'agenda partagé, à l'identique (mise en page, dessins, style, comportement)

Retour d'Antoine du 19 novembre 2026 : « pourquoi la modale de log in n'est pas exactement la même que celle de l'autre projet que je t'avais dit de reprendre ? à corriger asap », puis : « les captures d'écran de la modale de l'autre projet sont à reprendre aussi, c'était vraiment bien fait ». **Pourquoi elle différait.** En 1.44.0 je n'avais repris de l'agenda partagé que la **logique** (l'adresse de la page de connexion, l'ouverture d'office, `target="_top"`, le bouton de l'en-tête) ; la fenêtre elle-même avait été réécrite dans le style des autres fenêtres de l'annuaire, avec ses propres textes. Elle est maintenant reprise **à l'identique**.

- **La même fenêtre** (`login-ui.js`, `index.html`, `login.css`). Un `<dialog class="acces" id="acces">` bâti comme celui de l'agenda : bandeau magenta de 6 px, « Annuaire réservé aux membres » en capitales, « Connectez-vous pour accéder à l'annuaire », une introduction (« Pas de compte à créer : c'est le même compte que Resana, via ProConnect »), **trois étapes numérotées avec leur dessin**, une note, puis « Continuer sans me connecter » et « Se connecter » (ou « J'ai compris » quand l'adresse de connexion manque). Les classes (`acces__etapes`…) et **chaque règle de style** sont celles de l'agenda, mot pour mot (`login.css`) : sa charte (magenta, jaune, brun) et sa police **Bitter** (deux fichiers de 18 Ko, licence SIL OFL, `assets/fonts/`) sont posées sur la fenêtre seule, le reste de l'annuaire (violet, Inter) ne bouge pas. Ne changent que ce que l'annuaire impose : son nom et ce qu'on y fait (les textes : « accéder à l'annuaire », « retrouvez votre fiche »), la page où Grist ramène la personne (`login.js`, inchangé) et le dessin de la troisième étape.
- **Les « captures » de l'agenda** (`login-art.js`). Ce ne sont pas des captures mais des dessins vectoriels : ils sont **repris tels quels** pour les étapes 1 et 2 (le bouton « Se connecter » en haut à droite de la page de Grist ou en bas de la fenêtre, le bouton « S'identifier avec ProConnect » : mêmes formes, mêmes couleurs, cadre jaune). L'étape 3 de l'agenda montre « Présent » et « À confirmer » : l'annuaire montre à la place « ✎ Modifier ma fiche » et « + Créer ma fiche », dans le même dessin. Ils se bâtissent par le DOM (`createElementNS`) : l'annuaire ne construit aucun HTML.
- **Le même comportement.** La fenêtre s'ouvre d'elle-même **une fois** ; Échap, un clic à côté de la carte ou « Continuer sans me connecter » la ferment, et rien ne la rouvre. Le lien « Se connecter » de l'en-tête (`#loginLink`) devient, comme dans l'agenda, un **lien direct** vers la connexion de Grist (`target="_top"`) ; sans adresse de connexion, son repli `#loginOpen` rouvre la fenêtre. La croix de la 1.44.0 disparaît (l'agenda n'en a pas). `LOGIN_SERVICE` (ProConnect) et `LOGIN_REFERENCE` (Resana) sont dans `constants.js`.
- **Tests** (1 447 avant, 1 455 après). `tests/login-window.test.mjs` (nouveau, 6 tests, sans navigateur) compare la fenêtre à des **copies de l'agenda** (`tests/fixtures/agenda-acces.css`, `tests/fixtures/agenda-illustrations.mjs`) : chaque règle de style, la charte, la police et sa licence, chaque forme des dessins des étapes 1 et 2, le dessin de l'étape 3, les classes de la mise en page ; `tests/e2e-login.test.mjs` est réécrit pour la nouvelle fenêtre (trois étapes et dessins, lien d'en-tête direct, fermeture par Échap, clic à côté et « Continuer », repli sans adresse, impression, `LOGIN_AUTO_OPEN`) ; `tests/fonts.test.mjs`, `tests/e2e-csp.test.mjs` et `tests/docs.test.mjs` tiennent compte des polices Bitter et de l'espace de noms SVG.
- **Documentation.** `GRIST_SETUP.md` (étape 7), `TESTING.md` (section 30 : **comparer côte à côte avec la fenêtre de l'agenda**), `docs/utilisateurs.md`, `docs/developpeurs.md` (`login-art.js`, schéma des imports), `docs/securite.md` (polices, dessins sans HTML), `assets/fonts/LISEZ-MOI.md` (Bitter).
- **Ce que cette version ne garantit pas.** **Rien n'a été essayé dans le Grist d'Antoine** : la fenêtre n'a été vue que dans Chromium, sur un Grist simulé. À contrôler chez lui, navigation privée, lien public : l'ouverture une seule fois, les trois dessins, le lien et le retour sur la page de l'annuaire.

## 1.45.0 — L'annuaire n'est vu que par ses membres : les nouvelles fiches (domaine d'un établissement) attendent la validation d'un administrateur

Demande d'Antoine du 19 novembre 2026 : « le lien sera public avec accès éditeur. 1) Les gens ne voient pas l'annuaire tant qu'ils ne sont pas dedans ! 2) Il faut que leur email soit dans ceux whitelistés des établissements (comparaison nom de domaine) 3) s'ils ne sont pas déjà dans l'annuaire, alors ils peuvent créer leur fiche mais elle est soumise à validation admin. Il faut que l'on ait une pastille avec le nombre de demandes en attente quand on est admin, même en mode classique, et quand on active le mode admin on peut les review et les valider », puis « adapte le code et le fil qui me donne les permissions à mettre ». Le fil « Maquetter les permissions avancées Grist » a rendu les règles d'accès de ce modèle, essayées dans un Grist local (1.7.22) avec un compte par profil ; le code a été aligné sur elles (noms de colonnes, adresse du compte à la lettre, une seule ligne « en attente » à la création).

- **L'annuaire n'est vu que par ses membres** (`gate.js`, `gate-ui.js`, `index.html`, `style.css`). Un administrateur, un responsable d'établissement (une ligne d'`ACL`) ou une personne dont une fiche **validée** porte l'adresse du compte voit l'annuaire comme avant. Toute autre personne lit un écran à la place des cartes, de la recherche et des filtres : « Vous n’êtes pas encore dans l’annuaire » (le domaine de son adresse est celui d'un établissement : bouton « Créer ma fiche »), « Votre demande est en attente », « Annuaire réservé » (domaine sans établissement, ou visiteur sans compte, compteur « Connexion requise », la fenêtre de connexion de la 1.44.0 s'ouvre toujours) et « Vérification impossible » (le widget ne lit pas les domaines). **Fermé par défaut**, mais jamais à l'aveugle : tant que l'identité n'est pas lue, pour un compte Lecteur ou sans table-sonde, et quand `BDD` n'a pas de colonne `email`, l'annuaire reste ouvert (le widget ne sait pas qui est là). **C'est un contrôle d'interface** : ce que Grist donne au widget, ce sont ses règles d'accès qui le décident.
- **La liste blanche des domaines** (`domains.js`). Pour demander sa fiche, le domaine de l'adresse (ce qui suit le @, en minuscules) doit être celui d'un établissement : identique ou sous-domaine (`etu.u-bordeaux.fr` pour `u-bordeaux.fr`), jamais l'inverse ni un nom qui finit pareil sans point. Le widget lit pour cela, **en lecture seule**, la colonne des noms de domaine d'`Etablissements`. **C'est l'unique exception à la règle « ne jamais utiliser la colonne `nom_de_domaine` »** : celle de `BDD` reste interdite, l'établissement d'un contact vient toujours de sa référence, et `tests/rules.test.mjs` garde la règle (seul `constants.js` écrit le nom de la colonne, seuls `domains.js` et `requests.js` importent la constante). Antoine l'a précisé le 19 novembre 2026 : la colonne est `nom_de_domaine` d'`Etablissements`, et un e-mail est accepté si son domaine y figure pour un établissement de la table. Le format exact des cellules reste inconnu : l'analyse est tolérante (un domaine, plusieurs séparés par des espaces, virgules, points-virgules ou barres, une liste ; `@`, `www.`, `https://`, `*.` et majuscules ignorés). Sans colonne lisible ou avec une cellule vide, **personne** ne peut créer de fiche.
- **La fiche créée est une demande** (`profile-save.js`, `profile-form.js`, `profile-review.js`, `presence.js`). « Créer ma fiche » propose seulement les établissements du domaine de l'adresse ; la relecture dit qu'un administrateur valide (« Relire avant d’envoyer », « Envoyer ma demande ») ; la ligne est écrite en **un seul** `AddRecord` avec l'adresse **exacte du compte** (la règle d'accès de Grist compare à l'identique, casse comprise, alors que la recherche du widget l'ignore), `En_attente_validation` vraie et les colonnes du formulaire. Le domaine est vérifié **trois fois** : l'écran, la relecture, puis juste avant d'écrire. Sans la colonne `En_attente_validation`, une personne qui n'administre pas ne crée rien (le widget refuse plutôt que de publier une fiche non validée). Un administrateur qui crée **sa** fiche n'a ni contrôle de domaine ni validation. Une demande n'est dans **aucune carte, aucun compteur, aucun filtre, pas même pour son auteur**, qui lit « Votre demande est en attente ».
- **La colonne `BDD.En_attente_validation`** (`constants.js`, `schema.js`, `grist-data.js`). Une case à cocher : vraie, la ligne est une demande ; vide ou fausse, une fiche validée, donc **aucune migration**. Comme `Taches_responsable`, le widget la crée quand elle manque et qu'**un administrateur ouvre l'annuaire** (`AddColumn`, colonne de données, une fois par chargement). Si Grist refuse (structure verrouillée, non-propriétaire), la console le dit et la colonne se crée à la main (`GRIST_SETUP.md`, étape 1).
- **La pastille et la fenêtre « Demandes à valider »** (`account-ui.js`, `requests.js`, `requests-ui.js`, `main.js`). Le bouton « Mode admin » porte le **nombre de demandes en attente, même en mode classique** (« Mode admin, 2 demandes de fiche à valider »). Mode admin allumé, « Demandes à valider (2) » ouvre une fenêtre : nom, adresse, établissement, fonction et un **avis sur le domaine** (« Attention : le domaine de l’adresse n’est pas celui de l’établissement choisi… »). **Valider** relit la ligne puis n'écrit que la case décochée ; **Refuser** demande une confirmation puis **supprime la ligne** (la personne pourra redemander). Une demande déjà traitée par un autre administrateur n'est pas écrite deux fois ; un refus de Grist s'affiche sous la demande.
- **Les règles d'accès** (`GRIST_SETUP.md`, étape 4, « Annuaire fermé et fiches à valider »). Nouvel attribut d'utilisateur `maFiche`, règles de `BDD` (création : son adresse, « en attente », une seule fois ; lecture de sa ligne ; fiches validées lues seulement par les membres ; seul un administrateur valide ou supprime une demande), colonnes `email`, `Etablissement` et `En_attente_validation` réservées aux administrateurs, `Avatar` lisible par le jeton, `Etablissements` et listes lisibles par tout compte connecté, défaut `user.Access != OWNER`. **Le contrôle du domaine ne peut pas être une règle** (aucune condition ne découpe une adresse) : une personne qui contourne le widget peut déposer **une** demande hors liste, que l'administrateur voit et refuse.
- **Documentation.** Guide utilisateur (« Créer ma fiche » réécrit, nouvelle section « Valider les demandes de fiche »), `docs/developpeurs.md` (nouvelle section, schéma des imports, cinq modules), `docs/securite.md` (nouvelle section, six écritures), `docs/maintenance.md`, `GRIST_SETUP.md`, `TESTING.md` (section 31), `grist_structure.txt`, `README.md`.
- **Ce que cette version ne garantit pas.** (1) **Rien n'a été essayé dans le Grist d'Antoine** : ni la lecture de la colonne des domaines, ni la création de la colonne, ni l'écran réservé avec les vraies règles, ni la pastille et la validation (protocole : `TESTING.md`, section 31). (2) Le **format exact des cellules de la colonne des domaines** est supposé (analyse tolérante). (3) Un propriétaire du document qui n'est ni dans `ACL.admin` ni dans `BDD` est vu comme une personne sans fiche : il voit l'écran réservé tant qu'il n'est pas ajouté à `ACL`. (4) Un visiteur dont la sonde est refusée par une règle (« Blocked by … access rules ») est pris pour un visiteur sans compte et ne voit plus l'annuaire : c'est voulu, mais il faut que la règle de la sonde laisse passer les comptes connectés. (5) Deux lignes de `BDD` à la même adresse (une validée, une en attente) donnent un état imprévisible côté règles : chercher les doublons avant.
- **Tests.** La suite passe de 1 388 à 1 447 tests, tous verts, dont ceux de la liste blanche, de l’écran réservé, de la demande de fiche, de la pastille et de la fenêtre des demandes. `tests/domains.test.mjs`, `tests/gate.test.mjs`, `tests/requests.test.mjs`, `tests/validation.test.mjs` (sans navigateur) et `tests/e2e-validation.test.mjs` (dans Chromium) sont nouveaux ; `tests/profile-save.test.mjs`, `tests/rules.test.mjs`, `tests/presence.test.mjs`, `tests/e2e-login.test.mjs`, `tests/e2e-profile.test.mjs`, `tests/e2e-avatar.test.mjs`, `tests/e2e-etablissement.test.mjs` et `tests/accessibility-cards.test.mjs` suivent le nouveau comportement (un visiteur sans compte ou une adresse inconnue lit l'écran réservé ; la création de fiche d'un compte sans fiche se joue avec un administrateur ou par la demande).
- Fichiers : `constants.js` (`VERSION`, `ETABLISSEMENT_DOMAIN_COLUMN`, `PENDING_COLUMN`), `domains.js`, `gate.js`, `gate-ui.js`, `requests.js`, `requests-ui.js` (nouveaux), `grist-data.js`, `schema.js`, `presence.js`, `profile.js`, `profile-save.js`, `profile-form.js`, `profile-review.js`, `account-ui.js`, `main.js`, `index.html`, `style.css`, `dialogs.css`, la documentation et les tests.

## 1.44.0 — Un visiteur sans compte voit une fenêtre « Se connecter à Grist » qui le ramène à l'annuaire en style « single page »

Demande d'Antoine du 18 novembre 2026 (« il faudrait avoir un accès public, mais une fenêtre de log in avec redirection sur l'url avec le style single page. Peux-tu regarder ce qu'a fait le dépôt agenda partagé ? »). **L'accès public ne change pas** : le lien public reste ce qu'il est. Ce que la version ajoute : quand le widget s'aperçoit qu'il parle à une personne que Grist ne connaît pas, il ouvre une fenêtre qui propose de se connecter et, une fois connectée, la ramène sur la même page de l'annuaire, sans le cadre de Grist (`?style=singlePage`).

- **Comment le widget reconnaît un visiteur sans compte (statut `anonymous`).** Trois signes, tous lus avec la sonde qu'il utilise déjà pour identifier les gens (`identity.js`) : (1) la sonde rend l'adresse `anon@getgrist.com`, celle que Grist donne à tout visiteur d'un lien public (`ANONYMOUS_EMAIL`, comparée sans tenir compte de la casse ni des espaces) ; (2) Grist refuse d'ajouter la ligne de la sonde avec une réponse du genre « Blocked by table create access rules » : c'est la règle d'`Annuaire_Sonde` de `GRIST_SETUP.md` (« `user.IsLoggedIn` »), que le visiteur ne remplit pas ; (3) Grist refuse de même la création de la table-sonde. Tout **autre** échec (réseau, formule muette, table sans colonne) reste `unavailable`, sans fenêtre : on ne propose pas de se connecter à quelqu'un dont on ne sait pas qu'il est anonyme.
- **Le lien de connexion** (`login.js`, `loginUrl()`). Le widget demande à Grist l'adresse de l'API du document (`docApi.getAccessToken({ readOnly: true })`, dont il ne lit que `baseUrl` : jamais le jeton, jamais journalisé) et en tire la maison de l'instance et le document : `https://<hôte>[/o/<équipe>]/login?next=<chemin du document>`. Le chemin de retour est celui de l'**agenda partagé** : `/<document>/x/p/<page>?style=singlePage` (« x » est le nom de la page, que Grist rétablit lui-même). Le **numéro de la page** que le widget occupe, lui, ne se devine pas (un widget ne le connaît pas) : on l'écrit dans l'adresse du widget, `…/index.html?page=4` (`GRIST_SETUP.md`, étape 7) ; sans lui, le lien mène à la première page du document, toujours en style « single page ». Une adresse d'API qui n'a pas la forme attendue (ni `http` ni `https`, pas de `/api/docs/<id>`) ne donne **aucun lien** : la fenêtre explique, sans bouton « Se connecter », plutôt que d'envoyer quelqu'un à une adresse inventée.
- **La fenêtre** (`login-ui.js`, `index.html`, `dialogs.css`). Un `<dialog>` comme les autres fenêtres du widget (titre « Se connecter à Grist », « Un compte Grist est nécessaire pour modifier une fiche. », pied « Continuer sans me connecter » et « Se connecter »). Il s'ouvre **tout seul** à l'arrivée d'un visiteur sans compte (`LOGIN_AUTO_OPEN = true` dans `constants.js` : à passer à `false` pour ne garder que le bouton) ; on le referme par « Continuer », Échap ou la croix, et un bouton **« Se connecter »** reste dans l'en-tête, à côté de « Documentation », pour la rouvrir. Le lien « Se connecter » ouvre la page de connexion dans **l'onglet entier** (`target="_top"`, `rel="noopener"`), pas dans le petit cadre du widget : une page de connexion n'a rien à y faire, et la plupart des instances refusent de s'y afficher. Le bouton d'en-tête ne s'imprime pas. Un `index.html` ancien sans la fenêtre continue de marcher (le widget teste sa présence).
- **Ce qui ne change pas.** Le compte **Lecteur** (`readonly=true`, statut `viewer`) n'a toujours aucune fenêtre : un visiteur d'un lien public en lecture seule ne se distingue pas d'un compte connecté en lecture seule (Grist leur donne la même chose), donc le widget ne propose rien plutôt que de proposer de se connecter à quelqu'un qui l'est déjà. Une personne connectée, identifiée ou non (compte absent de l'annuaire, sonde illisible), n'a pas de fenêtre. La politique de sécurité de contenu est inchangée : ouvrir un lien n'est pas une requête du widget, et celui-ci n'en fait aucune de plus.
- **Ce que cette version ne garantit pas.** (1) **Rien n'a été essayé dans le Grist d'Antoine.** Le vrai widget a été joué dans un Grist local (image officielle, lien public en Éditeur, règles de `GRIST_SETUP.md`) : le visiteur sans compte a la fenêtre et le lien `…/login?next=%2F<doc>%2Fx%2Fp%2F4%3Fstyle%3DsinglePage`, une personne connectée n'a rien, le propriétaire non plus. (2) **Le retour avec le style n'a pas été vu de bout en bout** : le Grist local passait par une authentification qui garde le chemin de retour mais perd son `?style=singlePage` ; sur une instance OIDC, d'après le code de Grist, le paramètre `next` est conservé en entier. À vérifier sur la vôtre (`TESTING.md`, section 30). (3) Une personne **connectée** que la règle de la sonde refuse (règle trop stricte), ou qui n'a pas le droit de créer la table, voit aussi la fenêtre : le texte le dit (« si vous êtes déjà connecté, prévenez un administrateur ») et la console aussi (`[IDENTITE]`). (4) Avec une structure de document **non verrouillée**, un visiteur sans compte peut faire créer à Grist une table `Annuaire_SondeN` vide (le widget tente d'en créer une quand il ne voit pas la sienne) : ce n'est pas nouveau, mais la fenêtre le rend plus fréquent ; `GRIST_SETUP.md` demande de verrouiller la structure (étape 4, « Allow Editors to edit structure »).
- **Tests.** 32 de plus (1 388 en tout, dont 571 dans un vrai navigateur), suite complète verte. `tests/login.test.mjs` (9, sans navigateur : le numéro de page lu dans l'adresse, l'adresse de connexion avec ou sans page, avec équipe, avec port ou `~` dans l'identifiant, style absent, adresses refusées, jeton refusé ou réponse inattendue) ; `tests/e2e-login.test.mjs` (15, dans Chromium : la fenêtre, son lien, le numéro de page, un numéro faux ignoré, le clic dans l'onglet entier, la fermeture par trois chemins et la réouverture, les trois causes d'un visiteur sans compte, une personne connectée sans fenêtre, un cadre en lecture seule sans fenêtre, une sonde illisible sans fenêtre, un jeton refusé (fenêtre sans lien), le bouton non imprimé, un `index.html` ancien, `LOGIN_AUTO_OPEN = false`) ; `tests/identity.test.mjs` (l'ancien test « Grist refuse la ligne » attend maintenant `anonymous`, plus 7 : l'adresse anonyme sous toutes ses formes, aucun droit d'administrateur pour elle, le message réel de Grist, une autre panne qui reste `unavailable`, un lecteur sans écriture, la création de la table refusée) ; `tests/support/harness.mjs` (option `search` pour ouvrir le widget avec `?page=7`). `tests/docs.test.mjs` : seuls `attachments.js` et `login.js` demandent un jeton en lecture seule, et la fenêtre de connexion n'émet aucune requête, ne garde ni ne journalise rien ; `tests/doc-refs.test.mjs` : l'avertissement d'un visiteur sans compte, écrit dans la console, peut citer le fichier.
- Fichiers : `constants.js` (`VERSION`, `ANONYMOUS_EMAIL`, `LOGIN_RETURN_STYLE`, `LOGIN_AUTO_OPEN`), `identity.js` (statut `anonymous`), `login.js`, `login-ui.js` (nouveaux), `main.js`, `index.html` (bouton `#loginLink`, fenêtre `#loginDialog`, deux `modulepreload`), `style.css`, `dialogs.css`, `GRIST_SETUP.md` (étape 7), `docs/securite.md`, `docs/developpeurs.md`, `docs/maintenance.md`, `docs/utilisateurs.md`, `TESTING.md` (section 28), `VERSION.md`, tests.

## 1.43.2 — Onglet « C.U.R.I.E » : une liste plate des compétences du référentiel, sans regroupement ni compétences classiques dessous

Retour d'Antoine du 16 novembre 2026 (14:50 UTC), devant l'onglet de la 1.43.1 : « je ne comprends pas le regroupement par plus grosse catégorie ? il n'y a pas ce lien hiérarchique pour C.U.R.I.E ? tu l'as construit comment ? […] le référentiel C.U.R.I.E c'est juste un seul niveau de compétences, pas de catégories ».

- **Ce qui était faux.** La 1.43.1 rangeait les compétences « classiques » (table `Competences`) sous la ligne du référentiel qu'elles désignent : un titre, des cases dessous, une flèche. C'était mon interprétation de la demande du 1.38.0, jamais validée, et elle fabriquait des « catégories » que le référentiel n'a pas.
- **Ce qui change.** Sous « C.U.R.I.E », **une ligne par compétence du référentiel** (`Referentiel_competences_CURIE.Competence`) : une case, son libellé, le nombre de personnes qui l'ont. Plus de flèche, plus de compétences dessous. Cocher une ligne garde les personnes dont **au moins une** compétence pointe vers elle (le filtre ne connaît toujours que les compétences, la ligne les coche toutes d'un clic, la case est partielle quand une partie seulement l'est, le badge compte une ligne cochée pour un). La recherche ne lit que le libellé des lignes. Option `flat: true` de `CATEGORIES.curie` (`constants.js`).
- **Ce qui ne change pas.** L'onglet « Classique » (domaines, flèches, compétences), la sélection commune aux deux onglets, la table du référentiel facultative, les onglets sans cadre.
- **Tests.** `tests/e2e-curie.test.mjs` : sous « C.U.R.I.E », aucune compétence visible sous une ligne, aucune flèche, recherche limitée aux libellés, case partielle sans dépliage. Rien n'a été essayé dans le vrai Grist d'Antoine.
- Fichiers : `constants.js` (`flat`, aide, texte de recherche, version), `filter-menus.js` (`buildGroup()`, `setGroupOpen()`, `searchGroups()`), `style.css` (`.filter-group.flat`), `tests/e2e-curie.test.mjs`, docs.

## 1.43.1 — Onglet « C.U.R.I.E » : chaque groupe porte le libellé de la ligne du référentiel, plus de « N° 13 »

Retour d'Antoine du 16 novembre 2026, avec une capture de l'onglet sous la 1.41.1 (« N° 3 », « N° 13 », « N° 15 », « N° 16 », « N° 18 ») : « que sont ces chiffres ?? ça n'a AUCUN SENS ». Rien à régler dans Grist, sauf si le widget ne peut pas lire la table `Referentiel_competences_CURIE` (règles d'accès : voir plus bas).

- **Ce que ces numéros désignent.** La structure du document d'Antoine (envoyée le 16 novembre) et sa capture de la table `Competences` le disent : `referenciel_C_U_R_I_E` est une **Référence** vers la table `Referentiel_competences_CURIE` (colonne `Competence`), pas une colonne de texte. Le widget reçoit de Grist le **numéro de ligne** de cette table (3, 13, 15, 16, 18), 0 quand la Référence est vide, et le texte « — aucune correspondance — » (en rouge dans Grist) quand elle est invalide. La 1.38.0 montrait ces valeurs telles quelles, la 1.41.1 les rangeait derrière « N° » : dans les deux cas le widget n'avait **jamais regardé ce que la colonne désigne** (le CHANGELOG de la 1.38.0 le disait : « son type et son contenu réels sont inconnus » ; la 1.41.1 a répondu en demandant, au lieu de lire la structure du document).
- **Le groupe porte le libellé de la ligne du référentiel** (« Compétences en gestion de projet. », « Connaissance de l’écosystème d’innovation. »…), dans l'ordre alphabétique. Le widget lit la table du référentiel avec les autres tables de référence (`curie.referential` : `{ table: 'Referentiel_competences_CURIE', field: ['Competence'] }`, `readReferentialNames()` et `referentialLabel()` dans `grist-data.js`). Un numéro que la table n'a pas, ou dont la ligne n'a pas de libellé, n'a **pas de groupe** : jamais « 13 », ni « N° 13 ». 0 (Référence vide) non plus, ni « — aucune correspondance — » : ce que dit la 1.41.1 sur ces points reste vrai, et le « 0 » n'est plus une hypothèse (c'est la Référence vide de Grist).
- **La table du référentiel est facultative, comme la colonne.** Absente, illisible ou sans libellé : pas d'onglet C.U.R.I.E, **sans bandeau** (`unreadable` l'écarte), et la console le dit (`[REFS] curie : la table Referentiel_competences_CURIE est absente ou illisible…`). Une colonne de texte ou de choix (un autre document) reste lue telle quelle. **Règles d'accès** : si le widget n'a pas le droit de lire `Referentiel_competences_CURIE`, l'onglet n'apparaît pas ; lui donner la lecture, comme aux autres tables de référence.
- **Tests.** Les fixtures ont la structure du vrai document (`curieTable()`, `CURIE`, `NO_CURIE_MATCH` dans `tests/fixtures.mjs` : la table `Referentiel_competences_CURIE` avec les numéros de ligne 3, 13, 15, 16, 18 et les libellés de la capture, `withCurie` et `withCurieCodes` renvoient à ces numéros, 0 et « — aucune correspondance — »). Nouveaux contrôles : les groupes sont les libellés du référentiel, la ligne 16 qu'aucune compétence n'a n'est pas un groupe vide, un numéro inconnu ou sans libellé n'est pas un groupe, la table absente ou illisible ne donne ni onglet ni bandeau ; `assertReadableMenu` refuse maintenant aussi « N° 13 ». 3 tests de plus (1 356 en tout avec ceux des 1.42.0 et 1.43.0, dont 556 dans un vrai navigateur), suite complète verte.
- **Ce que cette version ne garantit pas.** Rien n'a été essayé dans le vrai Grist d'Antoine : tout est rejoué dans Chromium avec la forme de ses données (`fetchTable` d'une Référence envoie des numéros de ligne, constaté sur sa capture de la 1.41.1, pas sur le code d'une autre version de Grist). Les libellés sont longs (des phrases) : ils passent à la ligne dans le menu, vérifié par capture à 1 100 et 390 px.
- Fichiers : `constants.js` (`curie.referential`, `REFERENCE_TABLES`, version), `grist-data.js` (`referentialLabel()`, `readReferentialNames()`, `readReferenceMap()`, `readReferenceMaps()`), `tests/fixtures.mjs`, `tests/support/menu-checks.mjs`, `tests/e2e-curie-affichage.test.mjs`, `tests/e2e-curie.test.mjs`, `tests/load-directory.test.mjs`, `tests/grist-data.test.mjs`, `tests/constants.test.mjs`, `tests/filters.test.mjs`, `VERSION.md`, `specs.md`, `grist_structure.txt`, `TESTING.md`, `docs/developpeurs.md`, `docs/maintenance.md`, `docs/utilisateurs.md`.

## 1.43.0 — La documentation se lit dans une fenêtre du widget, et les messages qui renvoient au guide d'installation le nomment en clair et y mènent

Point 9 des « retours pour finaliser le projet » d'Antoine, repris (16 novembre 2026, 13 h 42 : « une pop-up qui s'ouvre dans le widget et qui reprend le contenu sans forcément rediriger dans l'interface de GitHub, qui peut faire peur »), et sa remarque de 14 h 03 sur le message de la fiche de l'établissement qui dit « (GRIST_SETUP.md) ». **À savoir pour la migration (point 8)** : la fenêtre lit les fichiers Markdown **sur le site qui sert le widget** ; le dépôt de production doit donc publier aussi `README.md`, `GRIST_SETUP.md`, `TESTING.md`, `specs.md`, `CHANGELOG.md` et `docs/` avec le widget (GitHub Pages sur la branche entière le fait). Rien à régler dans Grist.

- **Le bouton « Documentation » ouvre une fenêtre dans le widget, plus un onglet GitHub.** Un clic ouvre une fenêtre (un `<dialog>` comme celles de la fiche) sur la présentation (README) ; une barre propose les neuf documents (Présentation, Guide utilisateur, Installation, Sécurité, Maintenance, Développeurs, Essais, Cahier des charges, Historique). Un lien d'un document vers un autre s'ouvre dans la même fenêtre, à son titre ; « ← Retour » revient au document d'avant, à l'endroit où l'on lisait ; « Ouvrir sur GitHub » (`DOCS_URL`) ouvre la page du dépôt dans un autre onglet. Titres, tableaux (qui défilent dans leur zone, au clavier aussi), listes, cases à cocher, blocs de code et les `<details>` du README sont mis en page ; un schéma Mermaid, que GitHub dessine, apparaît comme une zone repliée qui en montre la source ; une image du dépôt s'affiche (les captures du guide), celle d'un autre site non (son texte la remplace). Sur un téléphone la fenêtre prend tout l'écran.
- **Rien n'est exécuté, rien n'est inséré comme HTML.** Un lecteur Markdown écrit pour le widget (`markdown.js`, sans dépendance) lit le texte ; `markdown-dom.js` construit le DOM avec `createElement` et `textContent`. Seules les balises d'une liste fixe passent (`ELEMENTS`) ; `<script>`, `<style>`, `<iframe>`, `<form>`, `<svg>` et le reste restent du **texte**, comme tout gestionnaire d'événement ou style en ligne. Un lien n'est cliquable que vers un autre document de la fenêtre ou une page `https` (nouvel onglet, `rel="noopener noreferrer"`) : `mailto:`, `javascript:`, `data:`, `http:` sont du texte. `tests/docs-viewer.test.mjs` ouvre un document piégé et vérifie qu'il ne s'exécute pas, ne charge rien et ne perturbe pas le widget.
- **Une seconde requête réseau, en lecture, que la page de sécurité décrit.** `docs-source.js` (`fetchDocument()`) lit un document par un `GET` vers le site même du widget (`document.baseURI`), sans cookie (`credentials: 'omit'`), sans l'adresse de la page (`referrerPolicy: 'no-referrer'`), sans suivre de redirection, coupé à 20 secondes ; seuls les neuf fichiers de `DOC_PAGES` peuvent être demandés, jamais un autre serveur, jamais un jeton. Elle ne part qu'à l'ouverture de la fenêtre. `tests/docs.test.mjs` échoue si un autre fichier émet une requête ou si celle-ci perd une protection ; `docs/securite.md` a une section « Les documents de la fenêtre Documentation ». La politique de sécurité de contenu n'a pas changé (`connect-src 'self' https:` couvre cette lecture).
- **Dans le cadre de Grist.** Grist peut servir le widget dans un cadre sans `allow-same-origin` (origine opaque) : la lecture passe alors par le CORS, que GitHub Pages autorise (`access-control-allow-origin: *`). `tests/docs-viewer.test.mjs` essaie ce cadre dans Chromium. **Ce n'est pas essayé dans le vrai Grist** : protocole dans `TESTING.md`, section 29.
- **Le message de la fiche de l'établissement ne dit plus « (GRIST_SETUP.md) ».** « La liste des responsables n’a pas pu être lue : elle n’est ni affichée ni modifiable d’ici. Les règles d’accès de Grist doivent laisser un responsable lire la table ACL pour son établissement (voir le guide d’installation Grist, étape 4 « Règles d’accès »). » : le passage en gras de la phrase est un **lien** ; un clic ouvre la documentation à l'étape 4, par-dessus la fiche, et Échap la referme en rendant la fiche telle qu'elle était. Sans fenêtre (`DOCS_URL` vide, ou un `index.html` ancien), le passage reste du texte : le message se lit encore.
- **Les autres messages qui citaient un fichier sont traités de même.** `DOC_REFS` (`doc-refs.js`) nomme les trois passages cités : `columns` (étape 1, « Les colonnes que le widget écrit », pour les colonnes à formule de la fiche et de l'établissement), `access` (étape 4, « Règles d’accès ») et `logos` (étape 5, « Les logos des établissements », pour la colonne `logo` absente et pour tous les messages d'échec de l'envoi d'un fichier : « Déposez le fichier directement dans Grist (voir le guide d’installation Grist, étape 5 « Les logos des établissements »). »). `dom.js` (`notice()`, `messageNodes()`) transforme ces passages en liens partout où un message s'affiche. Les lignes de la **console** gardent le nom du fichier (`GRIST_SETUP.md, étape 4`) : une console n'a pas de lien, et la personne qui la lit tient le document sous la main.
- **Un garde-fou.** `tests/doc-refs.test.mjs` échoue si un passage de `DOC_REFS` n'est plus un titre de `GRIST_SETUP.md` (ancre, numéro ou nom de l'étape), si un message montré à une personne nomme un fichier `.md`, ou si le texte d'un passage est contenu dans un autre.
- **Ce que cette version ne garantit pas.** (1) **Rien n'a été essayé dans le vrai Grist** : ni la lecture des documents dans son cadre, ni le lien d'un message au-dessus de la fiche. (2) Le cache de GitHub Pages (dix minutes) : un `index.html` ancien sans la fenêtre garde le lien vers GitHub, le temps que la nouvelle page arrive (essayé). (3) Si le dépôt de production ne publie pas les fichiers Markdown avec le widget, la fenêtre dit « Ce document n'est pas disponible dans cette fenêtre » et propose `DOCS_URL`. (4) Un schéma n'est pas dessiné. (5) Les messages de la console gardent le nom du fichier (pas de lien possible).
- Tests : 61 de plus (1 350 en tout avec ceux de la 1.41.1), dont une grande part dans Chromium. **Le lecteur** : `tests/markdown.test.mjs` (25, sans navigateur), `tests/docs-source.test.mjs` (11, sans navigateur). **La fenêtre** : `tests/docs-viewer.test.mjs` (17, dans Chromium : chaque document, la barre, « Retour », les liens et les images, un document hostile, un document qui manque, la coupure, une réponse tardive, Échap et le focus, le clavier, Mermaid, le plus long document, le cadre sandbox, le téléphone), `tests/doc-link.test.mjs` réécrit pour le bouton et la fenêtre (le lien de 1.37.0 reste le repli d'un `index.html` ancien). **Les messages** : `tests/doc-refs.test.mjs` (3), `tests/e2e-etablissement.test.mjs` (+2 : le lien d'un message ouvre l'étape 4 par-dessus la fiche, Échap ne ferme que la documentation, et sans adresse le message reste du texte), `tests/docs.test.mjs` (+1 : les protections de la lecture), les tests des messages (`tests/upload.test.mjs`, `tests/etablissement-save.test.mjs`, `tests/e2e-avatar.test.mjs`) suivent le nouveau texte.
- Fichiers : `markdown.js`, `markdown-dom.js`, `docs-source.js`, `docs-ui.js`, `doc-refs.js` (nouveaux), `dom.js` (`messageNodes()`, `docLink()`, `setDocOpener()`), `index.html` (le bouton `#docLink`, la fenêtre `#docDialog`, cinq `modulepreload`), `main.js`, `style.css`, `dialogs.css`, `etablissement-form.js`, `etablissement-save.js`, `profile-save.js`, `upload.js`, `constants.js` (`VERSION`, commentaire de `DOCS_URL`), `README.md`, `TESTING.md` (section 29), `docs/securite.md`, `docs/developpeurs.md`, `docs/utilisateurs.md`, `docs/maintenance.md`, `VERSION.md`.

## 1.42.0 — Les rôles dans le PUI se cumulent : la colonne est lue en liste de références, et la fenêtre de profil laisse cocher plusieurs rôles

Correctif demandé par Antoine le 16 novembre 2026 : « les rôles dans le PUI peuvent se cumuler (dans la version live actuelle ce n'est pas possible dans la modale de changement de profil) ». Il a converti la colonne `BDD.Role_dans_le_PUI` en **Liste de références** vers `Role_Dans_le_PUI` dans son document ; la 1.41.0 la lisait encore comme une référence simple, si bien que les rôles choisis disparaissaient des cartes tant que cette version n'était pas en ligne. **À régler dans Grist** : rien (la conversion est faite ; `GRIST_SETUP.md`, étape 4, décrit la colonne).

- **Lecture des deux formes (`listItems()`).** La colonne se lit comme une liste de références (`['L', 3, 5]`, les lignes vides ôtées), comme une référence simple restée telle quelle (un identifiant, ou `['R', table, id]`, 0 = vide), ou comme un texte entre crochets (« [3,5] », comme les autres listes de `BDD` depuis la 1.41.0). Les rôles choisis se retrouvent donc sur la carte quelle que soit la forme de la colonne : un document dont la colonne est encore une référence simple continue de fonctionner.
- **Plusieurs rôles à cocher dans « Modifier mon profil ».** Le champ « Rôle dans le PUI » n'est plus une liste déroulante à une valeur mais une liste à cocher, comme les instances ou les communautés (`kind: 'list'`, `PROFILE_FIELDS`), avec la même zone de recherche. « Membre d'une action » (calculé par le widget d'après les actions de la personne) n'y est jamais offert ; si la ligne existe déjà dans `Role_Dans_le_PUI` et qu'une personne la porte, elle n'est pas retirée par la relecture (`choosableRoles()`). La relecture avant/après, le contrôle d'un changement concurrent (`rebaseList()`) et l'annulation en une seule action Grist sont ceux des autres listes.
- **Écriture selon le type de la colonne (`writeList()`).** Colonne en liste de références : le widget écrit `['L', …]` avec tous les rôles gardés et ajoutés. Colonne encore en référence simple (`Ref:`) : il n'écrit **qu'un seul rôle** ; si la personne en a coché plusieurs, l'enregistrement est refusé avec une phrase qui dit de passer la colonne en liste dans Grist, sans rien écrire. Une cellule gardée en texte (« [3,5] » rouge dans Grist) ne se modifie pas depuis le widget : il refuse, comme pour les autres listes.
- **Ce que cette version ne garantit pas.** (1) Rien n'a été essayé dans le vrai Grist d'Antoine : tout est vérifié dans Chromium avec le faux Grist des tests, avec la colonne en liste puis en référence simple. (2) Les rôles calculés « Membre d'une action » et « Responsable d'une action » restent affichés seulement : le widget ne les écrit pas dans `Role_dans_le_PUI` (à décider avec Antoine). (3) Si la colonne figure dans la table `Synchro` d'Antoine (export, `RecalculLe`, `MajLe`), le changement de type de la colonne se répercute dans cette synchro : à contrôler de son côté.
- Tests : `tests/profile.test.mjs`, `tests/profile-save.test.mjs` (écriture d'une liste, écriture dans une colonne `Ref:` : un rôle accepté, deux refusés), `tests/enrich.test.mjs` et `tests/preview.test.mjs` (lecture des deux formes), `tests/e2e-profile.test.mjs` (le sélecteur à cocher à la place de la liste déroulante : choisir deux rôles, les retrouver sur la carte, la relecture, l'écriture) ; `tests/fixtures.mjs` : `Role_dans_le_PUI` en liste de références par défaut, `withSingleRole()` pour l'ancienne forme.
- Fichiers : `constants.js` (`ROLE_COLUMN`, le champ de `PROFILE_FIELDS`, version), `grist-data.js` (`listItems`, `enrich`, `roleEntries`, `warnAboutTextInLists`), `profile.js` (`choosableRoles`, `knownIds`, `rebaseList`), `profile-save.js` (`writeList`), `GRIST_SETUP.md`, `grist_structure.txt`, `specs.md`, `docs/` (utilisateurs, développeurs, maintenance), `VERSION.md`.
## 1.41.1 — Menu Compétences, onglet « C.U.R.I.E » : des groupes lisibles (« N° 3 »), plus de « — aucune correspondance — », des onglets sans cadres

Retour d'Antoine du 16 novembre 2026, avec une capture de l'onglet « C.U.R.I.E » dans son document : un groupe « — aucune correspondance — » en tête de liste (sur deux lignes), des titres « 0 », « 3 », « 13 » qu'il ne comprend pas, et des onglets « dans l'onglet dans l'onglet » trop lourds en bordures. Il a aussi demandé de revoir les tests, qui n'auraient pas dû laisser passer cela. Rien à régler dans Grist.

- **Ce qui n'allait pas en 1.38.0.** L'onglet faisait un groupe par valeur de la colonne `referenciel_C_U_R_I_E`, sans rien en dire. Dans le document d'Antoine, cette colonne contient des **numéros** (0, 3, 13…) et « — aucune correspondance — » : le menu les montrait tels quels. **Je n'avais jamais vu le contenu de la colonne** (le CHANGELOG de la 1.38.0 le disait : « son type et son contenu réels sont inconnus ») et ses tests avaient des valeurs que j'avais imaginées (« Groupe C », « Groupe U ») : ils contrôlaient ce que le code faisait, pas ce que la personne voit.
- **« — aucune correspondance — » n'est plus un groupe, ni en tête ni en bas.** Ni lui, ni une case vide, ni « 0 » (lu comme Grist lit un nombre vide), ni « aucun(e) … », « n/a », « néant », « vide », « sans objet », « non renseigné », « pas de … » ou un simple tiret (`isNoMatch()`, sans égard à la casse, aux accents ni à la ponctuation autour). Une compétence ainsi marquée **n'apparaît plus sous « C.U.R.I.E »** : le groupe « Hors C.U.R.I.E » de la 1.38.0 est supprimé (`curie` n'a plus de `fallback`). Elle reste sous « Classique », donc ses personnes restent trouvables ; la console en donne les identifiants de ligne. Une colonne qui ne dit que « rien » ne donne pas d'onglets.
- **Un numéro se lit « N° 13 »**, jamais « 13 » seul (`referentialLabel()`, option `referential` de `curie`), dans l'ordre des numéros (« N° 3 » avant « N° 13 ») ; « 03 » et « 3 » font un seul groupe ; un texte reste tel quel. **Le widget ne connaît pas le nom de ces numéros** : le titre d'un groupe est son numéro tant que la colonne ne porte pas de nom. C'est un état d'attente, pas un choix de conception : **le sens des numéros est à demander à Antoine.**
- **Un rangement sans libellé de repli n'est jamais le seul menu.** Si seule la colonne C.U.R.I.E est remplie (la colonne des domaines manque), le menu Compétences reste à plat avec toutes ses compétences : rangé par C.U.R.I.E seul, il perdrait celles que la colonne ne classe pas, qu'on ne pourrait plus cocher (`menuViews()`). `menuGroups()` rend `null` quand aucune valeur du menu n'a de groupe (pas d'onglet vide).
- **Des onglets sans cadre.** Un filet sous la barre, un trait violet de 2 px sous l'onglet affiché, le texte de l'autre en gris : plus de boîtier, plus de contour autour de l'onglet (la 1.38.0 emboîtait trois cadres : le menu, le boîtier, l'onglet). La barre fait 30 px au lieu de 38 (40 au toucher, comme avant) ; `--menu-head` passe à 84 px (102 px au toucher), un test compare cette valeur à la hauteur réelle de l'en-tête de 280 à 1 200 px. En contraste forcé, l'onglet affiché garde son contour.
- **Les tests regardent maintenant le menu.** (1) **Les données viennent du vrai document** : `withCurie` a les valeurs de la capture d'Antoine (« 3 », « 13 », « — aucune correspondance — »), et `withCurieCodes` (quatorze compétences, des « 0 », des numéros dans le désordre) ressemble à son menu. (2) `tests/e2e-curie-affichage.test.mjs` contrôle ce que le menu MONTRE : les titres, leur ordre, ce qui ne doit pas s'y trouver, l'absence de cadre au-dessus de la recherche. (3) `tests/support/menu-checks.mjs` donne des gardes qui valent pour tous les menus de filtre : `assertReadableMenu` (ni libellé vide, ni nombre nu, ni « rien », ni doublon) et `framesAboveSearch`. **Vérifié : sur le comportement de la 1.38.0, 7 des 8 nouveaux tests échouent** (le huitième garde un comportement qui n'existait pas encore).
- **Ce que cette version ne garantit pas.** (1) **Le sens des numéros** (numéros d'items d'un référentiel ? nombres sans lien avec un groupe ?) : à confirmer par Antoine ; sans nom dans Grist, « N° 13 » est le meilleur titre que le widget puisse donner. (2) **« 0 » est lu comme « rien »** : si c'est un vrai numéro, c'est une ligne de `isNoMatch()` à changer. (3) Rien n'a été essayé dans le vrai Grist : les captures et les tests sont rejoués dans Chromium avec des valeurs calquées sur la capture d'Antoine, pas sur son document.
- Tests : 15 de plus (1 289 en tout), dont 8 dans un vrai navigateur (536 en tout). `tests/e2e-curie-affichage.test.mjs` (8 tests, les contrôles d'interface ci-dessus), `tests/grist-data.test.mjs` (`isNoMatch()`, `referentialLabel()`, le `format` de `labelMapFromRows()`), `tests/load-directory.test.mjs` (la colonne avec les codes du vrai document, une colonne qui ne dit que « rien »), `tests/filters.test.mjs` (une valeur sans groupe hors du rangement, aucun menu rangé par C.U.R.I.E seul) ; `tests/e2e-curie.test.mjs`, `tests/constants.test.mjs` et `tests/fixtures.mjs` passent aux valeurs du vrai document.
- Fichiers : `constants.js` (`curie` sans `fallback`, option `referential`, `VERSION`), `grist-data.js` (`isNoMatch()`, `referentialLabel()`, `format` de `labelMapFromRows()`, `readReferenceMap()`, message de `completeGroupMap()`), `filters.js` (`menuGroups()`, `menuViews()`), `style.css` (`.view-tabs`, `.view-tab`, `--menu-head`), les tests ci-dessus et `tests/support/menu-checks.mjs`, `VERSION.md`, `specs.md`, `grist_structure.txt`, `TESTING.md`, `docs/utilisateurs.md`, `docs/developpeurs.md`, `docs/maintenance.md`.

## 1.41.0 — Les 1.39.0 et 1.40.0 remises en ligne, sans perdre les actions : celles de la colonne Actions de BDD s'affichent, et les tâches gardées en texte se lisent

La 1.39.0 (« Tâches » devient « Actions », rôle dans le PUI en pastilles) et la 1.40.0 (« Responsable de l'action 1.2 ») ont été retirées de la production le 16 novembre 2026 (PR #94) : **les actions ne s'affichaient plus sur les cartes**. Cette version remet tout ce qu'elles apportaient (leurs entrées ci-dessous restent vraies) et corrige les deux causes.

- **Cause 1 : la colonne `Actions` de `BDD` n'était plus lue.** La 1.39.0 avait décidé que les actions d'une personne sont ses tâches et ne lisait plus `BDD.Actions` ; or de nombreuses personnes n'ont **qu'**une action (remplie par la formule du document à partir de l'export de Resana), sans le détail des tâches : elles perdaient toute action (« ceux qui avaient des Actions, la catégorie Actions a disparu »). C'était un défaut de conception que je n'avais pas signalé : le retrait d'une colonne lue aurait dû être confronté aux données réelles avant de livrer. Le comportement voulu par Antoine : « Macro catégorie : Actions, et en dessous idéalement les tâches (une ligne par grande catégorie de tâches, le premier chiffre avant le point), et ceux qui n'avaient que des actions de renseigné et pas le détail des tâches, on affiche que les actions. »
  - `BDD.Actions` est lue de nouveau, **pour la carte seulement** (`heldActionsOf()`). Pour chaque numéro d'action : si la personne a une tâche de ce numéro (« 2.1 » pour l'action 2), la **tâche** s'affiche ; sinon c'est **l'action** (« [ PUI ] Action 2 : Processus métiers »). Une action **sans numéro** (« [InnovationS] - Axe Outils ») s'affiche toujours. Les rangées de la carte restent une par numéro d'action, les éléments sans numéro à la fin.
  - Une action de ce genre est une pastille **sans bouton** : le menu Actions filtre des tâches, elle n'y a pas d'entrée (`.tag-static`). Elle compte pour le rôle calculé « Membre d'une action ». Elle n'entre pas dans la fiche à modifier : « Modifier mon profil » n'édite que les tâches, et la relecture avant/après ignore ces actions (`recordedLabelsOf()`).
- **Cause 2 : une pastille « [0,14,21,30] » sous « Tâches ».** Une cellule de `BDD.Taches` contient du texte (Grist l'affiche en rouge) au lieu d'une liste de références. Ce n'est pas la 1.39.0 : la 1.38.0 en ligne l'affichait aussi. D'après la structure du document d'Antoine, `BDD.Taches` est remplie par `Taches.lookupOne(Taches=…)` : un `0` est une recherche qui n'a rien trouvé, et 14, 21, 30 sont des lignes de `Taches` (« Tâche 2.3 », « 4.2 », « 7.1 », des rôles de membre d'équipe). Le widget **lit désormais un texte entre crochets comme des numéros de ligne** (`idsInText()`, `listItems()`, le 0 ignoré) pour toutes les colonnes de liste de `BDD` : la carte montre les trois tâches. Un texte de numéros **sans crochets** (« 14, 21 ») n'est toujours jamais montré. La console dit où sont ces cellules (`[LISTES]` : identifiants de ligne de `BDD`, jamais un nom) pour les corriger dans Grist ; tant qu'elles sont du texte, la liste ne peut pas être modifiée depuis « Modifier mon profil » (le widget refuse, sans rien écrire).
- **Colonne créée par la 1.40.0.** La structure du document d'Antoine, relevée le 16 novembre après la 1.40.0, montre `BDD.Taches_responsable` (liste de références vers `Taches`) : la création de la colonne par le widget a donc fonctionné. Elle est vide, la version en ligne l'ignore, et elle peut rester.
- **Ce que cette version ne garantit pas.** (1) Rien de ceci n'a été essayé dans le vrai Grist d'Antoine : tout est vérifié dans Chromium avec le faux Grist des tests, avec des données de la forme de son document. (2) Le filtre « Actions » ne trouve pas une personne qui n'a qu'une action sans tâche (il cherche des tâches) ; il faudrait des tâches pour elle dans `Taches`. (3) Que 14, 21 et 30 soient bien des lignes de `Taches` est une lecture d'après sa structure : à contrôler sur une carte concernée (ses trois tâches doivent s'y trouver). (4) Les lectures de la 1.40.0 à confirmer par Antoine restent à confirmer (coordinateur de communauté, colonne dans `BDD`).

## 1.40.0 — « Responsable de l'action 1.2 » : la personne coche, dans son profil, les actions dont elle est responsable ; le widget crée la colonne qui les garde

Suite des points 3 et 4 de la réponse d'Antoine du 16 novembre 2026 (la 1.39.0 a fait les points 1 et 5 et mis le rôle en pastilles). **À régler dans Grist** : rien si un administrateur ouvre l'annuaire et que Grist laisse le widget ajouter une colonne ; sinon, créer à la main la colonne `Taches_responsable` de `BDD` (liste de références vers `Taches`, colonne de données : `GRIST_SETUP.md`, étape 1).

- **Une case « Responsable de » par action, dans « Modifier mon profil » (point 4).** Sous la liste des **Actions**, un bloc « Responsable de » porte **une case par action que la personne a choisie** : elle coche celles dont elle est responsable. Rien n'est coché d'avance ; le bloc n'apparaît qu'à partir de la première action choisie (on ne peut être responsable d'une action qu'on n'a pas) ; décocher une action dans la liste retire sa case et sa responsabilité (`follow()`, `responsibleBlock()` dans `profile-form.js`), la reprendre redonne une case décochée. Les cases se parcourent au clavier, ont chacune le nom de leur action et tiennent de 320 à 1 200 px. La relecture avant/après, le contrôle d'un changement concurrent et l'écriture sont ceux des autres listes : **une seule action Grist** écrit les actions et les responsabilités ensemble (`diffList()`, `rebaseList()`, un seul « Annuler » dans Grist). Un administrateur, mode admin allumé, voit le même bloc sur la fiche d'une autre personne (l'aide dit « cette personne ») et n'écrit que la ligne de cette personne.
- **La carte écrit « Responsable de l'action 1.2 » (point 3, suite).** Dans sa première section, « Rôle dans le PUI », une personne responsable lit, après son rôle choisi et « Membre d'une action », « **Responsable de l'action 1.2** » (une action) ou « **Responsable des actions 1.2, 1.3** » (plusieurs ; le numéro est celui du libellé, `taskCode()`, « [PUI] 01.02 Inspection » donne « 1.2 », et une action sans numéro s'écrit par son libellé). La pastille dit donc les actions, mais **le rôle, pour le filtre, reste un seul : « Responsable d'une action »** : un clic sur la pastille coche cette option du menu « Rôle dans le PUI », qui compte la personne une fois quel que soit le nombre de ses actions. La relecture dit ce qui change : une action de plus barre l'ancienne pastille et repère la nouvelle (`tagText()`, `contact.roleTexts`, `diffContacts()` compare les textes affichés).
- **Le rôle se calcule, il n'est écrit nulle part (point 4).** Comme « Membre d'une action » (1.39.0), « Responsable d'une action » vient d'un calcul à chaque lecture (`responsibleActions()`, `roleEntries()`, `grist-data.js`) : il garde les actions cochées dans `BDD.Taches_responsable` **que la personne a aussi** (comparées par libellé corrigé), si bien qu'une action perdue, par la personne, par Grist ou par un import, ôte la responsabilité sans que la colonne soit réécrite. Le menu du filtre le propose dès que `BDD` a la colonne (sans elle, personne ne peut l'avoir : le menu reste celui de la 1.39.0), même quand `Role_Dans_le_PUI` n'a pas de ligne de ce nom (`filterableRoles()`), et prend le libellé de la ligne « Responsable de l'action » ou « Responsable d'une tâche » quand il y en a une ; la liste « Rôle dans le PUI » du profil ne l'offre pas (`choosableRoles()`).
- **La colonne `Taches_responsable` : créée par le widget, pour un administrateur seulement.** Demande d'Antoine : « le widget fait les rajouts de colonne ». `createResponsibleColumn()` (`schema.js`) ajoute à `BDD`, par un seul `AddColumn`, une colonne de **données**, liste de références vers `Taches` (comme `BDD.Taches`). `ensureResponsibleColumn()` (`main.js`) ne la demande que si **un administrateur** (case `admin` d'`ACL`) a ouvert l'annuaire, que `BDD` a `Taches` et pas encore `Taches_responsable`, et que `Taches` a des lignes ; **une fois par chargement de la page**, et l'annuaire est relu ensuite (la case apparaît sans recharger). C'est le **seul** ajout de structure du widget après la table-sonde ; il ne modifie, ne renomme ni ne supprime aucune colonne existante (sauf le doublon numéroté `Taches_responsable2`, quand deux administrateurs ouvrent l'annuaire au même instant : le widget retire le sien, comme pour la sonde). **Quand Grist refuse** (la structure peut être verrouillée : `GRIST_SETUP.md`, étape 4, « Le jeu complet », point A), la console dit en une ligne ce qui s'est passé et renvoie à l'étape 1 (`[SCHEMA]`, niveau `info`), la case « Responsable de » n'est pas proposée, et tout le reste est comme avant : ni bandeau, ni message à la personne.
- **Lectures retenues, à confirmer par Antoine.** (1) Les « tâches » de sa demande sont les **actions** (1.39.0 : « Taches » s'appelle « Actions »). (2) « Rattacher aux actions » les rôles « membre d'une action » et « responsable d'une tâche/action » : le premier se déduit des actions de la personne (1.39.0), le second est **déclaré par la personne** sur sa fiche ; **« Coordinateur de communauté » n'a pas de lien avec une action dans les données** (ni colonne ni table), le widget ne le rattache donc à rien : il reste un rôle choisi. (3) « Dans la table dédiée aux actions, rajouter l'option du rôle » : la colonne est dans **`BDD`** et non dans la table des actions, parce qu'une cellule de cette table est commune à tout le monde alors qu'une personne n'écrit que **sa** ligne de `BDD` (règles d'accès, `GRIST_SETUP.md`, étape 4) ; avec la table des actions, il aurait fallu laisser tout le monde modifier les actions de tout le monde. (4) La responsabilité **part de zéro** : personne n'est « Responsable » tant qu'il ne s'est pas coché lui-même ; elle n'est pas reprise de `Taches_role` (le rôle d'une personne dans une tâche, 1.26.0, inchangé) ni de rien d'autre dans Grist.
- **Ce que cette version ne garantit pas.** (1) **Rien n'a été essayé dans le vrai Grist** : ni l'`AddColumn` d'une liste de références, ni sa lecture par `fetchTable`, ni l'écriture par une personne dont les règles d'accès ne listent pas la colonne (`GRIST_SETUP.md`, étape 4 : une règle qui nomme les colonnes écrites doit nommer aussi `Taches_responsable`) ; tout est vérifié dans Chromium avec le faux Grist des tests (`TESTING.md`, section 28 : le protocole à jouer sur une copie du document). (2) Avec la structure verrouillée (« Allow Editors to edit structure » décoché), seul un propriétaire du document peut créer la colonne : un administrateur qui n'est pas propriétaire ne la crée pas, il faut qu'un propriétaire administrateur ouvre l'annuaire une fois, ou la créer à la main. (3) Un administrateur qui ouvre l'annuaire et dont le refus se répète à chaque chargement lit une ligne de console de plus à chaque fois. (4) Les captures du guide utilisateur (`apercu.png`, `carte-anatomie.png`, `filtre-taches.png`) montrent encore l'ancienne disposition (voir 1.39.0) et n'ont pas le bloc « Responsable de » : le fil de documentation les régénère.
- **Écarts avec la maquette v5, à signaler à Antoine.** Ni le bloc « Responsable de » de la fenêtre de profil, ni la pastille « Responsable de l'action 1.2 » n'y figurent : ils viennent de sa demande du 16 novembre. Le widget ajoute une colonne au document, ce que la maquette ne prévoyait pas (le widget ne crée aucune table, sauf la table-sonde ; c'est ici une colonne, à sa demande).
- Tests : 35 de plus (1 258 en tout), dont 14 dans un vrai navigateur (524 en tout). `tests/responsible.test.mjs` (14 tests : `responsibleActions()`, `responsibleText()`, `taskCode()`, `tagText()`, `roleEntries()` avec la responsabilité, le champ du formulaire et son delta, `createResponsibleColumn()` avec le faux Grist : la demande exacte, le doublon retiré, le refus et sa phrase) ; `tests/e2e-responsible.test.mjs` (14 tests : la pastille et le menu du rôle, le bloc du profil, la relecture et l'écriture, la case qui disparaît avec son action, l'administrateur sur la fiche d'une autre personne, la colonne créée par un administrateur puis la case, pas de création pour un autre compte, la structure refusée, un document sans action, le clavier et la tenue de 320 à 1 200 px) ; `tests/enrich.test.mjs` (7 de plus : le rôle calculé avec la responsabilité, `filterableRoles()` selon la colonne, `tagText()`) ; les tests des fenêtres d'un administrateur (`tests/e2e-profile.test.mjs`, `tests/e2e-avatar.test.mjs`) et celui de l'identification (`tests/e2e.test.mjs`) ne comptent plus la colonne ajoutée à son arrivée parmi les écritures de lignes (`bddCalls`, `structureCalls`) ; le faux Grist des tests sait maintenant `AddColumn`, `RemoveColumn` et refuser la structure (`denyStructure`).
- Fichiers : `constants.js` (`RESPONSIBLE_COLUMN`, `RESPONSIBLE_LABEL`, le champ `Taches_responsable` de `PROFILE_FIELDS` et `companionOf`, version), `grist-data.js` (`RESPONSIBLE_ROLE`, `automaticRoles`, `filterableRoles`, `roleEntries`, `responsibleActions`, `responsibleText`, `tagText`, `taskCode`, `enrich`), `schema.js` (`createResponsibleColumn`), `main.js` (`ensureResponsibleColumn`), `profile.js`, `profile-form.js` (`responsibleBlock`), `preview.js` (`diffContacts`), `render.js` (le texte de la pastille), `dialogs.css` (`.resp-list`, `.resp-row`, `.resp-label`), `docs/` (utilisateurs, développeurs, maintenance, sécurité : la colonne créée), `GRIST_SETUP.md` (étape 1 : la colonne ; étape 4 : la liste des colonnes écrites, dont `Actions` n'est plus), `TESTING.md` (section 28), `VERSION.md`.

## 1.39.0 — « Actions » à la place de « Tâches », les actions rangées par numéro sur les cartes, le rôle dans le PUI en pastilles, « Membre d'une action » mis et retiré par le widget

Premier lot de la réponse d'Antoine du 16 novembre 2026 (points 1, 3 et 5 ; la suite des points 3 et 4, « Responsable de l'action 1.2 » et la case « Responsable » du profil, arrive en 1.40.0 : elle demande une colonne que le widget crée). Rien à régler dans Grist.

- **Les tâches s'appellent « Actions » (point 1).** Le bouton « Tâches » devient « **Actions** » (le menu qui range les tâches par action, inchangé : cocher une action coche toutes ses tâches, la flèche déplie le détail, la recherche trouve une action comme une tâche). L'ancien bouton « Actions » (la colonne `Actions` de `BDD`, une liste à plat) est **retiré** : la barre compte **sept boutons** (Actions, Communautés, GT, Compétences, Instances, Établissement, Rôle dans le PUI). Les noms internes ne changent pas (clé `taches`, table `Taches`, colonne `BDD.Taches`) : seul ce que la personne lit change, y compris dans la fenêtre « Modifier mon profil », où la liste « Tâches » devient « Actions » (toujours rangée par action) et où l'ancienne liste « Actions » n'existe plus. La table `Actions` reste lue, mais seulement pour nommer les groupes du menu (« Action 1: … ») : son entrée dans `CATEGORIES` n'a plus de colonne, de filtre, de pastille ni de liste de profil. **La colonne `BDD.Actions` n'est plus lue ni écrite** : une personne dont l'action n'est que dans cette colonne n'en a plus à l'écran, et la console le dit (`[REFS] N contact(s) affichable(s) ont une ligne dans la colonne Actions de BDD mais aucune dans la colonne Taches`, sans les nommer). Vérifié : le filtre garde sa logique (OU dans le menu, ET avec les autres), cocher une action coche ses tâches, cliquer une pastille de carte coche l'action de la personne.
- **Les cartes rangent les actions par numéro (point 1).** La section « Actions » d'une carte (celle des anciennes tâches) ne montre que les actions de la personne, **une rangée par numéro d'action** : « 1.2 » et « 1.3 » se suivent, « 3.5 » passe à la ligne ; les actions sans numéro forment la dernière rangée (`actionRows()`, `render.js` ; `.tag-group-values.by-action` et `.tag-row`, `style.css`). La carte « Après » de la relecture garde les repères (« + », barré) dans leur rangée.
- **« Rôle dans le PUI » est une section de pastilles comme les autres, la première de la carte (point 3, première moitié).** Le texte violet à droite de la ligne de l'e-mail (1.27.1 à 1.38.0), avec son ellipse, son infobulle et ses règles de masquage, est retiré : `fillRole()`, `roleTag()`, `.role-col`, `.role-text`, `.has-role` n'existent plus, le rôle suit les règles des autres pastilles (cliquable, filtre « Rôle dans le PUI », un seul arrêt de tabulation par carte, bord et texte foncés à l'impression, relecture avant/après). **C'est le retour sur une demande antérieure d'Antoine (1.27.1)** : il suffit de la rétablir si ce n'est pas ce qu'il voulait.
- **« Membre d'une action » est mis et retiré par le widget (point 5).** Toute personne qui a au moins une action (`BDD.Taches`) a le rôle « Membre d'une action », en plus de celui qu'elle a choisi (la carte lit « Référent qualité », puis « Membre d'une action »). Il n'est **écrit nulle part** : il se calcule à chaque lecture (`roleEntries()`, `grist-data.js`), si bien qu'il disparaît avec la dernière action, que Grist, un import ou un administrateur change les actions sans passer par le widget, et que personne n'attend d'écriture (un utilisateur ne peut de toute façon écrire que sa propre ligne). Le menu « Rôle dans le PUI » le propose même quand la table `Role_Dans_le_PUI` n'a pas de ligne de ce nom (`filterableRoles()`), et prend son libellé quand elle en a un (« Membre d'une action », « Membre de l'action »…, casse, accents et apostrophes ignorés) ; une valeur de ce nom écrite à la main dans `BDD.Role_dans_le_PUI` est ignorée (le calcul seul compte), et la liste « Rôle dans le PUI » de la fenêtre de profil ne l'offre pas (le choisir n'aurait aucun effet), sauf à la fiche qui le porte déjà.
- **Ce que cette version ne garantit pas.** (1) **Rien n'a été essayé dans le vrai Grist** : tout est vérifié dans Chromium avec le faux Grist des tests. (2) Pour que « Modifier mon profil » enregistre des actions, `BDD.Taches` doit être une colonne de **données** (voir `GRIST_SETUP.md`), comme avant. (3) Les captures du guide utilisateur (`apercu.png`, `carte-anatomie.png`, `filtre-taches.png`) montrent encore l'ancienne disposition : le fil de documentation les régénère. (4) Le point 4 (rattacher chaque rôle aux actions, case « Responsable » dans le profil, « Responsable de l'action x.y » sur les cartes) n'est pas dans cette version.
- **Écarts avec la maquette v5, à signaler à Antoine.** Le rôle dans le PUI n'est plus un texte sur la ligne de l'e-mail mais une section de pastilles en tête de la liste ; la barre de filtres compte un bouton de moins ; la liste d'actions des fenêtres de profil est celle des anciennes tâches.
- Tests : 9 de plus (1 222 en tout), dont 510 dans un vrai navigateur (`tests/enrich.test.mjs` : rôle calculé, ignoré quand il est écrit, nom pris dans la table, `filterableRoles` ; `tests/e2e-taches.test.mjs` : sept boutons, rangées par numéro d'action sur la carte, « Membre d'une action » mis et retiré, filtre du rôle ; `tests/card-tags.test.mjs` : le rôle est le premier arrêt de la barre de pastilles ; `tests/branding-layout.test.mjs` : un rôle très long reste dans la carte, de 320 à 1 920 px ; `tests/constants.test.mjs`, `tests/profile.test.mjs`) ; les tests du rôle sur la ligne de l'e-mail (`tests/branding-layout.test.mjs`, `tests/e2e.test.mjs`, `tests/print.test.mjs`) et de l'ancien filtre Actions sont remplacés.
- Fichiers : `constants.js` (libellés, `FILTERS`, `TAG_GROUPS`, `PROFILE_FIELDS`, version), `grist-data.js` (`roleEntries`, `automaticRoles`, `filterableRoles`, avertissement de la colonne `Actions`), `render.js` (`actionRows`, retrait de `fillRole`/`roleTag`), `profile.js` (rôles proposables), `main.js` (rôles du filtre), `style.css`, `dialogs.css`, `docs/utilisateurs.md`, `docs/developpeurs.md`, `GRIST_SETUP.md`, `TESTING.md`, `VERSION.md`.

## 1.38.0 — Menu Compétences : les onglets « Classique » et « C.U.R.I.E » ; fenêtre d'un administrateur : la case « Accepte d’apparaître »

Points 2, 6 et 7 des « retours pour finaliser le projet » d'Antoine (16 novembre 2026). Les points 1, 3, 4 et 5 (les Actions) et 8 et 9 (migration, documentation) sont traités à part. **À régler dans Grist pour avoir les onglets** : la colonne `referenciel_C_U_R_I_E` de la table `Competences` doit exister et être remplie ; sans elle, rien ne change.

- **Point 2, deux onglets au-dessus de la recherche du menu Compétences.** **Classique** est le rangement par domaine (`Macro_competences`), tel qu'avant. **C.U.R.I.E** range les mêmes compétences par la colonne `referenciel_C_U_R_I_E` de `Competences`, de la même façon : une case de groupe qui coche toutes ses compétences, une flèche pour déplier, le nombre de cartes par groupe et par compétence, la recherche sur les deux niveaux, la ligne d'aide. Une compétence que le référentiel ne classe pas est rangée sous **Hors C.U.R.I.E**, en fin de liste. **Il n'y a qu'une sélection** : ce qu'on coche, ce sont des compétences, et le filtre ne change pas (une carte reste trouvée si elle a l'une d'elles). Passer d'un onglet à l'autre garde donc les compétences cochées et le texte déjà tapé dans la recherche ; un groupe C.U.R.I.E ne coïncide pas avec un domaine, si bien qu'un groupe coché en entier d'un côté peut l'être en partie de l'autre. Le chiffre du bouton suit l'onglet affiché. Le menu s'ouvre sur « Classique » et garde l'onglet choisi jusqu'au rechargement de la page.
- **Les onglets sont facultatifs, comme la colonne.** Colonne absente, vide, illisible, ou jamais donnée à `readReferenceMaps()` : **pas d'onglets**, pas de bandeau d'erreur ni d'avertissement, le menu reste celui d'avant (la console dit seulement, au niveau `info`, que le rangement n'est pas proposé). Les onglets n'apparaissent que si **deux rangements au moins** ont des valeurs (`menuViews()`) : le menu Tâches, qui n'a que son rangement par action, n'en a pas. La colonne attendue est du texte ou un choix, **une valeur par compétence** ; une liste de choix s'écrit « C / R » et fait un groupe de plus à elle seule ; une colonne de type Référence n'est pas prise en charge.
- **Les onglets se lisent et se parcourent comme des onglets** (WAI-ARIA : `role="tablist"`, `tab`, `tabpanel`, un seul arrêt de tabulation sur l'onglet affiché, flèches gauche et droite, Début et Fin pour passer de l'un à l'autre ; la barre est nommée « Rangement des compétences »). Dans le menu, la barre d'onglets et la recherche restent collées en haut quand la liste défile (88 px de haut, 110 px au doigt). Le formulaire de modification d'une fiche range toujours les compétences par domaine : un seul rangement par liste.
- **Point 6, la case « Accepte d’apparaître dans l’annuaire » en tête de la fenêtre d'un administrateur.** Sur la fiche d'une autre personne, mode admin allumé, la première case de la fenêtre, sous l'identité et avant la photo et les champs, règle `Accepte_apparaitre`. Elle est **cochée à l'ouverture** (seules les fiches affichées ont un bouton « Modifier la fiche »). **Décochée puis enregistrée, la fiche quitte l'annuaire** : la relecture le dit d'abord (« Après cette modification, la fiche ne sera plus visible dans l’annuaire et vous ne pourrez plus l’ouvrir ici. La personne la réaffiche avec l’interrupteur « Apparaître dans l’annuaire » de sa page. »), montre la ligne « Accepte d’apparaître dans l’annuaire : Oui → Non » dans le détail des changements, et un seul `UpdateRecord` écrit un vrai booléen avec les autres colonnes modifiées (un seul « Annuler » de Grist défait tout). Si la personne a elle-même éteint son interrupteur pendant la relecture, la fenêtre dit qu'il n'y a plus rien à enregistrer. La case n'existe pas sur **sa propre fiche** (l'interrupteur du bandeau « Ma présence » la règle), ni à la **création** (qui a sa case cochée d'avance, « Apparaître dans l’annuaire »). Une fiche masquée n'a pas de carte : **l'administrateur ne peut pas la rouvrir depuis l'annuaire**, la personne la réaffiche avec son interrupteur (ou on coche `Accepte_apparaitre` dans Grist). Rien à régler dans Grist : la règle d'accès de `BDD` qui laisse les administrateurs écrire `Accepte_apparaitre` est déjà dans `GRIST_SETUP.md`.
- **Le focus d'un bouton « Modifier » dont la carte a disparu** revient au nombre de résultats (il se perdait sur la page : le bouton avait disparu avec la carte que l'enregistrement venait de retirer de l'annuaire, ce qui arrive aussi quand on change l'établissement d'une personne vers un établissement non validé).
- **Point 7, rien à changer.** Antoine a répondu que le filtre le fait déjà. Le menu Établissement ne liste que les établissements validés, fondateurs ou partenaires, dont le bouton est allumé : cocher ou décocher « Partenaires » ou « Fondateurs » fait apparaître ou disparaître les siens, et une coche dont l'option disparaît est retirée (1.27.3, `tests/e2e.test.mjs`). Aucun code n'a été touché. La liste d'établissements de la **fenêtre de modification d'une fiche**, elle, ne suit pas les interrupteurs : elle propose tous les fondateurs et partenaires, validés ou non, plus celui que la fiche porte déjà.
- **Écarts avec la maquette v5, à signaler à Antoine.** Ni les onglets du menu Compétences ni la case de la fenêtre d'un administrateur n'y figurent : ils viennent de sa demande du 16 novembre. Ils reprennent le vocabulaire de la maquette (le menu à groupes de la 1.13.0, la case d'une fiche d'établissement).
- **Ce que cette version ne garantit pas.** (1) **Rien n'a été essayé dans le vrai Grist** : ni la colonne `referenciel_C_U_R_I_E` (son type et son contenu réels sont inconnus ; si elle est d'un autre type que ceux ci-dessus, les groupes le diront à l'écran), ni la règle d'accès qui laisse un administrateur écrire `Accepte_apparaitre`. (2) Un administrateur qui masque une fiche ne peut plus la rouvrir depuis l'annuaire ; lui donner une vue des fiches masquées serait une autre version (les fiches masquées n'ont pas de carte parce que la personne ne les a pas acceptées). (3) Rejoué dans Chromium (bureau et tactile à 390 px), pas dans Firefox ni sur un vrai téléphone.
- Tests : 55 de plus (1 213 en tout), dont 22 dans un vrai navigateur (510 en tout). **Les onglets** : `tests/e2e-curie.test.mjs` (18 tests : les deux onglets au-dessus de la recherche, la même sélection d'un côté et de l'autre, le chiffre du bouton et les nombres de cartes, la recherche gardée au changement d'onglet, l'onglet gardé à la réouverture, le clavier et les rôles ARIA, l'absence d'onglets sans colonne, à 390 px et au doigt, la hauteur de l'en-tête collant), `tests/filters.test.mjs` (`menuViews()`, `menuGroups()` et les comptes par regroupement), `tests/constants.test.mjs` (`groupings`, `tab`, `optional`, la catégorie `curie`) et `tests/load-directory.test.mjs` (la colonne absente, vide, illisible : ni bandeau ni avertissement, et la lecture refusée de `Competences` qui ne range plus tout sous « Hors C.U.R.I.E »). **La case de l'administrateur** : `tests/profile.test.mjs` (le modèle du formulaire, le brouillon, `diffProfile()` dans les deux sens, un brouillon qui n'est pas un booléen refusé contre son champ, la case écartée hors administrateur et à la création, `rebaseChanges()`, `describeChanges()`), `tests/profile-save.test.mjs` (un vrai booléen écrit, la relecture d'une fiche qui quitte ou rejoint l'annuaire, un seul `UpdateRecord`, l'annuaire relu sans la fiche, la signature de conflit, fermé par défaut hors administrateur, `unsavedLabels()`), `tests/presence.test.mjs` (`describeHiddenFiche()` avec `withdrawn`) et `tests/e2e-profile.test.mjs` (4 tests : la case en tête, cochée, absente de sa propre fiche et de la création ; la relecture, l'écriture en une action, la carte qui disparaît et le focus au nombre de résultats ; la case avec une autre modification ; le brouillon gardé au retour et la personne qui s'est masquée elle-même entre-temps).
- Fichiers : `constants.js` (`groupings`, `viewsLabel`, `tab` et `optional` des catégories, la catégorie `curie`, `CONSENT_ADMIN_LABEL` et l'entrée `consent` de `PROFILE_FIELDS`, `VERSION`), `grist-data.js` (`readReferenceMaps()` : une colonne facultative absente, vide ou illisible n'est ni une erreur ni un avertissement), `filters.js` (`menuViews()`, `menuGroups()` et `computeFilterCounts()` par regroupement), `filter-menus.js` (`buildViewTabs()`, `showView()`, `paintView()`, `buildGroupedMenu()`), `main.js` (la sélection et les nombres relus au changement d'onglet, `withdrawn`, le focus), `profile.js`, `profile-save.js`, `profile-form.js` (`consentBox()`), `presence.js` (`describeHiddenFiche()` : `withdrawn`), `style.css` (les onglets), `dialogs.css` (`.es-chk-lead`), `docs/` (utilisateurs, développeurs, maintenance, sécurité, `docs/demo/capturer.mjs` : la capture de la fenêtre d'un administrateur vérifie la case, **et son image est à refaire**), `GRIST_SETUP.md`, `grist_structure.txt`, `specs.md`, `TESTING.md` (sections C.U.R.I.E et mode admin).

## 1.37.0 — Un bouton « Documentation » dans l'en-tête, dont l'adresse se change en un seul endroit

Point 9 des « retours pour finaliser le projet » d'Antoine (16 novembre 2026) : lire la documentation technique depuis le document Grist, par un petit bouton en haut. Premier pas de la préparation de la migration vers un dépôt de production
(point 8) : l'adresse de la documentation est une constante, elle ne se déduit pas de celle du widget. Rien à régler dans Grist.

- **Un petit bouton « Documentation » sous le slogan** (`#docLink`, `index.html`). Un clic ouvre **la page du dépôt** dans un autre onglet : son README, dont la section « Documentation » mène au guide utilisateur, à la documentation développeur, à `GRIST_SETUP.md`, à la sécurité et à la
  maintenance, rendues par GitHub (tableaux, schémas, images). Le lien porte `target="_blank"` et `rel="noopener noreferrer"` comme celui du bandeau du bas : l'onglet n'a pas accès à la page du widget (`window.opener` vaut `null`, vérifié). Il est annoncé aux lecteurs d'écran « Documentation (s'ouvre dans
  un nouvel onglet) » ; la flèche ↗ est décorative.
- **Pourquoi un onglet, et non la page affichée dans le widget.** (1) GitHub refuse d'être affiché dans un cadre (`X-Frame-Options: deny` sur `github.com`, relevé le 16 novembre 2026). (2) Lire les fichiers du dépôt et les mettre en page dans le widget demanderait un `fetch` de plus et un convertisseur
  Markdown : la page de sécurité garantit aujourd'hui **une seule requête réseau** (l'envoi d'un logo ou d'une photo), et le widget a l'accès complet au document. (3) Ces pages font de 30 à 300 Ko de texte chacune, et le cadre d'un widget Grist est petit. Si l'ouverture dans le widget lui-même reste voulue,
  la piste est un cadre sur la version GitHub Pages des pages (une adresse de plus dans la politique de sécurité de contenu, `frame-src`, et des pages sans la mise en forme de GitHub) : à décider avec Antoine.
- **Une seule adresse à changer : `DOCS_URL`** (`constants.js`, à côté de `PUI_URL`). Elle vaut aujourd'hui `https://github.com/lombre33/Annuaire_PUI_Bordeaux#documentation`. À la migration vers le dépôt de production, c'est cette ligne qui change (avec `manifest.yml` et les adresses de la documentation). **Une chaîne vide retire
  le bouton** : à employer si le nouveau dépôt n'est pas lisible sans compte, car la page ne s'ouvrirait pas pour les personnes du document. `index.html` n'a pas d'adresse : `main.js` la donne au lien, qui est caché tant qu'il n'en a pas. Un `index.html` ancien, sans le lien (le cache de GitHub Pages garde chaque
  fichier dix minutes), ne gêne pas le code neuf.
- **Où il est, et pourquoi.** Sous le slogan, et non sur la ligne du titre : la largeur de cette ligne règle le centrage des financeurs (`style.css`, « En-tête »), un bouton de plus l'aurait élargie. Il tient dans la largeur du slogan, donc rien ne bouge à 320, 414, 860, 1 180 et 1 480 px (mesuré : les financeurs restent centrés, aucun
  défilement horizontal). Même teinte et même bord que « Réinitialiser » ; il **ne s'imprime pas** (une commande de plus, comme la barre d'outils).
- **Sécurité.** Aucune requête du widget : c'est un lien, le navigateur l'ouvre au clic. `docs/securite.md` (puce « Réseau ») le dit, nomme `github.com` et `DOCS_URL`, et `tests/docs.test.mjs` exige maintenant **deux** adresses écrites dans `constants.js` (`PUI_URL`, `DOCS_URL`), dont chacune porte `rel="noopener noreferrer"` et
  dont le serveur est nommé dans la page de sécurité.
- **Tests.** `tests/doc-link.test.mjs` (7 tests, dont 5 dans un navigateur) : `DOCS_URL` vide ou en https sans identifiants ; le lien de `index.html` (caché, sans adresse, autre onglet, nom pour les lecteurs d'écran) ; sa place (dans l'en-tête, sous le titre, au-dessus de la barre d'outils, au moins 24 px) ; un clic qui
  ouvre `DOCS_URL` dans un onglet sans `window.opener` ; rien sur le papier ; rien sans adresse (`constants.js` servi avec `DOCS_URL = ''`) ; rien non plus avec un `index.html` ancien. Cinq échouent avec l'ancien code.
- **À confirmer par Antoine, dans le vrai Grist.** Le lien suit le même principe que celui du bandeau du bas (qui n'a jamais posé de problème), mais un clic dans le cadre de Grist n'a pas été essayé ici : si Grist empêchait l'ouverture d'un onglet depuis un widget, ni l'un ni l'autre ne s'ouvrirait. Les captures de
  `docs/images/` qui montrent l'en-tête n'ont pas le bouton : elles seront refaites à la prochaine passe sur la documentation.

## 1.36.0 — Audit UI/UX : le bord des champs se voit, 4 à 5 colonnes sur les très grands écrans, la page s'imprime, la police Inter est embarquée

Dernier lot de la réponse d'Antoine du 3 novembre 2026 (« Les seize »), le troisième des **onze constats qui changent un peu l'écran** (U25, U12, U11, U41). Comme convenu, chacun est montré en images avant/après à Antoine avant d'être fusionné, et il peut en
refuser un. Rien à régler dans Grist.

- **U25, le bord des champs se voit (WCAG 1.4.11, 3:1).** Le bord du champ de recherche faisait 1,23:1 sur blanc : on ne reconnaissait un champ vide qu'à son fond (1,06:1). `--field-line` (`#7d879c` : 3,6:1 sur blanc, 3,4:1 sur le fond des champs) remplace
  `--line` (`#e4e8f0`) pour le bord du **champ de recherche**, des **boutons de filtre**, de la **recherche d'un menu** et de l'**interrupteur Fondateurs/Partenaires** (`style.css`), et des **champs, listes déroulantes et recherches des fenêtres** (`.fld input`, `.fld select`,
  `.dd-trigger`, `.pick-search`, `.es-add > input`, `dialogs.css`). Le **bouton allumé** de l'interrupteur a un contour violet intérieur (`#443aaf`, 8,5:1) : son blanc sur le fond du boîtier (1,06:1) et la couleur de son texte ne suffisaient pas à dire l'état. Au toucher, un bouton de
  filtre refermé garde son bord foncé (le survol y reste collé). **Non touché, volontairement** : les cartes (1,08:1 sur le fond) et les filets, les cadres des menus et des fenêtres, la croix de fermeture et les pastilles à choisir (leur texte les identifie), « Réinitialiser » et les
  boutons du bandeau « Ma présence » (des boutons à texte ; « Réinitialiser » grisé garde son bord clair, un composant inactif échappant à la norme), l'étoile ✦ de l'écran vide (2,46:1, décorative). Les couleurs de survol et de focus (violet) ne changent pas.
- **U12, 4 à 5 colonnes sur les très grands écrans.** La page s'arrêtait à 1 480 px et la grille à 3 colonnes de 484 px : 220 px de marge de chaque côté à 1 920 px, 540 px à 2 560 px, et 6 cartes entières au premier écran à 1 920 × 1 080. À partir de **1 670 px** de large (de quoi tenir
  4 cartes de 390 px, la largeur d'une carte à 1 280 px) la page s'élargit jusqu'à **2 200 px** et la grille compte autant de colonnes de 390 px au moins que la largeur en laisse (`repeat(auto-fill, minmax(390px, 1fr))`) : **4 colonnes à 1 920 px, 5 dès 2 090 px** (barre de défilement de
  15 px comprise), des cartes de 393 à 487 px. **En dessous de 1 670 px rien ne change** (3 colonnes de 484 px au plus, page de 1 480 px au plus) : c'est ce que gardent les tests, de 1 024 à 1 669 px.
- **U11, la page s'imprime.** Aucune règle d'impression : la page sortait en 3 à 4 pages avec sa barre d'outils (recherche, filtres, interrupteurs), des cartes coupées en deux entre deux pages et, sans « graphiques d'arrière-plan » (le réglage par défaut des navigateurs), des pastilles,
  des initiales et des badges au texte blanc sur du blanc. Sur le papier (`@media print`, `style.css`) : **plus de commande** (barre d'outils, bandeau « Ma présence », bande du mode admin, boutons « Modifier », bouton « Réessayer », lien d'évitement, pastille « Haut de page »), **plus de fond**
  de page ni d'ombre ; **une carte reste entière sur sa page** (`break-inside: avoid`) et toutes sont dessinées (`content-visibility: visible` : `auto` laissait certaines cartes à leur hauteur estimée de 480 px, du blanc sous leur texte) ; les **pastilles, les initiales et les badges d'établissement**
  ont un **texte foncé et un bord**, au lieu d'un fond de couleur qui ne s'imprime pas (le rôle PUI, un texte violet sans fond, et les badges à logo restent tels quels) ; marges de page de 12 mm. À arbitrer par Antoine, comme l'audit le notait : les pastilles perdent leur couleur sur le papier
  (les titres de groupe, eux, gardent la leur), **même si la personne qui imprime coche « graphiques d'arrière-plan »** : le fond de ces éléments est forcé en blanc (`background: #fff !important`), car aucune règle de style ne sait si
  l'option est cochée et un texte foncé sur du blanc se lit dans les deux cas. *Correction du 4 novembre 2026 : cette note disait qu'un fond de couleur est une option du navigateur que la personne qui imprime peut cocher ; c'était inexact.*
- **U41, la police Inter est embarquée.** Elle était la première de la pile sans être chargée nulle part : le rendu dépendait de sa présence sur le poste, et un poste sans elle retombait sur la police du système, aux lettres plus larges ou plus étroites, donc avec d'autres coupures et
  d'autres troncatures que celles qu'on avait mesurées (la CI, sans Inter, en avait donné la preuve avec la pastille « Haut de page » de la 1.34.0). Quatre fichiers WOFF2, **un sous-ensemble latin de chaque graisse** (`assets/fonts/inter-400.woff2`, `-600`, `-700`, `-800` : 21 à 22 Ko chacun,
  87 Ko en tout, tirés d'**Inter 4.0** sous licence **SIL OFL 1.1**, dont le texte et la provenance sont à côté d'eux : `LICENSE.txt`, `LISEZ-MOI.md`, avec la commande qui les refait), déclarés par `@font-face` (`style.css`, `font-display: swap` : le texte s'affiche tout de suite dans la police du système
  et passe à Inter dès qu'elle est là), préchargés dès l'en-tête de `index.html` (quatre `<link rel="preload" as="font" crossorigin>`) et permis par la politique de sécurité de contenu (**`font-src 'self'`**, et rien d'autre : une police d'un autre site reste refusée ; `docs/securite.md` recopie la
  politique, une ligne de plus). **Le rendu ne change pas** : mesuré sur le jeu de tests à 1 280 px, la page est **identique à celle que donne Inter installée, pixel pour pixel, sauf la devise en italique** (le navigateur penche la graisse droite ; Inter a un vrai italique, qu'on n'embarque pas : la différence est
  à peine visible à 12,5 px). **À 2× (écran Retina)**, les boîtes de texte sont identiques au centième de pixel près (390 textes mesurés, seule la devise diffère de 1,5 px), mais le navigateur ne rastérise pas tout à fait de la même façon une police du poste et une police du site : le dessin des lettres peut différer d'un pixel, sans rien déplacer. La graisse 700 est déclarée **de 650 à 750** : les graisses intermédiaires de la feuille de style (650, 750) y tombent, comme avec la police installée, au lieu de passer à 800 (la règle des polices du web va vers le plus gras), ce qui élargissait de 1 à 2 px les libellés des filtres.
  Un signe absent des fichiers (☎ ✎ ✦ ▾ ✕, que l'Inter d'origine n'a pas non plus) s'affiche dans la police du système, comme avant. Conséquence pour la CI : les textes ont désormais la même largeur partout, avec ou sans Inter sur la machine (le harnais attend que les quatre fichiers soient chargés avant le premier contrôle).
- **Écarts avec la maquette v5, à signaler à Antoine.** Le bord des champs, des boutons de filtre et de l'interrupteur est plus marqué que le filet pâle de la maquette (3,6:1 au lieu de 1,2:1) ; le bouton allumé de l'interrupteur a un contour ; au-delà de 1 670 px la grille a 4 ou 5 colonnes au lieu de 3 ; la page a une
  mise en forme d'impression que la maquette ne montre pas (pastilles sans couleur sur le papier) ; la police est la même que celle de la maquette (Inter), mais chargée au lieu d'être supposée présente.
- **Ce que cette version ne garantit pas.** (1) **Rien n'a été essayé dans le vrai Grist ni sur un vrai écran** : la police est vérifiée dans Chromium, y compris dans un cadre `sandbox` sans `allow-same-origin` (origine opaque, comme peut l'être le cadre de Grist), pas dans le vrai Grist ; si les fichiers ne se chargeaient
  pas, le texte resterait lisible dans la police du système (retour en arrière : retirer les quatre `@font-face`). (2) L'impression est vérifiée dans Chromium (styles calculés en média « print », PDF A4 portrait et paysage), pas dans Firefox, Safari ni sur une imprimante. (3) Les colonnes sont mesurées de 1 700 à 3 440 px
  dans Chromium, pas sur un vrai grand écran. (4) La devise de l'en-tête est penchée par le navigateur, pas dessinée en italique.
- Tests : 27 de plus (1 151 en tout), dont 16 dans un vrai navigateur (483 en tout) (`tests/fonts.test.mjs` : les quatre `@font-face`, les fichiers WOFF2 et leur poids, le préchargement, `font-src 'self'`, la licence, les quatre graisses chargées dans la page, le texte dessiné par la police du site et non par une police installée ou de secours, tout le français dans le sous-ensemble, 650 à 750 sur la même graisse ; `tests/field-borders.test.mjs` : 3:1 pour `--field-line`, les neuf contrôles qui la prennent, le contour du bouton allumé, les bords calculés dans la page et dans une fenêtre, le bouton de filtre refermé au toucher ; `tests/wide-grid.test.mjs` : trois colonnes jusqu'à 1 669 px, quatre puis cinq de 1 700 à 3 440 px, rien ne dépasse ; `tests/print.test.mjs` : aucune commande sur le papier, la carte entière, tout texte lisible sur le blanc, les bords des pastilles, l'impression en PDF). `tests/responsive.test.mjs` : deux tests mis à jour (4 colonnes à 1 920 px, le bord d'un bouton de filtre refermé au toucher) ; `tests/e2e-csp.test.mjs` : la police se charge aussi dans le cadre sandbox. 21 des 27 nouveaux échouent sur le code de la 1.35.0 ; les six autres sont des gardes qui disent ce qui ne change pas (le bord des cartes et des filets, la pile de polices, l'aspect des graisses 650 à 750, l'impression en PDF, les trois colonnes sous 1 670 px, le débordement). La suite passe en entier avec les polices de cette machine et avec celles de la CI (sans Inter) ; GWaudit reste à 90/100.
- Fichiers : `style.css` (`@font-face`, `--field-line`, bords, interrupteur, grille de 1 670 px, `@media print`), `dialogs.css` (bords des champs), `index.html` (`font-src`, préchargement), `assets/fonts/` (4 fichiers, `LICENSE.txt`, `LISEZ-MOI.md`), `constants.js` (version), `docs/securite.md` (une ligne de la politique et une phrase,
  que `tests/csp.test.mjs` exige), `docs/demo/serveur-demo.mjs` (un type de plus servi, `.woff2` : sans lui la démonstration ne livrait pas les polices, qui restaient en erreur, et retombait sur celle du système ; `tests/docs.test.mjs` vérifie maintenant que les quatre fichiers sont servis), `tests/support/harness.mjs` (woff2, attente des polices), `tests/support/css.mjs` (lecture des feuilles, tirée de `tests/accessibility.test.mjs`).

## 1.35.0 — Audit UI/UX : le bandeau « Ma présence » garde sa place, des messages en clair, « Réessayer » quand l'annuaire ne se charge pas, un écran vide qui dit pourquoi

Troisième lot de la réponse d'Antoine du 3 novembre 2026 (« Les seize »), le deuxième des **onze constats qui changent un peu l'écran** (U50, U52, U51, U30) ; les derniers (U25, U12, U11, U41) suivent en 1.36.0. Comme convenu,
chacun est montré en images avant/après à Antoine avant d'être fusionné, et il peut en refuser un. Rien à régler dans Grist.

- **U50, le bandeau « Ma présence » ne repousse plus les cartes.** La personne connectée n'est connue qu'après une écriture dans la table-sonde (`readIdentity()`, `identity.js`) ; quand cette écriture finissait après la lecture de l'annuaire,
  le bandeau apparaissait au-dessus des cartes déjà affichées et les poussait de 44 px (cadre de 860 px) à 172 px (téléphone). `pending()` (`account-ui.js`) lui réserve sa place dès le départ : une **copie du bandeau**, grisée, sans texte
  lisible, avec les éléments du cas le plus courant (une personne qui apparaît : l'interrupteur et « Modifier mon profil »), donc la même mise en page et la même hauteur à toutes les largeurs. Elle n'a pas d'identifiant, est `aria-hidden` et
  `inert` (ni lue, ni atteignable au clavier) et reste invisible en mode contraste élevé tout en gardant sa place. Elle disparaît quand le vrai bandeau paraît, ou quand il est sûr qu'il ne paraîtra pas : personne d'identifié (compte anonyme,
  sonde refusée), annuaire illisible. Un compte Lecteur (`readonly=true`) n'a jamais de bandeau : rien n'est posé pour lui, donc rien n'apparaît puis ne disparaît (`READ_ONLY`, `main.js`, que les trois lectures de l'identité se partagent).
  **Mesuré avec une sonde ralentie à 2,5 s : la première carte ne bouge plus, à 0 px près, de 320 à 1 480 px**, avec les polices du poste d'audit comme avec celles de la CI. **Limite** : un bandeau plus haut que le cas courant (trois raisons
  de masquage, un administrateur ou un responsable avec leurs boutons) pousse encore les cartes de la différence.
- **U52, les messages du bandeau « Ma présence ».** Les deux phrases qui renvoyaient à « un administrateur » sans dire qui ni comment ne le font plus : « Vous avez accepté d'apparaître, mais votre fiche reste masquée : votre établissement n'a pas
  encore été validé. » et « Grist a refusé la modification : vos droits ne permettent pas de changer cette information. » (le widget ne sait pas qui est l'administrateur, et ne donnera pas d'adresse de personnes : la formule est retirée plutôt que
  laissée vague). Les raisons du masquage n'avaient plus de jargon à perdre (« périmètre » a disparu en 1.27.0) : inchangées. **La colonne à formule** n'affiche plus à toute personne un nom de colonne et un renvoi à `GRIST_SETUP.md` : elle lit la
  phrase générale (« La modification n'a pas pu être enregistrée. Réessayez ; … »), et la console dit la colonne et la marche à suivre (`[PRESENCE] La colonne Accepte_apparaitre est une colonne à formule…`). **Un échec d'écriture est annoncé
  tout de suite** : il a sa propre région (`.account-error`, `role="alert"`) au lieu de la région d'état polie, qui garde « Enregistrement… » et les confirmations. Visuellement rien ne change. **Non touché** : les « Contactez un administrateur »
  des fenêtres de modification, de création, d'établissement et d'envoi de fichier (d'autres constats), la phrase d'une fiche créée mais masquée (`describeCreated()`) et celle de la colonne « email » absente de `BDD`, qui est une affaire de
  configuration où prévenir l'administrateur reste le seul geste.
- **U51, ce qu'on voit quand le bandeau n'apparaît pas : rien de plus à l'écran, volontairement.** Une adresse absente de `BDD` a son bandeau depuis la 1.18.0 (« Compte absent de l'annuaire », avec « Créer ma fiche ») ; la table-sonde absente, la
  formule qui ne renvoie aucune adresse et l'écriture de la sonde refusée restent en console (`[IDENTITE] …`), ce que l'audit jugeait suffisant (« la console suffit ») ; le compte Lecteur le dit aussi en console. **La ligne « Compte en lecture seule :
  votre présence ne peut pas être modifiée ici » que l'audit proposait n'est pas ajoutée** : un compte Lecteur est, le plus souvent, celui d'un visiteur qui consulte l'annuaire sans y avoir de fiche, et elle lui parlerait d'une « présence » qu'il
  n'a pas ; elle ajouterait aussi une rangée au-dessus des cartes pour tous ces visiteurs. À arbitrer par Antoine : si la personne dont c'est le cas doit être prévenue, c'est peu de code.
- **U30, des messages en clair et un geste pour réparer.** Le bandeau rouge (`#statusBanner`, devenu un conteneur : `p.status-text` en `role="alert"`, et un bouton) offre **« Réessayer »** quand l'annuaire ne se charge pas : il relit Grist ; pendant
  l'essai le bouton dit « Nouvelle tentative… » et ne répond plus (`aria-disabled`, pour garder le focus) ; si l'essai échoue le message le dit (« La nouvelle tentative a échoué. ») et le bouton redevient « Réessayer », avec le focus ; si l'essai réussit
  le bandeau part avec son bouton et le focus passe au compteur, au lieu de se perdre. Une panne ultérieure d'un annuaire déjà affiché garde les cartes et offre le bouton aussi. Quand le script de l'API de Grist ne s'est pas chargé, le bouton est
  **« Recharger la page »**. Le message d'une panne de chargement (`describeLoadFailure()`, `grist-data.js`) nomme toujours la table ou la colonne manquante, puis dit quoi faire : « Cliquez sur « Réessayer » ; si le problème persiste, prévenez la personne
  qui gère l'annuaire (le détail est dans la console du navigateur). » Les trois messages d'un annuaire dont rien ne s'affiche ne citent plus de colonne : « Personne n'a encore accepté d'apparaître dans l'annuaire. », « Aucun contact ne peut s'afficher :
  aucun n'est rattaché à un établissement. Prévenez la personne qui gère l'annuaire. » et « Aucun contact ne remplit les conditions pour s'afficher (un nom, un établissement validé, fondateur ou partenaire). … » ; **la phrase d'avant, avec le nom des colonnes
  et le geste à faire dans Grist, passe en console** (`[GRIST] …`, en avertissement), à l'usage de qui gère le document. **L'écran « Aucun contact » dit pourquoi** (`describeEmptyResults()`, `filters.js`) au lieu de dire toujours « Modifiez votre recherche ou
  réinitialisez les filtres » : annuaire sans contact (titre « Aucun contact à afficher », phrase « L'annuaire ne contient aucun contact pour le moment. », sous le bandeau qui l'explique au lieu de le contredire), « Fondateurs » et « Partenaires » tous deux éteints
  (« Ni « Fondateurs » ni « Partenaires » n'est activé : activez-en un pour voir des contacts. », ce que « Réinitialiser » ne dit pas), résultats derrière l'autre interrupteur (« Parmi les fondateurs, aucun contact ne correspond. Activez « Partenaires » pour voir 1 résultat. »),
  et, pour une recherche qui ne donne vraiment rien, la phrase d'avant, mot pour mot. Nouveau module `status-ui.js` (`createStatusBanner()`, `createEmptyState()`, DOM seulement) ; `showStatus()` disparaît de `main.js`, le bandeau est un objet.
- **Écarts avec la maquette v5, à signaler à Antoine.** Pendant l'attente de l'identité, une copie grisée du bandeau « Ma présence » tient la place du vrai (la maquette n'a pas d'attente) ; le bandeau d'état a un bouton ; l'écran « Aucun contact » a trois phrases
  de plus que celle de la maquette, qui reste celle d'une recherche sans résultat ; deux messages du bandeau « Ma présence » ne disent plus « Contactez un administrateur » ; un échec d'écriture est annoncé aux lecteurs d'écran en alerte (rien ne change à l'œil).
- Tests : 18 de plus (1 124 en tout), dont 12 dans un vrai navigateur (467 en tout) (`tests/account-room.test.mjs` : la première carte ne bouge pas de 320 à 1 280 px, la copie ni lue ni atteignable, jamais de copie pour un compte Lecteur, la place rendue quand personne
  n'est identifié ou que l'annuaire est illisible ; `tests/status-feedback.test.mjs` : `describeEmptyResults()`, l'écran vide dans la page selon la cause, « Réessayer » du premier clic à la réussite en passant par une panne et par un essai lent, le focus, « Recharger la page » ;
  `tests/presence.test.mjs`, `tests/load-directory.test.mjs`, `tests/e2e.test.mjs` : les nouvelles phrases, la colonne à formule en console, `describeLoadFailure()`). Tous échouent sur le code de la 1.34.0, sauf deux gardes (un compte Lecteur n'a pas de bandeau,
  un annuaire illisible ne garde pas la place du bandeau). La suite complète passe avec les polices du poste d'audit (Inter) et avec celles de la CI (DejaVu Sans). **Non essayé** dans le vrai Grist d'Antoine (la durée réelle de la sonde et l'ordre d'arrivée de l'identité
  et de l'annuaire sont à vérifier), ni avec un vrai lecteur d'écran. Revenir en arrière : `git revert` de la fusion.

## 1.34.0 — Audit UI/UX : la recherche d'un menu reste en haut, le compteur dit « N sur M », « Réinitialiser » grisé au repos, l'aide des menus rangés par groupe

Deuxième lot de la réponse d'Antoine du 3 novembre 2026 (« Les seize »), le premier des **onze constats qui changent un peu l'écran** (U37, U36, U27) ; les autres (U30, U51, U52, U50, puis U25, U12, U11, U41) suivent
en 1.35.0 et 1.36.0. Comme convenu, chacun est montré en images avant/après à Antoine avant d'être fusionné, et il peut en refuser un (comme les « +N » des pastilles). Rien à régler dans Grist.

- **U37, la recherche d'un menu reste en haut quand la liste défile.** Avec une trentaine d'options un menu fait environ mille pixels de haut pour trois cents visibles, et le champ de recherche sortait de la vue au premier
  coup de molette : pour affiner il fallait remonter. `buildMenuHead()` (`filter-menus.js`) le range dans un en-tête `position: sticky` collé au bord haut du menu, opaque (les cases qui passent dessous ne se voient pas à côté du champ) ;
  le menu perd sa marge du haut, que l'en-tête porte, et garde `scroll-padding-top` : au clavier, la case qu'on atteint s'arrête sous le champ au lieu de passer dessous (WCAG 2.4.11), anneau de focus compris. Sur écran tactile,
  où le champ fait 40 px de haut et non 32, la réserve suit (`--menu-head`). Rien ne change à l'ouverture d'un menu court.
- **U36, le compteur dit ce que la recherche et les filtres écartent, et « Réinitialiser » dit s'il y a quelque chose à réinitialiser.** Le compteur disait « 12 contacts » sans dire sur combien : il dit maintenant « 12 sur 245 contacts »
  dès qu'une recherche ou un filtre écarte des contacts (`contactCountText()`, `grist-data.js`), et reste « 245 contacts » sinon, comme dans la maquette v5. **Le « 245 » est ce que les interrupteurs Fondateurs/Partenaires laissent
  voir** (`countInScope()`, `filters.js`) : un interrupteur est une commande à part, à côté du compteur, qui change l'ensemble dont on part, il ne compte pas parmi les contacts « écartés ». Écrire « 245 sur 400 » dès l'arrivée aurait
  changé la vue que tout le monde voit en premier et contredit « Réinitialiser » grisé ; si Antoine préfère l'autre lecture (tout l'annuaire, interrupteurs compris), c'est une ligne de `main.js`. La pastille « Haut de page »
  dit la même chose. « Réinitialiser » est grisé tant que la recherche est vide et qu'aucune case n'est cochée (`syncResetButton()`, `main.js`) ; il s'allume à la première lettre tapée, avant même que la recherche soit appliquée, ou à la
  première case. **Grisé, pas désactivé** : `aria-disabled` et non `disabled`, comme l'interrupteur de présence, pour que le bouton garde le focus quand les filtres sont retirés (un bouton désactivé le perdrait et le clavier repartirait du haut
  de la page) ; un lecteur d'écran le lit « indisponible » et le clic grisé ne fait rien. Les interrupteurs Fondateurs/Partenaires ne l'allument pas : « Réinitialiser » n'y touche pas.
- **U27, l'aide des menus rangés par groupe est écrite dans le menu.** « Cochez un domaine pour toutes ses compétences, ou dépliez-le pour choisir parmi elles » n'était que l'infobulle (`title`) du bouton « Compétences », que ni le toucher ni
  le clavier ne montrent. `buildMenuHelp()` l'écrit sous la recherche (12 px, gris des textes secondaires), liée au menu par `aria-describedby` pour qu'un lecteur d'écran la lise à l'ouverture ; elle défile avec la liste et s'efface
  pendant une recherche, qui déplie tous les groupes et a besoin de la place. Même chose pour « Tâches » (« action »). Un menu à plat (Instances, Établissement, GT, ou un regroupement absent de Grist) n'a pas de ligne d'aide, et l'infobulle du
  bouton reste.
- **La pastille « Haut de page » ne sort plus de l'écran.** Le nombre de contacts s'allonge (« 40 sur 44 contacts », et « 1 234 sur 45 000 contacts » pour un annuaire national) : avec la police du système, plus large qu'Inter que le poste d'audit a
  installée, la pastille de 252 px pouvait dépasser 340 px et sortir par la gauche sur un téléphone de 320 à 360 px (le test de taille de la pastille l'a vu sur la CI, dont les polices sont celles du système). `.scroll-tools` passe à la ligne
  (`flex-wrap`, `max-width`) : le bouton se place sous le nombre quand les deux ne tiennent pas côte à côte. Rien ne change quand ils tiennent.
- **Écarts avec la maquette v5, à signaler à Antoine.** Le compteur écrit « N sur M contacts » quand la recherche ou un filtre écarte des contacts ; « Réinitialiser » est grisé au repos ; les menus « Compétences » et « Tâches » ont une ligne d'aide de plus
  (environ 24 px de haut) ; la recherche d'un menu est collée en haut. Le reste de la barre d'outils, les cartes et les menus courts sont inchangés.
- **`main.js` repasse sous les 600 lignes de code** (GWaudit le comptait à 603 avec les ajouts ci-dessus, et le score global passait de 90 à 89 ; 577 maintenant). Sans rien ajouter à la liste des modules : `userFacing()` et
  `userFacingEtab()`, copies l'une de l'autre, sont deux appels d'une même fabrique (`userFacingError()`) ; les six `try`/`catch` qui les appelaient passent par un seul `speaking()` ; les deux phrases « Le fichier … reste dans les pièces
  jointes du document sans servir. », écrites chacune deux fois, le sont une fois (`PHOTO_LEFTOVER`, `LOGO_LEFTOVER`). **Aucun message ne change** : `tests/e2e-avatar.test.mjs` et `tests/e2e-etablissement.test.mjs` les lisent mot pour mot.
- Tests : 10 de plus (1 106 en tout), dont 8 dans un vrai navigateur (455 en tout) (`tests/toolbar-feedback.test.mjs` : la recherche collante et son opacité, le clavier qui n'atteint pas une case cachée, l'aide écrite, lue et effacée, le compteur
  `contactCountText` et `countInScope`, le compteur après un interrupteur, une recherche ou un filtre, « Réinitialiser » grisé, allumé et rendu au focus, la pastille « Haut de page » à 320, 360, 390 et 1 280 px). Les tests qui lisaient « 1 contact » après une recherche lisent « 1 sur 4 contacts ».
  Neuf des dix échouent sur le code de la 1.33.0 (le dixième est une garde : un menu à plat n'a pas de ligne d'aide). **Non essayé** dans le vrai Grist d'Antoine, ni avec un vrai lecteur d'écran. Revenir en arrière : `git revert` de la fusion.

## 1.33.1 — Relecture : les titres de groupe des cartes retrouvent leurs 8 px

Correctif d'une régression de la 1.33.0, signalée par le fil documentation en mesurant la fenêtre de relecture. Rien à régler dans Grist.

- **Avant (1.33.0).** Quand les titres de groupe des pastilles (Instances, Actions, Compétences…) sont devenus des `div` nommés et non des `h3` (U23), la règle `.rv-col h3 { margin-bottom: 8px }` de `dialogs.css` a cessé de les atteindre : dans les
  cartes « Avant » et « Après » de la fenêtre de relecture, ils ont repris les 3 px de la grille. Six groupes de 5 px en moins : la fenêtre était **30 px plus basse** (par exemple 1 391 px au lieu de 1 436 sur la fiche fictive de Camille Rousseau)
  et les titres plus près de leurs pastilles que sur la mise en page validée. La 1.33.0 disait pourtant « la mise en page est la même » : c'était vrai de la grille, pas de la relecture.
- **Maintenant.** `.rv-card .tag-group-title { margin-bottom: 8px }` (`dialogs.css`) : huit pixels entre un titre de groupe et ses pastilles dans la fenêtre de relecture, comme avant. La grille de l'annuaire (3 px) n'a pas bougé.
- Test : une vérification de plus dans le test de la relecture de `tests/e2e-profile.test.mjs` (l'écart titre-pastilles des cartes « Avant » et « Après » : 8 px), qui échoue sur le code de la 1.33.0 (3 px au lieu de 8). Toujours 1 096 tests. Les images de la documentation de la relecture gardaient déjà la mise en page validée.
  Revenir en arrière : `git revert` de la fusion.

## 1.33.0 — Audit UI/UX : cinq constats mineurs (interrupteur de présence fidèle à Grist, repères pour lecteurs d'écran, lien tel: sur téléphone, espaces insécables)

Premier lot de la réponse d'Antoine du 3 novembre 2026 (« Les seize ») à sa question du 20 octobre sur les 20 constats mineurs de l'audit UI/UX : les **cinq qui ne changent rien à ce qu'on voit sur un ordinateur**
(U53, U23, U24, U38, U39). Les onze qui changent l'écran viennent dans une version à part, montrés en images avant/après avant d'être fusionnés. Rien à régler dans Grist.

- **U53, l'interrupteur « Apparaître dans l'annuaire » dit ce que Grist a enregistré.** Quand l'écriture réussissait mais que la relecture de l'annuaire échouait, l'interrupteur restait sur l'ancien état : un
  deuxième clic réécrivait la même valeur au lieu de la défaire. `createPeopleIndex()` (`grist-data.js`) garde maintenant le choix écrit (`rememberConsent()`, pour les lignes écrites, jusqu'à la lecture
  suivante qui réussit) et `togglePresence()` (`main.js`) redessine le bandeau avant de dire « Modification enregistrée ; l'annuaire n'a pas pu être rechargé. ». Ce message, qui ne valait plus rien une fois
  l'annuaire relu, s'efface à la première lecture suivante qui réussit (ton `stale` de `account-ui.js`).
- **U23, une carte se lit comme une fiche et non comme un plan de page.** Chaque groupe de pastilles d'une carte (Instances, Actions, Compétences…) était un titre de niveau 3 : jusqu'à six titres de plus par
  carte dans le plan de la page, des centaines pour un lecteur d'écran qui navigue par titres. C'est maintenant un `div role="group"` nommé (`aria-label`) dont le titre, qui reste à l'écran, n'est plus lu
  une seconde fois. Chaque carte est un `article` nommé par la personne (`aria-labelledby` sur son nom) et la grille est une zone nommée « Contacts » (le lien « Aller aux résultats » y mène). **La grille n'est
  pas devenue une liste** (`ul`/`li`) : cela aurait demandé de ranger chaque carte dans un `li`, donc de toucher à la mise en page de la grille, aux tests et à la reprise du focus, pour un gain que je n'ai pas pu
  mesurer avec un vrai lecteur d'écran. Le nom du groupe est celui du titre ; la mise en page est la même (`div` à la place de `h3`, mêmes classes).
- **U24, les glyphes qui ornent un texte ne sont plus lus.** `glyph()` (`dom.js`) marque `aria-hidden` le ☎ devant un numéro, le ✓ des confirmations d'enregistrement et le ✦ de « Aucun contact trouvé » : un lecteur
  d'écran disait « black telephone » devant chaque numéro. Le texte affiché ne change pas (`textContent` reste « ☎ 05 36 49 90 12 »). Les ✎ des boutons « Modifier » n'avaient pas besoin d'y passer : le bouton porte
  déjà son `aria-label`, le glyphe n'était pas lu ; les ▾ l'étaient déjà (`aria-hidden`).
- **U38, le numéro est un lien `tel:` sur téléphone et tablette.** `telHref()` (`grist-data.js`) n'en fait un lien que pour un numéro qui se compose sans équivoque (6 à 15 chiffres, des espaces, points ou tirets,
  un « + » devant pour l'international) ; « poste 23 », deux numéros ou « +33 (0)5… » restent du texte. Le lien a l'aspect du texte qu'il remplace (gris, pas de soulignement), s'annonce « Téléphone : 05 36 49 90 12 »
  et prend, sur écran tactile, la marge de toucher de l'adresse e-mail (+12 px de haut pour la ligne du numéro). **Sur ordinateur le numéro reste du texte, volontairement** : un second lien de 15 px de haut juste sous
  l'adresse e-mail les ferait passer tous deux sous la cible de 24 px que la norme exige quand rien ne les isole (WCAG 2.5.8 ; `tests/accessibility.test.mjs` le mesurait et a échoué sur cette variante), et le
  clic n'y ouvre le plus souvent rien. La carte de relecture garde le numéro en texte.
- **U39, espaces insécables.** Les 172 textes du widget qui écrivaient une espace ordinaire devant « : ; ? ! » ou dans « » (messages, libellés, infobulles, `aria-label`, lignes de la console) ont maintenant une
  espace insécable (U+00A0) : sur un téléphone, un « ? » ou un « : » ne reste plus seul en début de ligne. `index.html` (le bandeau du mode admin) de même. Le compteur dit « 1 234 contacts » avec l'espace
  insécable fine de la langue (`formatCount()`, `grist-data.js`, aussi dans « N résultats » des listes à recherche) ; les nombres des pastilles de menu restent des chiffres seuls. **`tests/typography.test.mjs`
  garde la règle** : il lit chaque chaîne et chaque modèle de texte des modules du widget (un petit lecteur de code, qui se vérifie lui-même) et le texte de `index.html`, et échoue sur une espace ordinaire à ces
  endroits. Pour une espace ordinaire voulue (du code dans une chaîne), l'écrire `\x20`.
- **Les tests comparent sans tenir compte de l'espace insécable.** Les 50 fichiers de tests et les 7 outils de `tests/support/` importent `assert` de `tests/support/assert.mjs` (celui de Node, qui confond l'espace insécable avec l'espace
  ordinaire dans `equal`, `deepEqual`, `match`, `throws` et `rejects`) ; `plain()` en donne la même lecture aux comparaisons qui n'en passent pas (`includes`, une expression régulière dans une fonction). Aucun test n'a
  perdu un contrôle : seul le caractère de l'espace est confondu. `tests/docs.test.mjs` lit de même le guide, qui cite les messages avec des espaces ordinaires.
- Tests : 14 de plus (1 096 en tout), dont 9 dans un vrai navigateur (447 en tout) (`tests/e2e.test.mjs` : l'interrupteur et le message périmé, le lien `tel:` sur écran tactile et le texte sur ordinateur ; `tests/accessibility-cards.test.mjs` : les articles, les groupes, la
  grille, les glyphes ; `tests/grist-data.test.mjs` : `telHref` ; `tests/typography.test.mjs` : la garde, son lecteur, `formatCount`, le compteur). Les quatre de `accessibility-cards` et celui de l'interrupteur échouent
  sur le code de la 1.32.0. **Non essayé** dans le vrai Grist d'Antoine, ni sur un vrai téléphone (`tel:`), ni avec un vrai lecteur d'écran (TESTING.md, sections 23 et 24). Revenir en arrière : `git revert` de la fusion.

## 1.32.0 — « Nommer » : la même liste déroulante à recherche que l'établissement

Décision d'Antoine du 21 octobre 2026 (10 h 40), qui a répondu « Oui » à la question « Donner à « Nommer » la liste déroulante à recherche ? » : la fiche d'un établissement nomme
ses responsables avec la liste déroulante de la 1.28.0.

- **Avant**, pour nommer une personne de l'établissement, la fenêtre montrait un champ de recherche sur toute la largeur, puis, dessous, une liste native, une adresse e-mail et « Nommer ».
- **Maintenant**, le champ de recherche disparaît : la liste est une **liste déroulante à recherche intégrée** (`dropdown()`, `dom.js`), la même que celle de l'établissement et du rôle.
  Fermée, un bouton de la forme du champ voisin montre « Choisir une personne » ou la personne choisie ; ouverte, un panneau aux couleurs d'un menu de filtre : **la recherche en haut,
  les noms dessous, réduits en direct** à mesure qu'on tape (casse et accents ignorés), « Aucun résultat » quand rien ne répond. Les gestes sont ceux de la 1.28.0 (Entrée, Espace ou une
  flèche ouvre ; Entrée choisit le premier nom qui répond ; Échap ne referme que le panneau, pas la fenêtre ; sur un écran tactile le panneau s'ouvre sans prendre le focus). « Choisir une
  personne » reste la première valeur : on la choisit pour revenir sans personne et rendre la main à l'adresse e-mail.
- **Ne change pas** : ce qu'on peut nommer (les personnes de l'établissement qui apparaissent dans l'annuaire, sans les responsables, plus celles qu'on vient de retirer), la liste et l'adresse
  qui ne se cumulent pas (l'une grise l'autre ; la liste se grise aussi quand il n'y a plus personne : « Aucune autre personne »), le bouton « Nommer » et la touche Entrée dans l'adresse, ce
  qui s'écrit dans Grist. Rien à régler dans Grist.
- **Change aussi** : dans une liste déroulante, la valeur « aucune valeur » (identifiant 0 : « Non renseigné » du rôle, « Choisir une personne » ici) n'est plus un résultat de recherche. Avant,
  taper « re » dans le rôle la plaçait en tête et Entrée la choisissait à la place de « Référent… ». Sans recherche, elle reste la première valeur.
- **Corrigé au passage** : une personne choisie dans la liste puis rétablie comme responsable (elle avait été retirée) n'est plus proposée, et l'adresse e-mail, que le choix avait grisée,
  ne le reste plus.
- Tests : `tests/e2e-etablissement.test.mjs` passe par la liste (valeurs, recherche en direct, Entrée, Échap qui ne ferme que le panneau et n'éveille pas l'avertissement de la fenêtre,
  retour à « Choisir une personne », personne nommée qui n'est plus proposée, personne rétablie, liste grisée par une adresse, nom accessible). Vu en capture dans Chromium.
  **Non essayé dans le vrai Grist d'Antoine ni sur un vrai Firefox mobile.** Revenir en arrière : `git revert` de la fusion de cette version.

## 1.31.0 — Audit UI/UX : la barre d'outils reste en haut et le clavier traverse les pastilles d'une carte d'un seul arrêt

Deux des trois derniers constats importants de l'audit UI/UX du 12 octobre 2026 (U22 et U34), repris le 20 octobre 2026 à la demande d'Antoine (« Les neuf » : les six autres sont dans la 1.30.0). **Deux changements visibles, qui s'écartent de la maquette v5** : chacun est décrit ci-dessous avec sa raison et a été montré à Antoine, le 20 octobre 2026, sur des images avant/après (jeu fictif de la démonstration) ; il a répondu « le reste, go ». Le troisième constat, U35 (les cartes de hauteur inégale), n'est pas traité : un plafond de quatre pastilles par groupe, le reste derrière un bouton « +N », était écrit, testé et montré, puis retiré avant la fusion sur la réponse d'Antoine, « on laisse comme avant, pas de +N ». Les cartes montrent donc toujours toutes leurs pastilles. En haut de la page, sans défilement ni clavier, l'écran est celui de la maquette.

- **U34, la barre d'outils reste en haut (écart avec la maquette v5).** À partir de 1 180 px de large et 560 px de haut (le cadre du widget dans Grist, pas l'écran), la barre d'outils (recherche, filtres, Fondateurs et Partenaires, Réinitialiser : 128 px sur deux rangées) ne défile plus avec la page. Avec des centaines de fiches la page fait des dizaines de milliers de pixels : la recherche et les filtres sortaient de l'écran dès le premier défilement et il fallait remonter pour les toucher. En haut de la page, la barre est à sa place et garde son fond translucide ; une fois la page défilée, son fond est opaque, pour que le texte des cartes qui passent dessous ne se lise pas à travers. Plus étroite ou moins haute, la barre défile avec la page comme avant : elle y fait 182 px (fenêtre de 768 px) à 316 px (téléphone), un cinquième à plus d'un tiers de l'écran. Un repère sans hauteur (`#toolbarSentinel`) dit à la page qu'elle a défilé ; il ne prend aucune place.
- **U34, la pastille « N contacts · Haut de page » (écart avec la maquette v5).** Dès que la place de la barre d'outils est passée, une pastille fixe apparaît en bas à droite (à 16 px des bords, 12 px sur un téléphone) : le nombre de contacts (une recopie du compteur, que les lecteurs d'écran n'entendent donc pas deux fois) et un bouton « Haut de page », qui remonte tout en haut et rend le focus au compteur. Elle sert aussi sur tablette et téléphone, où la barre ne reste pas en haut. Elle n'est pas imprimée. Nouveau module `scroll-tools.js` (`createScrollTools()`).
- **U34, le clavier.** Quand la barre est fixe, `scroll-padding-top` (sa hauteur, que `scroll-tools.js` mesure, plus 12 px) fait s'arrêter sous elle ce que Tab ou Maj+Tab amène à l'écran : un contrôle au focus n'est jamais caché par la barre (WCAG 2.4.11).
- **U22, un arrêt de tabulation par carte pour les pastilles.** Les pastilles d'une carte forment une barre d'outils (`role="toolbar"`, nommée « Filtrer par une valeur de la fiche de … ») à tabulation itinérante : un seul arrêt, la première pastille au départ puis la dernière touchée, et les flèches gauche et droite passent de l'une à l'autre (on s'arrête aux deux bouts ; avec Maj, Ctrl, Alt ou Méta la flèche reste au navigateur ; Origine et Fin aussi). Sur le jeu fictif, une carte passe de 6 à 15 arrêts de tabulation à 3 ou 4, et les 14 cartes de 160 à 64 ; la carte la plus chargée (25 pastilles), de 28 à 4. Le rôle, l'e-mail et le badge de l'établissement restent des arrêts.
- **U22, le lien d'évitement.** « Aller aux résultats » est le premier arrêt de la page, invisible tant qu'il n'a pas le focus ; Entrée amène le focus au premier contrôle de la première carte (sans carte : au compteur de contacts), sans changer l'adresse de la page. Il évite les douze arrêts de la barre d'outils (recherche, huit filtres, Fondateurs, Partenaires, Réinitialiser). Il n'est pas imprimé.
- **U35, écarté par Antoine.** Les cartes très chargées (la plus chargée de la démonstration, 25 pastilles, fait 724 px) restent comme en 1.30.0. Rien du plafond n'est dans le code (ni constante, ni bouton « +N », ni fonction de `filters.js`) ; `tests/card-tags.test.mjs` garde un test qui dit que toutes les pastilles d'une carte sont montrées.
- **25 tests de plus (1 082 en tout), tous dans un vrai navigateur (438 en tout)** : `tests/card-tags.test.mjs` (13 : la barre d'outils nommée et son seul arrêt, les arrêts d'une carte, les flèches et leurs bouts, Tab et Maj+Tab, Entrée, la souris, le rôle, le lien d'évitement et ses cas, et deux gardes : la carte de relecture, et les cartes qui montrent toutes leurs pastilles) et `tests/sticky-toolbar.test.mjs` (12 : la barre fixe et ses seuils, le haut de page inchangé, le fond, `scroll-padding-top`, la pastille, le téléphone, l'arbre d'accessibilité, l'impression). `withLongTagLists()` (`tests/fixtures.mjs`) donne à Ana de longues listes (21 pastilles). Les noms, rôles et états sont ceux de l'arbre d'accessibilité de Chromium.
- **67 fautes glissées exprès, 66 repérées.** Les 28 de la barre d'outils des pastilles, des flèches et du lien d'évitement (`render.js`, `main.js`) ont été jouées sur le code tel qu'il est fusionné, plafond retiré : la première série en a laissé passer une (une flèche qui cherche une pastille après la dernière ou avant la première : une erreur de la page, sans effet sur le focus), que le test des flèches attrape maintenant en lisant les erreurs de la page. Les 39 de la barre fixe, de la pastille et du lien (`scroll-tools.js`, `style.css`, `index.html`) ont été jouées avant le retrait du plafond, que ni ce code ni ses tests n'ont suivi : 38 repérées, une sans effet observable (`preventScroll` au retour en haut : la page y est déjà).
- **Ce que cette version ne garantit pas.** Rien n'a été essayé dans un vrai Grist (une barre fixe suppose que la page défile dans le cadre du widget, ce que les seuils de 1 180 × 560 px, mesurés dans Chromium, ne prouvent pas), ni dans Firefox ou Safari, ni avec un vrai lecteur d'écran, ni sur un vrai téléphone (TESTING.md, sections 12 et 15). Dans un cadre de 560 à 700 px de haut, la barre fixe prend 18 à 23 % de la hauteur. Ce qui reste de l'audit UI/UX : 20 constats mineurs ouverts sur 54, 8 corrigés en partie, 25 corrigés, et U35 écarté par Antoine (plus aucun constat important ouvert).
- **Documentation** : `docs/developpeurs.md` a reçu le strict nécessaire (le module `scroll-tools.js` et sa flèche du schéma, la ligne de `render.js`) parce que `tests/docs.test.mjs` l'exige. Reste à écrire par le fil de la documentation : `docs/utilisateurs.md` (la barre fixe, la pastille, les flèches, le lien d'évitement), `docs/developpeurs.md` (le tableau des tests, l'accessibilité des cartes) et `TESTING.md` (les deux fichiers de tests, `withLongTagLists()`, les contrôles à faire à la main).

## 1.30.0 — Audit UI/UX : les menus de filtre, le focus, le chargement et l'API de Grist absente, pour le clavier et les lecteurs d'écran

Six des neuf constats importants d'accessibilité qui restaient ouverts de l'audit UI/UX du 12 octobre 2026 (U15, U16, U17, U18, U28 et U29), repris le 20 octobre 2026 à la demande d'Antoine (« Les neuf » : les trois autres, U22, U34 et U35, changent l'écran ou le parcours au clavier ; ils font la version suivante, avec des images avant/après et son accord). **Seul changement visible : tant que Grist n'a pas répondu, le compteur dit « Chargement… » au lieu de « 0 contact », et un message s'affiche si le script de l'API de Grist ne se charge pas.** Le reste ne se voit pas : c'est ce que le clavier et les lecteurs d'écran en tirent.

- **U15, les menus de filtre se lisent.** Chaque bouton annonce s'il est ouvert (`aria-expanded`) et désigne son menu (`aria-controls`), qui est un groupe de cases nommé comme lui (`role="group"`, `aria-label`). Le chevron ▾ n'est plus lu. Le nom du bouton dit le nombre de valeurs choisies en toutes lettres (« Compétences (2 sélectionnés) »), au lieu d'un chiffre nu collé au nom ; le badge visible garde son chiffre. Le nom d'une case est son libellé (« Oncologie ») et non plus le libellé suivi du nombre de fiches (« Oncologie 3 ») : le nombre en est la description, que le lecteur d'écran lit après le nom ; même chose pour les cases des domaines du menu Compétences.
- **U16, un menu se referme au clavier.** Échap referme le menu ouvert et rend le focus à son bouton ; le texte tapé dans la recherche du menu y reste. La tabulation qui sort du menu le referme, vers l'avant comme vers l'arrière (avant, il restait ouvert et recouvrait les boutons suivants). Un focus qui part sans destination (une marge de la page, une autre fenêtre) ne le referme pas, et un clic ailleurs dans la page le referme comme avant : rien ne change à la souris, ni dans Safari, où un bouton ne prend pas le focus au clic.
- **U17, le focus du clavier ne se perd plus.** Quand le focus du clavier est dans la grille et que la page la redessine (un filtre appliqué depuis une pastille de carte, une recherche, une relecture de Grist), il revient au même contrôle (carte gardée), à son équivalent dans la carte refaite (même fiche, même contrôle) ou, si la carte a disparu, au compteur de contacts, où la liste commence. Avant, il tombait sur la page et le clavier repartait du haut. Le focus défile jusqu'au contrôle qui le reçoit : il ne reste pas hors de l'écran. Cocher une case de menu au clavier la fait passer en tête sans que le focus la quitte, et le menu défile jusqu'à elle ; à la souris, la liste ne bouge pas sous le doigt. **À la souris, rien ne change dans la grille** : le focus d'un clic n'est pas rendu, comme avant (un test le garde).
- **U18, une seule zone vivante.** La grille n'est plus `aria-live` (une frappe y réinjectait des milliers de caractères, annoncés ou tronqués) ; le compteur de contacts devient un `role="status"` : une recherche annonce « 3 contacts ». Son texte ne change pas : l'audit proposait « 3 contacts trouvés », écart avec la maquette v5 non retenu.
- **U28, l'état de chargement.** Tant que Grist n'a pas répondu, le compteur dit « Chargement… » et la grille est `aria-busy` ; ni « 0 contact » ni « Aucun contact trouvé » ne s'affichent, même si l'on tape ou si l'on change Fondateurs et Partenaires pendant l'attente : la frappe est gardée et s'applique à l'arrivée de l'annuaire. Si la première lecture échoue, le compteur dit « Chargement impossible », le bandeau d'état l'explique (comme avant) et une frappe ne fait plus apparaître « Aucun contact trouvé » sous le message d'erreur. L'audit proposait aussi des squelettes de cartes : non faits, ils auraient changé l'écran.
- **U29, le script de l'API de Grist ne se charge pas.** Réseau coupé, pare-feu ou extension qui bloque `docs.getgrist.com` : `window.grist` n'existe pas et le widget s'arrêtait sur une exception de la console, avec « 0 contact » à l'écran. Il affiche maintenant le bandeau « Impossible de joindre Grist : le script de son API (docs.getgrist.com) ne s'est pas chargé. Vérifiez la connexion, puis rechargez la page… », le compteur dit « Chargement impossible », et la console garde la cause, une seule fois (`[GRIST] window.grist est absent`).
- **18 tests de plus (1 057 en tout), tous dans un vrai navigateur (413 en tout)** : `tests/accessibility-filters.test.mjs` (14 : U15, U16, U17) et `tests/accessibility-loading.test.mjs` (4 : U18, U28, U29). Les noms, descriptions et états des tests de U15 sont ceux de l'arbre d'accessibilité que calcule Chromium (`Accessibility.getFullAXTree`, `tests/support/accessibility-tree.mjs`), non le seul HTML. Deux options de plus pour le harnais (`tests/support/harness.mjs`) : `holdReads` retient les lectures de Grist jusqu'à `window.__releaseReads()` (une lecture lente, que le faux Grist de `tests/support/fake-grist.js` attend par son option `readGate`) et `apiBlocked` empêche le script de l'API de se charger. Seize de ces tests échouent sur le code de la 1.29.3 ; les deux autres sont des gardes de ce qui ne change pas (la souris, le focus de la recherche). Un test existant change : `tests/e2e-taches.test.mjs` cherche la case « 1.1 Relecture » et non plus « 1.1 Relecture 1 ».
- **Quarante-neuf fautes glissées exprès, toutes repérées** (chacune des attributs ARIA, des deux sens du nom et de la description, du pluriel, de la fermeture des autres menus, de la touche Échap et de ses trois réglages, de la sortie du focus avec ou sans destination, du focus rendu au même contrôle, à son équivalent, au compteur, du défilement du menu, de l'attribut `data-contact-id`, du focus du clavier seul, de la zone vivante, du texte et de l'état de chargement, de la garde de l'API et de ses trois effets, de son message) ; une faute identique au code, le témoin, survit. Deux n'étaient d'abord pas repérées (la fermeture des autres menus, que la sortie du focus faisait aussi dans Chromium, et le focus d'un clic de souris) : les tests ont été resserrés.
- **Deux modules de plus, pour que le code reste lisible.** Ces correctifs faisaient passer `render.js` (658 lignes exécutées) et `main.js` (603) sous le seuil de 600 lignes que le module d'audit GWaudit fixe (règle A-TAILLE-01) : les menus de filtre sortent de `render.js` vers `filter-menus.js` (`createFilterUI()`, `updateFilterUI()`, `updateFilterCounts()`, `closeFilterMenus()`) et le bilan des logos de la console sort de `main.js` vers `logos-report.js` (`createLogoReport()`). **Le code déplacé n'est pas réécrit** : les noms, les arguments et la console sont ceux d'avant (les tests du bilan des logos passent sans changement). `index.html` fait précharger les deux nouveaux modules.
- **Ce que cette version ne garantit pas.** Rien n'a été essayé avec un vrai lecteur d'écran (NVDA, VoiceOver, TalkBack), ni dans Firefox ou Safari, ni dans un vrai Grist, ni sur un vrai téléphone : les mesures sont celles de l'arbre d'accessibilité et du clavier de Chromium (TESTING.md, sections 12 et 15 pour les contrôles à faire). Ce qui reste ouvert de l'audit UI/UX : 23 constats sur 54 (dont U22, U34 et U35, prévus à la version suivante), 8 corrigés en partie, 23 corrigés.
- **Documentation** : à mettre à jour par le fil de la documentation (`docs/developpeurs.md` : accessibilité des menus de filtre, du focus et du chargement, tableau des tests ; `TESTING.md` : les deux fichiers de tests et les aides de `tests/support/`).

## 1.29.3 — Audit exhaustif, reliquat : plus de code mort, sans rien changer pour les personnes

Reliquat de l'audit exhaustif du 19 octobre 2026, relevé en le recontrôlant le 20 octobre. Le guide de contribution Grist.Gouv demande « aucun code mort » : deux fonctions exportées par le widget n'étaient appelées que par des tests, qui les gardaient en vie. **Ce que voient les personnes ne change pas.**

- **Retirées.** `hasMarks()` (`preview.js`), qui disait s'il y avait quelque chose à montrer dans les marques d'une carte « avant » et « après », et `readRow()` (`profile-save.js`), qui rendait la ligne de `BDD` telle qu'elle est dans Grist : rien dans le widget ne les appelait. Leurs tests ne protégeaient rien d'utile ; ce qu'ils vérifiaient d'autre l'est par ceux de `diffContacts()`, de `withAvatarChange()` et de `prepareReview()` (qui relève maintenant la ligne de console `[PROFIL] lecture de la fiche impossible`).
- **Une affectation inutile** (`identity.js`, `isReadOnlyAddress()`) **et deux variables de test inutilisées** (`tests/filters.test.mjs`, `tests/responsive.test.mjs`), relevées par un contrôle de qualité du code lancé hors du dépôt (ESLint, règles `no-unused-vars` et `no-useless-assignment` : le dépôt n'a pas de `package.json`) qui ne trouve plus rien dans le widget, les tests ni la démonstration.
- **Une garde** (`tests/dead-code.test.mjs`, 6 tests, sans navigateur) : aucun module du widget n'exporte un nom que ni un autre module ni lui-même ne lit. Les commentaires, les propriétés (`objet.nom`) et les noms plus longs ne comptent pas comme une lecture. La garde échoue aussi si le widget emploie une forme d'export ou d'import qu'elle ne sait pas suivre (`export default`, `export { … }`, `export * from`, `import * as`, `import()`), pour qu'aucune lacune ne passe inaperçue. Douze fautes glissées exprès (un export que rien n'appelle, synchrone ou asynchrone, une expression régulière affaiblie, un seuil changé…) sont toutes repérées ; une faute identique au code, le témoin, survit. Rejouée sur le code de la 1.29.2, elle nomme exactement `hasMarks` et `readRow`.
- **4 tests de plus (1 039 en tout)** : les 6 de la garde, moins les tests des deux fonctions retirées. Aucun dans un vrai navigateur (395 en tout).
- **Documentation** : `docs/developpeurs.md` et `TESTING.md` ne citent plus `readRow`, que `tests/docs.test.mjs` aurait signalée comme inexistante ; le nouveau fichier de tests reste à ajouter à leurs tableaux.

## 1.29.2 — Audit exhaustif, lot 10 : plus aucune coordonnée qui pourrait être celle d'une vraie personne dans le dépôt

Dixième lot de l'audit exhaustif du 19 octobre 2026, volet sécurité (données personnelles). Le dépôt GitHub est public. Les personnes de ses jeux de données sont inventées, mais les adresses de `tests/fixtures.mjs` reprenaient des noms de domaine d'institutions réelles, et le numéro d'exemple (celui que le widget donne dans un message d'erreur comme celui de la documentation et des tests) avait l'allure d'un vrai numéro de Gironde : un doublon avec une vraie adresse ou un vrai numéro n'était pas exclu. `docs/securite.md` le notait (recommandation 6) ; ce lot le règle et pose un test pour que cela dure.

- **Ce que les personnes voient.** Un seul changement : quand un téléphone est refusé, le message donne un autre exemple, « Un numéro français compte 10 chiffres, par exemple 05 36 49 90 12. » (au lieu de « 05 56 78 90 12 »), et `docs/utilisateurs.md` et `docs/maintenance.md` le reprennent. `05 36 49 xx xx` est l'une des plages que l'ARCEP réserve à la fiction : ce numéro ne sonne chez personne.
- **Les données des tests.** Toutes les adresses des tests finissent par `.example` (domaine réservé par la RFC 2606) et tous leurs numéros sont dans `05 36 49 xx xx` ou `06 39 98 xx xx` (ARCEP, décision n° 2018-0881), comme ceux du jeu de démonstration l'étaient déjà. Dix-sept fichiers de tests changent, 348 lignes, pour remplacer des valeurs : aucun test ne change de nom ni de sens.
- **Le contrôle** (`tests/fiction.test.mjs`, 5 tests, sans navigateur). (1) Le jeu de données de `tests/fixtures.mjs` passe `assertFictionalContacts`, que la démonstration et les tests de mise en page employaient déjà. (2) `assertFictionalContacts` refuse bien une adresse hors du domaine réservé et un numéro hors des plages (un numéro de colonne numérique de Grist a perdu son 0 initial : il est rétabli avant d'être comparé). (3) `realLookingCoordinates` (`tests/support/fiction.mjs`) repère dans n'importe quel texte une adresse hors des domaines réservés à la fiction (`.example`, `.test`, `.invalid`, `.localhost`, `example.com`, `example.org`, `example.net`) ou un numéro français hors de ces deux plages, écrit avec des espaces, des points, des tirets, sans séparateur, en `+33` ou en `0033`, et laisse passer une date, un nombre ou une plage comme « 05 36 49 xx xx ». (4) Il lit aussi trois formes que la première passe de renommage avait laissées, et que la lecture littérale ne voyait pas : l'adresse d'une expression régulière, dont les points sont échappés (`/ana@example\.fr/` ne trouvait plus rien, donc ne vérifiait plus rien), l'adresse qu'un modèle de texte compose (`` `p${n}@e${id}.fr` ``) et le numéro qu'une lettre colle à sa fin. Quatre restes de cette sorte sont corrigés. (5) Aucun texte du dépôt n'en contient : code, tests, documentation, démonstration, configuration (`REPOSITORY_TEXTS` de `tests/support/widget-sources.mjs`, qui laisse de côté `.git`, `node_modules`, `assets/` et le journal des versions). Les exemples du test sont assemblés par morceaux pour que le fichier ne contienne pas ce qu'il cherche. Quinze fautes glissées exprès sont toutes repérées : une vraie adresse dans le jeu de données, un vrai numéro dans le message du widget, les plages ouvertes à tout numéro, `.test` retiré des domaines réservés, `docs/` puis `tests/` oubliés par le parcours, `+33` non converti, chacun des deux contrôles de `assertFictionalContacts` rendu inopérant, la lecture des points échappés, celle des valeurs de modèle, le numéro collé à une lettre qui n'est plus vu, et les trois restes remis un à un (modèle de texte, expression régulière, numéro collé).
- **Ce que le contrôle ne couvre pas.** Le journal des versions (`CHANGELOG.md`) n'est pas relu : il cite des messages d'autrefois, dont l'ancien exemple de numéro. L'historique de Git garde les anciennes valeurs, des noms inventés sous des domaines réels, sans donnée réelle connue : rien à purger. Un nom de personne n'est pas contrôlé (un nom inventé peut être celui de quelqu'un), ni les images (`assets/`, `docs/images/` : les captures viennent du jeu fictif de la démonstration).
- **Un bloc de test dupliqué devient une aide commune.** Le module d'audit GWaudit (règle A-DUP-01) relevait, après le lot 8, quatre lignes identiques dans `tests/e2e-cards.test.mjs` et `tests/e2e-profile.test.mjs` : changer la fonction d'une personne dans le faux Grist, rejouer `onRecords` et attendre que sa carte la montre. Deux autres fichiers (`tests/e2e-avatar.test.mjs`, `tests/branding-e2e.test.mjs`) le répétaient aussi ; les quatre appellent maintenant `changeFonction` (`tests/support/browser.mjs`), qui échoue en disant quelle carte n'a pas changé (deux fautes glissées exprès dans l'aide, la relecture oubliée et une autre valeur écrite, sont repérées). Aucun test ne change de nom ni de sens.
- **5 tests de plus (1 035 en tout)**, aucun dans un vrai navigateur (395 en tout).
- **Documentation** : `docs/securite.md` (« Données dans le dépôt », recommandation 6 passée en « Fait en 1.29.2 »), `docs/utilisateurs.md` et `docs/maintenance.md` (le message cité), `docs/developpeurs.md` (le tableau des tests, la règle « Rien de réel dans le dépôt », l'exemple de téléphone), `TESTING.md` (les aides de `tests/support/` et le nouveau fichier de tests).

## 1.29.1 — Audit exhaustif, lot 9 : la page déclare ce qu'elle a le droit de charger et d'exécuter, et les tests de mise en page de la 1.29.0 cessent d'être instables

Neuvième lot de l'audit exhaustif du 19 octobre 2026, volet sécurité : `index.html` déclare une **politique de sécurité de contenu** (CSP, `Content-Security-Policy`), que le module d'audit GWaudit réclamait (règle C-CSP-01) et que la piste 5 de `docs/securite.md` proposait depuis le 12 octobre. **Ce que voient les personnes ne change pas, tant que la politique ne refuse rien dont le widget ait besoin dans un vrai Grist : ce point n'est pas essayé (voir « Ce que cette version ne garantit pas »).** Le même lot répare le test « Tests » de `main`, rouge par intermittence depuis la fusion de la 1.29.0 : deux tests de mise en page, devenus instables avec elle, mesuraient en plusieurs temps une page dont la hauteur bouge quelques images après un changement de largeur (voir « Tests de mise en page de la 1.29.0 »). Ce rouge n'a touché que la CI : le widget en ligne n'a jamais été concerné.

- **La politique** (balise `<meta http-equiv="Content-Security-Policy">` en tête de `index.html`, avant toute ressource ; GitHub Pages ne permet pas de régler des en-têtes) :

  ```text
  default-src 'none';
  script-src 'self' https://docs.getgrist.com 'unsafe-eval';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob: https: http://127.0.0.1:* http://localhost:*;
  connect-src 'self' https: http://127.0.0.1:* http://localhost:*;
  object-src 'none';
  base-uri 'none';
  form-action 'none'
  ```

- **Ce qu'elle apporte.** Une seconde barrière derrière `textContent` : si un jour un texte venu de Grist ou une modification du code laissait entrer du HTML dans la page, le navigateur refuserait quand même d'exécuter un script ou un gestionnaire d'événement en ligne (`onclick=…`, adresse `javascript:`), de charger le script ou la feuille de style d'un autre site, d'afficher un cadre, un objet, une police, un média ou un formulaire, de lancer un travailleur, d'accepter une balise `<base>`, et d'envoyer une image ou une requête en `http` vers un autre site.
- **Ce qu'elle laisse ouvert, et pourquoi.** `https:` pour les images et les requêtes, parce que les pièces jointes et l'envoi vont à l'instance Grist du document, dont l'adresse n'est pas connue d'avance : **elle n'empêche donc pas une page piégée d'envoyer des données vers un site en `https`** (la fermer demande de nommer l'instance, voir `docs/securite.md`). `'unsafe-eval'` et `'unsafe-inline'` (pour les styles seulement) par prudence envers le script `grist-plugin-api.js` : son fichier hébergé n'a pas pu être relu (la machine de l'audit n'atteint pas `docs.getgrist.com`) ; la copie compilée qu'on a pu lire n'emploie pas `eval` et ajoute une balise `<style>` au document. Le code du widget, lui, n'emploie ni `eval` ni `new Function` (déjà vérifié par `tests/docs.test.mjs`) : retirer `'unsafe-eval'` ne coûtera rien si Grist s'en passe. `frame-ancestors` (empêcher qu'une autre page encadre le widget) n'existe que dans un en-tête HTTP, qu'une balise ne peut pas porter.
- **Comment on sait qu'elle fait ce qu'elle dit.** (1) `tests/csp.test.mjs` (9 tests, sans navigateur) lit la balise : une seule, dans l'en-tête, avant toute ressource ; rien que le navigateur ignorerait dans une balise ; fermée par défaut, jamais de joker, `'unsafe-inline'` pour les styles seulement ; `script-src` d'accord avec les balises `<script>` de la page (changer l'adresse de l'API Grist sans la politique, ou l'inverse, casserait le widget) ; aucun script, gestionnaire ou formulaire en ligne dans la page, ni script, cadre, formulaire, gestionnaire ou minuterie à texte fabriqués par le code ; `docs/securite.md` qui recopie la politique mot pour mot. (2) `tests/e2e-csp.test.mjs` (16 scénarios) joue dans la vraie page, sous Chromium, quatorze tentatives qu'une injection ferait (script et gestionnaire en ligne, adresse `javascript:`, script ou feuille de style d'un autre site, image ou requête en `http` vers un autre site, cadre, objet, police, média, travailleur, balise `<base>`, formulaire) : chacune est signalée par le navigateur (événement `securitypolicyviolation`) et rien ne s'exécute ; un scénario vérifie ce que la politique laisse passer (images et requêtes en `https`, aperçus `data:` et `blob:`, boucle locale), un autre que le widget se charge dans un cadre `sandbox` sans `allow-same-origin` (origine opaque), parce que Grist encadre les widgets dans une iframe dont les droits n'ont pas été relus ici (le serveur des tests répond désormais avec `access-control-allow-origin: *`, comme GitHub Pages). (3) **Tous les tests navigateur existants passent sous la politique, et la gardent** : le harnais (`tests/support/harness.mjs`) relève chaque violation (`logs.cspViolations`) et `withWidget` fait échouer tout scénario dont la page en commet une (`assertNoCspViolation`, aussi pour `tests/support/layout.mjs`), de sorte qu'une ressource refusée ne passe plus inaperçue ; `tests/support-helpers.test.mjs` le prouve sur une page fautive. (4) **vingt-six fautes glissées exprès, toutes repérées par le test prévu pour elles** (aucune n'a survécu) : la balise neutralisée ; `'unsafe-inline'`, un joker `*` ou `https:` ajouté à `script-src` ; l'adresse de l'API de Grist oubliée ou changée ; `'self'` retiré de `script-src` ; `default-src 'self'` au lieu de `'none'` ; `http:` en clair ajouté à `img-src` ou à `connect-src` ; `blob:` retiré d'`img-src` ; `https:` retiré de `connect-src` ; `'unsafe-inline'` retiré de `style-src` ; `base-uri`, `form-action` ou `object-src` retiré ; `frame-ancestors` écrit dans la balise ; un script ou un gestionnaire en ligne ajouté à la page ; la balise placée après une ressource ; une minuterie à texte (`setTimeout('…')`) dans le code ; `docs/securite.md` qui diverge de la politique ; le harnais qui ne relève plus les violations, qui ne les vérifie plus à la fin d'un scénario, ou dont la vérification ne compare plus rien ; le serveur des tests sans `access-control-allow-origin`.
- **Ce que cette version ne garantit pas.** (1) **Rien n'a été essayé dans un vrai Grist ni sur un vrai téléphone** : le Grist des tests est simulé, et son script ne demande rien de plus que ce que la politique laisse passer. Si le vrai script de Grist, ou la page dans le vrai Grist, avait besoin d'une ressource qu'elle refuse, le widget s'afficherait vide ou incomplet, et la console du navigateur le dirait (« Refused to … because it violates the following Content Security Policy directive »). **Retour en arrière en une ligne** : supprimer la balise `<meta http-equiv="Content-Security-Policy" …>` de `index.html`. `TESTING.md`, section 22, est le protocole à jouer, console ouverte. (2) Firefox et Safari n'ont pas été essayés non plus (Chromium seul). (3) Un dépôt compromis écrit aussi cette balise : elle ne remplace ni la protection de la branche `main` ni les règles d'accès de Grist.
- **Tests de mise en page de la 1.29.0, devenus instables, stabilisés.** Depuis que le navigateur ne dessine que les cartes proches de l'écran (`content-visibility: auto`, 1.29.0), la hauteur de la page bouge une ou deux images après un changement de largeur : il remplace la hauteur estimée (480 px) des cartes qu'il dessine à leur tour par la vraie. Deux tests de `tests/branding-layout.test.mjs` (« le bandeau est dans la page » à 360, 414 ou 600 px, « à mi-hauteur des logos » à 768 px, « le logo France 2030 passe sous les logos » à 599 px) prenaient leurs mesures en plusieurs temps, de part et d'autre de ce changement. Avant la 1.29.0 ce fichier passait 4 fois sur 4 ; après elle, 1 fois sur 3 en local, et la CI de `main` a échoué deux fois de suite après la fusion de la 1.29.0 (celle de la pull request avait été verte : par chance). `tests/support/harness.mjs` n'en rend maintenant la main, après chaque `page.setViewportSize` et avant le premier contrôle de `tests/support/layout.mjs`, qu'une fois la hauteur de la page et le bas de la dernière carte immobiles pendant six images (`layoutSettled` ; au bout de 5 s elle échoue au lieu de laisser mesurer n'importe quand). Vérifié : le fichier passe 5 fois sur 5 en local, `tests/support-helpers.test.mjs` garde l'attente et le harnais (deux tests, quatre fautes glissées exprès toutes repérées). La CI affiche aussi, depuis cette version, la liste des tests en échec et leur message à la fin de son rapport (`node --test --test-reporter=spec`) : c'est ce qui a permis de nommer les deux tests, que le rapport TAP d'avant (six mille lignes) enfouissait en son milieu.
- **Les deux cartes de la relecture ne clignotent plus (correctif de la 1.29.0).** La règle `content-visibility: auto` de la 1.29.0 visait toutes les `.contact-card`, donc aussi les deux cartes « Avant » et « Après » de la relecture : le temps d'une image, leur hauteur estimée (480 px) y tenait la place de la vraie (la colonne « Avant » mesurait 507 px, puis 141 px). Cette image-là suffisait à faire échouer par intermittence « dans un cadre de 360 px, la fenêtre tient dans l'écran et la relecture empile la carte avant sous la carte après » (`tests/e2e-profile.test.mjs`), vu sur la CI ; la règle ne vaut plus que pour les cartes de la grille (`.cards-grid > .contact-card`). Un test de `tests/e2e-cards.test.mjs` le garde : douze images relevées, la colonne « Avant » garde la même hauteur ; deux fautes glissées exprès, toutes repérées.
- **Deux sondes de `tests/e2e-avatar.test.mjs` réparées.** « Choisir une photo puis la retirer… » et « abandonner une photo choisie… » vérifiaient qu'un aperçu abandonné est « libéré » en demandant son adresse `blob:` par `fetch`. La politique refuse ce `fetch` (`connect-src`), qui aurait donc toujours dit « libéré » : le garde-fou de la politique l'a signalé (c'est pour cela qu'il existe). La sonde charge maintenant l'adresse comme une image, comme l'aperçu la lit, et vérifie d'abord qu'elle est « chargée » tant que la photo est choisie.
- **Autres changements, sans effet pour les personnes.** `tests/docs.test.mjs` : la vérification de la page de démonstration ne cherche plus l'absence du mot `docs.getgrist.com` (la politique le nomme, sans le charger) mais l'absence de toute balise `<script src>` externe, et elle vérifie que la démonstration garde la politique ; `WIDGET_SOURCES` et `withoutComments`, que ce fichier définissait, passent dans `tests/support/widget-sources.mjs` pour que `tests/csp.test.mjs` les partage ; `runWidget` (`tests/support/harness.mjs`) porte la fin commune de `withWidget` du harnais et de celui de `tests/support/layout.mjs`.
- **30 tests de plus (1 030 en tout)**, dont 21 de plus dans un vrai navigateur (395 en tout).
- **Documentation** : `docs/securite.md` (une section « Politique de sécurité de contenu » avec la politique recopiée, une ligne du résumé, deux lignes du tableau des risques, la recommandation 5 reprise), `docs/developpeurs.md` (la ligne d'`index.html`, une recette « Charger une ressource d'un autre site, ou changer l'instance Grist », les lignes des tests), `docs/maintenance.md` (l'adresse du script de l'API) et `TESTING.md` (les nouveaux tests, la section 22, le harnais qui attend que la page se pose) ; `docs/developpeurs.md` dit aussi pourquoi une mesure de mise en page attend, et le rapport de la CI.

## 1.29.0 — Audit exhaustif, lot 8 : l'annuaire reste rapide jusqu'à plusieurs milliers de contacts

Huitième lot de l'audit exhaustif du 19 octobre 2026 : le volet « temps d'ouverture du widget et temps de recherche », demandé par Antoine avec l'horizon qu'il a fixé (environ 400 contacts aujourd'hui, des dizaines de milliers à l'échelle nationale). **Ce que voient les personnes ne change pas** : mêmes cartes, mêmes filtres, mêmes menus, mêmes résultats, dans le même ordre. Ce qui change, c'est le temps qu'ils prennent.

- **Ce que l'audit a mesuré** (Chromium 141 sous Linux, données fictives de 500 à 20 000 lignes dans `BDD` dont environ 70 % de fiches affichées, sans vrai Grist, médianes ; « cartes à l'écran » : du début de la navigation à la fin de la peinture des cartes ; les trois autres colonnes : du geste à la fin de la mise en page) :

  | Lignes de `BDD` (cartes affichées) | Cartes à l'écran | Première lettre d'une recherche | Effacer la recherche | Allumer un interrupteur |
  |---|---|---|---|---|
  | 500 (358) | 1,3 s → **0,34 s** | 0,29 s → **0,013 s** | 0,58 s → **0,016 s** | 0,69 s → **0,035 s** |
  | 2 000 (1 431) | 3,2 s → **0,77 s** | 0,80 s → **0,052 s** | 2,0 s → **0,065 s** | 5,3 s → **0,12 s** |
  | 5 000 (3 505) | 7,2 s → **1,4 s** | 2,3 s → **0,13 s** | 4,8 s → **0,19 s** | 13,5 s → **0,36 s** |
  | 10 000 (7 035) | 14,9 s → **2,6 s** | 5,6 s → **0,25 s** | 9,6 s → **0,37 s** | 17,8 s → **0,69 s** |
  | 20 000 (14 075) | 41 s → **4,7 s** | non mesuré → **0,66 s** | non mesuré → **1,05 s** | non mesuré → **1,64 s** |

  Avec un processeur quatre fois plus lent (un téléphone d'entrée de gamme, simulé), à 500 lignes : cartes à l'écran en 5,7 s → **1,5 s**, première lettre 1,7 s → **0,09 s**, interrupteur 4,2 s → **0,22 s**. La lecture de Grist ne se fait plus attendre 0,25 s à l'ouverture. Le calcul seul (sans navigateur) à 2 000 lignes : `loadDirectory()` 111 → 32 ms, `computeFilterCounts()` 57 → 7,6 ms. Avant cette version, le coût était la construction et la mise en page de **toutes** les cartes à chaque geste, pas le calcul.
- **Cinq dispositifs**, du plus rentable au moins rentable :
  - **Les cartes sont gardées d'un dessin à l'autre** (`render.js`, `cardFor()`). Chercher, filtrer ou allumer un interrupteur reconstruisait toutes les cartes (plus de 5 secondes pour 4 500). Une carte ne dépend que de son contact, des droits de la personne connectée, du logo de son établissement et du bouton « ✎ Modifier » sous ce logo : chaque carte est donc gardée, par contact (`WeakMap`), avec ces *ingrédients*, et n'est reconstruite que si l'un d'eux a changé (le mode admin ne refait que les cartes dont les droits changent ; une identité qui arrive après les cartes leur ajoute le bouton de leur établissement). Une relecture de Grist crée de nouveaux contacts, donc de nouvelles cartes : aucune ne peut se périmer. La grille est remplie par un fragment et `replaceChildren()` au lieu d'un `innerHTML = ''` suivi d'autant d'`appendChild` que de cartes.
  - **Les cartes éloignées de l'écran ne sont pas dessinées** (`style.css`). `.contact-card` porte `content-visibility: auto` et `contain-intrinsic-block-size: auto 480px` : le navigateur ne met en page ni ne dessine l'intérieur d'une carte tant qu'elle est loin de l'écran, mais la carte reste dans la page, donc la tabulation, la recherche du navigateur (Ctrl+F) et les lecteurs d'écran la trouvent. 480 px est la hauteur médiane d'une carte, mesurée de 320 à 1 400 px de large (de 426 à 542 px).
  - **`normalize()` garde ses résultats** (`grist-data.js`). La décomposition `NFD` et l'expression régulière des accents prenaient les trois quarts du calcul (profil du 12 octobre 2026), pour les mêmes libellés relus à chaque contact, lecture, comptage et filtre. La mémoire est bornée à 20 000 textes (elle se vide quand elle est pleine) : une recherche tapée lettre à lettre ne la fait pas grossir sans fin.
  - **La première lecture de Grist part sans attendre** (`debounce()`, déplacée de `main.js` à `grist-data.js`). Le widget attendait 250 ms après le tout premier `onRecords` (celui du chargement, qu'aucune rafale n'accompagne) avant de lire ; seuls les appels suivants, ceux d'une rafale d'éditions, restent regroupés.
  - **Le navigateur prépare les modules dès l'en-tête** (`index.html`, 29 `<link rel="modulepreload">`). Sans eux, il découvre `main.js`, puis ses `import`, puis les leurs : quatre allers-retours de suite avant le démarrage. Gain mesuré : de 15 à 40 ms à 40 ms de latence par requête ; il croît avec la latence réelle du réseau.
- **La mémoire.** Les cartes que cache un filtre restent construites, au plus une par contact et jusqu'à la relecture suivante de Grist : avec 5 000 lignes et une recherche qui laisse 1 933 cartes sur 4 511, le DOM garde 438 000 nœuds au lieu de 193 000. Pourtant le processus de rendu de la page pèse **moins** qu'avant, 334 à 344 Mo contre 649 à 1 055 Mo (la 1.28.10 grossissait à chaque recherche : 729, 878 puis 1 055 Mo après quatre cycles), parce que le navigateur ne tient plus la mise en page des cartes éloignées de l'écran ni les cartes jetées à chaque geste. Il ne grossit pas au fil des recherches. À 20 000 lignes (18 079 cartes avec les partenaires), la page tient environ 800 Mo, stable.
- **Comment on sait que rien n'a changé pour les personnes.** (1) 23 instantanés du DOM de la grille, pris tout au long d'une suite de gestes (recherche d'une, de deux lettres, effacée ; interrupteurs Fondateurs et Partenaires ; filtre d'instances ; clic sur une étiquette de compétence ; groupe de compétences ; Réinitialiser ; recherche et filtre ensemble ; relecture de Grist qui change un prénom, retire une personne et change une fonction ; puis, connectée en administratrice et responsable d'établissement : recherche, mode admin allumé, éteint, relecture), sur 64 fiches : **identiques** entre la 1.28.10 et la 1.29.0, à l'espacement entre les cartes et à l'état de chargement des images près (ce que la comparaison écarte, parce qu'il dépend du moment de la capture). (2) Les 987 tests de la 1.28.10 passent sous les mêmes noms. (3) Seize fautes glissées exprès dans le code neuf, chacune devant être repérée par un test : une carte gardée qui ignore les droits, le bouton de l'établissement, le logo, le jeton, le gabarit ou `onToggle` ; une carte toujours gardée, ou jamais ; la grille qui ajoute au lieu de remplacer ; une mémoire de `normalize()` qui rend le mauvais résultat ; un `debounce()` qui retarde son premier appel, ou qui n'attend jamais ; le `debounce` retiré de `main.js` ; `content-visibility` retiré ; un module retiré de la liste préchargée. **Trois n'étaient pas repérées du premier coup** (le bouton de l'établissement d'une carte déjà dessinée quand l'identité arrive, le logo et le jeton d'une carte, le `debounce` de `main.js`, que seule sa définition testait) : chacune a fait ajouter un test (identité tardive, contrat de `renderCards()`, rafale d'éditions), et les seize sont maintenant repérées.
- **Ce que cette version ne garantit pas.** (1) Rien n'a été mesuré ni essayé dans un vrai Grist ni sur un vrai Firefox mobile : la machine de l'audit n'atteint aucun Grist. Si Grist appelle de lui-même `onRecords` deux fois au démarrage, la lecture immédiate est suivie d'une seconde, 250 ms plus tard : rien de faux à l'écran, une lecture de plus (la console montrerait deux lignes `[GRIST] Enregistrements reçus`) ; il suffirait alors d'enlever le test `first` de `debounce()`. (2) Les photos d'une carte éloignée de l'écran se chargent à l'approche de la carte, pas avant. (3) Au-delà d'environ 20 000 contacts affichés en même temps (5 000 sur un téléphone d'entrée de gamme), l'ouverture prend encore plusieurs secondes et la page dépasse 800 Mo de mémoire : il faudrait alors une autre conception (lecture par pages, ou cartes dessinées au fur et à mesure), à décider avec Antoine. (4) Un navigateur sans `content-visibility` (Firefox avant la 125, Safari avant la 18) dessine toutes les cartes comme avant : rien ne change à l'écran, seule la rapidité d'un très grand annuaire est moindre.
- **13 tests de plus (1 000 en tout)**, dont 9 dans un vrai navigateur. `tests/e2e-cards.test.mjs` (nouveau, 64 fiches : `withClones()` dans `tests/fixtures.mjs`) : une recherche puis son effacement rendent les mêmes cartes, dans le même ordre, sans les reconstruire ; un filtre, l'interrupteur « Partenaires » et « Réinitialiser » réutilisent aussi les cartes ; une relecture de Grist les reconstruit toutes et montre la donnée nouvelle ; le mode admin ne reconstruit que les cartes dont les droits changent ; une identité qui arrive après les cartes (écriture lente de la sonde) leur ajoute le bouton « ✎ Modifier » sous le logo, sans toucher à la carte d'un autre établissement ; `renderCards()` reconstruit une carte dès que l'un de ses six ingrédients change (le gabarit, `onToggle`, les droits, le jeton, le logo, le droit sur l'établissement), un seul à la fois, et seulement alors ; cinq éditions de Grist à la suite ne font qu'une relecture de `BDD`, 250 ms après la dernière ; la dernière carte n'est pas dessinée tant qu'on n'y est pas, et se dessine à l'arrivée ; au clavier, Tab passe par chaque carte, celles que le navigateur n'avait pas dessinées comprises. `tests/index-html.test.mjs` (nouveau) : la liste des modules préchargés est exactement celle des modules que `main.js` charge, chacun une fois, et le script de la page est `main.js`. `tests/grist-data.test.mjs` : `normalize()` rend les mêmes résultats qu'en recalculant, même une fois sa mémoire pleine ; `debounce()` laisse passer le premier appel et regroupe une rafale. Dans `tests/support/harness.mjs`, la page n'attend plus l'événement `load` quand un test retient un logo : la première lecture partant tout de suite, les logos sont demandés avant `load`, qui attendrait la réponse retenue exprès.
- **Documentation** : `docs/developpeurs.md` (trois paragraphes dans « Rendu des cartes et des menus », la normalisation, le délai de recherche, les tableaux des modules et des tests, la recette « Afficher une nouvelle information sur la carte »), `docs/maintenance.md` (l'échelle, avec les limites ci-dessus) et `TESTING.md` (les nouveaux tests, la règle du harnais, et la section 21, le protocole à jouer dans un vrai Grist).

## 1.28.10 — Audit exhaustif, lot 7 : les tests ne se répètent plus, sans rien changer pour les personnes

Septième lot de l'audit exhaustif du 19 octobre 2026. Rien ne change pour les personnes : le code du widget n'est pas touché (hors son numéro de version), seuls les tests et les scripts de la démonstration (`docs/demo/`) le sont, et les 980 tests de la 1.28.9 sont toujours là, sous les mêmes noms.

- **35 groupes de code identique en moins dans les tests.** L'audit (axe « qualité », règle A-DUP-01) en repérait 35 ; il n'en reste aucun. Ce qui était recopié d'un fichier à l'autre vit maintenant dans `tests/support/` :
  - `harness.mjs` (nouveau) : le serveur statique, Chromium, le faux Grist et la console des pages, que les tests navigateur et les tests de mise en page (qui gardent les barres de défilement) écrivaient chacun de leur côté ; `browser.mjs` et `layout.mjs` en tirent chacun leur variante ;
  - `layout.mjs` (nouveau) : les largeurs testées, le redimensionnement et les mesures de cartes que se partageaient `responsive.test.mjs` et `branding-layout.test.mjs` (le nom ne passe pas sous le badge, le badge est dans le coin, le nom est en face de l'avatar) ;
  - `dialog-page.mjs` (nouveau) : les repères des fenêtres de modification (titre, résumé, avis, ouverte ou fermée, relecture), la tabulation qui reste dans la fenêtre, les contrôles sans nom et la mise en page, que recopiaient `e2e-profile`, `e2e-avatar` et `e2e-etablissement` ;
  - `browser.mjs` : les attentes recopiées par les tests navigateur (ouvrir sa fiche, les cartes, le bandeau, le message, le focus rendu, la sonde retirée, les actions envoyées à `BDD`, ni jeton ni adresse du document dans la console, le pied de fenêtre sur une ou deux lignes) ;
  - `grouped-menu.mjs` : `assertKeyboardWalk()`, le parcours au clavier des menus rangés par groupe (Compétences, Tâches) ;
  - `fiction.mjs`, `logs.mjs` et `multipart.mjs` (nouveaux) : le contrôle des coordonnées fictives, la console muette ou relue, et la lecture d'un fichier envoyé, que trois faux serveurs écrivaient chacun (les pièces jointes des tests, le serveur REST des tests et le serveur de démonstration) ;
  - `tests/fixtures.mjs` : `withEtablissement()`, `withDuplicateCHU()` et `unrankableTaskTables()` ;
  - dans chaque fichier, les gestes répétés sont devenus de petites fonctions (cliquer « Valider » et attendre l'enregistrement, choisir une photo, forcer un bouton « Modifier » caché, cocher un groupe puis un seul élément…), et `docs/demo/capturer.mjs` n'écrit plus qu'une fois les deux captures de filtre. Trois imports qui ne servaient plus à rien disparaissent.
- **Un contrôle de mise en page devient un seul, plus strict.** Les tests des fenêtres de modification avaient trois copies légèrement différentes du contrôle « la fenêtre tient dans l'écran » ; il n'y en a plus qu'une, qui vérifie toujours les quatre points : la fenêtre ne sort pas de l'écran (bas compris), son corps ne défile pas de côté, la page non plus, et rien ne sort de la fenêtre. Tous les tests passent encore avec ce contrôle complet.
- **Les aides communes sont testées elles-mêmes** (`tests/support-helpers.test.mjs`, 7 tests de plus : 987 en tout). Une aide devenue trop indulgente laisserait vert tous les tests qui s'en servent ; chaque cas lui donne donc une page volontairement fautive et attend son refus : un bouton sans nom, un élément qui sort de la fenêtre ou de la carte, une fenêtre qui descend sous le bas de l'écran, une tabulation qui sort d'une fenêtre qui n'est plus modale, le jeton ou l'adresse du document dans la console, le parcours au clavier d'un autre groupe ou d'une autre valeur.
- **Comment on sait que les tests vérifient toujours la même chose.** (1) Les 980 tests de la 1.28.9 passent, sous les mêmes noms. (2) Huit fautes glissées exprès dans le code du widget, chacune devant être repérée par un test qui passe maintenant par une des aides factorisées : le numéro d'action d'une tâche jamais lu, ou lu comme 0 quand il manque ; cocher un groupe qui ne coche plus ses valeurs ; un bouton « Modifier » caché, forcé dans la page, qui ouvre la fenêtre sans que la personne en ait le droit ; le bouton de dépli d'un groupe sorti de la tabulation ; le focus qui ne revient plus à la carte redessinée ; un avis qui perd son rôle `alert` ; le message de confirmation qui ne s'affiche plus. Les huit sont repérées. (3) Les captures du guide régénérées avec le script factorisé sont celles d'avant, au bruit de transition du focus près, que l'on voit aussi entre deux passes de l'ancien script.
- **Documentation** : `TESTING.md` liste les nouveaux modules de `tests/support/` et le nouveau fichier de tests ; `docs/developpeurs.md` le met dans le tableau des tests et corrige la phrase sur le harnais des tests de mise en page.

## 1.28.9 — Audit exhaustif, lot 6 : le cadre commun des fenêtres est allégé, sans rien changer pour les personnes

Sixième lot de l'audit exhaustif du 19 octobre 2026. Rien ne change pour les personnes : le comportement est identique, ce que les contrôles ci-dessous établissent.

- **`createDialogShell` (94 lignes) est allégée** : la règle d'Échap (le premier appui prévient, le second ferme, rien ne ferme pendant l'enregistrement) devient `escapeGuard`, une fonction à part qui garde l'avertissement du pied.
- **Une duplication de moins : `dialogApi()`** (`dialog-shell.js`). Ce que `main.js` tient d'une fenêtre de modification (l'ouvrir, la fermer, savoir si elle est ouverte, la vider à sa fermeture puis rendre le focus à l'endroit d'où elle a été ouverte) était écrit à l'identique à la fin de `profile-ui.js` et de `etablissement-ui.js` (19 lignes) ; les deux fenêtres l'appellent maintenant.
- **Comment on sait que rien n'a changé.** (1) Les 103 instantanés du DOM, du focus et du défilement des deux fenêtres (ceux des lots 4 et 5, plus deux nouveaux : un Échap pressé après une modification prévient de nouveau au lieu de fermer) sont identiques à ceux de la 1.28.2. (2) Huit fautes glissées exprès dans le cadre commun (l'avertissement d'Échap oublié ou resté affiché, le rappel de fermeture, le vidage de la fenêtre, le test des modifications non enregistrées…) : six sont repérées ; deux ne changent rien d'observable, car la croix est déjà grisée pendant l'enregistrement (son clic n'est donc jamais reçu) et le premier Échap de l'enregistrement est déjà arrêté par l'événement « cancel » du navigateur.
- **Documentation** : `docs/developpeurs.md` cite `dialogApi()`.

## 1.28.8 — Audit exhaustif, lot 5 : la fenêtre « Fiche de l'établissement » est découpée en deux modules, sans rien changer pour les personnes

Cinquième lot de l'audit exhaustif du 19 octobre 2026. Rien ne change pour les personnes : le comportement est identique, ce que les contrôles ci-dessous établissent.

- **`createEtablissementDialog` (628 lignes, dans un fichier de 679) devient deux modules**, dont aucune fonction ne dépasse une cinquantaine de lignes :
  - `etablissement-form.js` (nouveau) : le formulaire (le logo, le sigle et le statut en lecture seule, le nom, la visibilité, la liste des responsables) et `refreshForm()`, qui remet à jour à chaque saisie les erreurs, les avertissements, le résumé du pied et le bouton « Enregistrer » ;
  - `etablissement-ui.js` : l'état de la fenêtre et l'enchaînement des étapes (choix de l'établissement, lecture de la fiche, formulaire, enregistrement, écran « Fiche enregistrée » quand il reste une réserve), en fonctions de module qui reçoivent cet état (`ctx`) au lieu d'une fermeture de 600 lignes.
- **Deux duplications de moins.** Le pied « résumé, avertissement Échap, boutons » et la règle d'Échap, écrits dans cette fenêtre comme dans celle du profil, viennent maintenant de `dialog-shell.js` ; la phrase d'une image qui n'a pas pu être préparée vient de `imageFaultMessage()` (`image-prep.js`), comme pour la photo. Un import qui ne servait à rien (`NAME_REQUIRED`) disparaît.
- **Comment on sait que rien n'a changé.** (1) 49 instantanés du DOM, de l'élément qui a le focus, de l'état ouvert des fenêtres et du message de confirmation, pris à chaque étape de la fenêtre de l'établissement : ouverture et fermeture, choix entre plusieurs établissements, lecture lente fermée avant la réponse, fiche illisible, liste des responsables illisible, colonne « logo » absente, établissement sans logo, nom vide, avertissement d'Échap, visibilité décochée, recherche et nomination d'un responsable (une personne de la liste, une adresse saisie, une adresse invalide), retrait de soi et retrait d'un autre, logo choisi, retiré, illisible ou de mauvais format, enregistrement en cours (Échap sans effet), refus de Grist, fiche changée dans Grist pendant la saisie (le nom, ou le nom et les responsables), fiche que Grist n'a pas tout gardée, annuaire qui ne se recharge pas, et les deux à la fois ; ils sont identiques à ceux de la 1.28.2. (2) Quinze fautes glissées exprès dans le code neuf (la croix grisée, l'avertissement d'Échap, l'ordre des deux avis de l'écran « Fiche enregistrée », la réponse tardive d'une fenêtre fermée, la recherche d'un responsable, le retrait de soi, les fiches changées dans Grist…) : quatorze sont repérées par ces instantanés ; la quinzième (le test qui décide si « Retirer le logo » retire quelque chose) ne change rien d'observable, car le calcul de ce qui change ignore déjà le retrait d'un logo qui n'existe pas. (3) Les 134 tests de la fenêtre, de ses règles, de son enregistrement et de l'accessibilité passent.
- **Documentation** : `docs/developpeurs.md` (le schéma des imports, le tableau des modules, la répartition des règles) et le README citent le nouveau module.

## 1.28.7 — Audit exhaustif, lot 4 : la fenêtre de modification d'une fiche est découpée en modules, sans rien changer pour les personnes

Quatrième lot de l'audit exhaustif du 19 octobre 2026. Rien ne change pour les personnes : le comportement est identique, ce que les contrôles ci-dessous établissent.

- **`createProfileDialog` (715 lignes, dans un fichier de 780) devient quatre modules**, dont aucune fonction ne dépasse une cinquantaine de lignes :
  - `dialog-shell.js` (nouveau) : ce que les deux fenêtres de modification ont en commun, le titre, le corps, le pied « résumé, avertissement Échap, boutons » et la règle d'Échap. Ce pied était écrit deux fois, dans `profile-ui.js` et dans `etablissement-ui.js` ; la fenêtre de l'établissement l'adoptera au lot suivant ;
  - `profile-form.js` (nouveau) : le formulaire (identité, photo, champs, listes de pastilles, case « Apparaître dans l'annuaire ») et `refreshForm()` ; `picker` (78 lignes) y est coupée en `makeChip`, `chipGroups` et `pickerSearch` ;
  - `profile-review.js` (nouveau) : la relecture avant/après et l'écran « Fiche enregistrée » ;
  - `profile-ui.js` : l'état de la fenêtre et l'enchaînement des étapes (formulaire, relecture, enregistrement), en fonctions de module qui reçoivent cet état (`ctx`) au lieu d'une fermeture de 700 lignes.
- **Une duplication de moins : `imageFaultMessage()`** (`image-prep.js`). La phrase à montrer quand une image n'a pas pu être préparée (celle d'une `ImageError`, sinon « illisible » et la cause dans la console) était écrite dans la fenêtre du profil et dans celle de l'établissement ; la photo l'utilise dès maintenant, le logo au lot suivant.
- **Comment on sait que rien n'a changé.** (1) 89 instantanés du DOM, de l'élément qui a le focus, de l'état ouvert des fenêtres et du message de confirmation, pris à chaque étape de la fenêtre de profil (sa fiche, celle d'une autre personne en mode admin, une fiche qu'on crée) : ouverture,
  fermeture, avertissement d'Échap à chaque étape, relecture et retour, enregistrement en cours (Échap sans effet), confirmation, fiche que Grist n'a pas tout gardée, annuaire qui ne se recharge pas, refus de Grist, fiche changée pendant la relecture, relecture impossible, photo choisie,
  retirée, illisible, de mauvais format, relue ; ils sont identiques à ceux de la 1.28.2. (2) Sept fautes glissées exprès dans le code neuf (les groupes de pastilles, l'avertissement d'Échap, la croix grisée, la classe de la relecture, les miniatures…) : six sont repérées par ces instantanés ;
  la septième (l'ordre de deux avis de l'écran « Fiche enregistrée ») ne peut pas se produire, car un annuaire qui ne se recharge pas ne laisse aucune fiche à comparer. (3) Les 211 tests de la fenêtre, du bandeau, de la photo et de l'accessibilité passent ; `tests/image-prep.test.mjs` couvre `imageFaultMessage()` (2 tests de plus).
- **Documentation** : `docs/developpeurs.md` (le schéma des imports, le tableau des modules, la répartition des règles), le README, `TESTING.md` et `docs/maintenance.md` citent les trois nouveaux modules.

## 1.28.6 — Audit exhaustif, lot 3 : le bandeau du compte et la liste déroulante sont découpés, sans rien changer pour les personnes

Troisième lot de l'audit exhaustif du 19 octobre 2026. Rien ne change pour les personnes : le comportement est identique, ce que les contrôles ci-dessous établissent.

- **`createAccountBar` (138 lignes) devient cinq petites fonctions** dans `account-ui.js` : `accountParts` (les éléments du bandeau), `avatarPainter` (l'avatar n'est refait que si les initiales ou la photo changent), `buttonPlacer` (le rangement des boutons dans
  l'en-tête), `statusLine` (le message passager et son annonce aux lecteurs d'écran) et `focusIfShown` (rendre le focus au bouton d'où une fenêtre a été ouverte, qui était écrit trois fois).
- **`dropdown` (178 lignes) devient quatre fonctions** dans `dom.js` : `dropdownParts` (le DOM : bouton, panneau, recherche, une entrée par option), `optionList` (le choix montré, l'option désignée, le filtre), `panelControl` (ouvrir et fermer le panneau, le clic
  ailleurs) et `wireDropdown` (la souris et le clavier). `dropdown()` les assemble et renvoie la même chose qu'avant.
- **Comment on sait que rien n'a changé.** (1) 31 instantanés du DOM, de l'élément qui a le focus et du défilement de la liste, pris à chaque étape d'une liste déroulante (fermée, ouverte, flèches jusqu'au bout, recherche, « Aucun résultat », Échap, survol, clic, Tab, clic
  ailleurs, ouverture au clavier, établissement choisi par un administrateur) et du bandeau (interrupteur, message annoncé puis effacé, focus rendu à « Mon établissement » et à « Créer ma fiche »), sont identiques à ceux de la 1.28.2 ; le banc d'essai repère les
  fautes qu'on y introduit exprès. (2) Les 18 écrans de la 1.28.5 sont inchangés. (3) Les 352 tests de l'interface (profil, établissement, avatar, bandeau, accessibilité, mise en page) passent.

## 1.28.5 — Audit exhaustif, lot 2 : les fonctions trop complexes sont découpées, sans rien changer pour les personnes

Deuxième lot de l'audit exhaustif du 19 octobre 2026. Rien ne change pour les personnes : le comportement est identique, ce que les contrôles ci-dessous établissent.

- **Neuf fonctions dépassaient la complexité que tolère le module GWaudit (15)** ; elles passent toutes sous le seuil, chacune coupée en petites étapes nommées :
  - `profile.js` : `diffProfile` (111 lignes, complexité 41) et `rebaseChanges` (20) : une petite fonction par sorte de champ (`diffText`, `diffPhone`, `diffReference`, `diffList`, `diffImage`, `diffEmail`, puis `rebaseText`, `rebasePhone`…), rangées dans deux tables (`DIFFERS`, `REBASERS`) ;
  - `profile-save.js` : `buildRowUpdate` (21) : une fonction d'écriture par sorte de champ (`WRITERS`) ; `saveProfile` (18) : `checkSaveable`, `inspectFiche`, `writeFiche` ;
  - `etablissement-save.js` : `saveEtablissement` (18) : `checkSaveable`, `writeEtablissement` ;
  - `etablissement.js` : `diffEtablissement` (18) : `diffLogo`, `diffName`, `diffVisible`, `diffResponsables` ;
  - `image-prep.js` : `prepareImage` (16) : `decode`, `draw` ;
  - `upload.js` : `uploadAttachment` (17) : `writeAccess`, `post`, `attachmentIdOf` ;
  - `render.js` : `buildCard` (19) : `fillAvatar`, `fillName`, `fillTexts`.
- **Une duplication de moins : `save-upload.js`** (nouveau module). « Envoyer le fichier, puis relire l'état avant d'écrire » était écrit deux fois, dans `saveProfile` et dans `saveEtablissement` ; `uploadThenRecheck()` le fait pour les deux. Les phrases d'erreur, les lignes de console
  (`[PROFIL]`, `[FICHE-ETAB]`) et l'identifiant du fichier resté dans Grist (`leftover`) sont ceux d'avant.
- **Comment on sait que rien n'a changé.** (1) 6 000 cas tirés au hasard (graine fixe), joués sur la 1.28.2 et sur ce code, donnent des sorties identiques octet pour octet pour `diffProfile`, `rebaseChanges`, `describeChanges` et `buildRowUpdate`, et 6 000 autres
  pour `diffEtablissement` et `summaryOf` ; le banc d'essai repère les fautes qu'on y introduit exprès. (2) Le DOM de 18 écrans (l'annuaire public, celui d'une administratrice avec ou sans mode admin, d'un responsable, le formulaire du profil ouvert, sa liste
  ouverte, en erreur, modifié puis relu avec une photo, la fiche de l'établissement ouverte, modifiée, en erreur) est identique à celui de la 1.28.2, sauf le rôle du groupe de filtres posé en 1.28.3. (3) Les tests existants passent ; `tests/save-upload.test.mjs`
  (5 tests) couvre le nouveau module.
- **GWaudit** : 77/100 → 82/100 (qualité du code 46 → 63, aucun bloquant : la licence est là depuis la 1.28.4). Reste : les quatre grandes fonctions de fenêtres (`createProfileDialog`, `createEtablissementDialog`, `createAccountBar`, `dropdown`) et le code
  dupliqué des tests de mise en page.
- **Documentation** : `docs/developpeurs.md` (le module, le schéma des imports, le test) et l'arbre du README citent `save-upload.js`.

## 1.28.4 — Licence GNU GPL v3 et politique de sécurité du dépôt

Antoine a choisi la licence le 19 octobre 2026 (« licences GNU GPL »). Aucun changement de code : seul le numéro de version bouge.

- **Le dépôt a une licence** : GNU GPL version 3 ou toute version ultérieure (`LICENSE`, texte officiel inchangé ; copyright © 2026 lombre33, comme proposé à Antoine). C'était le seul bloquant du module GWaudit (E-LIC-01). La reprise du code
  par d'autres ne suppose plus l'accord du propriétaire ; une version modifiée qu'on redistribue reste sous la même licence. « Ou ultérieure » est le choix par défaut que recommande la Free Software Foundation : pour « version 3 uniquement »,
  il suffit de changer la phrase du README. Les logos des financeurs (`assets/`) appartiennent à leurs titulaires et ne sont pas couverts.
- **`SECURITY.md`** à la racine : où signaler un problème de sécurité (signalement privé de GitHub s'il est activé, sinon le propriétaire du dépôt), sans issue publique, et renvoi vers `docs/securite.md`. Aucune adresse personnelle n'y figure.
- **Documentation** : le README déclare la licence et liste `LICENSE` et `SECURITY.md` ; `docs/maintenance.md` ne dit plus que le dépôt n'en a aucune (continuité, reprise sans le créateur, pistes d'amélioration).
- **Test** : `tests/license.test.mjs` vérifie que `LICENSE` est le texte officiel de la GPL v3, que le README la déclare, que `SECURITY.md` existe et renvoie à la documentation.

## 1.28.3 — Audit exhaustif, lot 1 : un libellé « constructor » ne casse plus rien, le gris des textes secondaires passe 4,5:1, le groupe de filtres a un rôle

Premier lot de l'audit exhaustif relancé le 19 octobre 2026 sur la 1.28.2 (lecture du code, puis le module GWaudit d'Antoine). Rien ne change pour les personnes, sauf un gris un peu plus foncé.

- **Un libellé qui porte le nom d'une propriété d'objet ne casse plus rien.** Les dictionnaires indexés par libellé (compteurs des menus, rôle dans une tâche, indicateurs d'un établissement) étaient des objets ordinaires : un libellé
  normalisé égal à `constructor` y trouvait la fonction `Object` au lieu de « rien ». Pour une tâche de ce nom, la carte de la personne ne se dessinait plus (`roles.join is not a function`) ; le compteur de l'option affichait du texte.
  Les lectures passent par `ownValue` (`grist-data.js`) et les compteurs comme les indicateurs se construisent avec des `Map`. Aucune attaque possible par là (les libellés viennent des tables de référence que les administrateurs
  tiennent), mais une donnée ne doit pas pouvoir rendre l'annuaire muet.
- **Contraste.** `--muted`, le gris des textes secondaires, passe de `#68738a` à `#636e85` : 4,49:1 sur le fond du sélecteur Fondateurs / Partenaires (`#f7f8fc`, le bouton « Partenaires » relevé par axe-core) et 4,41:1 sur `--wash` avant,
  4,83:1 et 4,74:1 après (4,5:1 exigés, WCAG 1.4.3). **Écart avec la maquette v5**, imperceptible (5 sur 255 par canal) mais écart quand même : il est signalé à Antoine.
- **Le conteneur des filtres a un rôle** (`role="group"`, comme le sélecteur Fondateurs / Partenaires) : `aria-label` est interdit sur un `div` sans rôle (axe-core, `aria-prohibited-attr`), les lecteurs d'écran l'ignoraient.
- **Les jetons de test** (`tests/attachments.test.mjs`, `tests/upload.test.mjs`, `tests/support/grist-rest-server.mjs`) s'appellent `test-jeton-…` : aucun n'est un secret, mais un outil de détection de secrets les signalait.
- Tests : trois tests qui échouaient sur la 1.28.2 (compteurs, indicateurs et carte d'une tâche « constructor ») et deux tests d'accessibilité sans navigateur (gris, `aria-label` sans rôle dans `index.html`). Revenir en arrière : `git revert` de la fusion de cette version.

## 1.28.2 — Logos : la console dit pourquoi Grist les refuse (règles d'accès) et comment y remédier, la documentation aussi

Retour d'Antoine du 13 octobre 2026 (entre 13 h 27 et 14 h 18, heure de Paris), sur la 1.28.1 : sa console disait « 17 avec un logo dans la colonne logo », puis `[LOGOS] Bilan : 0 logo chargé sur 16 (16 refusés)`, et aucun logo
n'apparaissait, dans Firefox comme ailleurs.

- **La cause n'était pas dans le code.** Les règles d'accès d'`Etablissements`, dans le document d'Antoine, ne laissaient lire la table qu'aux Éditeurs (lecture) et aux propriétaires. Or le jeton qui sert à afficher les pièces jointes,
  `getAccessToken({ readOnly: true })` (le même depuis le premier logo, commit `9d4460e`), est plafonné au rôle de **Lecteur** du document, et Grist n'ouvre un fichier qu'à un rôle qui peut lire une cellule qui le contient (d'après son code) :
  il refusait les seize fichiers, même au propriétaire. L'essai de la copie de la 1.21.3 (celle d'avant la lecture des pixels) ne les montrait pas non plus. Antoine a posé une règle de colonne sur `logo` (`user.Access in [OWNER, EDITOR, VIEWER]`,
  lecture autorisée) : les logos sont revenus, pour un propriétaire comme pour un Éditeur (« Voir en tant que »), à la bonne taille. Les Éditeurs devaient figurer dans la règle : le widget lit la colonne avec le rôle réel de la personne,
  et sans eux elle arrive vide (« 0 avec un logo dans la colonne logo »).
- **Les pistes des 1.27.2 à 1.28.1 sur la disparition des logos étaient fausses.** Les seize `NS_BINDING_ABORTED` de la console de la 1.27.2 étaient vraisemblablement les seize refus de Grist (une réponse qui n'est pas une image), pas des demandes
  annulées par un redessin ; le mécanisme de la 1.28.1 (Firefox annule une image retirée du document pendant son chargement) n'a jamais été observé dans un vrai Grist. Le préchargement reste, il ne gêne rien (une demande par logo) ;
  `docs/developpeurs.md` et `VERSION.md` le disent.
- **La console dit le remède.** Le premier avertissement d'un logo que Grist ne donne pas ajoute la cause la plus probable (une règle d'accès : le jeton compte comme un Lecteur) et ce qu'il faut faire (la colonne `logo` lisible par les Lecteurs,
  les Éditeurs et les propriétaires, `GRIST_SETUP.md` étape 5) ; les suivants renvoient au premier (« même cause probable que plus haut ») au lieu de le répéter seize fois. Toujours ni adresse ni jeton.
- **La documentation** : `GRIST_SETUP.md` (étape 4 : la ligne « lire la colonne `logo` » ; étape 5 : le jeton plafonné au Lecteur, la règle, deux lignes dans « Vérifier » ; étape 6 : les photos `Avatar` ont le même plafond, avec une règle limitée aux fiches
  qui acceptent d'apparaître, car une photo est une donnée personnelle), `docs/securite.md`, `docs/developpeurs.md`, `TESTING.md` (section 14). **La règle sur `Avatar` n'a pas été essayée** (aucune photo manquante n'a été signalée).
- **Correction de la documentation des conditions d'accès.** `GRIST_SETUP.md` donnait, pour des conditions, `ACL.lookupRecords(email=user.Email)` et `user.Email.strip().lower() == rec.email.strip().lower()`. Or une condition d'accès ne contient ni
  appel de fonction ni autre table : seulement `user`, `rec` et `newRec` (plus `OWNER`, `EDITOR`, `VIEWER`), des nombres, des textes, des listes, des comparaisons, `and`, `or`, `not`, `in` et `+ - * / %` (documentation de Grist, « Access rules », et son code :
  `PredicateFormula.ts` n'a aucun nœud « appel »). Pour « un responsable de cette ligne », la page décrit maintenant un attribut d'utilisateur (nom `Acl`, table `ACL`, colonne `email`, valeur `user.Email`), les conditions qui en découlent pour `ACL` et
  `Etablissements` et leur limite (une seule ligne d'`ACL` par adresse). **Ces conditions n'ont pas été essayées dans un vrai Grist** : celle de la lecture d'`ACL` est entre les mains d'Antoine (fenêtre « Fiche de l'établissement » : « la liste des
  responsables n'a pas pu être lue »).
- **`archives/1.21.3/` est supprimé** (la copie de test, devenue inutile) ; la version elle-même reste dans l'historique de git (`a0b1472`).
- Tests : celui de l'avertissement d'un logo refusé vérifie le remède et l'absence d'adresse ; un test avec deux fichiers refusés vérifie que le remède n'est dit qu'une fois. Revenir en arrière : `git revert` de la fusion de cette version.

## 1.28.1 — Logos : chacun est chargé une seule fois, à l'abri des redessins de l'annuaire, et la page dit sa version

Retour d'Antoine du 13 octobre 2026 (12 h 29), sur la 1.27.2 : « les logos ne s'affichent pas, la console est blindée d'erreurs […] c'est juste une régression, tout marchait
bien avant ». Il a collé seize lignes `NS_BINDING_ABORTED`, une par logo (`…/attachments/N/download?auth=…`, N de 1 à 16), et une trentaine d'avertissements sur le cookie
`grist_core` (Grist en pose un dans chaque réponse de fichier et Firefox le refuse quand la page vient d'un autre site : sans effet sur l'image).

- **Ce que disent ces lignes.** `NS_BINDING_ABORTED` n'est ni un refus de Grist, ni un problème de CORS, ni un fichier introuvable : c'est le navigateur qui a **annulé** la demande,
  ce que Firefox fait quand une image est retirée du document avant d'avoir fini de charger. Or l'annuaire refait toutes ses cartes (`render.js`) à chaque lecture de Grist, à chaque filtre,
  à chaque recherche et à l'arrivée de l'identité, et plusieurs dessins se suivent au démarrage. Si Grist répond aux logos moins vite que ces dessins, chaque carte refait sa demande et le
  dessin suivant l'annule : aucun logo n'arrive. Chromium, où les tests tournent, n'annule pas ainsi, ce qui explique qu'aucun test n'ait jamais rien montré. **Cause probable, pas démontrée** :
  Firefox n'est pas installé ici et rien n'a été rejoué dans le Grist d'Antoine.
- **Chaque logo est chargé une seule fois, à part** (`preloadLogo`, `branding-ui.js`), dans une image que le module garde pour la vie de la page : ni les cartes, ni un redessin, ni le
  ramasse-miettes ne la retirent. Les images des cartes, du bandeau et des fenêtres de profil et d'établissement ne reçoivent l'adresse de leur logo qu'**une fois ce chargement fini** :
  le fichier est alors en mémoire, elles s'affichent aussitôt quel que soit le nombre de dessins, et il n'y a plus qu'**une demande par logo** au lieu d'une par carte. Une tentative qui
  échoue ou reste cinq secondes sans réponse est refaite, trois essais au plus : avec un jeton renouvelé si Grist en donne un, sinon à une adresse un peu différente (`annuaire_retry=1`,
  que Grist ignore) pour ne pas retomber sur une réponse ratée gardée en cache. Un logo qui a échoué n'est pas redemandé avant trente secondes. Les photos de profil ne changent pas.
- **Un logo ne reste jamais invisible pour de bon.** Si une image préchargée n'a ni chargé ni échoué huit secondes après avoir reçu son adresse, le sigle prend sa place et la console dit
  « la demande n'a pas abouti à temps » (`[LOGOS]`, une fois par fichier).
- **La console fait le bilan** (`[LOGOS] Bilan : …`, 6 puis 15 secondes après le dernier dessin des cartes, une ligne par bilan différent) : combien de logos Grist a donnés sur combien
  demandés (et combien refusés, sans réponse, sans jeton, en attente), combien s'affichent sur les cartes et dans le bandeau, combien de fois les cartes ont été redessinées, combien de
  jetons ont été demandés à Grist et le navigateur. Un avertissement s'il en manque un, une information sinon. Jamais d'adresse ni de jeton : Antoine peut copier ces lignes, pas les lignes
  rouges du navigateur, qui portent le jeton.
- **La version est écrite en bas de la page** (« Version x.y.z », discrète, `#versionNote`). GitHub Pages fait garder chaque fichier dix minutes : sans elle, on ne sait pas quelle version
  une personne a sous les yeux, et trois signalements d'Antoine sont tombés dans ces dix minutes.
- **Une copie de la 1.21.3 dans `archives/1.21.3/`**, la dernière version avant la lecture des pixels : ajoutée comme widget personnalisé dans le Grist d'Antoine
  (`https://lombre33.github.io/Annuaire_PUI_Bordeaux/archives/1.21.3/index.html`, accès complet), elle dit si le défaut est dans le code (ses logos s'y affichent, pas dans la version
  courante) ou dans le document (aucune ne les montre). **À supprimer dès que le diagnostic est fait.**
- Tests : `tests/logos-preload-e2e.test.mjs`, qui reproduit la cause plutôt que le navigateur : un `MutationObserver` compte les images de logo retirées du document avant d'avoir fini de
  charger, pendant que Grist est retenu (`downloadHold`) et que l'annuaire se redessine (seize fondateurs, 48 cartes, trois lectures de Grist et une recherche) : aucune, une seule demande par
  logo ; première demande annulée ou sans réponse (`downloadFirst`), image de logo qui ne dit plus rien après avoir reçu son adresse (le sigle prend la place après huit secondes), fichier supprimé redemandé trois fois au plus,
  ligne `Bilan` (information, avertissement), version en bas de page ; `attachments.stats()`. Sept des huit nouveaux tests échouent sur le code de la 1.28.0 (vérifié), le huitième, celui du fichier supprimé, borne un
  comportement qui existait déjà ; l'assertion `loading` des logos de carte devient `eager` (le fichier est déjà là). **Non essayé dans le vrai Grist d'Antoine ni dans Firefox.** Revenir en arrière : `git revert` de la fusion de cette version.

## 1.28.0 — Établissement et rôle : une seule liste déroulante, avec la recherche dans le panneau

Retour d'Antoine du 13 octobre 2026 (12 h 26) : « le champ établissement c'est moche comme ça, j'aimerais simplement la dropdown classique et quand on recherche
ça trie en temps réel comme pour les filtres ».

- **Avant**, la liste des établissements des fenêtres de profil (et celle des rôles) était une liste native avec, à côté, un champ de recherche qui n'en gardait que les
  valeurs qui répondaient (1.25.0), sur toute la largeur de la fenêtre.
- **Maintenant**, c'est **une seule liste déroulante** (`dropdown()`, `dom.js`). Fermée, un bouton de la forme des autres champs montre le choix (« Choisir… » tant qu'un
  établissement n'est pas choisi, « Non renseigné » pour un rôle vide). Ouverte, un panneau aux couleurs d'un menu de filtre : **la recherche en haut, les valeurs dessous,
  réduites en direct** à mesure qu'on tape (casse et accents ignorés), « Aucun résultat » quand rien ne répond. Un clic ou un appui sur une valeur la choisit et referme le panneau.
  Les champs retrouvent leur demi-largeur de la maquette v5 : **l'écart de la 1.25.0 (champ pleine largeur) disparaît**.
- **Au clavier** : Entrée, Espace ou une flèche ouvre ; la recherche a le focus ; les flèches parcourent les valeurs ; Entrée choisit la valeur repérée (la première qui répond,
  à mesure qu'on tape) ; Échap referme le panneau **sans fermer la fenêtre** ni changer le choix (le focus revient au bouton) ; un clic ailleurs ou la tabulation referme aussi.
  **Sur un écran tactile**, le panneau s'ouvre sans prendre le focus (le clavier du téléphone cacherait les valeurs) ; les valeurs font 40 px de haut au moins et la recherche 16 px (iOS ne zoome pas).
- **Pour les lecteurs d'écran** : le bouton est un `combobox` (`aria-expanded`, `aria-controls`, nommé par le libellé du champ et le choix), les valeurs une `listbox`, la recherche
  est reliée à la valeur repérée (`aria-activedescendant`) et le nombre de résultats est annoncé (`status`).
- **Ne change pas** : les valeurs proposées (fondateurs et partenaires, plus l'établissement de la fiche ; tous les rôles), l'absence de choix vide pour un établissement qu'une personne
  a déjà, ce qui s'écrit dans Grist, ni la fiche de l'établissement (son choix de personnes à nommer garde sa recherche et sa liste). Rien à régler dans Grist.
- Tests : la création et la fiche d'une autre personne passent par la liste (valeurs, recherche en direct, choix, « Choisir… ») ; au clavier et à la souris (Entrée, flèches, bout de
  liste, Échap qui ne ferme que le panneau, clic ailleurs, tabulation) ; sur un écran tactile (pas de focus d'office, appui sur une valeur). Vu en capture dans Chromium, à 1280 px et à 390 px.
  **Non essayé dans le vrai Grist d'Antoine ni sur un vrai Firefox mobile.** Revenir en arrière : `git revert` de la fusion de cette version.

## 1.27.3 — Le menu Établissement ne propose que les établissements qui peuvent s'afficher, les partenaires seulement quand Partenaires est allumé

Retour d'Antoine du 13 octobre 2026 (12 h 27) : « dans le filtre établissement ne doivent apparaître dans la liste que les établissements qui peuvent
s'afficher ET si le bouton "partenaire" est toggle ».

- **Avant**, le menu proposait tout établissement validé (`ok_pour_apparaitre`) : un partenaire alors que Partenaires était éteint (son option disait 0), et un
  établissement « autres » (ni fondateur ni partenaire), dont aucune fiche ne s'affiche jamais.
- **Maintenant**, une option n'existe que pour un établissement dont une fiche peut s'afficher, c'est-à-dire validé ET fondateur ou partenaire (la règle d'affichage
  des fiches, `isEtablissementEligible`), et **dont l'interrupteur est allumé** : un partenaire n'est proposé que si Partenaires est allumé (au départ : les fondateurs
  seulement). Les interrupteurs agissent de même dans l'autre sens, comme pour les cartes : Fondateurs éteint, plus de fondateur dans la liste. Le menu offre ainsi
  exactement les établissements dont les cartes peuvent apparaître. La règle est celle de l'**établissement**, pas « au moins une fiche visible » : un établissement
  validé qui n'a encore aucune personne affichée reste proposé (avec 0).
- **Une option qui disparaît emporte sa coche.** UBM coché, puis Partenaires éteint : la coche est retirée avec l'option (`pruneStaleFilters`), au lieu de rester
  invisible et de vider les cartes. Elle ne revient pas d'elle-même quand Partenaires se rallume.
- Comment : `filterVisibleEstablishments(libellés, indicateurs, interrupteurs)` (`grist-data.js`) reçoit les interrupteurs ; `refreshFilterMenus()` (`main.js`)
  recalcule les menus au chargement comme à chaque clic sur un interrupteur, purge les sélections périmées et ne reconstruit les menus que si la liste change.
- Tests : le menu offre un établissement exactement quand ses contacts peuvent s'afficher, pour les huit statuts et les quatre positions des interrupteurs
  (`tests/etablissements.test.mjs`) ; dans le navigateur, la liste suit les interrupteurs et la coche d'un partenaire part avec lui (`tests/e2e.test.mjs`).
  **Non essayé dans le vrai Grist d'Antoine.** Revenir en arrière : `git revert` de la fusion de cette version.

## 1.27.2 — Logos des cartes : l'égalité de taille revient, sans jamais cacher ni retarder un logo

Retour d'Antoine du 13 octobre 2026 (11 h 54), sur la 1.26.1 : « ça ne fonctionne pas. Mais là ce n'est pas une nouvelle feature mais une régression,
il faut voir ce qui a pu bouger, moi je veux les logos qui s'affichent et à la bonne taille harmonisée comme avant. »

- **Ce qui a bougé, relu.** Depuis 06 h 34 UTC, quand Antoine voyait encore les logos, seule la 1.21.4 (l'égalité de taille) change le chemin
  qui amène un logo à l'écran ; aucune version de la 1.21.5 à la 1.26.0 n'y touche. Ses trois signalements (08 h 40, 09 h 24, 09 h 54) ont aussi eu lieu
  moins de dix minutes après une mise en ligne, or GitHub Pages fait garder chaque fichier dix minutes : le navigateur a pu exécuter l'ancien code. **La cause
  réelle n'est toujours pas démontrée** (pas rejouée dans son Grist ni sur Firefox) ; cette version ajoute ce qu'il faut pour la lire dans la console.
- **L'égalité de taille de la 1.21.4 revient, mais comme une amélioration** (`fitCardLogo`, `branding-ui.js`). Le logo qu'on voit reste une image ordinaire, sans
  `crossorigin`. Ses pixels sont lus à part, sur une copie demandée en CORS à une adresse distincte (`annuaire_pixels=1`, que Grist ignore : la réponse en cache de
  l'image affichée n'a pas d'en-têtes CORS et serait refusée à la même adresse). Quand la lecture réussit, les marges sont retirées et le logo prend la surface des
  autres (`CARD_LOGO`, classe `sized`, comme en 1.21.4). **Il n'attend la lecture que 400 ms** (`FIT_GATE_MS`) : passé ce délai, ou si Grist refuse le CORS, ne répond
  pas (la lecture est abandonnée après 3 s) ou si le navigateur brouille le canvas, le logo se montre dans sa case de 104 x 42 px, comme en 1.26.1, et la copie recadrée
  le remplace si la lecture finit. `style.css` retrouve ses règles `.sized` et `.fitted` ; `render.js` son `onLoad`.
- **La console dit ce qui se passe, sans adresse ni jeton** (`[LOGOS]`) : une ligne `Version 1.27.2 : N établissements lus dans Etablissements, M avec un logo dans la
  colonne logo` (une seule fois, tant qu'elle ne change pas ; `VERSION` dans `constants.js`, contrôlée par `tests/docs.test.mjs`) ; une ligne par fichier de logo que
  Grist ne donne pas ; une ligne par cause quand les pixels ne se lisent pas. Chaque logo de carte porte `data-logo` : `sized` (il a sa taille) ou `box` (il reste dans sa case).
- **À chaque version, trois endroits** disent maintenant le numéro : le titre du CHANGELOG, `VERSION.md` et `VERSION` de `constants.js`.
- Tests : le recadrage et l'égalité des surfaces de la 1.25.2 (cartes à sept largeurs, logos dessinés à la demande) ; la lecture des pixels se fait sur une adresse à part et
  l'image affichée n'est jamais demandée en CORS ; un Grist qui refuse le CORS, ou le laisse sans réponse, ne cache ni ne retarde un logo (montrés en moins de 2,5 s, `box`) ;
  les trois messages de la console. **Non essayé dans le vrai Grist d'Antoine ni sur Firefox mobile.** Revenir en arrière : `git revert` de la fusion de cette version.

## 1.27.1 — Le rôle PUI, plus discret : du texte à droite de la ligne de l'e-mail

Retour d'Antoine du 13 octobre 2026 (11 h 24) sur la pastille de la 1.25.1 : « un peu plus discrète, peut-être pas de fond en mode bulle mais juste
le même style que la fonction. Et finalement aligné juste au-dessus de la ligne de séparation en dessous de l'e-mail, [...] sur la même ligne que
l'e-mail finalement, et ça ne devrait jamais générer de saut de ligne ».

- **Plus de pastille.** Le rôle est du texte : même couleur (violet), même corps (12 px) et même graisse que la fonction, ni fond, ni bordure, ni coins
  arrondis. Il reste un bouton, qui filtre toujours comme avant : souligné au survol et au clavier, curseur « main ».
- **Sur la ligne de l'e-mail, à droite**, juste au-dessus du trait qui sépare les coordonnées des tags (le téléphone, quand il y en a un, reste dessous).
  Il ne quitte plus cette ligne, à aucune largeur : plus de colonne à droite du logo, plus de ligne sous l'e-mail sur une carte étroite. Le nom,
  la fonction, le logo et la hauteur de la carte ne bougent donc plus du tout avec le rôle. L'e-mail garde sa place entière : le rôle prend le reste.
- **Trop long, il est coupé par « … »** et le rôle entier s'affiche en passant la souris dessus (`title`). C'est le seul texte de carte coupé exprès :
  le test « le texte des cartes reste dans sa carte » ne le voit pas (la coupure est dans le bloc `.role-text` du tag) et un test à part
  vérifie la coupure, l'infobulle et la ligne unique. Sur un téléphone, qui ne survole pas, le rôle coupé ne se lit pas en entier ; un appui le
  prend pour filtre, et le menu « Rôle PUI » le donne en entier.
- **Quand l'e-mail prend presque toute la ligne** (44 px ou moins pour le rôle, soit quelques lettres), le rôle disparaît de la carte plutôt que de
  s'afficher en miette ou de faire passer l'e-mail à la ligne : `@container` sur la colonne du rôle, qui ne dépend pas de la police. À reculer si
  Antoine préfère voir quelques lettres : c'est la seule règle (`style.css`, `.role-col`).
- Comment : `fillRole()` pose la colonne du rôle dans `.details`, juste après l'e-mail, et `roleTag()` (`render.js`) retire au tag la couleur de sa
  catégorie et le met en forme ; `.details.has-role` est une grille `auto minmax(0, 1fr)`. La colonne est un conteneur `size` (ni sa largeur ni sa
  hauteur ne viennent du rôle) et le tag, haut de 24 px au moins (28 px au doigt) comme tout tag, la déborde sans l'agrandir : la règle des cibles
  de 24 px de l'audit est respectée. Les tests de taille de cible ne comptent plus les éléments masqués (`display: none`).
- Tests : `tests/branding-layout.test.mjs` contrôle, de 320 px à 1 920 px avec logos puis avec le sigle seul, que le rôle est à droite de l'e-mail,
  sur sa ligne, aligné à droite, sans fond ni bordure, au style de la fonction, que ni la carte, ni le nom, ni l'e-mail ne bougent, qu'un e-mail très long
  fait disparaître le rôle et qu'un rôle long est coupé par « … » avec son infobulle. Les captures du guide `apercu.png` et `carte-anatomie.png`
  sont refaites. **Non essayé dans le vrai Grist d'Antoine ni sur Firefox mobile.** Revenir en arrière : `git revert` de la fusion de cette version.

## 1.27.0 — La fiche créée apparaît tout de suite, et la liste des établissements ne propose que les fondateurs et les partenaires

Retours d'Antoine du 13 octobre 2026 (09 h 24), ses points 3 et 4.

- **Le périmètre ne décide plus de rien.** Jusqu'à la 1.26.0, une fiche devait avoir au moins une valeur dans `BDD.perimetre`, une colonne que
  seul un administrateur remplit dans Grist : la fiche qu'une personne venait de créer ne pouvait donc pas apparaître, et le widget lui répondait
  « Vous avez accepté d'apparaître, mais votre fiche reste masquée : votre fiche n'a pas de périmètre. Contactez un administrateur. »
  (Antoine : « la fiche doit apparaître après sa création »). La règle est maintenant : **l'accord de la personne** (`Accepte_apparaitre`),
  **un nom ou un prénom** et **un établissement validé** (`ok_pour_apparaitre`), fondateur ou partenaire. Le widget ne lit plus `perimetre`
  (`isInScope` disparaît ; la colonne n'est plus indispensable, son absence n'est plus une erreur) et ne l'écrit toujours pas. Cela annule
  le « Publier n'est pas afficher » de la 1.25.0.
- **La fiche créée apparaît dès l'enregistrement**, sans recharger la page ni attendre un administrateur. La relecture n'a plus d'avis « restera
  masquée », le message de fin dit « Votre fiche est publiée : elle apparaît dans l'annuaire. » et le bandeau « Ma présence » « Vous apparaissez
  dans l'annuaire. ». Le message « … n'a pas de périmètre » n'existe plus nulle part (relecture, bandeau, bandeau d'état de l'annuaire, console).
  Une fiche ne reste masquée que pour les raisons qui subsistent (établissement non validé, ni fondateur ni partenaire, ni nom ni prénom,
  accord non donné), et les messages les disent comme avant.
- **Ce que ça change pour les lignes déjà dans Grist.** Toute ligne de `BDD` dont la personne a accepté d'apparaître et dont l'établissement est
  validé, fondateur ou partenaire, s'affiche maintenant, avec ou sans périmètre. Les lignes qui n'en avaient pas à dessein et dont la case
  `Accepte_apparaitre` est cochée apparaissent donc : à vérifier dans Grist si l'on y tenait. Une fiche sans périmètre n'a aucune étiquette en trop
  ni erreur (jeu d'essai : Hugo Bernard, `tests/fixtures.mjs`).
- **La liste des établissements** des fenêtres de profil ne propose que les établissements dont la case `fondateur` ou `partenaire` est cochée
  dans `Etablissements` (`choosableEtablissements`, `profile.js`) : plus de structure « autres ». L'établissement que la fiche porte déjà reste
  dans la liste, même s'il est « autres », pour ne pas être remplacé en silence. La validation à l'enregistrement ne change pas.
- **Le champ de recherche de cette liste** est dans toutes les fenêtres qui proposent un établissement : « Créer ma fiche » et la modification de
  la fiche d'une autre personne par un administrateur en mode admin (à gauche de la liste, comme les autres : `input.pick-search`). Revérifié
  dans Chromium de 420 à 900 px de large, avec un test. « Modifier mon profil » n'a pas de liste d'établissements : une personne ordinaire ne
  change pas le sien (c'est l'affaire d'un administrateur), donc pas de champ non plus. Si Antoine ne le voit pas dans l'une de ces deux fenêtres
  après un rechargement forcé (Ctrl+Maj+R), c'est un autre défaut à chercher : une ancienne copie de la page gardée par le navigateur est la
  piste la plus simple, non démontrée.
- **Écarts avec la maquette v5** : aucun de plus (ceux de la 1.25.0 demeurent).
- Tests de non-régression : `tests/grist-data.test.mjs` (une ligne sans périmètre, ou sans colonne `perimetre`, s'affiche), `tests/people.test.mjs`,
  `tests/load-directory.test.mjs`, `tests/presence.test.mjs` et `tests/profile-save.test.mjs` (la fiche créée est visible sans périmètre ; plus aucun
  message de périmètre), `tests/profile.test.mjs` (la liste des établissements : fondateurs et partenaires, plus celui de la fiche) et, dans
  Chromium, `tests/e2e-profile.test.mjs` (la fiche créée apparaît sans recharger la page, le bandeau le dit, la recherche est affichée et ne
  propose pas la Clinique). Le jeu fictif de la documentation ne contient plus de personne « sans périmètre » (elle serait devenue visible).
- Rien à changer dans le document Grist. **Non essayé dans le vrai Grist d'Antoine.** Revenir en arrière : `git revert` de la fusion de cette version.

## 1.26.1 — Logos des cartes : plus aucune lecture de pixels, chacun dans sa case

Signalé par Antoine le 13 octobre 2026 (11 h 24) : « logo toujours cassés », sept minutes après la mise en ligne de la 1.25.2. Il pense que la
cause est plutôt dans le changement fait avec la photo de profil que dans la taille des logos. Décision : la fiabilité passe avant l'égalité de taille.

- **Le widget ne lit plus les pixels d'un logo de carte, et ne fait plus aucune demande CORS pour eux.** Chaque logo est une `<img>` ordinaire,
  sans `crossorigin`, qui se montre dès qu'elle est chargée, dans la même case de 104 x 42 px (`object-fit: contain` : un logo large est borné
  par la largeur, un logo haut par la hauteur ; 85 % de cette case dès 330 px de large de carte, 70 % en dessous). `analyseInk`, `readInk`,
  `probeUrl` et le délai de 3 secondes disparaissent de `branding-ui.js`, `createLogoImage` ne change pas, et la feuille de style perd les règles
  `.sized` et `.fitted` des cartes (le bandeau du bas garde les siennes). `render.js` n'a plus d'`onLoad` pour les logos de carte.
- **Ce qu'on perd** : l'égalité de taille visuelle de la 1.21.4. Un logo posé au milieu d'un grand carré transparent paraît de nouveau plus petit
  qu'un logo coupé au ras. Elle pourra revenir plus tard, à condition de ne plus jamais retarder ni cacher un logo.
- **La cause réelle n'est toujours pas démontrée.** La panne n'a pu être rejouée ni dans le Grist d'Antoine ni sur Firefox. Relu : la photo de profil
  (1.19.0) n'a touché au chemin des logos que par un commentaire et le déplacement d'une ligne (`attachments.js` y gagne seulement `avatarIdOf`) ; aucune
  version de la 1.21.5 à la 1.26.0 ne modifie `branding-ui.js`, `branding.js` ni `attachments.js` en dehors de la 1.25.2. Autre piste, plausible : GitHub
  Pages garde chaque fichier du widget **dix minutes**, et le navigateur peut mélanger pendant ce temps d'anciens et de nouveaux fichiers ; sept minutes après la
  mise en ligne de la 1.25.2, il pouvait encore exécuter l'ancien code. Si des logos manquent encore dix minutes après la mise en ligne de cette version, la
  cause est ailleurs (jeton ou règle d'accès du document, colonne `logo` de `Etablissements`) : ce que la carte montre à leur place (le sigle de
  l'établissement, un espace vide, une image cassée) et la console du navigateur le diront.
- **Un ancien fichier en cache ne casse pas le nouveau.** Un fichier resté en cache qui importe un nom disparu ferait échouer le chargement de tout le
  widget : `fitCardLogo` (qui montre simplement le logo), `CARD_LOGO`, `inkBounds` et `hasInk` restent donc exportés, sans plus aucun usage. À retirer dans quelques jours.
- Tests : trois tests navigateur remplacent ceux de la 1.25.2 (le logo d'une carte est une image ordinaire dans sa case, sans `crossorigin`, sans copie ni demande CORS ;
  un Grist qui refuse, ou qui laisse sans réponse, les demandes CORS : les trois logos se voient en moins de 2,5 s, sans que le widget ait même essayé),
  le test de mise en page des logos vérifie la case de 104 x 42 px à sept largeurs et aux trois échelles, et un test de `fitCardLogo`. Les trois tests
  navigateur échouent avec le code de la 1.25.2 (rejoué). Retirés : le recadrage des marges et l'égalité des surfaces. **Non essayé dans le vrai Grist d'Antoine
  ni sur Firefox mobile.** Revenir en arrière : `git revert` de la fusion de cette version.

## 1.26.0 — Le rôle de la personne dans une tâche, au survol de son étiquette

Demande d'Antoine du 13 octobre 2026, après sa démo (point 9) : montrer le `Taches_role` de la table `Taches`, « en se basant bien sur la
colonne Taches et pas Taches_corrige ». Les 1.25.0 (« Publier ma fiche », PR #48), 1.25.1 (pastille du rôle, PR #50) et 1.25.2 (logos des cartes, PR #52) sont fusionnées entre-temps.

- **Le rôle se lit sur les lignes brutes de la personne.** Plusieurs lignes brutes de `Taches` ont le même libellé corrigé : c'est ce qui n'en fait
  qu'une étiquette sur la carte. Le widget prend le `Taches_role` des lignes que `BDD.Taches` désigne pour cette personne, jamais celui d'une ligne
  voisine qui partage l'étiquette. Quand l'étiquette en regroupe plusieurs chez elle, tous leurs rôles sont dits, sans doublon (« Rôles : Pilote,
  Contributeur »). Rôle vide, colonne `Taches_role` absente, ligne sans libellé corrigé (donc jamais affichée) : rien ne s'affiche et rien n'est signalé.
- **À la souris**, une bulle « Rôle : Pilote » s'ouvre au-dessus de l'étiquette de la tâche et se ferme en la quittant. **Au clavier**, la même bulle
  s'ouvre quand le focus arrive sur l'étiquette, et Échap la ferme. Un lecteur d'écran lit le rôle avec la tâche. **Sur un téléphone**, qui ne survole
  pas, le rôle s'écrit directement sous le nom de la tâche, dans l'étiquette. Cliquer sur l'étiquette filtre toujours (`attachTagNotes` dans `render.js`).
- Le rôle ne se montre pas sur la carte « Après » de la relecture d'une modification de fiche : il ne s'y modifie pas.
- À savoir : le rôle se retrouve par l'identifiant de ligne que Grist envoie pour `BDD.Taches`, ce que renvoie `fetchTable` (les listes que
  Grist enverrait déjà résolues en texte n'ont pas de rôle plutôt qu'un rôle faux). Aucune colonne ni table à ajouter : `Taches_role` existe déjà.
- Tests : `tests/task-roles.test.mjs` (4 tests des données : lignes de la personne et non du libellé corrigé, colonne absente, table illisible) et
  `tests/e2e-task-roles.test.mjs` (4 tests dans Chromium : souris, clavier, écran tactile). **Non essayé dans le vrai Grist d'Antoine ni sur un
  vrai téléphone.** Revenir en arrière : `git revert` de la fusion de cette version.

## 1.25.2 — Logos des cartes : l'image qu'on voit ne dépend plus de la lecture de ses pixels

Signalé par Antoine le 13 octobre 2026 (10 h 40) : « les logos ont disparu des fiches ».

- **Ce qui a pu les faire disparaître.** Depuis la 1.21.4, le logo qu'on voit sur une carte était lui-même demandé à Grist en CORS
  (`crossorigin`), pour que le widget en lise les pixels et en retire les marges, et il restait invisible (`opacity: 0`) tant que cette
  lecture n'avait pas abouti. Un Grist qui ne répond pas à une demande CORS, ou un navigateur qui la traite autrement qu'en erreur
  nette, laissait donc le logo caché pour toujours. Rejoué dans Chromium avec le code d'avant ce correctif : une demande CORS laissée
  sans réponse garde les trois logos d'un établissement invisibles ; un refus net, lui, s'affichait déjà (le repli de la 1.21.4
  redemande le fichier sans CORS). Les versions 1.21.5 à 1.24.0 ne touchent à rien de cette chaîne (différences relues une à une).
- **Le logo qu'on voit est de nouveau une image ordinaire**, sans `crossorigin`, comme avant la 1.21.4 : un refus de CORS, une
  lecture de pixels bridée par le navigateur ou une lecture qui tarde ne peuvent plus le cacher (`createLogoImage` n'a plus d'option
  `cors`). Ses pixels sont lus à part (`analyseInk` dans `branding-ui.js`) : le fichier est redemandé dans une image en CORS, à une **adresse
  distincte** (un paramètre `annuaire_pixels=1` que Grist ignore), parce que l'image affichée vient d'être chargée sans CORS et que Grist
  garde sa réponse une heure sans `Vary: Origin` : la même adresse redemandée en CORS aurait été prise dans le cache puis refusée
  (rejoué dans Chromium contre un vrai serveur HTTP d'une autre origine). Si cette lecture est refusée, échoue ou dépasse
  3 secondes (`ANALYSIS_TIMEOUT_MS`), le logo se montre quand même, tel quel, dans sa case de repli de 104 x 42 px.
- **Une copie recadrée qui ne contient rien n'est plus utilisée** (`hasInk` dans `branding.js`) : un navigateur qui vide les lectures de
  canvas (protection contre le pistage des empreintes) rendrait sinon un logo blanc à la place du sien.
- Tests : trois tests navigateur (le logo affiché n'a jamais `crossorigin` ; un Grist qui refuse la lecture en CORS ; un Grist qui ne
  répond pas à la lecture) et un test de `hasInk`. Le faux Grist des tests peut maintenant refuser ou laisser sans réponse les demandes
  CORS (`downloadCors`) : une réponse fabriquée sans en-têtes CORS passe quand même le contrôle de Chromium, c'est donc la demande qu'on
  fait échouer. Avant ce correctif, le test du logo sans `crossorigin` et celui du silence échouaient ; celui du refus passait déjà.
- **Non essayé dans le vrai Grist d'Antoine ni sur Firefox mobile**, et la panne d'Antoine n'a pas pu être rejouée à l'identique : si des
  logos manquent encore après cette version, la cause est ailleurs (jeton ou règle d'accès du document, colonne `logo` de
  `Etablissements`, cache du navigateur) et la console du navigateur le dira. Revenir en arrière : `git revert` de la fusion de cette version.

## 1.25.1 — La pastille du rôle, plus petite et à sa place sur la carte

Retour d'Antoine du 13 octobre 2026 sur la 1.24.0 : « la pastille pour le rôle fonctionne. Par contre c'est beaucoup trop gros […] il ne faut
pas que ça déstructure la carte, pour moi c'est sur la même ligne que la fonction et si deux lignes sur les lignes fonction et email ».

- **La pastille n'est plus dans la colonne du logo.** En 1.24.0 elle s'y empilait sous le logo : un rôle long (« Souhaite être informé des
  avancements ») faisait trois lignes de 136 px, la colonne devenait plus haute que le nom et la fonction réunis, et le nom se retrouvait
  loin de l'avatar. Elle a maintenant sa propre boîte (`.role-col`, posée par `fillRole()` dans `render.js`, entre les coordonnées et les tags).
- **Plus petite** : marges réduites (2 px de haut), coins moins arrondis (une pastille de deux lignes n'est plus une bulle) et, sur une carte
  large, 164 px de large au plus, donc deux lignes pour un rôle de quarante caractères ; jamais coupée par « … ».
- **Sur une carte large (480 px ou plus ; la carte de 498 px de sa capture en fait partie)** elle se lit à droite, sous le logo ou le sigle : à la hauteur de la
  fonction, et de l'e-mail si elle fait deux lignes (avec un logo, qui couvre déjà la fonction, à la hauteur de l'e-mail). La fonction, l'e-mail
  et la ligne « Votre fiche » lui laissent la colonne de droite. Le nom et la fonction ne bougent plus : la carte garde la même hauteur.
- **Sur une carte plus étroite** (téléphone, ou trois cartes côte à côte dans un cadre de Grist étroit), la colonne de droite lui manquerait pour
  le nom, la fonction et l'e-mail : la pastille a sa propre ligne, sous l'e-mail, comme une étiquette.
- Tests : `tests/branding-layout.test.mjs` contrôle, de 320 px à 1 920 px avec logos puis avec le sigle seul, que la pastille est dans la carte, sous
  le logo ou le sigle, à droite du nom sur une carte large (l'e-mail ne passe pas dessous, la carte ne grandit pas de plus de 4 px, le nom ne
  bouge pas) et sous l'e-mail sur une carte étroite ; les tests existants visent la nouvelle boîte (`.role-col`).
- Hors de cette version : le chargement des logos (autre fil). Deux captures du guide (`apercu.png`, `carte-anatomie.png`) sont refaites ; les
  autres le seront à la passe finale de la documentation. Revenir en arrière : `git revert` de la fusion de cette version.

## 1.25.0 — Créer sa fiche : « Publier ma fiche », et une recherche dans chaque liste à choix

Demande d'Antoine du 13 octobre 2026 (08 h 07, ses points 7 et 8).

- **Publier en créant.** La fenêtre « Créer ma fiche » a une case **« Apparaître dans l'annuaire », cochée d'avance** : son choix est écrit dans
  `BDD.Accepte_apparaitre`, dans la même ligne ajoutée que le reste (toujours une seule action Grist). Cochée, la relecture s'intitule « Relire avant
  de publier » et son bouton est « Publier ma fiche » ; décochée, rien ne change pour la personne (« Créer ma fiche »), et la ligne est écrite avec
  `Accepte_apparaitre` à faux : elle a répondu non, ce qui n'est plus « pas répondu ». Elle l'allume ensuite avec l'interrupteur du bandeau.
- **Publier n'est pas afficher.** Le widget n'écrit jamais le `perimetre` (réservé aux administrateurs) : une fiche créée, même publiée, n'apparaît
  qu'une fois son périmètre rempli dans Grist. La relecture, le message de confirmation et le bandeau « Ma présence » le disent (« Votre fiche est
  publiée, mais elle reste masquée de l'annuaire : votre fiche n'a pas de périmètre. Contactez un administrateur. ») au lieu de promettre qu'elle
  apparaît ; le message est lu sur la fiche rechargée (`describeCreated`, `presence.js`). Si Grist n'a pas gardé le choix (règle d'accès), il le dit aussi.
- **Les établissements, par leur acronyme.** Dans les fenêtres de création et de modification, la liste des établissements montrait un mélange de
  noms complets et d'acronymes ; elle ne montre plus que l'`acronyme`, et le nom complet d'un établissement qui n'en a pas. Le nom complet reste
  dans les phrases (« Votre établissement … ») et au survol des logos.
- **Une recherche dans chaque liste à choix.** Même principe que les menus de filtre (casse et accents ignorés) : établissement et rôle (la liste
  déroulante ne garde que les valeurs qui répondent, avec l'option vide et la valeur choisie, et dit « N résultats » ou « Aucun résultat » aux
  lecteurs d'écran), les pastilles de la fenêtre de profil (jusqu'ici une recherche seulement au-delà de douze valeurs : désormais toujours) et les
  personnes à nommer dans la fiche d'un établissement. Pas de recherche sur les deux ou trois boutons « radio » du choix d'établissement : on les lit d'un coup.
- **Écarts avec la maquette v5** (comme demandé) : la case « Apparaître dans l'annuaire » et les champs de recherche n'y figurent pas ; les lignes
  « Établissement » et « Rôle dans le PUI » du formulaire prennent toute la largeur (la recherche à gauche, la liste à droite) au lieu d'une demi-largeur.
- Des tests de non-régression (`tests/profile-save.test.mjs`, `tests/presence.test.mjs`, `tests/e2e-profile.test.mjs`, `tests/e2e-etablissement.test.mjs`)
  couvrent la case cochée et décochée, les messages, et la recherche de chaque sorte de liste ; ceux qui lisaient des noms complets lisent des acronymes.
- Rien à changer dans le document Grist (la règle d'accès de 1.18.0 qui laisse ajouter sa ligne suffit ; `Accepte_apparaitre` doit rester une colonne de
  données). **Non essayé dans le vrai Grist d'Antoine.** Revenir en arrière : `git revert` de la fusion de cette version.

## 1.24.0 — Filtre « Rôle PUI », et le rôle de la personne sous le logo de sa carte

Demande d'Antoine du 13 octobre 2026, après sa démo (point 1 de sa liste).

- **Un huitième filtre, « Rôle PUI »**, le dernier de la barre, d'après la table `Role_Dans_le_PUI` (colonne `Role`) : son menu liste les
  rôles avec le nombre de cartes de chacun, et se combine (**et**) avec les autres filtres, comme eux (`FILTER_KEYS` dans `constants.js`).
- **Le rôle s'affiche sous le logo de l'établissement** (sous sa pastille quand il n'a pas de logo), au lieu d'une section « Rôle PUI » dans
  le bas de la carte (`fillRole` dans `render.js`). C'est une pastille violette qui filtre au clic, comme les autres étiquettes ; un rôle long
  (« Référent innovation et valorisation ») passe à la ligne dans la pastille, sans être coupé ni sortir de la carte, de 320 px au grand
  écran. Sur la carte « Après » de la relecture d'une fiche, un rôle ajouté est marqué et un rôle retiré reste barré, au même endroit.
- **Les menus de filtre ne montrent plus deux fois un libellé qui ne diffère que par la casse ou les accents** (« Tâche 1.1 : Relecture » et
  « tâche 1.1 : relecture ») : le menu garde la première écriture et sa case couvre les deux, comme le faisaient déjà les cartes et les
  compteurs. Un test (`tests/load-directory.test.mjs`) fixe aussi que le rangement par « [ PUI ] Action n » suit les libellés corrigés.
- **À faire dans Grist pour voir les rôles.** Dans le document d'Antoine, `BDD.Role_dans_le_PUI` est une colonne vide (la vraie référence est
  dans l'ancienne table `Annuaire`) : le widget ne lit que `BDD`, donc aucun rôle ne s'affiche tant qu'elle n'est pas remplie. Il suffit
  d'en faire une colonne de type Référence vers `Role_Dans_le_PUI` (colonne affichée `Role`) et de la remplir, par exemple avec la formule
  `Annuaire.lookupOne(Email=$email).Role_dans_le_PUI` ; pour que « Modifier mon profil » puisse la changer, la convertir ensuite en colonne de
  données (une colonne à formule est refusée à l'écriture, comme `BDD.Taches`).
- Tests : un test navigateur du filtre (le menu, le clic sur le rôle d'une carte, le filtrage, « Réinitialiser »), un test du filtre sur les
  données (`tests/filters.test.mjs`) et les tests existants mis à jour pour huit boutons et pour le rôle, première pastille d'une carte. La mise
  en page de 320 px à 1 920 px (`tests/responsive.test.mjs`) a attrapé une première pastille coupée par « … » : elle passe maintenant à la ligne.
  Deux captures du guide (`apercu.png`, `carte-anatomie.png`) sont refaites ; les autres, qui montrent encore sept filtres, le seront à la
  passe finale de la documentation.
- **Non essayé dans le vrai Grist d'Antoine.** Revenir en arrière : `git revert` de la fusion de cette version.

## 1.22.0 — Filtres, cartes et fenêtre de modification : la colonne « corrigé », à chaque fois

Demande d'Antoine du 13 octobre 2026, après sa démo (points 2 et 3) : « pour les informations à prendre dans les filtres, à chaque fois la
colonne "corrigé" pour tâches, actions, GT, etc. », et la même chose pour la fenêtre de modification du profil. Jusqu'ici le widget affichait
le libellé corrigé quand il était rempli et, sinon, le libellé brut de l'import (un choix fait par défaut le 12 octobre, que personne n'avait
confirmé) : un libellé brut jamais corrigé se mêlait aux libellés corrigés.

- Les six tables à libellé corrigé (`Actions`, `Taches`, `Communautes`, `GT`, `Competences`, `INSTANCES` ; drapeau `corrected` de `CATEGORIES`)
  ne se lisent plus que par leur colonne corrigée dès que la table en remplit au moins une. **Une ligne dont le libellé corrigé est vide est
  ignorée** : ni valeur de filtre, ni tag de carte, ni case de la fenêtre de modification. La console dit combien (`[REFS] taches (Taches) : 2
  ligne(s) sans Taches_corrige, ignorée(s)`). Le rangement des tâches par action, qui lit les numéros dans ces libellés, suit.
- Une table dont aucune ligne n'a de libellé corrigé garde ses libellés bruts, pour que son filtre ne soit pas vide ; une colonne corrigée
  absente aussi, comme avant (la console prévient).
- Plusieurs lignes brutes qui ont le même libellé corrigé ne forment qu'une seule entrée de filtre, qui trouve les personnes de toutes ces
  lignes (c'était déjà le cas, un test le fixe ; la fenêtre de modification fait de même depuis la 1.21.6).
- Les fiches ne sont pas touchées : une ligne ignorée reste dans la cellule de la personne, la fenêtre ne la montre pas et ne la retire pas.
- À savoir : une valeur qui disparaît des filtres après cette version est une ligne dont la colonne corrigée est vide ; la remplir dans Grist
  la fait revenir (recharger la page). Trois tests de non-régression (`tests/load-directory.test.mjs`) et un pour la fenêtre
  (`tests/profile.test.mjs`) ; le jeu de données de test remplit désormais la colonne corrigée de toute table qui en a une. Revenir en arrière :
  `git revert` de la fusion de cette version.

## 1.21.7 — La sonde supprime sa ligne en attendant la réponse de Grist, et dit pourquoi quand Grist refuse

Signalé par Antoine le 13 octobre 2026 (capture à l'appui) : `Annuaire_Sonde` gardait ses lignes, 27 en quelques heures, dont 19 à son
adresse, qui est celle d'un propriétaire du document. Le widget ajoute une ligne pour savoir qui est connecté, la relit, puis la supprime.
La suppression partait sans qu'on en attende la réponse et sans qu'un refus soit jamais dit (`.catch(() => {})`) : un refus de Grist, ou une
réponse qui n'arrive pas, restaient invisibles. La cause exacte du refus ne peut pas s'établir sans le vrai Grist (aucun n'est à portée) :
cette version la rend visible, retente, et nettoie ce qui reste.

- Le widget **attend la réponse de Grist** à la suppression (au plus 8 secondes : sans réponse, la personne est identifiée quand même),
  **la retente une fois** et, si Grist la refuse, écrit dans la console du navigateur (F12), sans adresse :
  `[IDENTITE] la ligne N de Annuaire_Sonde n'a pas pu être supprimée : <raison donnée par Grist>`. Une règle d'accès qui n'autorise pas
  « Supprimer » se lit là (`GRIST_SETUP.md`, étape 4).
- Au chargement suivant, il supprime aussi, en une seule action, les **anciennes lignes à l'adresse de la personne** que d'autres chargements
  ont laissées, et seulement si la sienne est partie ; jamais les lignes des autres (`removeProbeRows` dans `identity.js`). Les lignes déjà
  présentes partent donc d'elles-mêmes, une personne après l'autre ; on peut aussi les supprimer à la main sans risque : le widget ne les relit pas.
- Une ligne ajoutée qui a disparu avant d'être relue (une autre fenêtre de la même personne l'a balayée) est dite comme telle, au lieu de
  « la formule user.Email n'a renvoyé aucune adresse ».
- Cinq tests de non-régression (`tests/identity.test.mjs`) échouent sur la 1.21.6 (la réponse n'est pas attendue, un refus est muet, rien n'est
  balayé, une réponse qui ne vient pas n'est pas bornée) et passent maintenant ; le faux Grist des tests sait supprimer plusieurs lignes à la fois
  (`BulkRemoveRecord`).
- **Non essayé dans le vrai Grist d'Antoine.** Si des lignes restent après cette version, la phrase de la console dit pourquoi. Revenir en
  arrière : `git revert` de la fusion de cette version.

## 1.21.6 — Modifier mon profil : une seule entrée par libellé

Signalé par Antoine le 13 octobre 2026 (capture à l'appui) : dans la fenêtre « Modifier mon profil », une même tâche apparaissait
plusieurs fois (« Tâche 1.1 : Pilotage/Suivi » trois fois). La cause : plusieurs lignes brutes de la table `Taches` ont le même libellé
dans la colonne `Taches_corrige`, et la fenêtre proposait une case par ligne. Les menus de filtre réunissaient déjà ces lignes par libellé ;
la fenêtre, non.

- Les listes de la fenêtre (tâches, actions, GT, communautés, compétences, instances) proposent **une seule entrée par libellé**, à la casse et
  aux accents près, et dans un même domaine ou une même action (`mergeSameLabels` dans `profile.js`).
- L'entrée est cochée si la fiche porte l'une quelconque de ces lignes. La décocher les retire toutes (sinon la tâche réapparaîtrait cochée à la
  réouverture) ; la cocher n'ajoute qu'une ligne, la plus petite. Une ligne ajoutée entre-temps par quelqu'un d'autre sous le même libellé n'est
  ni dupliquée ni retirée à tort (`rebaseChanges`, `buildRowUpdate`).
- Seules les listes changent : les références simples (rôle, établissement) gardent une ligne par option. Deux tests de non-régression
  (`tests/profile.test.mjs`) échouent sur la 1.21.5 (trois cases pour la même tâche) et passent maintenant.
- Rien ne change dans l'annuaire lui-même. À savoir : la colonne `BDD.Taches` est une colonne à formule dans le Grist d'Antoine, que Grist refuse
  d'écrire ; cocher ou décocher une tâche dans la fenêtre est donc refusé à l'enregistrement (message « colonne à formule ») tant qu'elle ne
  devient pas une colonne de données. Revenir en arrière : `git revert` de la fusion de cette version.

## 1.21.5 — Envoi d'une photo depuis l'ordinateur : l'en-tête que Grist exige

Signalé par Antoine le 13 octobre 2026, après sa démo : dans « Modifier mon profil », envoyer une photo depuis l'ordinateur
échouait avec « L'envoi du fichier à Grist a échoué : le navigateur n'a pas pu joindre le serveur, ou l'a refusé ». Antoine
soupçonnait un problème de CORS entre la page du widget (GitHub Pages) et Grist : le navigateur le dit bien ainsi, mais la cause
est une règle de Grist. Dans son code actuel (`grist-core`, `Authorizer.ts`, `addRequestUser`), une requête qui écrit dans le
document et que seul un jeton d'accès authentifie doit porter l'en-tête `X-Requested-With: XMLHttpRequest`, sinon Grist répond 401 ;
cette réponse part avant ses en-têtes CORS, donc le navigateur la cache au widget, dont `fetch` échoue comme sur une panne de réseau.
Le widget n'envoyait pas cet en-tête : les photos (1.19.0) et les logos d'établissement (1.17.0) étaient touchés.

- `upload.js` envoie maintenant `X-Requested-With: XMLHttpRequest`, comme l'exemple d'envoi d'une pièce jointe depuis un widget publié
  sur le forum de la communauté Grist. Le navigateur fait alors précéder l'envoi d'une requête de vérification (OPTIONS), que Grist
  accepte de toute origine tant qu'aucun cookie ne l'accompagne (`trustOriginHandler`) ; le widget n'envoie toujours ni cookie ni
  adresse de page.
- Aucune clé, ni d'API ni de formulaire, dans le code : le jeton reste celui que Grist donne au widget pour cet envoi et qui est jeté
  ensuite. Rien à changer dans le document Grist, aucune table.
- Un test de non-régression dans un vrai navigateur (`tests/e2e-upload-cors.test.mjs`) envoie le fichier depuis la page du widget à un
  vrai serveur HTTP d'une autre origine, qui reprend l'ordre des intergiciels de Grist (Chromium applique CORS) : sur la 1.21.4 il
  échoue avec la phrase d'Antoine, il passe maintenant. Un second test montre que la requête sans l'en-tête est refusée comme chez
  Antoine, et `tests/upload.test.mjs` vérifie l'en-tête.
- **Non essayé dans le vrai Grist d'Antoine** (hors de portée de l'environnement de développement), ni avec un compte qui n'est pas
  propriétaire du document. Si l'envoi échoue encore, la console du navigateur (F12) en donne la raison. Revenir en arrière : `git revert`.

## 1.21.4 — Logos des cartes : même taille visuelle, quelles que soient leurs marges

Demande d'Antoine du 13 octobre 2026 (capture à l'appui) : malgré la hauteur commune de 1.21.0, les logos paraissaient de
tailles très différentes (Inserm et l'ENSAP énormes, Bordeaux Sciences Agro et Bordeaux Montaigne minuscules). La cause
est dans les fichiers : certains logos sont coupés au ras, d'autres posés au milieu d'un grand carré transparent. Repères
d'Antoine : environ 1,5 fois Bordeaux Sciences Agro et 0,85 fois Bordeaux INP, tels qu'ils s'affichaient. Le widget lit
maintenant chaque logo de carte (une fois par fichier) : il en retire les marges transparentes ou blanches (`inkBounds`
dans `branding.js`, une copie recadrée de 320 px au plus), puis lui donne une surface de 3 200 px² répartie selon ses
proportions, bornée à 104 x 42 px (`CARD_LOGO` dans `constants.js`, la même règle que le bandeau du bas) ; un logo large est donc plus
large et moins haut qu'un logo carré, et tous ont le même poids. Sur une carte de 330 à 380 px de large la taille est
réduite à 85 %, en dessous à 70 %, pour que le nom garde sa place. Un fond coloré fait partie du logo et n'est pas retiré.
Le widget demande les logos des cartes en CORS (`crossorigin`) pour lire leurs pixels : **non essayé dans un vrai Grist**.
Si Grist refuse, le logo se charge comme avant, sans recadrage, dans une case de 104 x 42 px (`object-fit: contain`).
Seuls les logos des cartes changent. Revenir en arrière : `git revert` de la fusion de cette version.

## 1.21.3 — Recherche : le texte tapé reste lisible sur Firefox mobile

Signalé par Antoine le 13 octobre 2026 (06 h 32) : sur Firefox mobile, « quand on tape dans la barre de recherche, le filtre marche mais on
ne voit pas les caractères tapés ». Même famille que les cases noires de la 1.21.2 : le widget ne fixait pas la couleur du texte des champs, que
le navigateur choisissait, et Firefox sur téléphone en thème sombre y mettait du blanc, sur le fond clair du champ. Le thème clair imposé par la
1.21.2 n'y suffisait pas à coup sûr (non essayé sur Firefox) ; la couleur est maintenant écrite par le widget.

- Les boutons et les champs prennent la couleur du texte de la page (`color: inherit`, sans effet sur ceux qui fixent la leur) : le texte tapé dans la
  recherche, dans la recherche d'un menu de filtre et dans les champs des fenêtres est celui du widget, 15:1 sur le fond du champ.
- Le texte d'invite (« Rechercher par nom ou prénom… ») est gris foncé et plein (5,9:1) au lieu de la couleur que choisissait chaque navigateur.
- Un test de non-régression (`tests/accessibility.test.mjs`) rejoue le cas dans Chromium en lui imposant un schéma sombre sur la page : il échoue sur la
  1.21.2 (texte blanc sur fond clair) et passe maintenant. Non essayé sur un vrai Firefox mobile : à confirmer à l'œil. Revenir en arrière : `git revert`.

## 1.21.2 — Cases à cocher des filtres : plus de carré noir sur Firefox Android

Signalé par Antoine le 13 octobre 2026 : sur Firefox pour Android, les cases à cocher vides des menus de filtre
s'affichaient comme un carré noir. Les cases étaient celles du navigateur, qui reprenait les couleurs du thème du
téléphone. Elles sont désormais dessinées par la feuille de style (`style.css`) : fond blanc, bordure à 3:1 au moins sur
blanc, coche blanche sur le violet (le vert foncé dans la fiche d'un établissement), et le widget impose son thème clair
(`color-scheme: light`) ; en contraste forcé, le navigateur reprend la main. Non essayé sur un vrai Firefox Android : les
tests vérifient les couleurs rendues dans Chromium, thème sombre émulé compris. Revenir en arrière : `git revert`.

## 1.21.1 — Logos des cartes deux fois plus grands

Demande d'Antoine du 13 octobre 2026 (« faire un ×2 sur la taille »), la veille d'une démo : sur une carte assez large, le
logo de l'établissement fait 64 px de haut au lieu de 32, avec une largeur maximale doublée (240 px, la moitié de la carte).
Pour que le nom garde sa place, la hauteur suit la largeur de la carte (requêtes de conteneur dans `style.css`) : 64 px dès
380 px de large, 48 px dès 330 px, 32 px en dessous ; sur une carte étroite le logo garde donc sa taille d'avant. Quand un logo
agrandit la carte, l'avatar se centre sur le nom et la fonction. Seuls les logos des cartes changent (le bandeau du bas, non),
et le test de leur hauteur suit les trois paliers. Revenir en arrière : `git revert` de la fusion de cette version.

## 1.21.0 — Financeurs en éléments fixes, logos des cartes à la même hauteur, règles de la sonde

Demandes d'Antoine du 13 octobre 2026 (05 h 20 à 05 h 27), captures à l'appui.

- **Les financeurs sont des éléments fixes (écart à la maquette corrigé).** Le bandeau des financeurs
  manquait : il dépendait d'une table facultative `Financeurs` absente du document d'Antoine, et cette absence ne
  se voyait nulle part, alors que c'était un écart à la maquette v5 qui aurait dû être signalé. Décision
  d'Antoine : « des éléments fixes qui ne bougent pas, pas de table ». Le visuel des financeurs (République
  française, ANR, Bpifrance, France 2030) avec sa phrase de financement, en tête de page, et le rond France 2030 du
  bandeau du bas sont désormais deux images du dépôt (`assets/financeurs.png`, `assets/france-2030.png`), reprises
  telles quelles de la maquette v5 et affichées dans tous les documents, sans jeton ni lecture de Grist. Le widget
  ne lit plus de table `Financeurs` (neuf lectures par chargement au lieu de dix ; une table restée dans le
  document est ignorée) : `BRANDING` ne garde que les deux colonnes d'`Etablissements`, et `FUNDER_LOGO` comme le repli
  « nom en texte » des financeurs disparaissent. Ces deux images sont les seules exceptions à la règle « aucun logo dans le dépôt » ; les logos des
  établissements restent des pièces jointes lues dans Grist.
- **Logos des cartes à la même hauteur.** Un logo d'établissement fait 32 px de haut (la hauteur de la maquette),
  quelle que soit sa forme, avec la largeur de ses proportions, bornée à 120 px et à 38 % de la largeur de la carte
  pour qu'une bannière très large ne déborde pas sur le nom de la personne. C'est du CSS seul : la taille des logos
  des cartes n'est plus calculée en JavaScript (`CARD_LOGO` disparaît ; `logoSize()` ne sert plus qu'au bandeau du
  bas, inchangé). La fenêtre de la fiche d'un établissement garde son cadre de 92 px.
- **Sonde : les règles exactes (`GRIST_SETUP.md`, étape 4).** Deux règles sur `Annuaire_Sonde` empêchent de s'y
  faire passer pour quelqu'un d'autre : chacun peut ajouter une ligne, lire et supprimer **la sienne**
  (`rec.Email == user.Email`), personne ne peut rien modifier. Un test montre que le widget fonctionne avec ces
  droits (ajout, relecture de sa seule ligne, suppression). L'étape 2 précise qu'il n'y a **rien à saisir** dans la
  sonde et que `Admin` et `Responsable_de` ne doublent pas `ACL` : ce sont des formules de déclenchement qui la
  lisent à la création de la ligne ; `ACL` reste le seul endroit où l'on nomme administrateurs et responsables.
- **« Voir en tant que ».** Quand Grist ouvre le widget en lecture seule (`readonly=true`), le widget n'écrit pas la
  ligne de la sonde : personne n'est identifié, donc ni bandeau en haut à droite ni bouton « Modifier ma fiche ».
  Ce cas était silencieux ; la console dit désormais `[IDENTITE] Grist a ouvert le widget en lecture seule…`. Si
  Grist ouvre au contraire le widget en écriture et refuse la ligne, la console dit
  `[IDENTITE] lecture impossible : …` (déjà le cas). **Non vérifié dans un vrai Grist** : lequel des deux se produit
  en « Voir en tant que » ne se lit que dans la console.
- **Tests.** 896 tests (321 dans un vrai navigateur, optionnels sans Playwright), 8 de moins qu'à la 1.20.1 :
  les tests de la table `Financeurs` (ordre, rond, repli, nom en HTML, rechargement) laissent la place à ceux des deux
  images fixes (présentes dans tous les documents, hauteur et légende à chaque largeur, table `Financeurs` ignorée,
  bandeau des fondateurs sans financeurs) ; nouveaux aussi : la hauteur identique des logos des cartes (navigateur),
  le widget qui fonctionne avec les règles strictes de la sonde et le journal du mode lecture seule.
- **Pour la passe de documentation** (pas relues ici, elles parlent encore de la table `Financeurs`, de
  `FUNDER_LOGO` ou de `CARD_LOGO`) : `README.md`, `specs.md`, `docs/utilisateurs.md`, `docs/maintenance.md`,
  `docs/securite.md` (nombre de lectures, « Minimisation »), `docs/developpeurs.md` (`constants.js`, `branding.js`,
  `branding-ui.js`, `grist-data.js`, section Habillage). `GRIST_SETUP.md`, `grist_structure.txt` et `TESTING.md`
  (sections 11 et 14) sont à jour.
- **Revenir en arrière** : `git revert` de la fusion de cette version (la table `Financeurs` ne serait relue que si
  elle existe encore dans le document).

## 1.20.1 — Menu « Tâches » : les actions préfixées « [ PUI ] » rangent de nouveau les tâches

Signalé par Antoine le 13 octobre 2026 (captures à l'appui) : depuis qu'il a ajouté « [ PUI ] » devant le libellé
de ses actions (« [ PUI ] Action 1: Instances de pilotage »), le menu « Tâches » était à plat, sans groupes par
action, alors que les tâches (« Tâche 1.1 : Pilotage/Suivi ») sont écrites comme avant.

- **La cause.** Le numéro de l'action est lu au début de son libellé (règle de la 1.16.0 : `numberedIn`, dans
  `constants.js`, et `completeGroupMap()`, dans `grist-data.js`). Le crochet ouvrant du préfixe n'est pas un
  numéro : aucune action n'était trouvée, aucune tâche n'était rattachée, et le menu retombait à plat (la console
  le disait : « aucune ligne n'est rattachée à une action »).
- **Le correctif.** `numberIn()` (`grist-data.js`) ignore, avant de chercher le numéro, un ou plusieurs préfixes
  entre crochets **au tout début** du libellé (« [ PUI ] », « [X][Y] »). Le libellé n'est pas modifié : le groupe
  du menu « Tâches » garde le libellé complet de l'action, préfixe compris, comme le menu « Actions ». Les
  libellés sans préfixe se lisent comme avant, et un crochet ailleurs que tout au début n'est pas ignoré.
- **Ce qui ne change pas.** Aucune colonne ni aucune table dans Grist, aucune écriture ; rien d'autre que la
  lecture du numéro d'une action ou d'une tâche.
- **Tests.** 904 tests (323 dans un vrai navigateur, optionnels sans Playwright), 2 de plus qu'à la 1.20.0 :
  la lecture du numéro avec et sans préfixe, et le menu « Tâches » rangé par action avec les libellés exacts des
  captures.
- **Revenir en arrière** : `git revert` de la fusion de cette version.

## 1.20.0 — Le widget crée lui-même la table `Annuaire_Sonde` quand elle manque

Demande d'Antoine du 13 octobre 2026 (04 h 29) : la table n'existait pas dans son document, donc le widget ne
savait pas qui était connecté (ni « Modifier », ni « Créer ma fiche », ni mode admin). Il la crée désormais au
chargement, puis continue normalement.

- **Ce qui change.** Si `listTables` ne contient pas `Annuaire_Sonde`, le widget l'ajoute par une seule action
  Grist (`AddTable`) avec les trois colonnes de `GRIST_SETUP.md` (étape 2) : `Email` (Texte, formule de
  déclenchement `user.Email`), `Admin` (Case à cocher : l'adresse figure dans `ACL` avec `admin` coché) et
  `Responsable_de` (Texte : les établissements dont la personne est responsable d'après `ACL`). Ce sont des
  colonnes de **données** dont la formule se calcule à la création d'une ligne et à rien d'autre (ni `recalcWhen`
  ni `recalcDeps`). Il ajoute ensuite sa ligne de sonde, la relit et la supprime, comme avant.
- **Ce qui ne change pas.** Rien n'est créé si la table existe, et ses colonnes ou formules ne sont jamais
  modifiées. Un compte Lecteur (`readonly=true`) n'essaie rien. C'est la **seule table** que le widget crée
  (règle d'Antoine : aucune autre).
- **Si Grist refuse** (compte sans droit sur la structure du document, règle d'accès) : personne n'est identifié,
  comme avant, et la console dit `table « Annuaire_Sonde » introuvable, et Grist n'a pas permis de la créer : …`.
  Il suffit alors qu'un propriétaire ouvre le widget, ou de créer la table à la main (étape 2).
- **Deux personnes au même instant.** Si l'autre a créé la table entre-temps, Grist numérote la nôtre
  (`Annuaire_Sonde2`) : le widget la retire (`RemoveTable`) et utilise la première.
- **Non essayé dans un vrai Grist**, à voir sur une copie du document : ouvrir le widget avec un compte
  propriétaire doit faire apparaître `Annuaire_Sonde` dans les données brutes, vide, et le bandeau « Ma présence ».
  La table créée ne s'efface pas toute seule en cas de retour en arrière (`git revert` de la fusion) : elle est
  vide, supprimez-la si vous n'en voulez plus.
- **Pour la passe de documentation** : `docs/securite.md` (« Ce que le widget lit, écrit et envoie » : le nombre
  d'emplois d'`applyUserActions`, « ne crée … jamais de table »), `docs/developpeurs.md` (lignes sur la structure
  du document et sur le widget qui « ne crée aucune table »), `docs/utilisateurs.md` (« aucune table dans le
  document Grist »), `grist_structure.txt`, `README.md`, `TESTING.md`.
- **Tests.** 902 tests (323 dans un vrai navigateur, optionnels sans Playwright), 3 de plus qu'à la 1.19.0 :
  la création avec les colonnes et formules documentées, le refus de Grist, la table numérotée retirée, et
  deux scénarios dans Chromium (création de bout en bout, refus).

## 1.19.0 — Photo de profil : ajoutée, changée ou retirée depuis la fiche, relue avant d'être enregistrée

Demande d'Antoine du 12 octobre 2026 : la colonne `Avatar` de `BDD` (type « Pièces jointes ») porte la photo
de la personne ; elle remplace les initiales sur la carte, s'agrandit au clic, et la personne l'ajoute depuis la
modification de son profil. La maquette v5 (validée le 12 octobre 2026) montre le parcours ; le widget a été
comparé à elle côte à côte, aux mêmes tailles d'écran (1 280 et 390 px), écart par écart (voir « Écarts avec la
maquette »). **Sans colonne `Avatar`, rien ne change** : les cartes gardent leurs initiales et le formulaire
n'a pas la carte « Photo de profil ». Aucune table n'est créée.

### Ce que fait la photo

- **Sur les cartes.** La photo remplace les initiales. Un clic (ou Entrée, ou Espace) l'agrandit dans une
  fenêtre qui porte le nom de la personne et « fonction · établissement » ; un clic sur la photo ou à côté,
  la croix ou Échap la referme. Sans photo, avec une cellule vide, un fichier supprimé ou illisible, ou sans
  jeton de lecture, la carte garde ses initiales : ni cadre cassé, ni bouton, ni erreur dans la console.
- **Ailleurs.** Dans le bandeau « Ma présence », dans le bloc d'identité des fenêtres de modification et dans
  la liste des responsables de la fiche d'un établissement (pour les personnes dont la fiche est visible dans
  l'annuaire). L'écart noté à la 1.17.0 (« les responsables ont leurs initiales, pas une photo ») est fermé.
- **Dans le formulaire.** Une carte « Photo de profil » sous le bloc d'identité : la photo actuelle, **Ajouter
  une photo** (**Changer la photo** quand la personne en a une), **Retirer la photo** (seulement s'il y en a
  une), l'aide (« JPG, PNG ou WebP, 2 Mo au maximum, recadrée en carré ») et, pendant que l'image se
  prépare, « Préparation de l’image… » : les deux boutons et « Relire » attendent, sans que le focus du
  clavier se perde. Choisir une photo puis la retirer, quand on n'en avait pas, ne change rien. Une
  administratrice en mode admin change ou retire la photo de n'importe qui, comme le reste de la fiche.
  Le formulaire de « Créer ma fiche » (1.18.0) n'a pas cette carte : la photo s'ajoute ensuite, depuis
  « Modifier mon profil » (`afterCreation` dans `PROFILE_FIELDS`).
- **À la relecture.** Sur la carte « Après », la photo a un anneau vert et la pastille « photo ajoutée » (ou
  « photo modifiée ») ; un retrait a un anneau rouge et la pastille « photo retirée ». La ligne « Photo de
  profil » du détail montre la photo actuelle, une flèche, puis la nouvelle : deux miniatures qu'un clic
  agrandit.

### L'envoi de la photo

- **Rien n'est envoyé avant « Valider ».** L'image choisie s'affiche aussitôt en aperçu, sans quitter le
  navigateur ; l'adresse locale de l'aperçu est libérée dès qu'il n'est plus utile, et à la fermeture.
- **Le fichier n'est jamais envoyé tel quel.** Le navigateur le décode, en découpe un **carré au centre**, le
  ramène à 256 pixels de côté au plus (une petite photo n'est pas agrandie) et l'encode en **JPEG** (qualité
  0,85) : plus de métadonnées (la position GPS d'une photo de téléphone ne part pas), plus de script, une taille
  bornée. Une photo de téléphone est remise à l'endroit ; un PNG ou un WebP transparent est posé sur du blanc.
  Formats acceptés : JPG, PNG, WebP (pas de SVG : il peut porter du code) ; 2 Mo au plus avant le redessin ; une
  image de plus de 40 millions de pixels est refusée avant d'être décodée.
- **Le même envoi que le logo de la 1.17.0** (`upload.js`) : un jeton d'écriture demandé pour chaque envoi et
  jamais gardé, une seule requête en `https`, sans cookie ni adresse de la page, qui s'arrête au bout de 30
  secondes. Seul le conseil change : pour une photo, « Contactez un administrateur si le problème persiste. »
  (pour un logo, déposer le fichier dans Grist).
- **L'ordre.** « Valider » vérifie d'abord les droits, que la fiche est comme à la relecture et que l'adresse
  n'est pas prise ; puis envoie la photo ; relit la fiche (l'envoi prend du temps) ; et écrit la fiche, photo
  comprise (`['L', identifiant]` ; `['L']` pour la retirer), en **une seule action**. Retirer la photo
  n'envoie rien.
- **Si l'envoi échoue,** rien n'est écrit : la relecture reste ouverte avec le brouillon et dit quoi faire. Si
  la fiche a changé pendant l'envoi, ou si Grist refuse ensuite l'écriture, rien n'est écrit non plus et la
  phrase dit que le fichier de la nouvelle photo reste dans les pièces jointes du document sans servir : le
  widget ne sait pas supprimer une pièce jointe. Retirer ou remplacer une photo laisse de même l'ancien fichier
  (une photo est une donnée personnelle, visible de tous ceux qui voient la fiche et téléchargeable par toute
  personne qui a accès au document : `docs/securite.md` et `docs/maintenance.md` disent quoi faire quand une
  personne demande l'effacement de la sienne).

### Ce qui n'a pas pu être essayé

Les tests simulent la réponse de Grist ; trois points ne se constatent que dans un vrai document : que Grist
**accepte l'envoi** de la photo avec ce jeton (c'est le même mécanisme que le logo de la 1.17.0, qui n'a pas non
plus été essayé), que le navigateur **laisse le widget lire la réponse** de l'envoi, et que les **règles d'accès**
laissent toute personne qui modifie sa fiche écrire sa colonne `Avatar` et ajouter une pièce jointe. Seul
Chromium a servi aux essais : le redessin de l'image (orientation, fond blanc, JPEG) repose sur ce que les
navigateurs font tous depuis 2020, sans avoir été vérifié dans Firefox ni Safari. Si l'un manque, rien n'est
cassé : la fenêtre le dit et la photo se pose dans la cellule `Avatar` de Grist. Le protocole d'essai est la
section 18 de `TESTING.md`.

### Écarts avec la maquette

Antoine a demandé que l'implémentation finale soit comme la maquette. Les cartes avec photo, le formulaire
(photo actuelle, photo choisie, récapitulatif), la relecture d'un ajout et d'un retrait, la fiche d'une autre
personne en mode admin et la fenêtre d'agrandissement ont été comparés à elle à 1 280 et 390 px : dispositions,
textes et états sont conformes. Restent les écarts suivants, et leur raison :

- **« Maquette, essayer avec : »** (six portraits à choisir sans fichier) : la maquette s'en sert pour essayer ;
  le vrai widget choisit un fichier, ces portraits ne sont pas reproduits. Les mêmes visages inventés servent aux
  captures de la documentation (`?photos` dans la démonstration).
- **Les refus sont plus précis.** La maquette a deux phrases (« Format ou taille refusés : JPG, PNG ou WebP, 2 Mo
  au maximum. » et « Image illisible, essayez un autre fichier. ») ; le widget dit lequel des quatre cas
  (format, poids avec celui du fichier choisi, fichier vide, image illisible).
- **« Préparation de l’image… ».** La maquette ne décode rien et n'a pas besoin d'attendre ; le widget le dit
  pendant que le navigateur redessine l'image, et fait attendre les deux boutons de la carte et « Relire ».
- **Un PNG ou un WebP transparent** est posé sur du blanc avant d'être encodé en JPEG ; la maquette le dessine sur
  un fond transparent que le JPEG rend noir.
- **Sur téléphone, la fenêtre d'agrandissement reste une boîte centrée** qui épouse la photo et sa légende, avec
  16 px de marge ; à 390 px, la maquette la colle au bord gauche et l'étire sur toute la hauteur, avec un grand blanc
  sous la légende. La comparaison a aussi montré ce même blanc dans la première version du widget (une fenêtre
  modale dont la hauteur est « auto » s'étire jusqu'à sa hauteur maximale ; la règle dit maintenant
  « fit-content ») : corrigé, et un test mesure que la fenêtre n'a pas de blanc dessous de 280 à 390 px.
- **Les polices** : inchangé depuis la 1.15.0 (le widget ne charge aucune police).

### Réglages dans Grist

À faire une fois, à la main, et facultatif (`GRIST_SETUP.md`, étape 6) : ajouter à `BDD` une colonne nommée
exactement `Avatar`, de type **Pièces jointes** ; l'ajouter aux colonnes que la personne dont `email` est la sienne
peut modifier (étape 4) ; laisser toute personne qui modifie sa fiche ajouter une pièce jointe au document
(jusqu'ici, seuls les responsables et les administrateurs le faisaient, pour un logo). Sans la colonne, le
widget n'offre pas la photo.

### Pour les développeurs

Un module nouveau, sans dépendance : `avatar-ui.js` (`photoSource()`, `fillAvatar()`, `createAvatar()`,
`createThumb()`, `createPhotoViewer()` : le DOM de la photo, rien d'autre). `image-prep.js` : `squareCrop()` et
`prepareImage()` suivent les règles passées (`IMAGE_RULES.avatar` : carré, JPEG, 256 px). `constants.js` :
`IMAGE_RULES.avatar` et le champ `Avatar` de `PROFILE_FIELDS` (`kind: 'image'`). `attachments.js` : `avatarIdOf()`.
`profile.js` : le brouillon d'une photo (l'identifiant actuel, 0 pour la retirer, ou l'image préparée) passe par
`diffProfile()`, `rebaseChanges()` et `describeChanges()`. `profile-save.js` : `saveProfile()` reçoit `upload` et
fait l'envoi entre deux relectures (`leftover` : le fichier envoyé pour rien), `unsavedLabels()` vérifie la
photo, `PHOTO_UPLOAD_HINT`. `preview.js` : `withAvatarChange()` et `marks.avatar`. `upload.js` : le conseil
(`hint`) vient de l'appelant. `render.js` : l'avatar de la carte (`photoOf()`, `markAvatar()`). `main.js` : un
seul écouteur pour tous les `.avatar-zoom` de la grille, `renderAvatar()`, la fenêtre `#photoDialog`
(`index.html`). Aucune table créée, aucun nouveau préfixe de console.

### Documentation et captures

Le guide utilisateur (« Ma photo de profil », la question sur la photo, la liste des messages), `GRIST_SETUP.md`
(étape 6), `specs.md`, `grist_structure.txt`, le guide développeur (« La photo de profil »), la sécurité (l'envoi
d'un fichier, les données personnelles), la maintenance (les pièces jointes qui s'accumulent), `TESTING.md`
(section 18) et le README suivent. Quatre captures s'ajoutent (`photo-profil-cartes.png`,
`photo-profil-agrandie.png`, `photo-profil-formulaire.png`, `photo-profil-relecture.png`) ; les deux du
formulaire (`modifier-fiche-formulaire.png`, `modifier-fiche-admin.png`) sont refaites avec la carte « Photo de
profil ». La démonstration a une option `?photos` (six visages inventés, partagés avec les tests).

### Tests

**899 tests** (dont 322 dans un vrai navigateur, optionnels sans Playwright) contre 808 (dont 285) à
la sortie de la 1.18.0.

- *Le brouillon* (`tests/profile.test.mjs`, 17 de plus) : la photo en tête du formulaire avec l'identifiant de la
  pièce jointe actuelle (0 sans photo, quelle que soit la forme d'une cellule vide), seulement quand `BDD` a la
  colonne ; une photo laissée telle quelle n'est pas un changement ; une nouvelle photo remplace, 0 retire (rien à
  retirer : rien) ; le brouillon ne peut jamais viser une autre pièce jointe du document ; la relecture suit une
  photo changée dans Grist, un retrait déjà fait par un autre, un remplacement après un retrait ; une fiche qu'on
  crée n'a pas la photo, même quand `BDD` a la colonne.
- *L'écriture* (`tests/profile-save.test.mjs`, 19 de plus) : l'envoi seulement après les vérifications et pour un
  remplacement, la fiche relue après l'envoi, le fichier laissé quand la fiche a changé ou que l'écriture est
  refusée, une seule action atomique (`['L', identifiant]` ou `['L']`), un envoi refusé qui n'écrit rien, une
  colonne qui n'est pas de pièces jointes, l'ajout et le retrait par une administratrice, la vérification de la
  photo après l'écriture.
- *L'image et l'envoi* (`tests/image-prep.test.mjs` 4, `tests/upload.test.mjs` 2, `tests/attachments.test.mjs` 1,
  `tests/constants.test.mjs` 2) : les règles de la photo, le carré au centre, la petite photo qui n'est pas
  agrandie, le SVG refusé, le conseil de l'appelant dans les phrases d'échec (celui du logo inchangé), la première
  pièce jointe d'une cellule.
- *La relecture et la source d'une photo* (`tests/preview.test.mjs` 4, `tests/avatar-ui.test.mjs` 3, nouveau) : la
  carte « Après » montre la nouvelle photo ou les initiales ; une photo ne vient que d'une pièce jointe de Grist ou
  d'une adresse `blob:` fabriquée par le navigateur.
- *Dans un navigateur* (`tests/e2e-avatar.test.mjs`, nouveau : 37 tests) : la photo sur les cartes et ses
  replis, l'agrandissement (souris, clavier, légende, échec de chargement), le bandeau (qui n'est pas repeint quand
  Grist renvoie les mêmes données), le formulaire, une photo choisie (carré, JPEG de 256 px, avant / après, une
  seule action), l'orientation et les métadonnées, JPG et WebP, le PNG transparent sur blanc, les refus avant
  envoi, la préparation ralentie (un second choix, le retrait et « Relire » ne font rien ; fermer la fenêtre
  abandonne la photo sans erreur), la relecture et ses miniatures (sans jeton, ou sans miniature, en mots), le
  retrait, l'administratrice, les échecs d'envoi (refus de Grist, en-têtes CORS absents, jeton refusé, écriture
  refusée, fiche changée) avec la phrase du fichier resté, la mise en page de 280 à 390 px (dont la fenêtre de la
  photo, sans blanc dessous), les noms accessibles, le focus dans la fenêtre modale et « Créer ma fiche » sans carte
  photo (puis la carte dans « Modifier mon profil »).
- *Documentation* (`tests/docs.test.mjs`, 2 de plus) : les phrases citées par le guide sont celles du code (refus
  de l'image, conseil de l'envoi) ; la démonstration `?photos` ajoute la colonne `Avatar` et six photos sans
  changer les cartes, et ne les sert qu'avec le jeton.

Deux tests de navigateur au clavier se sont révélés instables dans la suite complète (l'un une fois sur trois,
l'autre une fois sur huit à quarante) et ont été corrigés : le sélecteur de fichier est branché avant l'appui sur
la touche (sans cela, Playwright pouvait ne pas voir la boîte s'ouvrir), et le focus n'est donné qu'une fois les
cartes redessinées par l'arrivée de l'identité, puis vérifié avant l'appui. Depuis, **78 exécutions des 36 tests
n'ont montré aucun échec** : 16 du fichier lui-même (deux à la fois), 60 d'une copie du fichier instrumentée
pour décrire la page en cas d'échec (30 seule, 24 à trois à la fois pour charger la machine, 6 dans la suite
complète) et 2 de la suite complète, dont une avec d'autres polices (DejaVu). Le second échec n'a jamais été
reproduit isolément : un redessin des cartes qui fait perdre le focus entre l'appui et sa cible est la cause la
plus probable, pas une certitude ; ces exécutions sont la seule preuve que l'instabilité a disparu.

Contrôle négatif : 67 modifications du code de la photo de profil ont été essayées une à une (le brouillon et sa
relecture, l'envoi et l'écriture, l'image et ses limites, l'interface et la mise en page). Les tests en ont
détecté 57 d'emblée. Parmi les dix autres, une (un texte ambigu) a été refaite avec plus de contexte ; deux (une
image aux dimensions démesurées, une image trop lourde une fois redessinée) sont gardées par les tests du logo de
la 1.17.0, qui partagent ce code ; une (une photo qui viendrait d'une adresse extérieure) n'avait aucun test :
`tests/avatar-ui.test.mjs` ; et six montraient des tests absents ou trop faibles, corrigés depuis : un bandeau
repeint à chaque relecture de Grist, la photo d'une carte de relecture qui devient un bouton, la ligne du
récapitulatif sans miniature qui ne se lit plus en mots, « Relire » qui reste actif et un second choix de fichier
qui s'ouvre pendant que l'image se prépare, une photo qui arrive après la fermeture de la fenêtre. Les 67 sont
maintenant détectées.

## 1.18.0 — « Créer ma fiche » et l'e-mail affiché

Deux petites fonctions demandées par Antoine le 12 octobre 2026 (12 h 52), construites sur la fenêtre
« Modifier mon profil » : son aspect (maquette v5) ne change pas. Une seule version, une seule PR.

- **« Créer ma fiche ».** Un compte que Grist reconnaît mais dont l'adresse ne figure dans aucune ligne de
  `BDD` (le bandeau disait « Compte absent de l'annuaire », ou « Administrateur ») a un bouton « Créer ma
  fiche » ; une personne qui a une fiche ne le voit jamais, et il n'y en a pas quand `BDD` n'a pas de
  colonne `email` (la fiche ne pourrait pas être reliée à la personne). Il ouvre la fenêtre de « Modifier mon
  profil », avec trois différences : la personne **choisit son établissement** (obligatoire : sans lui la fiche
  ne pourrait jamais s'afficher, et un établissement ne se change ensuite que par un administrateur) ;
  l'adresse e-mail est **celle de son compte** et ne se saisit pas ; la relecture montre **une seule carte**,
  sans repères (il n'y a pas de carte « avant »). « Créer ma fiche » ajoute **une ligne** à `BDD` en une seule
  action Grist (`AddRecord`) : jamais une table. Elle porte l'adresse du compte (en minuscules) et ce que la
  personne a rempli, rien d'autre : **ni `Accepte_apparaitre`** (la personne apparaît quand elle active
  l'interrupteur du bandeau, qui s'affiche dès la création) **ni `perimetre`** (l'affaire de Grist : un
  administrateur le renseigne). Une fiche créée n'apparaît donc dans l'annuaire qu'une fois ces deux choses
  faites ; le bandeau et la relecture le disent, comme pour toute fiche masquée, et le nombre de contacts
  affichés ne change pas à la création. Juste avant d'écrire, le widget relit `BDD` : si une fiche porte déjà
  l'adresse (créée entre-temps, dans un autre onglet ou par un administrateur), rien n'est écrit.
- **E-mail affiché.** La colonne facultative `BDD.email_affiche` (texte, déjà ajoutée par Antoine) : quand elle
  n'est pas vide, la carte, son lien `mailto:` et la carte « Après » de la relecture montrent cette adresse **à
  la place de** `email`. La fenêtre de modification propose le champ « E-mail affiché » à tout le monde (et à
  l'administrateur qui modifie la fiche d'un autre) : facultatif, on peut le vider pour revenir à l'adresse du
  compte, plusieurs fiches peuvent porter la même (une boîte de service), seule sa forme est vérifiée. Sans la
  colonne, le champ n'est pas proposé. **L'adresse du compte reste la seule identité** : qui est connecté, les
  droits, la recherche de la fiche d'une personne et l'unicité des adresses lisent `email`, jamais
  `email_affiche`.
- **Ce que ça demande à Grist.** (1) Une règle d'accès qui laisse une personne **ajouter une ligne à `BDD` dont
  `email` est le sien** : la règle de `GRIST_SETUP.md` § 4 (« ajouter ou supprimer une ligne : les
  administrateurs ») refuse la création, et le widget le dit (« Grist a refusé la création : vos droits ne
  permettent pas d'ajouter une fiche… ») sans rien écrire. (2) Un périmètre pour toute fiche créée (un
  administrateur, ou une formule de déclenchement sur `perimetre` pour les nouvelles lignes). (3) Les droits
  d'écriture sur `email_affiche` comme sur les autres colonnes de la fiche. Non essayé dans un vrai Grist :
  à tester sur une copie du document.
- **Pour la passe de documentation** : `docs/utilisateurs.md` (« Pourquoi n'ai-je pas de bouton Modifier ? »,
  bandeau d'un compte sans fiche, fenêtre de modification), `GRIST_SETUP.md` (colonne, règles d'accès :
  « le widget ne crée ni ne supprime jamais de fiche » devient faux), `docs/securite.md` et
  `docs/maintenance.md` (écritures dans `BDD`), `TESTING.md` (essai dans un vrai Grist).
- **Ce qui ne change pas.** La relecture avant écriture, l'écriture en une seule action Grist, l'identité par
  la table-sonde, la règle de visibilité (établissement validé et accord de la personne), la colonne
  `nom_de_domaine` (jamais lue), aucune table créée.
- **Tests.** 808 tests (285 dans un vrai navigateur, optionnels sans Playwright), 8 de plus qu'à la 1.17.2. Ciblés : `email_affiche` (lecture, saisie, carte, adresse du compte intacte), la fiche vide et le
  formulaire de création, `createProfile` (une seule ligne, refus d'une fiche déjà là ou d'une écriture
  refusée) et deux scénarios dans Chromium (création de bout en bout, e-mail affiché saisi puis vidé). Le
  bandeau « Ma présence » de 320 à 840 px est mesuré avec le nouveau bouton, et sans lui quand `BDD` n'a pas
  de colonne `email` (le bloc des boutons vide ne prend toujours aucune place).
- **Revenir en arrière** : `git revert` de la fusion de cette version.

## 1.17.2 — Bandeau « Ma présence » : le texte garde 200 px, l'interrupteur passe dessous

Sixième et dernier des « gains rapides » de l'audit UI/UX (Antoine a lancé le lot le 12 octobre 2026, un gain
par version), pour le constat **U46** (bandeau « Ma présence » écrasé). **Seul le bandeau replié change** (un
cadre de moins de 860 px : téléphone, panneau étroit, tablette en portrait) : à partir de 860 px, où l'en-tête
est une grille, rien ne bouge, à 6 px près pour un compte sans fiche (voir plus bas). Le changement tient en
trois règles de `style.css` et une ligne d'`account-ui.js` ; revenir en arrière, c'est `git revert` de la
fusion de cette version. Ce bandeau replié n'est pas dessiné sur la maquette v5 (elle montre l'en-tête large) :
le gain n'ajoute aucun écart avec elle.

- **Où en était U46.** L'audit mesurait le bandeau de la 1.11.0 : de 380 à 510 px de large, le texte était
  écrasé (3 à 119 px) par l'interrupteur de 250 px. La 1.14.0 avait déjà corrigé ce défaut-là (une base de
  150 px sur `.account-identity`, quand l'en-tête a été remanié) : de 320 à 520 px, l'interrupteur passe sous le
  texte. Restaient trois défauts, que cette version corrige.
- **Le texte serré à côté de l'interrupteur.** Avec une base de 150 px, l'interrupteur se plaçait à côté du texte
  dès qu'il restait 150 px : de 530 à 570 px et de 600 à 620 px (et à 760 et 780 px pour le plus long des
  messages), le texte tenait dans une colonne de 153 à 199 px, et le message de la fiche masquée pour trois
  raisons (« Vous avez accepté d'apparaître, mais votre fiche reste masquée : … ») prenait neuf lignes, un
  bandeau de 249 px. La base passe à 200 px, le seuil que se fixait l'audit : l'interrupteur passe sous le
  texte dès que celui-ci n'aurait plus 200 px.
- **Le bloc des boutons vide.** Pour un compte qui n'a ni fiche, ni droit d'administrateur, ni établissement,
  les trois boutons sont cachés mais leur conteneur (`.account-actions`) restait un élément de la ligne, qui
  coûtait un écart de 14 px au texte (et, dans l'en-tête large, une rangée de grille de 6 px). `placeButtons()`
  (`account-ui.js`) cache maintenant le conteneur quand aucun de ses boutons n'est montré.
- **Un mot sans coupure.** Un prénom de 35 lettres sans trait d'union, ou une adresse sans coupure possible,
  dépassait de son bloc : de 42 px hors du bandeau à 320 px, et sous l'interrupteur de 530 à 620 px.
  `overflow-wrap: anywhere` sur le nom et le message.
- **Écart avec l'audit.** L'audit recommandait `flex: 1 1 15rem` (240 px). Cette valeur laisse l'avatar seul
  sur sa ligne à 320 px, où il ne reste que 207 px à côté de lui : 46 px de plus pour rien. 200 px tient le
  même critère (le texte garde 200 px au moins) sans ce défaut ; un test le garde.

  | Règle | Avant | Après |
  |---|---|---|
  | Base du texte (`.account-identity`) | `flex: 1 1 150px` | `flex: 1 1 200px` |
  | Nom et message (`.account-name`, `.account-detail`) | un mot trop long déborde | `overflow-wrap: anywhere` |
  | Bloc des boutons (`.account-actions`) | toujours dans la ligne, même vide | caché quand aucun bouton n'est montré |

- **Ce que ça donne.** Mesuré de 320 à 620 px (pas de 10 px) pour quatre comptes, avant et après :

  | Cas (cadre) | Largeur du texte | Hauteur du bandeau |
  |---|---|---|
  | Fiche masquée pour trois raisons, 530 px | 153 → 417 px (9 → 3 lignes) | 249 → 144 px |
  | Fiche masquée pour trois raisons, 620 px | 199 → 463 px (6 → 3 lignes) | 204 → 144 px |
  | Nom de 47 caractères, 530 px | 153 → 417 px (3 → 1 ligne) | 163 → 172 px |
  | Administratrice et responsable (trois boutons), de 530 à 570 px et de 600 à 620 px | 153 à 199 → 417 à 463 px | 126 ou 129 → 172 px (+43 à +46 px) |
  | Compte absent de l'annuaire, 320 px | 193 → 207 px | 137 → 120 px |
  | Compte absent de l'annuaire, à partir de 860 px | | 70 → 64 px |

  Le texte du bandeau ne descend plus sous 203 px (153 px avant). Ce que ça coûte : à ces largeurs, une
  personne qui cumule l'interrupteur et trois boutons a un bandeau de 172 px au lieu de 126 ou 129 ; elle y
  gagne un texte sur une ligne. Pour les trois premiers comptes, rien d'autre ne change : ni de 320 à 520 px, ni
  à 580 et 590 px (le texte y fait 203 et 213 px, à côté de l'interrupteur), ni à partir de 630 px.
- **Reste ouvert.** La hauteur du bandeau d'une personne qui cumule l'interrupteur et trois boutons (jusqu'à
  280 px à 320 px, les boutons les uns sous les autres) ; la largeur réelle des sections de Grist (panneau
  latéral, tablette en portrait) : elle n'est pas mesurable d'ici, `TESTING.md` (section 12) a un contrôle à
  l'œil pour un vrai Grist.
- **Pour les développeurs** : `placeButtons()` (`account-ui.js`) cache aussi `.account-actions` ; la section
  « Mise en page de l'en-tête » de `docs/developpeurs.md` décrit la règle et son test.
- **Tests** : 800 tests (283 dans un vrai navigateur, optionnels sans Playwright), 1 de plus qu'à la 1.17.1,
  dans `tests/e2e-profile.test.mjs` : de 320 à 840 px (onze largeurs, dont celles où la 1.17.1 serrait le
  texte), pour sept comptes (l'administratrice et responsable aux trois boutons, un nom de 47 caractères, un nom
  sans coupure possible, la fiche masquée pour trois raisons, un compte sans fiche à l'adresse sans coupure,
  un administrateur sans fiche et un responsable sans fiche), le texte du bandeau garde 200 px au moins, l'avatar
  reste à côté du texte, rien n'est coupé ni ne dépasse du bandeau, l'interrupteur ne recouvre rien, il n'y a
  pas de défilement horizontal, chaque compte a le bon nombre de boutons et le bloc des boutons est caché
  quand il est vide. Il échoue sur le code de la 1.17.1 (« … à 530 px : le texte du bandeau garde 200 px au
  moins (153 px) »). Neuf variantes fautives (la base de 150 px, la base de 15rem, le nom ou le message sans
  `overflow-wrap`, le bloc jamais ou toujours caché, caché sans regarder l'un des trois boutons) ont été
  essayées une à une, les fichiers étant remis en état après chacune : toutes font échouer ce test.
- **Documentation** : aucune capture à refaire (celles du bandeau sont prises à plus de 860 px, où rien ne
  change) ; `TESTING.md` (63 scénarios pour `tests/e2e-profile.test.mjs`, un contrôle à l'œil en section 12),
  `docs/developpeurs.md` (la section « Mise en page de l'en-tête »), `docs/utilisateurs.md` (la question sur le
  téléphone), `specs.md` (la ligne sur les cadres étroits) et `VERSION.md`.

## 1.17.1 — Texte de 12 px au moins, pastilles de 24 px de haut

Cinquième des six « gains rapides » de l'audit UI/UX (Antoine a lancé le lot le 12 octobre 2026, un gain
par version), pour les constats **U20** (texte trop petit) et **U08** (cibles trop petites à la souris).
**C'est le gain du lot qui change le plus l'aspect des cartes, et il s'écarte de la maquette v5 validée**,
qui dessinait un texte de 8,5 à 10,5 px : tout le texte des cartes fait maintenant 12 px au moins et les
pastilles 24 px de haut. Les cartes sont donc plus hautes (d'un tiers environ) et il en tient moins par
écran. Un seul fichier de code porte le changement, `style.css` : revenir à la maquette, c'est
`git revert` de la fusion de cette version.

- **Pourquoi.** L'audit comptait 91 % des caractères des cartes sous 12 px (dont 71 % à 8,5 px) et 202
  pastilles sur 202 sous les 24 px de haut qu'exige WCAG 2.5.8 (niveau AA) pour une cible à la souris :
  elles en faisaient 16, et selon la largeur de 72 à 100 d'entre elles échouaient même à l'exception
  d'espacement. Depuis la 1.9.1, un écran tactile ou un cadre de moins de 600 px avait déjà un texte un peu
  plus grand (10 à 12 px) et des cibles de 28 px ; cette version donne le même plancher à tout le monde,
  sans condition de largeur ni de pointeur.
- **Ce qui change.** Sous 600 px ou au doigt, la taille d'avant est celle de la parenthèse :

  | Élément | Avant | Après |
  |---|---|---|
  | Pastille (`.tag`) | 8,5 px (11 px), 16 px de haut | 12 px, 24 px de haut au moins, marges de 9 px, 4 px entre deux pastilles |
  | Titre de groupe (`.tag-group-title`) | 8,5 px (10 px) | 12 px |
  | Badge de l'établissement en texte, sans logo (`.etablissement-tag`) | 8,5 px (10 px), 16 px de haut, 96 px de large au plus | 12 px, 24 px de haut au moins, 136 px de large au plus (la même place pour les lettres qu'avant) |
  | Fonction (`.fonction`) | 10,5 px (12 px) | 12 px |
  | E-mail et téléphone (`.detail-row`) | 10,5 px (12 px) | 12 px |
  | « Votre fiche » (`.own-flag`) | 9,5 px (11 px) | 12 px |
  | « Modifier » (`.card-edit`) | 10,5 px (12 px) | 12 px, 24 px de haut au moins |
  | « Modifier » de l'établissement, sous le logo (`.etab-edit`, ajouté par la 1.17.0) | 10,5 px | 12 px, 24 px de haut au moins |
  | Nombre d'un bouton de filtre et d'une option de menu (`.filter-count`, `.option-count`) | 11 px | 12 px |

  Le nom (14 px, 15 px sous 600 px), le titre de la page et les cibles tactiles de 28 px ne changent pas.
  Le bloc « Petit écran ou écran tactile » de `style.css` ne garde que le nom à 15 px et l'écart de 5 px
  entre les pastilles : le reste est dans la feuille de base. **La fenêtre de relecture** (cartes « Avant »
  et « Après » de « Modifier ma fiche ») utilise les mêmes cartes : elle suit, et passe d'environ 860 px de
  haut à 960 px, donc au-dessus du plafond de 900 px de la fenêtre (`dialogs.css`) : son corps défile de
  60 px, y compris sur un grand écran, où il tenait en entier.
- **Ce que ça donne.** Mesuré sur la démonstration de 14 contacts (`docs/demo/serveur-demo.mjs`), avant et
  après :

  | Largeur | Hauteur moyenne d'une carte | Hauteur de la page |
  |---|---|---|
  | 1 440 px | 362 → 486 px (+34 %) | 2 463 → 3 093 px (+26 %) |
  | 768 px | 355 → 467 px (+32 %) | 3 227 → 4 010 px (+24 %) |
  | 390 px | 407 → 442 px (+9 %) | 6 722 → 7 212 px (+7 %) |

  La part des caractères des cartes sous 12 px passe de 95 % à 0 % (de 73,5 % à 0 % à 390 px). Sur un écran
  de 1 440 × 900 px, la première rangée de trois cartes tient toujours, mais on voit moins de la deuxième : le
  prix de la lisibilité est une page plus longue d'un quart environ, ce qui compte pour les quelque
  400 contacts de l'annuaire réel.
- **Cibles (WCAG 2.5.8).** Les 119 pastilles de la démonstration font 24 px de haut et plus de 70 px de large :
  aucune n'est sous le seuil. Le lien e-mail (12 px de texte, 15 px de haut) n'est pas agrandi : il tient par
  l'exception d'espacement de la norme, un cercle de 24 px centré sur lui ne touche aucune autre cible, de
  320 à 1 920 px, y compris les boutons « Modifier » qui l'entourent sur la carte de la personne connectée
  (le sien, et celui de son établissement sous le logo si elle en est responsable) ; un test le garde.
  Avant, la démonstration comptait 128 cibles sous 24 px, dont jusqu'à 30 (à 600 px) qui échouaient même
  à l'exception.
- **Reste ouvert dans l'audit.** Cette version porte sur les cartes. Pas traités : les textes de l'en-tête
  (« Projet financé par l'État… » à 10 px, noms des financeurs à 11 px) et du bandeau des fondateurs, les
  repères « avant / après » de la fenêtre de relecture (`.mk-pill`, 8,5 px), les unités en `px` (la
  préférence de taille de police du navigateur n'agit toujours pas, le zoom oui ; passer en `rem` serait un
  chantier de plus) et les 44 px recommandés au doigt pour les boutons de filtre (42 px sous 600 px) et
  Fondateurs / Partenaires (36 px).
- **Pour les développeurs** : `tests/support/card-metrics.mjs` (nouveau) mesure la page rendue : taille du
  texte, hauteur des pastilles, isolement des petites cibles. La section « Accessibilité » de
  `docs/developpeurs.md` a une règle de plus (le plancher de 12 px et les 24 px), `TESTING.md` trois contrôles à l'œil
  pour un vrai Grist (« Texte des cartes » et « Badge de l'établissement en texte » en section 12, « Cibles à la
  souris » en section 15), et `specs.md` une exigence de lisibilité.
- **Tests** : 799 tests (282 dans un vrai navigateur, optionnels sans Playwright), 5 de plus qu'à la
  1.17.0 (4 dans `tests/responsive.test.mjs`, 1 dans `tests/accessibility.test.mjs`). Dans
  `tests/responsive.test.mjs` : le test des tailles de texte « le bureau garde ses tailles » est remplacé
  par « le texte des cartes fait 12 px à toute largeur » (14 px pour le nom sur ordinateur, 15 px sous
  600 px) ; à la souris, de 320 à 1 920 px, aucun texte de carte sous 12 px et aucune pastille ou badge
  sous 24 px de haut ; la même mesure au doigt (414 et 820 px) ; chaque cible de moins de 24 px est isolée
  des autres (le cercle de la norme) ; les nombres des filtres font 12 px. Dans
  `tests/accessibility.test.mjs` : sur la carte de la personne connectée, « Votre fiche » et les boutons
  « Modifier » (le sien et celui de son établissement) font 12 px et 24 px de haut au moins, et le lien
  e-mail reste à l'écart de ces boutons. Les six tests écrits ou réécrits échouent tous sur la feuille de
  style d'avant cette version. Vingt et une variantes fautives de `style.css` (chaque taille remise à
  l'ancienne valeur, chaque hauteur ou marge retirée, y compris pour le bouton de l'établissement, les
  anciennes tailles rétablies sous 600 px ou au doigt, le lien e-mail collé au bouton « Modifier », les
  pastilles remontées sur le lien e-mail) ont été essayées une à une, le fichier étant remis en état après
  chacune : toutes font échouer au moins un test.
- **Documentation** : quinze captures sont refaites (aperçu, cartes sans logo, quatre menus de filtre, filtres
  combinés, partenaires, recherche, bandeau de données partielles, légende de la carte, bouton, relecture et
  confirmation de « Modifier ma fiche », mode admin) ; les neuf autres sont celles de la 1.17.0 (les images où
  seule bougeait la marge, le décalage d'un demi-pixel ou le fond derrière une fenêtre n'ont pas été
  remplacées : celles des fenêtres « Modifier ma fiche », « Modifier la fiche de… » et « Fiche de
  l'établissement » montrent le même contenu). `docs/demo/capturer.mjs`
  s'adapte aux cartes plus hautes : la légende demande une fenêtre de 3 600 px (la carte de Camille Rousseau est
  loin dans la liste) et la relecture lève le plafond de 900 px de la fenêtre le temps de la capture, puisqu'elle
  le dépasse maintenant.

## 1.17.0 — La fiche d'un établissement, modifiée par son responsable

Une demande d'Antoine, validée sur la maquette v5 le 12 octobre 2026 (« Go pour tout implémenter »,
puis « j'attends à ce que l'implémentation finale soit comme la maquette présentée ») : le
**responsable d'un établissement** modifie lui-même, depuis l'annuaire, la fiche de son établissement,
sans passer par un administrateur.

Comme pour les fiches de personnes, les modifications sont **directes** (ni validation par un
administrateur, ni historique) et le widget ne crée aucune table ni aucune colonne. Une nouveauté
technique : pour changer un logo, le widget **envoie lui-même le fichier à Grist** (c'est la première
requête réseau que son code émet) ; elle est cadrée par des protections décrites plus bas et dans
`docs/securite.md`.

### Ce que fait un responsable

- **Qui.** Une personne est **responsable** d'un établissement quand la table `ACL` a une ligne qui
  porte son adresse et cet établissement (colonne `Responsable_de_l_Etablissement`). Être
  administrateur ne suffit pas : le mode admin ne concerne que les fiches de personnes. Grist rapproche
  l'adresse de la personne connectée de `ACL` dans une nouvelle colonne **facultative** de la table-sonde,
  `Responsable_de` (formule dans `GRIST_SETUP.md`, étape 2) ; sans elle, tout fonctionne sauf cette
  fiche.
- **Où cliquer.** « **✎ Modifier** » sous le logo de l'établissement (ou sous son sigle) sur chaque
  carte de cet établissement, et « **Mon établissement** » dans le bandeau « Ma présence » : ce second
  bouton marche même sans carte, ou quand l'établissement est masqué de l'annuaire. Un responsable de
  plusieurs établissements choisit d'abord lequel ouvrir.
- **Ce qu'on modifie.** Le **logo** (« Ajouter un logo », « Remplacer le logo », « Retirer le logo »), le
  **nom complet**, la case « **Établissement visible dans l'annuaire** » (colonne `ok_pour_apparaitre` :
  décochée, aucune fiche de l'établissement n'apparaît, et un avis dit combien disparaissent avant
  l'enregistrement) et la liste des **responsables** (« Retirer », « Rétablir », « Nommer » une personne
  choisie ou une adresse saisie). Le sigle et le statut sont montrés en lecture seule : seule l'équipe du
  PUI les règle.
- **Enregistrer.** Comme sur la maquette, il n'y a **pas de fenêtre de relecture** : le pied de la
  fenêtre dit ce qui va changer (« 2 modifications : nom, visibilité ») et « Enregistrer » écrit **tout
  en une seule action Grist** (le nom, la visibilité, le logo et les lignes d'`ACL`) : Grist refuse un
  des changements, aucun n'est appliqué. Ensuite l'annuaire est relu, la fenêtre se ferme et un
  message le confirme (« La fiche de CHD est enregistrée. »).
- **Un établissement garde toujours au moins un responsable** (le dernier ne se retire pas). Se retirer
  soi-même est possible, avec un avertissement. Nommer quelqu'un ne le rend pas administrateur : le
  widget **n'écrit jamais la colonne `admin`** ; retirer un responsable qui est aussi administrateur lui
  laisse sa ligne et son droit, seul l'établissement en est retiré.
- **Deux responsables à la fois.** Si le nom, la visibilité ou le logo ont changé dans Grist depuis
  l'ouverture, rien n'est écrit : la fenêtre reprend la fiche actuelle, garde la saisie et le dit. Des
  champs différents se cumulent, et les responsables nommés par un autre entre-temps restent.
- **Après l'écriture,** le widget relit tout et nomme ce que Grist n'aurait pas gardé. Chaque échec
  (droits refusés, colonne à formule, fiche disparue, panne…) a sa phrase en français.

### L'envoi du logo

- **Rien n'est envoyé avant « Enregistrer ».** L'image choisie s'affiche aussitôt en aperçu, sans quitter
  le navigateur.
- **Le fichier n'est jamais envoyé tel quel.** Le navigateur le décode, le redessine (480 pixels de
  large au plus) et le ré-encode en **PNG** : plus de métadonnées, plus de script (un SVG peut en
  contenir), une taille bornée. Formats acceptés : PNG, JPG, WebP, SVG ; 1 Mo au plus ; une image de
  plus de 40 millions de pixels est refusée avant d'être décodée.
- **Un jeton d'écriture demandé pour chaque envoi, et jamais gardé** (celui des logos affichés reste en
  lecture seule). Une seule requête (`POST …/attachments`), en `https` (ou le poste local pour la
  démonstration), sans cookie ni adresse de la page, qui s'arrête au bout de 30 secondes. Aucun jeton
  ni aucune adresse dans les messages ni dans la console.
- **Si l'envoi échoue,** rien n'est écrit et la fenêtre dit quoi faire (« Déposez le fichier directement
  dans Grist »). Si l'écriture de la fiche échoue après un envoi réussi, le fichier reste dans les pièces
  jointes du document sans servir : le widget le dit, il ne sait pas supprimer une pièce jointe.

### Ce qui n'a pas pu être essayé

Les tests simulent la réponse de Grist ; trois points ne se constatent que dans un vrai document :
que Grist **accepte l'envoi** avec ce jeton, que le navigateur **laisse le widget lire la réponse** de
l'envoi (en-têtes d'autorisation entre sites de l'instance), et que les **règles d'accès** laissent un
responsable écrire dans `Etablissements` et `ACL` et ajouter une pièce jointe. La formule de la colonne
`Responsable_de` n'a pas non plus été essayée. Si l'un manque, rien n'est cassé : la fenêtre le dit et le
logo se change dans Grist, comme avant. Le protocole d'essai est la section 17 de `TESTING.md`.
**Point à ne pas oublier :** sans règle d'accès qui réserve la colonne `admin` d'`ACL` aux
administrateurs, un responsable pourrait se donner le droit d'administrateur depuis la console
(`GRIST_SETUP.md`, étape 4). Un responsable peut aussi cocher lui-même `ok_pour_apparaitre` de son
établissement (la case « visible dans l'annuaire ») : la validation n'est plus réservée à l'équipe du PUI,
sauf règle d'accès qui la lui réserve.

### Écarts avec la maquette

Antoine a demandé que l'implémentation finale soit comme la maquette. Comparée à elle côte à côte, à
1 280 et 390 px, la fenêtre de la fiche d'un établissement (écran D1) et les boutons des cartes (écran
D0) lui sont conformes dans leur disposition, leurs textes et leurs états. Restent les écarts
suivants, et leur raison :

- **La zone « Ma présence » de l'en-tête** garde le dessin de l'habillage de la 1.14.0 (le nom, la
  phrase d'état et l'interrupteur avec son étiquette sur deux rangées) ; « Mon établissement » prend le
  coin de la première rangée, comme « Mode admin ». Une personne à la fois administratrice, responsable
  et propriétaire d'une carte a trois rangées de boutons. La maquette montre une seule rangée, avec un
  interrupteur sans texte : l'étiquette dit ce que fait l'interrupteur, et cet en-tête est déjà en ligne.
- **Les logos d'exemple de la maquette** (« Maquette, essayer avec : ESTIA, IOGS, Technowest ») servaient
  à essayer sans fichier : le vrai widget choisit un fichier, ils ne sont pas reproduits.
- **Les responsables ont leurs initiales, pas une photo.** La photo de profil arrive dans la version
  suivante.
- **Un nom n'est montré que si la fiche est dans l'annuaire.** Pour une adresse dont la fiche est masquée
  ou absente, la liste écrit « Fiche masquée de l'annuaire » ou « Adresse sans fiche dans l'annuaire », et
  la liste des personnes qu'on peut nommer ne propose que des fiches visibles (une autre personne se nomme
  par son adresse) : l'annuaire ne dévoile pas le nom d'une personne qui a choisi de ne pas y figurer,
  ce que la maquette (où tout le monde apparaît) ne distinguait pas.
- **La phrase sous la case de visibilité** change quand l'établissement est déjà masqué (« Cet
  établissement est masqué de l'annuaire : aucune de ses fiches n'y apparaît. ») : la maquette dirait que
  les fiches « seront masquées » alors qu'elles le sont déjà.
- **Les refus d'un logo sont plus précis** que le message unique de la maquette : format non accepté,
  poids avec celui du fichier choisi (« Cette image pèse 1,4 Mo… »), fichier vide ou image illisible.
- **Un SVG est redessiné en PNG** comme les autres formats, alors que la maquette le garde tel quel : le
  widget n'envoie jamais un fichier qui peut contenir du code.
- **Les polices** : inchangé depuis la 1.15.0 (le widget ne charge aucune police).

### Un pied de fenêtre comme sur la maquette, sur téléphone

La comparaison a aussi relevé un écart qui datait de la 1.12.0 : sur 390 px, le pied des fenêtres
(modification de fiche, relecture) mettait le résumé sur une ligne et les boutons sur la suivante,
parce que le résumé réservait 220 px. La maquette les met sur **une seule ligne** quand ils tiennent
(« 1 champ modifié | Retour | Valider », « Aucune modification | Annuler | Enregistrer »). Le résumé
prend maintenant sa largeur naturelle ; il passe toujours à la ligne quand le texte ou les boutons
ne tiennent pas. Cela change les trois fenêtres.

### Réglages dans Grist

À faire une fois, à la main (`GRIST_SETUP.md`) : la colonne `Responsable_de` de la table-sonde
(étape 2, facultative) ; une ligne d'`ACL` par responsable et par établissement, le premier étant
nommé dans Grist (étape 3) ; `nom_complet`, `ok_pour_apparaitre` et `logo` d'`Etablissements`, ainsi
que `email` et `Responsable_de_l_Etablissement` d'`ACL`, en colonnes de **données** (étape 1) ; les
règles d'accès de l'étape 4, dont celle qui réserve `admin` aux administrateurs.

### Pour les développeurs

Cinq modules nouveaux, sans dépendance : `etablissement.js` (droits `etablissementRightsFor()`, brouillon,
delta `diffEtablissement()`, phrases), `etablissement-save.js` (`readEtablissement()`, `savePlanOf()`,
`saveEtablissement()` : relecture, détection par champ, une action atomique, vérification),
`etablissement-ui.js` (la fenêtre `createEtablissementDialog()`), `upload.js` (`uploadAttachment()`) et
`image-prep.js` (`prepareImage()`, `checkImageFile()`). `identity.js` : `identity.etablissements` et
`responsableIds()`. `constants.js` : `PROBE_RESPONSABLE_COLUMN`, `ETABLISSEMENT_COLUMNS`, `ACL_COLUMNS`,
`IMAGE_RULES`. `dom.js` : `button()` et `notice()` (partagés avec `profile-ui.js`). `render.js` :
`fillEtablissementEdit()`. `account-ui.js` : le bouton « Mon établissement » (`etab`). `main.js` :
`openEtablissement()`, `loadFiche()`, `ficheOf()`, `saveFiche()`, `lookupPerson()`, `refreshIdentity()`.
`profile.js` : `isEmailAddress()` ; `attachments.js` : `readTokenInfo()` exporté. Préfixes de la console :
`[FICHE-ETAB]`, `[ENVOI]`, `[IMAGE]` (`[ETABLISSEMENT]` garde son sens d'avant : les contacts sans
établissement). Aucune table créée.

### Documentation et captures

Le guide utilisateur (« La fiche de mon établissement »), `GRIST_SETUP.md`, `specs.md`, le guide
développeur, la sécurité, la maintenance, `grist_structure.txt`, `TESTING.md` (section 17) et le README
suivent. Une capture s'ajoute (`fiche-etablissement.png`) ; `docs/demo/capturer.mjs` accepte
désormais le nom des captures à refaire (et `--sortie=<dossier>`), pour n'en refaire qu'une. La
démonstration a deux responsables fictives (CHD) et un serveur d'envoi de fichiers.

### Tests

**794 tests** (dont 277 dans un vrai navigateur, optionnels sans Playwright) contre 652 (dont 227)
à la sortie de la 1.16.3.

- *Droits* : `etablissementRightsFor()` fermé par défaut (pas d'identité, compte Lecteur, administrateur
  sans établissement) ; `responsableIds()` ; un bouton forcé à la main n'ouvre rien ; la colonne
  `Responsable_de` absente.
- *Le brouillon* : le delta ne porte que ce qui change, un nom vide ou refusé, un logo retiré seulement
  s'il y en a un, au moins un responsable, nommer (adresse mal formée, déjà responsable, réactivation d'un
  responsable retiré), l'avertissement de visibilité.
- *L'écriture* : une seule action atomique (la ligne d'établissement d'abord, puis `ACL`), fermée sans
  droit, conflit détecté champ par champ, valeurs déjà appliquées, ligne d'administrateur conservée,
  ligne sans établissement reprise, `admin` jamais écrite, au moins un responsable sur la liste relue,
  envoi puis relecture, refus de Grist, colonne à formule, fichier orphelin, aucune adresse dans la console.
- *L'envoi et l'image* : jeton demandé à chaque envoi et jamais gardé, adresse refusée, délai,
  statuts, réponse illisible, aucun jeton dans les messages ; refus avant lecture, dimensions, PNG
  redessiné, SVG, image trop grande.
- *Dans un navigateur* : qui voit quel bouton, le contenu de la fenêtre, l'enregistrement de chaque
  champ, les échecs, les conflits, le clavier et les noms accessibles, la mise en page de 320 à 1 280
  px, le pied de fenêtre (fiche, formulaire et relecture) sur la ligne des boutons dès que tout tient,
  l'isolation du réseau (le widget ne contacte que le serveur local, l'API Grist simulée et ses pièces
  jointes, même quand un logo est envoyé).
- *Documentation* : les phrases citées par le guide sont celles du code ; la démonstration reçoit
  l'envoi d'un logo et le sert, refuse sans jeton ou au-delà de 2 Mo ; la responsable fictive modifie
  son établissement de bout en bout ; les protections de l'envoi sont vérifiées dans le code.

Contrôle négatif : 42 modifications du code de la fiche d'un établissement ont été essayées une à une
(droit de modifier, écriture sans droit, détection d'un changement concurrent, ligne d'administrateur,
vérification après écriture, protections de l'envoi, limites de l'image, démonstration). Les tests en
ont détecté 34 d'emblée ; les huit autres ont montré des tests manquants (la vérification du logo et de
la visibilité après l'écriture, une adresse portée par deux cartes, le poids d'un PNG redessiné et la
limite de pixels d'une image, un bouton forcé à la main, le nom d'une fiche masquée), ajoutés depuis :
sept sont maintenant détectées. La dernière (le droit de modifier recalculé au moment d'enregistrer, que
`main.js` vérifie déjà à l'ouverture de la fenêtre) ne peut pas se produire par l'interface : c'est une
seconde barrière, que l'écriture elle-même (`saveEtablissement()` fermé par défaut) double.

## 1.16.3 — Interrupteur de présence : focus gardé, réussite annoncée, contrastes

Quatrième des six « gains rapides » de l'audit UI/UX (Antoine a lancé le lot le 12 octobre 2026, un
gain par version), pour les constats **U47**, **U48** et **U49** : l'interrupteur « Apparaître dans
l'annuaire » du bandeau « Ma présence ». **Ce qui change à l'œil** : la piste de l'interrupteur est plus
sombre (gris bleuté éteinte, vert plus profond allumée) ; le reste du bandeau, la mise en page, les
textes et les données sont inchangés, et l'annonce faite aux lecteurs d'écran ne se voit pas. Quatre
fichiers de code portent le changement (`account-ui.js`, `main.js`, `constants.js`, `style.css`) :
revenir au comportement et aux couleurs d'avant, c'est `git revert` de la fusion de cette version.

- **Le focus ne se perd plus (U47, WCAG 2.4.3).** Pendant l'écriture, le bouton était désactivé
  (`disabled`), et un bouton désactivé perd le focus : au clavier, la touche Tab suivante repartait du haut
  de la page (mesuré par l'audit : `document.activeElement` valait `BODY` pendant l'écriture et après). Le
  bouton porte maintenant `aria-disabled="true"` : il reste grisé, avec le pointeur d'attente, mais garde le
  focus pendant toute l'écriture et après la relecture de l'annuaire (le bandeau n'est pas reconstruit), et un
  clic ou une touche de plus pendant l'écriture est ignoré (le verrou `togglePending` de `main.js` ne change
  pas).
- **La réussite est annoncée (U47, WCAG 4.1.3).** Après une écriture réussie, la région d'état du bandeau
  (`role="status"`) dit « Modification enregistrée. Vous avez accepté d'apparaître dans l'annuaire. » ou
  « Modification enregistrée. Vous n'apparaissez plus dans l'annuaire. », puis s'efface au bout de six
  secondes (`PRESENCE_ANNOUNCE_MS`, dans `constants.js`) ou dès le message suivant. Avant, cette région était
  simplement vidée : la réussite n'avait aucun message. Les lecteurs d'écran lisent la phrase, mais elle
  n'occupe aucune place à l'écran (classe `.sr-only`), puisque la phrase du bandeau et l'interrupteur disent
  déjà la même chose ; « Enregistrement… » et les erreurs restent visibles, comme avant. Si l'annuaire n'a pas
  pu être relu après une écriture réussie, seul le message visible « Modification enregistrée ; l'annuaire
  n'a pas pu être rechargé. » reste : rien n'est annoncé comme confirmé.
- **L'état se distingue (U48, WCAG 1.4.11).** L'état de l'interrupteur ne tient qu'à sa piste et à son curseur
  (le texte du bouton ne change pas) : il leur faut 3:1 au moins avec leur fond. Les couleurs sont celles que
  l'audit proposait :

  | | Avant | Après |
  |---|---|---|
  | Piste éteinte sur le fond du bouton | `#c3c9d8` (1,56:1) | `#7d879c` (3,40:1) |
  | Curseur blanc sur la piste éteinte | 1,66:1 | 3,61:1 |
  | Piste allumée sur le fond du bouton | `#1ba99a` (2,75:1) | `#147c72` (4,76:1) |
  | Curseur blanc sur la piste allumée | 2,92:1 | 5,05:1 |

- **Contraste élevé et mouvement réduit (U49, WCAG 1.4.11 et 2.3.3).** Dans le mode contraste élevé de
  Windows (`forced-colors: active`), le navigateur impose ses couleurs : la piste et le curseur prenaient le
  même fond, sans bordure ni ombre, et l'interrupteur éteint ne se distinguait plus de l'interrupteur
  allumé. La piste a maintenant une bordure et des couleurs système (éteinte : fond `Canvas`, bordure et
  curseur `ButtonText` ; allumée : fond et bordure `Highlight`, curseur `HighlightText`), et le curseur
  reste centré malgré la bordure. Quand le système demande de réduire les animations
  (`prefers-reduced-motion: reduce`), la piste et le curseur changent d'état sans la transition de 0,15 s.
- **Reste ouvert dans l'audit.** U48 demandait aussi une bordure du bouton à 3:1 : elle fait 1,23:1 sur le
  bandeau blanc, comme celle du champ de recherche et des filtres (constat U25), et la relever changerait
  l'aspect de tous les contrôles : non traité dans ce lot. U46 (bandeau écrasé de 380 à 510 px) est le
  sixième gain du lot ; U54 (ordre de tabulation de la barre d'outils) n'en fait pas partie.
- **Correction de la 1.16.2.** Cette version annonçait que l'« interrupteur inactif à 4,49:1 » du constat
  U19 serait traité avec l'interrupteur de présence. C'était une erreur de lecture : ce 4,49:1 est le texte
  des boutons Fondateurs et Partenaires quand ils sont inactifs (`--muted` sur `#f7f8fc`, soit 4,49:1 au lieu
  de 4,5:1). Le texte de l'interrupteur de présence fait plus de 15:1 dans les deux états. Ce contraste reste
  ouvert pour un autre lot ; la phrase de la 1.16.2 est corrigée plus bas.
- **Pour les développeurs** : `account-ui.js` expose `announce()` en plus de `setBusy()` et `setStatus()` ;
  `setBusy()` pose `aria-disabled` et non `disabled` (la raison est dans le code) ; le module importe
  maintenant `constants.js` (le schéma des imports de `docs/developpeurs.md` en tient compte). La section
  « Accessibilité » de `docs/developpeurs.md` a une règle de plus sur l'interrupteur, `TESTING.md`
  (section 15) cinq contrôles à l'œil pour un vrai Grist, et le guide utilisateur dit ce qui change au
  clavier et avec un lecteur d'écran.
- **Tests** : 652 tests (227 dans un vrai navigateur, optionnels sans Playwright), 9 de plus qu'à la
  1.16.2, dont 7 ajoutés ici (les deux autres viennent de la relecture de la documentation, PR #26).
  Dans `tests/e2e.test.mjs` : l'interrupteur garde le focus pendant et après l'écriture, grisé avec
  le pointeur d'attente, et les touches de plus pressées pendant l'écriture n'écrivent rien ; la réussite est
  dite par la région d'état (phrase exacte, boîte réduite et rognée, délai relancé par une deuxième bascule,
  effacement au bout de six secondes sur une horloge simulée) ; une écriture réussie suivie d'une relecture
  ratée laisse le message visible, sans annonce de réussite ; « Enregistrement… » et une erreur sont vérifiés
  à l'écran (une erreur garde ses marges et sa bordure même rognée : le test regarde le rognage, pas
  seulement la taille de la boîte). Dans `tests/accessibility.test.mjs` : la piste et le curseur gardent 3:1
  avec leur fond, éteints puis allumés, lus dans `style.css` (sans navigateur) puis sur la page rendue ;
  avec `forced-colors` émulé, la piste a une bordure visible, un curseur distinct d'elle, un état éteint et un
  état allumé différents et un curseur centré ; avec `prefers-reduced-motion`, plus de transition.
  `tests/docs.test.mjs` exige les deux nouvelles phrases dans le guide et l'arête
  `account-ui.js → constants.js` dans le schéma. Vingt-six variantes fautives du code, de la feuille de
  style et des documents ont été essayées une à une, le code étant remis en état après chacune : vingt-cinq
  font échouer au moins un test ; la vingt-sixième, qui retire la seule garde de clic de `account-ui.js`, ne
  change rien tant que `togglePending` (`main.js`) bloque aussi le deuxième envoi, et retirer les deux
  gardes à la fois fait échouer le test du double clic.
- **Documentation** : les quatre captures où la piste de l'interrupteur se voit (`ma-presence`,
  `ma-presence-retiree`, `ma-presence-masquee`, `mode-admin`) sont refaites ; les dix-neuf autres sont celles
  de la 1.16.2. Dans `mode-admin`, les logos des cartes sont aussi pleinement affichés : la capture
  précédente les avait pris en plein fondu.

## 1.16.2 — Pastilles et lien e-mail plus foncés, lisibles (WCAG 1.4.3)

Troisième des six « gains rapides » de l'audit UI/UX (Antoine a lancé le lot le 12 octobre 2026, un
gain par version), pour la part du constat **U19** qui touche aux couleurs des étiquettes. **C'est le
seul gain du lot qui change l'aspect de la page** : les pastilles, les titres de groupe et le lien
e-mail sont plus sombres. Tout le reste (mise en page, textes, tailles, filtres, données) est
inchangé. Deux fichiers portent le changement, `constants.js` et `style.css` : revenir aux couleurs
d'avant, c'est `git revert` de la fusion de cette version.

- **Pourquoi.** Le texte blanc d'une pastille mesure 8,5 px ; la norme (WCAG 1.4.3, niveau AA) exige
  4,5:1 entre le texte et son fond, quelle que soit sa taille. Cinq des dix couleurs de catégorie
  faisaient de 2,16:1 à 3,56:1 : l'audit comptait 134 pastilles sur 202 et 60 titres de groupe sur 80
  sous le seuil, plus le lien e-mail à 3,30:1.
- **Ce qui change.** Les cinq couleurs sont foncées **à teinte et saturation constantes** (on ne baisse
  que la luminosité : chaque catégorie garde sa couleur), jusqu'à 4,6:1 au moins avec le blanc :

  | Catégorie | Avant | Après |
  |---|---|---|
  | Actions | `#f28a54` (2,46:1) | `#c84e0f` (4,61:1) |
  | Tâches | `#ff9800` (2,16:1) | `#a96500` (4,62:1) |
  | Communautés | `#d85b9d` (3,56:1) | `#cf3788` (4,61:1) |
  | GT | `#1ba99a` (2,92:1) | `#158378` (4,62:1) |
  | Instances | `#4f8ee8` (3,30:1) | `#2271e2` (4,64:1) |
  | Lien e-mail (`--blue`) | `#4f8ee8` (3,30:1) | `#2271e2` (4,64:1) |

  Les cinq autres catégories (Compétences, Domaines, Actions des tâches, Établissement, Rôle PUI)
  étaient déjà conformes et ne bougent pas.
- **Où cela se voit.** Partout où le widget lit `CATEGORIES[…].color` : pastilles et titres de groupe des
  cartes, point de couleur des boutons de filtre, filet de couleur en haut de leur menu, et, dans la
  fenêtre de modification de fiche, titres de section et pastilles cochées. Le lien e-mail des cartes
  prend le nouveau bleu. Les variables `--orange`, `--teal` et `--pink` de `style.css` ne changent
  pas : elles servent à des décors qui ne portent pas de texte (filet de couleur en haut des cartes,
  avatar, piste de l'interrupteur de présence, ✦ de l'état vide, icône de confirmation).
- **Reste ouvert dans U19, pour d'autres lots** : le sous-titre de la page sur son dégradé (4,03:1),
  les invites des champs (4,34:1), le nombre à droite d'une option de menu sous le survol (4,22:1) et
  le texte des boutons Fondateurs et Partenaires quand ils sont inactifs (`--muted` sur `#f7f8fc`, 4,49:1 ;
  la première rédaction de cette phrase l'attribuait à tort à l'interrupteur de présence, corrigé en 1.16.3).
- **Pour les développeurs** : `constants.js` dit que la couleur d'une catégorie doit garder 4,5:1 avec
  le blanc et comment en choisir une autre (la foncer à teinte constante) ; la recette « Ajouter une
  catégorie » de `docs/developpeurs.md` et la section « Accessibilité » en parlent, et `TESTING.md`
  a un contrôle à l'œil pour un vrai Grist.
- **Tests** : 643 tests (221 dans un vrai navigateur, optionnels sans Playwright), 3 de plus qu'à la
  1.16.1. Dans `tests/accessibility.test.mjs` : chaque couleur de `CATEGORIES` garde 4,5:1 avec le blanc,
  et la couleur de `.email` lue dans `style.css` aussi (sans navigateur : une catégorie ajoutée plus tard
  est contrôlée aussi) ; dans le navigateur, chaque pastille, chaque titre de groupe et le lien e-mail
  d'une carte qui porte une pastille de chaque catégorie sont mesurés sur la page rendue (couleur de texte
  et fond calculés), ce qui garde aussi le branchement de `render.js`. Douze variantes fautives ont été
  essayées une à une, le code étant remis en état après chacune (chacune des cinq couleurs et du bleu de
  retour à l'ancienne valeur, lien e-mail sur la variable orange ou en gris clair, titres de groupe et fond
  des pastilles en couleur fixe, texte des pastilles en gris clair, nouvelle catégorie trop claire) : toutes
  font échouer au moins un test.
- **Documentation** : captures où une pastille, un titre de groupe, un point de filtre ou le lien e-mail
  se voit (dix-huit sur vingt-trois) ; les cinq autres (« Ma présence », bandeau d'erreur, bandeau des
  fondateurs) sont celles de la 1.16.1.

## 1.16.1 — Cartes triées par nom, recherche « prénom nom »

Deuxième des six « gains rapides » de l'audit UI/UX (Antoine a lancé le lot le 12 octobre 2026, un
gain par version). Deux constats majeurs de l'audit, U31 (recherche fragile) et U32 (aucun tri),
levés ensemble : ils tiennent au même geste, retrouver une personne. **Rien d'autre ne change** : les
filtres, les menus, les compteurs, la mise en page et les bandeaux sont ceux de la 1.16.0.

- **Les cartes sont triées par nom de famille, puis par prénom**, dans l'ordre alphabétique
  français : « Éluard » est avec les E, « de Gaulle » avec les D (la particule compte comme une
  lettre). Une personne sans nom de famille se range d'après son prénom ; deux homonymes parfaits
  gardent l'ordre des lignes de `BDD`. Avant, les cartes suivaient l'ordre des lignes de la table
  Grist, c'est-à-dire l'ordre de saisie : pour retrouver quelqu'un sans le chercher, il fallait
  parcourir toutes les cartes. Le tri se fait une seule fois à chaque lecture de Grist
  (`buildContacts()`), pas à chaque frappe ni à chaque filtre ; une modification de nom dans Grist
  replace la carte à sa lettre, sans recharger la page.
- **La recherche trouve « prénom nom ».** Elle testait le nom et le prénom séparément : aucune requête
  ne pouvait couvrir les deux, et « Élise Marchetti » ne donnait rien (l'audit a relevé « karim benali »,
  « benali karim », « Jean Le Cœur » et « Zoé É » : 0 résultat). Chaque mot tapé doit maintenant se
  trouver dans « prénom nom », dans n'importe quel ordre : « élise marchetti », « marchetti élise » et
  « eli mar » trouvent Élise Marchetti, et un mot seul cherche toujours dans le prénom comme dans le nom.
  Tous les mots doivent être trouvés : « Élise Garnier » ne trouve personne s'il n'y a pas d'Élise Garnier.
- **Les écritures d'un même nom se valent**, pour la recherche principale seulement. L'audit avait relevé
  que « marie christine » ne trouvait pas « Marie-Christine », que « d'arcy » écrit avec l'apostrophe
  typographique ne trouvait pas « D'Arcy » (l'apostrophe droite, si) et que « coeur » ne trouvait pas
  « Cœur ». Désormais les tirets, les points et les soulignés valent des espaces, l'apostrophe (droite ou
  typographique) disparaît, « œ », « æ », « ß », « ø », « ł » et « đ » s'écrivent comme on les tape, et les
  espaces se réduisent à une seule (`normalizeForSearch()`). Les menus, les sélections et les compteurs
  gardent `normalize()` tel quel : ils n'ont pas à confondre plus de libellés qu'avant.
- **La liste ne se redessine plus à chaque lettre.** Elle attend 200 ms sans nouvelle frappe
  (`SEARCH_DELAY_MS`) : un mot de six lettres ne reconstruit plus les cartes qu'une fois au lieu de six
  (chaque reconstruction coûte ≈ 0,15 s à 400 contacts d'après l'audit). Un champ vidé (Échap, croix du
  champ) s'applique tout de suite, et « Réinitialiser » annule la frappe en attente. C'est un répit, pas
  la réponse à la lenteur à grande échelle (constat U33), qui relève de l'audit de performance prévu après
  le mode admin : une reconstruction complète des cartes à chaque application reste le coût.
- **Pour les développeurs** : la section « Filtres, compteurs et recherche » de `docs/developpeurs.md`
  décrit la recherche mot par mot, la clé de recherche gardée par contact (`searchKey()` : une frappe
  parcourt tout l'annuaire), l'ordre des cartes (`compareContacts()`, un seul `Intl.Collator` partagé) et
  l'attente de la frappe. `docs/demo/capturer.mjs` ne suppose plus que la carte de la personne
  connectée est sur la première rangée : les cartes étant triées, celle de Camille Rousseau est sur la
  dernière ; la capture de son bouton montre sa rangée, celle de la confirmation défile jusqu'à sa carte,
  celle de la carte légendée la choisit par son nom, et `node docs/demo/capturer.mjs apercu partenaires`
  ne refait que les captures dont le nom commence ainsi.
- **Tests** : 640 tests (220 dans un vrai navigateur, optionnels sans Playwright), 18 de plus qu'à la 1.16.0
  (622, dont 213). Le tri : un
  test d'unité de l'ordre (accents, particules, prénom en second critère, nom vide, valeurs vides) et un
  test de `loadDirectory()` ; dans le navigateur, les cartes d'une table à l'envers apparaissent triées, et
  une modification de nom dans Grist replace la carte. La recherche : huit tests de `filterContacts()` (mot
  par mot, tous les mots, tirets, apostrophes, œ, séparateurs seuls, contacts sans prénom ou sans nom, nom
  relu pour un contact reconstruit), un de `normalizeForSearch()` et un du compteur de menu, qui cherche
  comme les cartes ; dans le navigateur, les requêtes de l'audit. L'attente : quatre lettres tapées dans la
  même tâche ne provoquent qu'une mise à jour des cartes, un champ vidé s'applique sans attendre,
  « Réinitialiser » annule l'attente et n'en laisse aucune mise à jour superflue. Les vingt variantes fautives
  essayées une à une (tri retiré, prénom avant nom, ordre par code, `some` au lieu de `every`, apostrophe ou
  tiret conservés, attente retirée, attente non annulée…) font toutes échouer au moins un test. Les tests
  qui supposaient l'ordre des lignes de Grist (une carte « la première », « la troisième ») cherchent
  maintenant la carte par son nom, et la liste des noms de référence (`DEFAULT_CARD_NAMES`) est dans l'ordre
  alphabétique. Cinq tests du menu Tâches par action de la 1.16.0 (`tests/e2e-taches.test.mjs`) attendaient
  aussi cet ordre : leurs listes de noms sont dans l'ordre alphabétique, la carte de la fiche relue est
  retrouvée par son nom, et le menu est refermé avant de cliquer le badge de Bob, que le menu recouvrait
  depuis que sa carte est la première de la rangée. Le banc d'essai (`tests/support/browser.mjs`) ne fait
  plus échouer tout un fichier quand une page se ferme pendant la lecture d'une ligne de console : sur une
  machine chargée, `tests/e2e.test.mjs` échouait ainsi malgré ses 68 scénarios verts. Un scénario fait
  échouer cette lecture à la main (sans le correctif, il échoue à chaque essai).
- **Documentation** : guide utilisateur (« Rechercher une personne », l'ordre des cartes), maintenance (limites
  connues), spécifications, README, `TESTING.md` (section 2 du protocole manuel, à jouer dans un vrai Grist) et
  les captures où l'ordre des cartes se voit (aperçu, filtres, partenaires, mode admin, carte légendée, bouton
  « Modifier », confirmation, bandeau d'état, sans logos).

## 1.16.0 — Les tâches rangées par action : le menu Tâches se range comme les compétences

À la demande d'Antoine (« pourrais-tu faire pareil pour les tâches ? »), le menu **Tâches**
est rangé en **groupes d'actions**, exactement comme le menu Compétences l'est par domaine
depuis la 1.13.0 : une case par action, un détail dépliable, une recherche à deux niveaux.
Le filtre **Actions** ne change pas. Les cartes, les tags et les données de Grist ne
changent pas non plus, et **aucune colonne n'est à ajouter** : l'action d'une tâche se lit
dans le **numéro** de son libellé.

- **L'action d'une tâche, c'est le numéro avant le point.** « 1.3 Animer le réseau » est une
  tâche de l'action 1, « 5.4 Veille » une tâche de l'action 5. Le numéro d'une action est le
  début de son libellé : « Action 1 : … » (ou « Action 1: … »). Sont aussi compris « T1.3 »,
  « Tâche n° 1.3 », « Action n° 1 », « A1 », « 1. … » et « 1 - … ». Le widget lit le libellé
  affiché : le libellé corrigé quand il est rempli, le brut sinon. À numéro égal, la première
  ligne d'`Actions` range les tâches.
- **Un seul bouton, sept filtres.** Le menu « Tâches » range ses tâches par action (les actions
  dans l'ordre de leur numéro, « Action 2 » avant « Action 10 », chacune repliée au départ).
  À droite d'une action, le nombre de cartes qui ont **au moins une** de ses tâches. Une action
  qui n'a aucune tâche ne figure pas dans le menu.
- **« Sans action » en dernier.** Une tâche sans numéro, ou dont le numéro ne correspond à
  aucune action, est rangée sous « Sans action », pour que ses personnes restent trouvables.
  La console liste ses identifiants de ligne (`[REFS] Taches: n ligne(s) sans regroupement pour
  macroTaches…`) : la numéroter dans Grist, puis recharger.
- **Le même fonctionnement que les compétences.** Cocher une action coche toutes ses tâches ;
  la flèche déplie le détail, la case de l'action est à moitié cochée quand une partie
  seulement l'est ; un seul ensemble de tâches cochées (tout est un OU dans le menu, ET avec les
  autres filtres) ; le badge du bouton compte une action entière pour **un** ; à l'ouverture,
  les actions et les tâches cochées passent en tête ; une étiquette de tâche cliquée sur une
  carte coche cette tâche. La recherche (« Action ou tâche… ») trouve une action comme une
  tâche, et un numéro aussi : « 2.1 » retrouve la tâche, « action 2 » l'action et toutes ses
  tâches.
- **Le filtre Actions ne change pas.** Il reste une liste à plat, qui filtre sur les actions
  inscrites sur les cartes (`BDD.Actions`) ; il se cumule (ET) avec le menu Tâches, sans que
  l'un coche l'autre. Ce ne sont pas les mêmes personnes : participer à une action n'est pas
  avoir l'une de ses tâches.
- **Sans numéro, le menu reste à plat.** Si aucune tâche ne peut être rangée (aucune action
  numérotée, aucune tâche numérotée, ou aucun numéro en commun), le menu Tâches reste une liste
  à plat, comme avant, sans bandeau : la console dit pourquoi (`[REFS] Taches: aucune ligne
  n'est rattachée à une action pour macroTaches (n sur m ont un numéro, k action(s) en ont
  un) : le menu reste à plat.`). Son infobulle et son champ de recherche reprennent alors les
  textes par défaut (« Rechercher dans Tâches… »), qui ne parlent pas d'actions.
- **Les nombres dans l'ordre, dans tous les menus.** `compareLabels()` trie désormais les
  nombres comme des nombres : « 1.2 » avant « 1.10 », « Action 2 » avant « Action 10 », et
  aussi « GT 2 » avant « GT 10 » dans les autres menus. Rien d'autre ne change dans l'ordre
  alphabétique.
- **Le formulaire de modification de fiche** range aussi les tâches par action (la liste des
  actions reste à plat), sans autre changement : la relecture avant/après et l'écriture sont
  ceux de la 1.12.0.
- **Pour les développeurs.** `constants.js` : « Actions des tâches » (`macroTaches`) est un
  regroupement de `Taches` déclaré par `groups: 'taches'`, `fallback: 'Sans action'` et
  `numberedIn: 'actions'` (le groupe d'une ligne se déduit du numéro de son libellé, pas d'une
  colonne) ; `grouping: 'macroTaches'` sur « Tâches » ; l'infobulle et le champ de recherche
  d'un menu rangé par groupe sont ceux de son regroupement (`hint`, `placeholder` passent de
  « Compétences » à `macro`). `grist-data.js` : `taskActionNumber()`, `actionNumber()`,
  `completeGroupMap()` déduit le groupe des numéros sans relire de table (une lecture ratée de
  `Taches` ou d'`Actions` garde donc les libellés précédents). `render.js` : `groupingWording()`.
  Le composant de la 1.13.0 (`menuGroups()`, `buildGroupedMenu()`, `toggleFilterGroup()`)
  sert tel quel : aucun nouveau module, aucune table créée, aucune colonne lue de plus.
- **Documentation et captures.** Le guide utilisateur gagne la section « Actions et tâches », la
  maintenance les règles de numérotation des libellés (et leurs symptômes), le guide développeur
  le regroupement par numéros, `TESTING.md` (section 3, spécifique Tâches par action),
  `specs.md` et `grist_structure.txt` suivent. Le jeu de démonstration numérote ses actions et
  ses tâches (« Action 1: … », « 1.1 … », une tâche sans numéro) : une capture nouvelle montre
  le menu Tâches, et les autres sont régénérées, les libellés d'actions et de tâches des cartes
  portant leur numéro.
- **Tests** : 622 tests (dont 213 dans un vrai navigateur, optionnels sans Playwright) contre
  555 (dont 187) avant ce lot. Les tests du rangement par numéros couvrent chaque forme de
  libellé (positives et négatives), les actions qui se partagent un numéro, l'action 0, le repli
  « Sans action », les trois cas de menu à plat et la console, les lectures en panne ; dans
  Chromium, le parcours complet du menu (action entière, détail, case partielle, OU et ET,
  nombres, recherche d'une action, d'une tâche ou d'un numéro, étiquette de carte,
  Réinitialiser, données qui changent dans Grist, clavier, aucun contrôle sans nom accessible
  dans le menu ouvert, formulaire de profil) et la tenue du menu de 280 à 768 px sur des noms
  d'action très longs. Contrôle négatif : 39 modifications du code ont été essayées une à une ;
  les tests en ont détecté 38 d'emblée et la dernière (un libellé comme « 12 réunions » pris
  pour une tâche de l'action 1) après l'ajout de tests que ce contrôle a montrés manquants.

## 1.15.0 — Le mode admin, et la modification de fiche fidèle à la maquette

Deux choses dans cette version, toutes deux demandées par Antoine le 12 octobre 2026 :

1. un administrateur modifie la fiche de n'importe qui **depuis un « mode admin »** qu'il allume
   lui-même, et peut alors changer l'adresse e-mail et l'établissement d'une autre personne ;
2. la fenêtre de modification, sa relecture, les repères sur les cartes et la confirmation sont
   **alignés sur la maquette v5** qu'il a validée (« Go pour tout implémenter », puis « j'attends à
   ce que l'implémentation finale soit comme la maquette présentée »). La 1.12.0 en était une
   première version : elle est reprise ici, écart par écart.

Rien d'autre ne change : les modifications restent directes (ni validation par un administrateur,
ni historique), le widget ne crée aucune table et n'ajoute aucune colonne.

### Le mode admin

- **Un bouton « Mode admin » dans le bandeau « Ma présence »**, réservé aux administrateurs (case
  `admin` de la table `ACL`). Il est **éteint à chaque ouverture** : un administrateur qui n'y touche
  pas se comporte comme tout le monde et ne voit « Modifier » que sur sa propre fiche. Avant, en
  1.12.0, il voyait « Modifier » sur toutes les cartes dès l'ouverture, ce qui l'exposait à
  ouvrir la fiche d'un autre par mégarde.
- **Allumé**, il ajoute « ✎ Modifier la fiche » sur toutes les cartes affichées et montre, sous la
  barre d'outils, une bande qui rappelle le mode (« Mode admin : un bouton « Modifier la fiche »
  apparaît sur chaque carte. Vos changements sont relus avant d'être validés. »). Un second clic
  l'éteint.
- **Un administrateur sans fiche** (son adresse ne figure pas dans `BDD`) voit maintenant un
  bandeau qui le dit (« Administrateur », « Connecté avec … : cette adresse ne figure pas dans
  l'annuaire »), au lieu d'un bandeau absent sans explication, et y trouve quand même son mode
  admin. Un compte ordinaire sans fiche reçoit le même constat, sans interrupteur.
- **Sur sa propre fiche, un administrateur reste comme tout le monde** : le titre « Modifier mon
  profil », l'e-mail et l'établissement verrouillés.

### L'administrateur change l'e-mail et l'établissement

- **Deux champs de plus**, seulement quand un administrateur en mode admin modifie la fiche **d'une
  autre personne** : « E-mail » et « Établissement ». Une personne ne les change jamais sur sa
  fiche (l'e-mail la désigne, l'établissement décide de ce qui s'affiche), et le périmètre comme
  le choix de présence restent hors du widget.
- **L'adresse** est nettoyée et mise en minuscules ; elle doit avoir la forme d'une adresse e-mail
  (le même lien `mailto:` que celui des cartes doit pouvoir la porter) et **ne figurer sur aucune
  autre fiche** : l'adresse retrouve la personne, deux fiches ne la partagent pas. Le message
  nomme la personne quand sa fiche est visible dans l'annuaire (« Cette adresse est déjà utilisée
  par Camille Rousseau. »), sinon dit seulement « une autre fiche » : le nom d'une fiche masquée
  ne se dévoile pas. La règle est revérifiée à l'enregistrement, sur les lignes lues à ce
  moment-là (une adresse prise entre-temps : « Cette adresse e-mail est maintenant celle d'une
  autre fiche : rien n'a été modifié »).
- **L'établissement** se choisit parmi les **noms complets** (`Etablissements.nom_complet`, l'acronyme
  à défaut), obligatoire. Choisir un établissement qui n'a pas validé sa présence
  (`ok_pour_apparaitre`) affiche sous le champ : « Cet établissement n'a pas validé sa présence :
  la fiche ne sera pas visible dans l'annuaire », et la relecture le répète.
- **La relecture prévient** que l'adresse change dans `BDD`, pas dans la table `ACL` : une personne
  administratrice ou responsable d'établissement garde ses droits sur son ancienne adresse
  jusqu'à ce que `ACL` soit corrigée (le widget n'écrit jamais dans `ACL`).
- **Fermé par défaut.** `saveProfile()` refuse d'écrire l'e-mail ou l'établissement si la
  relecture n'a pas été préparée par un administrateur. Comme tout le mode admin, ce n'est qu'un
  verrou d'interface : seules les règles d'accès de Grist protègent les données
  (`GRIST_SETUP.md`, section 4).

### La modification de fiche, comme la maquette

- **La fenêtre.** Un bloc d'identité en tête (initiales, nom, e-mail, puis, à droite, le logo de
  l'établissement, ou sa pastille s'il n'en a pas) qui dit, pour une personne ordinaire, que son e-mail et son établissement ne se
  changent pas ici (« Verrouillé : l'e-mail et l'établissement sont liés à votre compte. Pour les
  corriger, contactez un administrateur. »), les champs dans l'ordre de la maquette
  (« Rôle dans le PUI » remplace « Rôle PUI »), un pied de fenêtre qui dit en une ligne ce qui
  va changer ou ce qui bloque, et le récapitulatif « Ce qui va changer » sous le formulaire.
  Les messages des champs commencent par une majuscule et disent quoi faire (« Un numéro
  français compte 10 chiffres, par exemple 05 56 78 90 12. »). Un brouillon sans prénom ni nom est
  refusé, et le dit sur les deux champs.
- **La relecture.** Une fenêtre plus large, avec la légende des repères, la carte « Avant » (« telle
  qu'elle est aujourd'hui ») et la carte « Après » (« telle qu'elle apparaîtra ») côte à côte, l'une
  sous l'autre dans un cadre étroit, puis un « Détail des changements ». Les repères de la carte
  « Après » sont ceux de la maquette : contour vert et pastille pour une ligne ajoutée ou modifiée,
  texte barré en rouge pour une ligne retirée, « + » devant un tag ajouté, tag retiré barré, contour
  autour du badge d'établissement qui change. Les pastilles et les mots cachés (« ajouté »,
  « retiré ») restent du texte, lu par les lecteurs d'écran.
- **Les avis de la relecture** ont les phrases de la maquette : « Votre établissement n'a pas validé
  sa présence : votre fiche reste masquée dans l'annuaire. », « Votre fiche est masquée de
  l'annuaire : vous n'avez pas accepté d'apparaître (interrupteur en haut de page). », et pour un
  administrateur qui déplace une fiche, « <Établissement> n'a pas validé sa présence : après
  cette modification, la fiche ne sera plus visible dans l'annuaire. ».
- **Les cartes.** Le bouton « ✎ Modifier » et l'étiquette « Votre fiche » passent sous la fonction,
  dans la colonne du nom, et ne touchent plus le badge d'établissement. Un titre (infobulle) dit
  à qui sert chaque bouton.
- **La confirmation.** Quand tout est enregistré, la fenêtre **se ferme** et un message apparaît en
  bas de l'écran six secondes (« Vos modifications sont enregistrées. », ou « La fiche de … est
  enregistrée. » pour un administrateur). Il est annoncé aux lecteurs d'écran par une zone `status`
  toujours présente, le message visible leur étant caché pour ne pas être lu deux fois. La
  fenêtre ne reste ouverte (« Fiche enregistrée ») que s'il reste quelque chose à lire : un champ
  que Grist n'a pas gardé, ou un annuaire qui n'a pas pu être rechargé.

- **Le bandeau « Ma présence » ne se laisse plus écraser.** Sur un téléphone (390 px), le texte du
  bandeau (le nom et « Vous apparaissez dans l'annuaire ») se laissait écraser par l'interrupteur
  « Apparaître dans l'annuaire » et se lisait mal : le texte garde une largeur de départ (150 px),
  c'est l'interrupteur, puis les boutons, qui passent à la ligne. Dans l'en-tête de la 1.14.0
  (dès 860 px), un administrateur a trois commandes au lieu de deux : « Mode admin » prend le coin
  de la première rangée, à droite du nom, pour que l'interrupteur garde sa largeur, sur une ligne,
  et que le bandeau reste à la hauteur du titre. Un test vérifie de 280 à 1 440 px que rien ne se
  recouvre ni ne se coupe.

### Écarts avec la maquette

Antoine a demandé que l'implémentation finale soit comme la maquette. Comparée à elle côte à côte,
à 1 280 et 390 px, la fenêtre de modification, la relecture, les repères, la bande « Mode admin » et
la confirmation lui sont conformes. Restent les écarts suivants, et leur raison :

- **La zone « Ma présence » de l'en-tête** garde le dessin de l'habillage de la 1.14.0 : le nom, la
  phrase d'état et l'interrupteur avec son étiquette, sur deux rangées (« Mode admin » dans le coin de
  la première). La maquette la montrait sur une seule rangée, avec un interrupteur sans texte. L'étiquette
  dit ce que fait l'interrupteur, ce qu'un lecteur d'écran et une personne qui découvre l'annuaire
  attendent ; cet en-tête est déjà en ligne.
- **Sur téléphone, les cartes de la relecture** ont la taille des vraies cartes, un peu plus grandes que
  sur la maquette (le texte des cartes est agrandi sous 600 px et sur écran tactile, 1.9.1) : la relecture montre exactement ce qu'on verra.
- **Les polices.** Le widget n'en charge aucune (page de sécurité) : il prend celle du poste, Inter
  quand elle y est installée. Les largeurs de texte varient donc légèrement d'un poste à l'autre ; les
  tests de mise en page passent avec une police plus large (DejaVu Sans, celle de la CI).
- **La photo de profil** (carte « Photo de profil » de la fenêtre, avatar sur les cartes) et **la fiche
  d'un établissement** (bouton « Modifier » du responsable) de la maquette ne sont pas dans cette version :
  elles arrivent dans les suivantes.

### Pour les développeurs

`constants.js` : `fieldsFor(admin)`, champs `admin`, `labelsFrom`, `required`, genre `'email'` et
`ETABLISSEMENT_NAMES` (les noms complets, lus par `grist-data.js` avec les autres libellés).
`profile.js` : `rightsFor(identity, { adminMode })`, `profileFormModel`/`diffProfile`/`rebaseChanges`
avec `{ admin }`, `diffProfile(…, { emailTaken })`, `NAME_REQUIRED`. `profile-save.js` :
`prepareReview(…, { admin })`, une seule lecture de `BDD` pour la relecture, `saveProfile()` fermé
par défaut. `presence.js` : `describeUnknownAccount()`, `describeHiddenFiche(status, { own,
etablissement })`. `account-ui.js` : bouton « Mode admin » (`aria-pressed`), `switchable: false`.
`preview.js` : l'établissement et l'e-mail font partie des lignes comparées. `main.js` : `toggleAdminMode()`,
`showToast()`, `emailTakenElsewhere()`. `profile-ui.js` : la fenêtre unique, ses étapes
(`editing`, `preparing`, `reviewing`, `saving`, `saved`) et `finish()`. Aucun nouveau module, aucune
table créée.

### Documentation et captures

Le guide utilisateur (« Modifier ma fiche », avec le mode admin), `GRIST_SETUP.md` (section 3 :
le mode admin, l'e-mail et l'établissement, la table `ACL`), `specs.md`, le guide développeur, la
sécurité, la maintenance et `TESTING.md` suivent. Les captures de la modification de fiche sont
refaites d'après la nouvelle fenêtre, et trois s'ajoutent : la confirmation, le mode admin et la
fiche d'une autre personne modifiée par un administrateur.

### Tests

**555 tests** (dont 187 dans un vrai navigateur, optionnels sans Playwright) contre 506 (dont 167)
à la sortie de la 1.14.1.

- *Mode admin* : éteint à l'ouverture, un administrateur ne voit « Modifier » que sur sa fiche ; allumé,
  sur toutes les cartes ; le bouton s'actionne au clavier, annonce son état (`aria-pressed`) et garde
  le focus quand les cartes sont redessinées ; il reste allumé quand l'annuaire est relu ; un
  administrateur sans fiche le trouve dans un bandeau sans interrupteur de présence ; un bouton
  « Modifier » forcé à la main sur la fiche d'un autre, mode éteint, n'ouvre rien. `rightsFor()` :
  le droit d'administrateur n'existe qu'avec un mode exactement `true` et un compte qui est
  administrateur.
- *E-mail et établissement* : les deux champs n'existent que pour un administrateur qui modifie la
  fiche d'une autre personne (`profileFormModel`, `diffProfile`, `rebaseChanges`, `prepareReview`,
  `saveProfile` les ignorent ou les refusent sinon, quoi que contienne le brouillon) ; adresse mal
  formée, trop longue, prise par une autre fiche (en ignorant la casse, y compris quand le formulaire
  ne le savait pas), vidée, lue comme une formule par un tableur ; établissement jamais vidé ni
  inconnu ; une adresse prise entre la relecture et l'enregistrement n'est pas écrite ; un
  changement concurrent de ces colonnes ramène à la relecture ; tout s'écrit en **une seule**
  `UpdateRecord` ; un établissement qui n'a pas validé sa présence retire la fiche de l'annuaire, ce
  que la relecture dit d'abord.
- *Fidélité à la maquette* : confirmation par message (délai de six secondes mesuré avec l'horloge du
  navigateur, remplacée et relancée par un second enregistrement, annoncée aux lecteurs d'écran), la
  fenêtre qui reste ouverte quand Grist n'a pas tout gardé ou que l'annuaire ne se recharge pas, les
  phrases de chaque message, la légende, les deux colonnes, les repères de la carte « Après », le
  bouton « Modifier » rangé sous la fonction sans toucher le badge d'établissement, le titre « Modifier
  mon profil » conservé sur sa propre fiche, et `describeUnknownAccount()` (adresse inconnue,
  administrateur sans fiche, colonne `email` absente de `BDD`).
- *Habillage et fenêtre de modification* : le logo de l'établissement dans le bloc d'identité de
  la fenêtre (pastille quand il n'a pas de logo, ou quand le fichier manque), le bandeau « Ma
  présence » de l'en-tête de 280 à 1 440 px (rien ne se recouvre, l'interrupteur garde sa largeur)
  et les deux colonnes de la relecture, que le test des logos retrouve.
- Les tests de la 1.12.0 qui décrivaient l'ancienne fenêtre (textes, étapes, sélecteurs) sont
  réécrits pour la nouvelle ; aucun n'a été supprimé sans remplaçant.

## 1.14.1 — Champ de recherche nommé, anneau de focus visible au clavier

Premier des six « gains rapides » de l'audit UI/UX (Antoine a lancé le lot le 12 octobre
2026, un gain par version). Deux non-conformités d'accessibilité (WCAG 2.2 AA) levées sur la
recherche, **sans rien changer à l'aspect de la page pour qui n'utilise que la souris** (constats
U13 et U14 de l'audit).

- **Le champ de recherche a un nom.** Dans l'arbre d'accessibilité de Chromium, le champ n'avait
  aucun nom : son `<label>` ne contenait que l'icône de loupe, masquée aux lecteurs d'écran, et
  l'invite grisée (`placeholder`) n'est pas un nom fiable. Il porte maintenant
  `aria-label="Rechercher par nom ou prénom"`, qui reprend le texte affiché dans le champ
  (« Rechercher par nom ou prénom… ») : le nom que dit un lecteur d'écran ou qu'épelle une commande
  vocale (« cliquer sur Rechercher par nom ou prénom ») est celui qu'on lit à l'écran (WCAG 2.5.3).
  C'était le seul contrôle de la page sans nom ; la recherche à l'intérieur d'un menu de filtre
  (« Rechercher dans Compétences ») en avait déjà un.
- **On voit où l'on est au clavier.** Le champ de recherche supprimait son anneau de focus
  (`outline: 0`) sans le remplacer : tabuler jusqu'à lui ne montrait rien (0 pixel de différence
  entre les captures avant et après, mesuré). Un anneau violet de 2 px entoure maintenant le cadre
  entier, loupe comprise, en suivant ses coins arrondis (`.search-box:focus-within`) ; comme pour
  tout champ de saisie, il s'affiche aussi quand on clique dans le champ. La recherche à
  l'intérieur d'un menu avait seulement une bordure violette de 1 px (4,4:1) : elle reçoit le même
  anneau, en plus de sa bordure.
- **Un seul anneau pour tous les contrôles**, défini une fois en tête de `style.css`
  (`:where(button, a, input, select, textarea, summary, [tabindex]):focus-visible` : 2 px, violet
  `#6257d9`, à 2 px du bord). Avant, les contrôles sans règle propre gardaient l'anneau par défaut du
  navigateur, qui varie d'un navigateur à l'autre et n'a pas été pensé pour ce thème. Le violet fait 5,4:1
  sur blanc (3:1 exigés pour un indicateur de focus, WCAG 1.4.11). L'anneau commun n'ayant aucune
  spécificité (`:where()`), les règles propres aux contrôles qui en avaient déjà une (la
  flèche des domaines, « ✎ Modifier », « Modifier mon profil », les champs des fenêtres) gardent la leur ;
  à la souris, il n'apparaît pas (`:focus-visible`), sauf dans un champ de saisie.
- **Pour les développeurs** : une section « Accessibilité » dans `docs/developpeurs.md` (noms accessibles,
  anneau de focus, ce qui reste à vérifier), `tests/support/contrast.mjs` (rapport de contraste WCAG
  à partir des couleurs calculées par le navigateur, que les gains suivants réemploient) et la section 15
  de `TESTING.md` (contrôle à jouer au clavier et au lecteur d'écran).
- **Tests** : 506 tests (167 dans un vrai navigateur, optionnels sans Playwright). Nouveau fichier
  `tests/accessibility.test.mjs` (6 tests) : rapports de contraste de référence (sans navigateur) ; une
  garde sur les feuilles de style, qui refuse tout nouveau `outline: 0` ou `outline: none` non déclaré avec sa
  raison (sans navigateur) ; le champ de recherche nommé par son rôle, et dont le nom reprend le texte visible ;
  aucun contrôle sans nom accessible dans l'arbre d'accessibilité (`ariaSnapshot()`), page au repos puis menu
  ouvert avec un domaine déplié ; le parcours complet à la tabulation, où chaque arrêt doit changer de
  capture avec et sans focus, porter un anneau plein de 2 px au moins et de 3:1 au moins ; le même parcours dans
  un menu ouvert (recherche, cases, flèches de détail).
- **Contrôle négatif.** Cinq modifications volontaires (nom retiré du champ, anneau du cadre retiré,
  `outline: 0` rétabli sur la recherche des menus, anneau commun retiré, anneau ramené à 1 px) ont été
  essayées une à une, le code étant remis en état après chacune : chacune fait échouer au moins un des
  nouveaux tests.
- **Pas encore essayé avec un vrai lecteur d'écran** (NVDA, VoiceOver, TalkBack), ni dans Firefox et Safari :
  section 15 de `TESTING.md`. Restent ouverts dans l'audit, pour d'autres lots : la sémantique des menus
  de filtres (`aria-expanded`, Échap pour les fermer), l'ordre de tabulation dans les menus et la région que
  les lecteurs d'écran relisent (toute la grille de cartes, `aria-live`).

## 1.14.0 — Habillage du PUI : logos des établissements, financeurs et bandeau des fondateurs

Le PUI est le consortium de tous ses établissements fondateurs : il n'a pas d'identité
graphique propre, ce sont leurs logos qui l'habillent. Les logos sont stockés dans le
document Grist (pièces jointes) : ni le dépôt ni le widget n'en contiennent. **Tout est
facultatif** : sans les colonnes ni la table décrites plus bas, le widget montre les noms à la
place des logos (la pastille de toujours sur les cartes, les fondateurs validés en texte dans
le bandeau du bas, pas de financeurs en tête de page) et ne demande aucun jeton à Grist.

- **Sur les cartes : le logo de l'établissement, seul** (le nom ne s'affiche, dans une
  pastille, que si Grist n'a pas de logo pour lui). Un clic dessus filtre sur
  l'établissement, comme la pastille ; on l'atteint au clavier ; le nom est son texte
  alternatif et son infobulle. Plus haut qu'une pastille, le logo couvre les deux rangées du
  nom et de la fonction, comme l'avatar : le nom reste centré sur l'avatar et rien ne passe
  sous le logo.
- **Un seul bandeau en haut** (limiter la place prise, demande d'Antoine) : le titre et le
  compteur à gauche, les **financeurs** discrets au centre (la phrase « Projet financé par
  l'État dans le cadre de France 2030 » et leurs logos, **affichés en niveaux de gris** quelle
  que soit la version déposée dans Grist, comme sur la maquette ; le rond du bandeau du bas
  garde ses couleurs), la zone « Ma présence » et « Modifier mon profil » à droite, devenue
  compacte. Selon la largeur du cadre Grist : sous 860 px tout s'empile ; de 860 à 1 179 px,
  le titre à gauche et à droite les financeurs au-dessus du profil ; à partir de 1 180 px,
  les trois côte à côte, la phrase de financement ne s'ajoutant qu'à partir de 1 320 px (elle
  reste lue par les lecteurs d'écran). Les seuils laissent de la marge avec une police plus
  large que prévue (celle de la CI).
- **Tout en bas : le bandeau des fondateurs.** Les logos des établissements fondateurs qui
  ont validé leur apparition, dans l'ordre de la colonne `ordre_bandeau` (celui du bandeau
  fourni par le PUI), le rond « France 2030 » qui le ferme (le financeur de ce nom) et la
  phrase de financement, dont le nom du PUI renvoie à la page du projet. Une infobulle donne
  le nom complet de chaque établissement. Sous 560 px de largeur utile, les logos se
  répartissent sur quatre colonnes au lieu de huit.
- **Un poids visuel voisin.** Un emblème carré, une bannière large et une signature haute
  ne se règlent pas à la même hauteur : le widget vise une **surface** par logo, répartie
  selon les proportions du fichier puis bornée en largeur et en hauteur (`logoSize()`). Les
  logos apparaissent en fondu une fois chargés, sans cadre cassé ni texte qui clignote.
- **Quand un logo manque, le nom le remplace**, sans bandeau rouge : fichier absent,
  supprimé ou illisible (cet établissement seulement), jeton refusé par Grist ou version de
  Grist sans cette méthode (tous les logos, un seul avertissement `[LOGOS]` par série
  d'échecs). Une table `Financeurs` absente ne produit aucun message : l'en-tête n'a
  simplement pas de financeurs.
- **À faire dans Grist** (`GRIST_SETUP.md`, étape 5) : dans `Etablissements`, les colonnes
  `logo` (Pièces jointes) et `ordre_bandeau` (Numérique) ; si l'on veut des financeurs, une
  table `Financeurs` (`nom`, `logo`, `ordre`) ; puis un fichier par cellule, de préférence un
  SVG ou un PNG sur fond transparent, rogné au plus près. Modifier ces tables ne prévient pas
  le widget : recharger la page. **La table `Financeurs` est la seule table qu'il faut créer, à
  la main ; le widget ne l'écrit jamais.** Les financeurs ne sont pas des établissements : les
  ranger dans `Etablissements` les ferait apparaître dans le filtre « Établissement » et dans
  les règles de visibilité.
- **Comment le widget lit les fichiers.** Il lit les identifiants des pièces jointes
  (`['L', 12]`), demande à Grist un **jeton d'accès en lecture seule**
  (`docApi.getAccessToken({ readOnly: true })`, la méthode que donne la documentation de
  Grist) et pose dans des balises `<img>` des adresses de la forme
  `<adresse de l'API>/attachments/<identifiant>/download?auth=<jeton>`. Le jeton est demandé
  une seule fois pour toutes les images, renouvelé 30 secondes avant son expiration, redemandé
  une fois quand une image échoue (page restée ouverte), et jamais plus d'une fois toutes les
  30 secondes après un refus. Aucune requête `fetch` n'est ajoutée au code.
- **Sécurité** (`docs/securite.md`, nouvelle section « Les logos et le jeton d'accès aux
  pièces jointes »). Le jeton n'est **pas limité aux pièces jointes** : tant qu'il est valable
  (quelques minutes), qui le détient peut lire le document avec les droits de la personne
  connectée, jamais l'écrire. Il se trouve dans l'adresse de chaque logo (onglet Réseau des
  outils du navigateur ; le navigateur écrit lui-même cette adresse dans sa console quand un
  logo ne se charge pas : **ne pas partager de capture de la console ni de l'onglet Réseau**).
  Le widget le garde en mémoire seulement, ne le journalise jamais ni ne l'envoie ailleurs, et
  n'envoie pas l'adresse de la page avec la demande d'image (`referrerPolicy="no-referrer"`).
- **Pas encore essayé dans un vrai Grist.** Les tests simulent la réponse de Grist ; la
  section 14 de `TESTING.md` est le contrôle à jouer sur une copie du document (jeton, adresses
  des images, droits d'un compte Lecteur, expiration du jeton, mise en page).
- **Pour les développeurs** : `branding.js` (ce qu'on montre : fondateurs, financeurs, rond,
  logo de chaque établissement, taille des logos ; sans DOM), `attachments.js` (le jeton et
  l'adresse de chaque fichier ; sans DOM) et `branding-ui.js` (les images et les deux
  bandeaux) sont nouveaux ; `loadDirectory()` renvoie aussi les lignes brutes d'`Etablissements`
  et de `Financeurs` (table facultative, absente sans message) ; `render.js` dessine le logo
  d'une carte, y compris dans la relecture avant/après ; `constants.js` gagne `BRANDING`,
  `BAND_LOGO`, `FUNDER_LOGO`, `CARD_LOGO` et `PUI_URL`. `tests/support/fake-attachments.mjs`
  sert des pièces jointes au faux Grist des tests navigateur et le faux Grist sait répondre à
  `getAccessToken`.
- **Démonstration et captures.** `docs/demo/logos-fictifs.mjs` dessine des logos **inventés**
  (de proportions variées) pour les établissements et financeurs imaginaires : aucun logo
  réel n'entre dans le dépôt public. `?sanslogos` simule un Grist qui refuse le jeton. Toutes
  les captures de `docs/images/` sont régénérées, avec deux nouvelles (`bandeau-fondateurs.png`,
  `sans-logos.png`).
- **Tests** : 499 tests (164 dans un vrai navigateur, optionnels sans Playwright), dont les
  nouveaux fichiers `tests/branding.test.mjs`, `tests/attachments.test.mjs`,
  `tests/branding-e2e.test.mjs` et `tests/branding-layout.test.mjs` (mise en page de 320 à
  1 920 px, logos de formes variées, en-tête aux trois largeurs, bandeau qui se replie). Un
  nouveau test vérifie que le widget n'écrit ni le jeton ni l'adresse d'un logo dans la
  console, et `tests/docs.test.mjs` vérifie désormais que le schéma des imports de la
  documentation développeur est exactement celui du code et que la page de sécurité cite
  `getAccessToken`, la nouvelle méthode de l'API de Grist qu'emploie le widget.
- **Contrôle négatif.** Quinze modifications volontaires du code des logos (fondateur sans
  validation, ordre 0 accepté, rond cherché par son nom exact, jeton non renouvelé avant
  son expiration, jeton demandé en écriture, aucun délai d'attente, adresse de la page
  envoyée avec l'image, logos des cartes chargés tout de suite, nouvelle tentative sans fin,
  jeton non encodé, bornes de taille inversées, jeton redemandé à chaque image, échec qui
  ne retarde pas la demande suivante, logo du dernier fichier au lieu du premier, financeurs
  sans ordre) ont été essayées une à une, le code étant remis en état après chacune :
  chacune fait échouer au moins un test. La « nouvelle tentative sans fin » n'en faisait
  échouer aucun ; un test a été ajouté pour elle. Les tests de mise en page ont aussi été
  rejoués avec DejaVu Sans seule, la police de remplacement de la CI, plus large que celle du
  développement, ce qui a conduit à des seuils d'en-tête avec de la marge et à une zone
  « Ma présence » qui ne change pas de hauteur quand la police est large.

## 1.13.0 — Les domaines dans le menu Compétences : un seul menu, une double recherche

Le filtre « Domaines » de la 1.9.0 (un second bouton à côté de « Compétences ») est
retiré, à la demande d'Antoine : les domaines (les compétences macro) sont désormais
les **groupes du menu « Compétences »**, qui se cherche à deux niveaux, par domaine ou
par compétence. Les données Grist, les cartes et les tags ne changent pas.

- **Un seul bouton, sept filtres.** « Domaines » disparaît de la barre d'outils. Le menu
  « Compétences » range ses compétences par domaine (domaines triés, « Autres » en
  dernier pour les compétences que `Macro_competences` ne classe pas), chacun replié
  au départ. À droite d'un domaine, le nombre de cartes qui ont **au moins une**
  compétence de ce domaine (une personne qui en a deux n'est comptée qu'une fois).
- **Cocher un domaine coche toutes ses compétences.** La flèche à droite du domaine
  déplie le détail, pour n'en choisir que quelques-unes ; la case du domaine est alors
  à moitié cochée (état indéterminé), un clic la complète, un second décoche tout. La
  case d'un domaine n'est qu'un raccourci : il n'y a qu'**une** sélection, faite de
  compétences, et la case est déduite de ce qui est coché.
- **Recherche à deux niveaux.** Le champ du menu (« Domaine ou compétence… ») trouve un
  domaine comme une compétence, sans tenir compte des accents ni des majuscules : un
  domaine dont le nom correspond reste avec **toutes** ses compétences, une compétence
  qui correspond reste sous son domaine. Pendant la recherche tout est déplié (les
  flèches disparaissent) ; vider le champ rétablit l'état précédent. La recherche
  ne coche rien.
- **À l'ouverture du menu**, les domaines qui contiennent une valeur cochée passent en
  tête, la valeur cochée en tête de son domaine, et un domaine coché en partie s'ouvre
  de lui-même. Rien ne se déplace pendant qu'on coche : la ligne qu'on vient de cocher
  reste sous les yeux.
- **Le badge du bouton compte un domaine entier pour un.** Cocher un domaine de douze
  compétences affiche « 1 », pas « 12 » ; un domaine coché en partie compte ses
  compétences cochées une à une, et une compétence écrite sous deux domaines une seule
  fois.
- **Ce qui change pour qui utilisait « Domaines ».** Tout est désormais un OU dans le
  menu, comme dans tous les autres : un domaine et une compétence d'un **autre** domaine
  cochés ensemble montrent les personnes de l'un *ou* de l'autre. Le cumul de la 1.9.0
  (un domaine ET une compétence, qui ne gardait que les personnes ayant les deux) n'existe
  plus ; pour restreindre à une compétence d'un domaine, on coche cette compétence seule.
  Une étiquette de compétence cliquée sur une carte coche la compétence, comme avant ; le
  domaine passe à moitié coché (ou coché si c'est sa seule compétence).
- **Compteurs.** Le nombre d'un domaine est calculé avec le reste des critères (recherche,
  interrupteurs Fondateurs/Partenaires, autres menus) mais sans le menu Compétences
  lui-même, comme le nombre de chaque option : cocher une compétence ne change pas celui
  de son domaine. Un seul passage sur les contacts compte compétences et domaines.
- **Menu plat de repli.** Si Grist ne donne aucun domaine (colonne `Macro_competences`
  absente ou table illisible), le menu Compétences reste complet mais à plat, sans domaines,
  et le bandeau d'état prévient comme avant.
- **Accessibilité.** De vraies cases à cocher (« partielle » annoncée par les lecteurs
  d'écran), une flèche qui est un bouton (`aria-expanded`, `aria-controls`, « Détail de
  <domaine> »), le champ de recherche annoncé « Rechercher dans Compétences ». Le repli passe
  par une classe CSS : l'attribut `hidden` est forcé en `display: none !important`.
- **Mise en page.** Un nom de compétence très long, sans point de coupure, passait hors du
  menu : il passe à la ligne (`overflow-wrap: anywhere`), dans tous les menus. Au tactile,
  la flèche et la case de domaine ont la taille des autres cibles.
- **Pour les développeurs.** `constants.js` : `grouping` (inverse de `groups`) sur la
  catégorie « Compétences », `macro` n'a plus de bouton. `filters.js` : `menuGroups()`,
  `groupState()`, `toggleGroup()`, `selectionCount()` ; `computeFilterCounts()` compte
  aussi le regroupement d'un filtre. `render.js` : `buildGroupedMenu()`, `buildGroup()`,
  `searchGroups()`, `settleGroupedMenu()`. `main.js` : `toggleFilterGroup()`. Aucun nouveau
  module, aucune table créée.
- **Documentation et captures.** Le guide utilisateur passe à sept filtres et explique le
  menu ; le guide développeur, la maintenance, `TESTING.md` (section 3, spécifique
  Compétences par domaine), `specs.md` et `grist_structure.txt` suivent. Les captures sont
  régénérées : la barre d'outils change, deux images nouvelles montrent le menu groupé et
  sa recherche, `filtre-menu.png` montre un menu à plat.
- **Tests** : 406 tests (dont 124 dans un vrai navigateur, optionnels sans Playwright) contre
  376 (dont 110) avant ce lot. Les tests du filtre « Domaines » séparé sont remplacés par ceux
  du menu groupé, qui couvrent le rangement des domaines (ordre, « Autres » en dernier,
  orthographes mêlées, menu plat), les états d'un domaine, cocher un domaine entier, le badge,
  les compteurs, et dans Chromium le parcours complet (domaine entier, détail, case partielle,
  recherche à deux niveaux, ouverture réordonnée, étiquette de carte, Réinitialiser,
  accessibilité, reconstruction des menus quand Grist change un libellé) et la tenue du menu de
  280 à 1 920 px, y compris sans la police Inter, comme dans la CI. Contrôle négatif : 52 modifications du code
  ont été essayées une à une ; les tests en ont détecté 50 (dont 3 après l'ajout de tests que
  ce contrôle a montrés manquants) et les 2 autres sont sans effet visible, les nombres posés à
  la construction des menus étant aussitôt recalculés à l'affichage des cartes.

## 1.12.0 — Modifier sa fiche, directement, avec une relecture avant/après

Une personne connectée peut modifier sa propre fiche, et un administrateur celle de
n'importe qui. Les modifications s'appliquent tout de suite : **aucune validation par
un administrateur, aucun historique tenu par le widget, aucune table créée**. Avant
d'enregistrer, une fenêtre de relecture montre la carte avant et la carte après, avec
ce qui change repéré dans la carte « après ».

- **Où cliquer.** Un bouton « ✎ Modifier » apparaît sur les cartes que la personne
  peut modifier : la sienne (marquée « Votre fiche ») et, pour un administrateur,
  toutes. Le bandeau « Ma présence » ajoute « Modifier mon profil », y compris pour
  une personne qui n'apparaît pas dans l'annuaire. Quand plusieurs lignes portent la
  même adresse, le bandeau ne le propose pas (chaque carte garde le sien).
- **Qui peut quoi.** « Sa fiche » est la ligne de `BDD` dont `email` est l'adresse de
  la personne connectée (identité de la 1.11.0, sans tenir compte de la casse ni des
  espaces). Un administrateur (case `admin` d'`ACL`) peut modifier toutes les fiches
  affichées. Sans identité fiable (pas de table-sonde, compte Lecteur…), aucun bouton.
  C'est un verrou d'interface : seules les règles d'accès de Grist protègent les
  données (`GRIST_SETUP.md`, étape 4, réécrite pour ce cas).
- **Ce qui se modifie** : prénom, nom, fonction, téléphone, rôle dans le PUI, et les
  listes Instances, Actions, GT, Compétences, Communautés et Tâches (pastilles à
  cocher, rangées par domaine pour les compétences, avec une recherche au-delà de
  douze valeurs). **Jamais** l'adresse e-mail, l'établissement ni le périmètre (ils
  décident de qui apparaît : affaire des administrateurs, dans Grist), ni le choix de
  présence (le bandeau « Ma présence »). Un texte est nettoyé, refusé s'il commence par
  `=`, `+`, `-` ou `@` (une formule pour un tableur) ou dépasse 200 caractères ; un
  numéro doit être un numéro français à 10 chiffres, remis en forme en quittant le
  champ.
- **La relecture.** « Relire mes modifications » affiche la carte « Avant » (la fiche
  telle qu'elle est maintenant dans Grist) à côté de la carte « Après » (exactement
  ce qui sera écrit, enrichi comme le fait l'annuaire), chacune avec sa légende
  (« telle qu'elle est aujourd'hui », « telle qu'elle sera »). Dans « Après », une ligne
  de texte modifiée est mise en relief avec une pastille écrite (« modifié », « ajouté »
  ou « supprimé » : la couleur n'est jamais le seul repère), un tag ajouté porte un
  « + », un tag retiré reste visible, barré ; chaque repère est aussi dit en texte aux
  lecteurs d'écran. Dessous, la liste « Ce qui change ». Quand la fiche ne figure pas
  dans l'annuaire (la personne n'a pas accepté d'apparaître, ou son établissement n'est
  pas validé), la relecture le dit, avec la raison. Rien n'est écrit avant « Valider » ;
  « Retour » ramène au formulaire avec le brouillon intact.
- **Une écriture sûre.** Une seule action Grist (`UpdateRecord`) sur la seule fiche
  concernée : tout ou rien. Les valeurs sont calculées sur la fiche telle qu'elle est
  **au moment d'écrire** : une liste s'obtient en retirant puis en ajoutant, si bien
  qu'un tag ajouté entre-temps par un autre, ou une valeur que le formulaire ne montre
  pas (une ligne sans libellé), n'est jamais perdu. Si les champs touchés ont changé
  dans Grist depuis la relecture, **rien n'est écrit** : la fenêtre revient à la
  relecture avec ce que Grist contient et un avis ; ce que les autres ont changé dans
  d'autres champs est conservé. Le bouton est gelé pendant l'écriture (un double clic
  n'écrit qu'une fois) et Échap ne ferme pas la fenêtre. Ensuite l'annuaire est relu
  et le widget vérifie que Grist a gardé ce qu'on lui a demandé.
- **Les échecs sont dits, jamais muets** : écriture refusée par une règle d'accès,
  colonne à formule, fiche supprimée entre-temps, lecture impossible, liste qui
  contient autre chose que des identifiants de ligne, fiche qui n'aurait plus ni
  prénom ni nom : un message en français, rien ne change, le brouillon reste.
- **Le téléphone s'écrit dans la forme de sa colonne** : un nombre pour une colonne
  numérique (le 0 initial est rétabli à l'affichage), un texte sinon. Le widget lit
  pour cela le type des colonnes dans les métadonnées de Grist (`_grist_Tables_column`) ;
  s'il ne peut pas, il suit la forme de la cellule actuelle.
- **Accessibilité.** Vraie boîte de dialogue modale (`<dialog>`) : le reste de la page
  est inerte et le focus ne s'y échappe pas ; le titre de chaque étape est annoncé ;
  Échap prévient avant d'abandonner des modifications, un second appui ferme ; à la
  fermeture, le focus revient au bouton d'origine, même quand les cartes ont été
  redessinées. Sur un téléphone la fenêtre occupe l'écran et les deux cartes sont
  l'une sous l'autre.
- **Aucune table créée, aucun historique.** Le widget ne crée ni table ni colonne. La
  table-sonde `Annuaire_Sonde` de la 1.11.0 reste la seule table dont il dépende : elle
  se crée à la main, car c'est la seule façon de connaître l'adresse de la personne
  connectée. Le travail de validation par un administrateur (file de demandes), écarté
  par décision d'Antoine, est conservé sur la branche `archive/demandes-validation-administrateur`.
- **À faire dans Grist** : voir `GRIST_SETUP.md` : toutes les colonnes que le widget
  écrit doivent être des colonnes de données, et les règles d'accès (étape 4) doivent
  empêcher quiconque de modifier la fiche d'un autre, ou `email`, `Etablissement` et
  `perimetre`.
- **Pour les développeurs** : `profile.js` (droits par fiche `rightsFor`, modèle du
  formulaire, calcul des changements et leur description), `profile-save.js` (relecture
  `prepareReview`, écriture `saveProfile`, détection d'un changement concurrent),
  `preview.js` (carte « avant », carte « après », ce qui les distingue), `schema.js`
  (types des colonnes), `profile-ui.js`, `changes-ui.js` et `dom.js` (la fenêtre) et
  `dialogs.css` sont nouveaux ; `render.js` sait dessiner une carte de relecture
  (`renderPreviewCard`) et le bouton « Modifier » ; `grist-data.js` ajoute `displayName()`
  et `findById()` à l'index des personnes ; `presence.js` exporte `classifyWriteError()`.
  `tests/support/browser.mjs` regroupe l'outillage des tests navigateur (`e2e.test.mjs`
  l'utilise désormais) et le faux document Grist sait refuser une ligne précise
  (`denyRows`) et cacher les tables `_grist_*` de `listTables()`.
- **Mise en page.** Dans un cadre de 280 px (le plus étroit que mesure `tests/responsive.test.mjs`),
  l'interrupteur du bandeau « Ma présence » débordait de 2 px quand une personne était
  identifiée : il se resserre désormais, son texte passe à la ligne. Les boutons du pied
  de la fenêtre passent eux aussi à la ligne au lieu de sortir du cadre.
- **Tests** : 371 tests (110 dans un vrai navigateur, optionnels sans Playwright), dont
  144 pour ce lot : construction des écritures (listes calculées sur la fiche
  actuelle, téléphone numérique ou texte), relecture, conflit concurrent, refus, cartes
  avant/après, avis « fiche masquée », et le parcours complet dans Chromium, de 280 à
  1 100 px de large. Contrôle négatif : 58 modifications du code (signature de conflit
  non comparée, liste écrite sans les valeurs actuelles, retrait ignoré, colonne en trop
  écrite, carte « après » identique à « avant », bouton sur toutes les cartes, Échap
  sans avertissement, pastille manquante, boutons qui débordent…) ont été essayées :
  56 font chacune échouer au moins un test ; les deux autres ne changent rien de visible
  (une copie de brouillon que la fenêtre refait à chaque ouverture, un avis de champ
  déplacé que le message général remplace).

## 1.11.0 — « Ma présence » : la personne connectée choisit d'apparaître ou non

Une personne connectée à Grist voit, au-dessus des filtres, un bandeau qui lui dit
si elle apparaît dans l'annuaire et lui laisse l'activer ou la retirer d'un clic.
L'interrupteur écrit `Accepte_apparaitre` sur sa ligne de `BDD`, et seulement cette
case.

- **Qui est connecté.** L'API des widgets Grist ne donne pas l'adresse e-mail de la
  personne : le widget emploie la technique de `publipostage+`, une table-sonde
  `Annuaire_Sonde` dont la formule de déclenchement `user.Email` est calculée par
  Grist à la création d'une ligne. À chaque chargement, le widget ajoute une ligne,
  la relit par son identifiant (jamais « la dernière ») puis la supprime. La même
  ligne dit si la personne est administrateur, d'après `ACL` : la valeur est
  calculée par Grist, jamais déclarée par le navigateur.
- **Dans le doute, personne n'est identifié.** Sans table-sonde, sans adresse
  renvoyée par la formule, si Grist refuse l'écriture, ou pour un compte Lecteur
  (cadre `?readonly=true` : le widget n'essaie même pas d'écrire), il n'y a pas de
  bandeau et rien d'autre ne change. L'identité ne retarde ni ne casse jamais
  l'annuaire. La console dit pourquoi (`[IDENTITE] …`) sans jamais écrire d'adresse.
- **Retrouver sa fiche** : par `BDD.email`, sans tenir compte de la casse ni des
  espaces. Aucune ligne ne porte l'adresse (ou `BDD` n'a pas de colonne `email`) :
  pas de bandeau, la console l'explique. Une adresse portée par plusieurs lignes : le
  choix s'applique à toutes (un retrait vaut partout), la console le signale.
- **Ce qu'on dit à la personne**, dans ses mots : elle apparaît (avec, pour un
  partenaire, la mention de l'interrupteur « Partenaires ») ; elle n'apparaît pas ;
  ou elle a accepté mais reste masquée, avec la ou les raisons (pas de périmètre,
  pas d'établissement, établissement inconnu, non validé, ni fondateur ni
  partenaire, ni nom ni prénom). Ce verdict suit les mêmes critères que
  l'annuaire : un test le vérifie ligne par ligne.
- **Un interrupteur fiable.** Gelé pendant l'écriture (un double clic n'écrit
  qu'une fois) ; une seule action atomique, même pour plusieurs lignes ; puis
  l'annuaire est relu, si bien que l'interrupteur et les cartes montrent ce que
  Grist a vraiment enregistré, pas ce qu'on espérait. Écriture refusée par une
  règle d'accès, ou colonne à formule : message clair en français, rien ne change.
- **Un verrou d'interface, pas une sécurité.** N'importe qui peut contourner
  l'interface depuis la console du navigateur ; seules les règles d'accès de Grist
  protègent les données (`GRIST_SETUP.md`, étape 4).
- **À faire dans Grist** : voir `GRIST_SETUP.md` : `Accepte_apparaitre` en colonne de
  données, la table `Annuaire_Sonde`, la case `admin` d'`ACL`.
- **Pour les développeurs** : `loadDirectory` renvoie aussi `people`, l'index de
  toutes les lignes de `BDD` par adresse (`findByEmail`) ; `main.js` isole
  `reloadDirectory()` ; `identity.js`, `presence.js` et `account-ui.js` sont
  nouveaux ; `tests/support/fake-grist.js` est un faux document Grist qui sert aux
  tests Node et au test navigateur (lectures, écritures atomiques, formules
  déclenchées de la sonde, pannes, écritures refusées).
- **Tests** : 188 tests (136 unitaires, 1 règle du projet, 51 dans un vrai
  navigateur dont 17 pour ce lot). Contrôle négatif : huit modifications du code
  (accord compté sur une seule fiche, `true` écrit à tout coup, Lecteur qui tente
  d'écrire, `admin` accepté pour toute valeur vraie, ligne de sonde non retirée,
  adresse non vérifiée, adresses comparées avec la casse, verdict sans l'accord
  de la personne) font chacune échouer de 1 à 3 tests.

## 1.10.0 — Consentement individuel : seules les personnes qui l'ont accepté apparaissent

Un contact ne s'affiche plus que si la personne a accepté d'apparaître
(`BDD.Accepte_apparaitre`, une case à cocher), en plus des règles existantes :
périmètre renseigné, établissement validé (`ok_pour_apparaitre`) et fondateur
ou partenaire. Les deux accords sont indépendants : l'établissement ne remplace
pas celui de la personne, et celui de la personne ne contourne pas
l'établissement.

- **Seul `true` vaut accord.** Une case décochée, vide, `0` ou un texte ne
  suffisent pas : dans le doute, la personne n'apparaît pas.
- **Colonne obligatoire.** Si `Accepte_apparaitre` n'existe pas dans `BDD`, le
  widget affiche une erreur explicite (« colonne « Accepte_apparaitre » absente
  de la table BDD ») et aucune carte : jamais l'annuaire de tout le monde faute
  de pouvoir vérifier l'accord.
- **Annuaire vide expliqué.** Si personne n'a accepté, le bandeau le dit
  (« Personne n'a accepté d'apparaître : Accepte_apparaitre n'est coché pour
  aucun contact… ») au lieu de laisser un « 0 contact » muet. Des refus
  individuels, eux, ne sont pas une anomalie : pas de bandeau.
- **Console.** `[CONSENTEMENT] n/m contact(s) du périmètre masqué(s)` donne le
  nombre de personnes masquées, jamais leurs noms ni leurs adresses.
- **À faire dans Grist avant de fusionner** : `Accepte_apparaitre` doit être une
  colonne de données (type Bascule), pas une formule, et cochée pour les
  personnes qui doivent figurer dans l'annuaire. Tant qu'elle ne l'est pour
  personne, l'annuaire est vide (avec son bandeau).
- **Tests** : 133 tests (98 unitaires, 1 règle du projet, 34 dans un vrai
  navigateur). Le jeu de données a deux personnes de plus (l'une a refusé, l'autre
  n'a pas répondu) ; toutes les autres ont accepté, pour que chaque règle de
  visibilité se teste seule. Contrôle négatif : retirer le filtre, ou accepter
  toute valeur « vraie », fait échouer 9 et 2 tests.

## 1.9.1 — Le widget s'adapte à la largeur de son cadre (responsive)

Le widget exigeait 980px de large (`body { min-width: 980px }`, « Pas de responsive »
dans `specs.md`). Or sa largeur est celle de la section Grist qui le porte : dans un
panneau étroit, sur une tablette ou un téléphone, la page défilait horizontalement
(660px de trop à 320px de large), les trois colonnes de cartes ne bougeaient pas, 7
menus de filtres sur 8 sortaient du cadre à 320px et le badge de l'établissement
recouvrait la fin du nom (jusqu'à 92px, et encore 52px à 1920px pour les noms les plus longs).
Mesuré de 320 à 1920px sur 30 contacts aux noms, adresses et tags très longs
(`tests/fixtures-responsive.mjs`).

À partir de 1400px, la mise en page est celle de la 1.9.0 : sur les 22 contacts
fictifs de `docs/demo`, 25 captures pleine page (1400, 1440, 1480, 1600 et 1920px ;
liste, recherche, interrupteur Partenaires, menu ouvert, état vide) et les 10
captures de la documentation sont identiques au pixel près, tout comme celles du jeu
chargé de `tests/fixtures-responsive.mjs` une fois ses noms raccourcis. Seuls
changent les noms qui passaient sous le badge et les textes sans point de coupure.

- **Cartes** : trois colonnes dès 840px, deux de 600 à 839px, une sous 600px (avant :
  trois colonnes de 240px au moins). Marges de 12px sous 600px, au lieu de 34px.
- **Barre d'outils** : sous 1400px, la recherche, les interrupteurs
  Fondateurs/Partenaires et « Réinitialiser » passent sur une première rangée et les
  filtres prennent toute la largeur dessous (à 1024px : 2 rangées de filtres au lieu
  de 4). Sous 600px, tout s'empile et s'étire d'un bord à l'autre : la recherche, les
  filtres, puis les interrupteurs.
- **Nom et badge de l'établissement** : ils partagent la même rangée de la carte, le
  nom ne passe plus dessous. Il peut tenir sur deux lignes au lieu d'être coupé par
  une ellipse ; la fonction garde, dessous, toute la largeur de la carte. Un nom, une
  fonction, un tag ou une adresse e-mail sans point de coupure revient à la ligne
  dans sa carte au lieu de la dépasser.
- **Menus de filtres** : un menu plus large que le cadre (270px) est réduit à sa
  largeur, et `keepMenuInView()` (`render.js`) décale un menu ouvert vers la gauche
  juste assez pour qu'il reste dans le cadre. Dans un cadre large, il ne bouge pas :
  il s'ouvre sous son bouton, comme avant.
- **Petit écran, écran tactile** : sous 600px ou avec un écran tactile (`pointer:
  coarse`), le texte des cartes passe de 8,5-10,5px à 10-12px (nom à 15px au lieu de
  14). Sous 600px, le titre passe de 34 à 28px et le compteur de résultats passe
  sous lui. Au tactile : tags et badges d'au moins 28px de haut, lien e-mail d'au
  moins 24px, options de menu de 44px, champs de saisie à 16px (en dessous, iOS zoome
  sur la page à la saisie) ; le survol ne reste pas « collé » après un appui
  (`hover: none`).
- **Tests** : `tests/responsive.test.mjs`, 15 scénarios dans un vrai navigateur, de
  280 à 1920px, de part et d'autre de chaque seuil et avec des barres de défilement
  visibles (15px de moins), plus un contrôle du jeu de données (coordonnées
  fictives). 13 des 15 scénarios échouent sur la 1.9.0 ; les deux autres vérifient
  la mise en page de bureau, qui ne change pas. Des variantes cassées à la main (une
  règle de `style.css` ou de `render.js` retirée ou modifiée à la fois) font échouer
  au moins un scénario, sauf celles sans effet visible ou qui ne changent qu'un
  espacement ; ce contrôle a fait retirer quatre règles sans effet ou non vérifiables.
- **Documentation** : `specs.md` (« Pas de responsive » remplacé par l'exigence),
  `TESTING.md` (section 12 du protocole manuel), README et pages de `docs/` qui
  disaient « pas de version mobile ».
- **Limites** : vérifié dans Chromium (écran tactile émulé compris), pas dans Safari,
  Firefox ni un vrai Grist sur téléphone : voir `TESTING.md`, section 12. Entre 600
  et 675px de large environ, « Réinitialiser » se retrouve seul sur sa ligne, sous la
  recherche. Les espacements (marges, hauteurs de boutons, arrondis) ne sont pas
  contrôlés par les tests.

## 1.9.0 — Filtre « Domaines » : la recherche par compétences macro

Le document Grist regroupe désormais les compétences par domaine
(`Competences.Macro_competences`). Le widget propose ce regroupement comme un
filtre de plus, sans rien retirer au détail : le menu « Compétences » et les
tags des cartes restent ceux de la 1.8.0.

- **Nouveau filtre « Domaines »**, placé avant « Compétences ». Cocher un ou
  plusieurs domaines garde les contacts qui ont au moins une compétence dans
  l'un d'eux (OU entre domaines, ET avec les autres filtres, comme partout).
  Le détail reste filtrable en plus : cocher « Cancérologie » puis
  « Hématologie » donne les contacts de ce domaine qui ont cette compétence, et
  le menu « Compétences » affiche alors le nombre de contacts de ce domaine.
  Une infobulle fait le lien avec le nom « compétences macro ».
- **Aucun contact introuvable** : une compétence sans domaine renseigné est
  classée sous « Autres », et la console liste ses identifiants de ligne pour
  la classer dans Grist. Un contact qui a deux compétences du même domaine
  compte une seule fois dans ce domaine.
- **Un seul domaine par écriture** : « Cancérologie » et « cancerologie » (casse,
  accents) ne forment qu'une option, écrite comme la plus petite ligne de la
  table. Si la colonne `Macro_competences` n'existe pas, le bandeau le dit et le
  filtre reste vide (il ne classe pas tout le monde sous « Autres »).
- **Le domaine d'un contact se déduit de `BDD.Competences`** (même colonne que
  les compétences) : la colonne `BDD.Comptetences_macr` n'est pas lue.
- **Libellés rangés par catégorie** : `referenceMaps` est indexé par clé de
  catégorie (`competences`, `macro`…) et non plus par table, parce que deux
  catégories lisent la même table `Competences`. Elle n'est toujours lue
  qu'une fois par chargement (`REFERENCE_TABLES` liste les tables,
  `REFERENCE_SOURCES` les libellés par catégorie). Un même libellé écrit deux
  fois pour un contact (casse, accents) n'apparaît plus qu'une fois dans
  une catégorie, et ne compte donc qu'une fois dans les compteurs des menus.
- **Tests** : 122 tests (91 unitaires, 1 règle du projet, 30 dans un vrai
  navigateur). Les données de test ont maintenant quatre compétences, dont une
  sans domaine et un domaine écrit autrement.

## 1.8.0 — Nouvelle structure Grist : le widget lit la table BDD

Le document Grist a été restructuré : la table principale est désormais `BDD`
(l'ancienne `Annuaire` n'est plus lue) et plusieurs tables de référence ont
changé de nom ou de colonnes. Le widget est remappé en conséquence, sans changer
aucune règle d'affichage : à données équivalentes, ce sont les mêmes contacts
(vérifié par le test navigateur, voir ci-dessous).

- **Table principale** : `BDD` (constante `MAIN_TABLE` de `constants.js`). Les
  noms de colonnes de Grist sont repris tels quels dans le code : `prenom`,
  `nom`, `email`, `Fonction` (au lieu de `Prenom`, `Nom`, `Email`, `fonction`).
- **Établissement** : référence directe `BDD.Etablissement`, résolue par
  identifiant de ligne. `Etablissement2` n'existe plus, et la colonne
  `nom_de_domaine` n'est jamais utilisée (un test le garantit). Deux lignes
  d'Etablissements de même acronyme ne se mélangent plus : chaque contact garde
  le statut de sa propre ligne. L'ancien bandeau « acronymes en double » ne
  s'affiche plus que si Grist envoie la référence en texte.
- **Périmètre** : `perimetre` remplace `perimetre_all` pour la règle « au moins
  une valeur ».
- **Compétences** : `BDD.Competences`, liste de références vers la table
  `Competences`, remplace les colonnes de texte libre `competences_1` à
  `competences_15`. Le menu et les cartes affichent les mêmes libellés.
- **Tables de référence** : `Communautees` → `Communautes`, `Competances` →
  `Competences`, `Instances` → `INSTANCES` (majuscules). Chaque table a un
  libellé brut et un libellé corrigé : le corrigé est affiché quand il est
  rempli, le brut sinon (`field` de chaque entrée de `CATEGORIES`).
- **Colonnes obligatoires** de BDD : `nom`, `prenom`, `Etablissement`,
  `perimetre` ; une colonne absente affiche un bandeau explicite au lieu d'un
  « 0 contact ». `email`, `Fonction`, `numero_de_telephone` et
  `Role_dans_le_PUI` sont facultatives : absentes, la carte ne les affiche
  simplement pas. Le téléphone et le rôle PUI, d'abord retirés de BDD, ont été
  rajoutés sous les mêmes noms : la carte les affiche de nouveau (téléphone, tag
  « Rôle PUI »).
- **Colonnes introuvables signalées** : une colonne de visibilité d'Etablissements
  (`fondateur`, `partenaire`, `ok_pour_apparaitre`) absente provoque une erreur
  explicite, comme pour BDD, au lieu d'un annuaire vide. Si aucune colonne de
  libellé d'une table de référence n'existe (ex. `Actions_corrigees` et
  `Actions`), le bandeau le dit et le filtre correspondant reste vide ; si seule
  la colonne corrigée manque, le libellé brut est utilisé et la console avertit.
- **Pas encore utilisée** : `Accepte_apparaitre` (aujourd'hui une formule qui
  renvoie toujours faux) n'influence pas l'affichage.
- **Tests** : 99 tests (74 unitaires, 1 règle du projet, 24 dans un vrai
  navigateur). Le jeu de données `tests/fixtures.mjs` reproduit la structure BDD.
  Nouveaux : lecture des seules tables de la nouvelle structure, libellé
  corrigé prioritaire, colonnes obligatoires, facultatives ou introuvables,
  doublons d'acronymes, interdiction de la colonne du nom de domaine
  (`tests/rules.test.mjs`).

## 1.7.2 — Refactor sans changement de comportement

Relecture « dev senior » de l'audit : le code est réorganisé pour se lire et se
modifier plus facilement. Aucune règle d'affichage ne change. Vérifié en
rejouant 25 étapes d'un même scénario (recherche, filtres, interrupteurs,
pannes de lecture...) sur la 1.7.1 et sur cette version : DOM et captures
d'écran identiques, hors l'attribut `data-value` ajouté aux options de filtre.

- **Taxonomie unique** : `constants.js` déclare chaque catégorie une seule fois
  (`CATEGORIES` : libellé, couleur, table et colonne Grist). `FILTERS`,
  `TAG_GROUPS`, `REFERENCE_TABLES` et `LIST_CATEGORIES` en sont dérivés. Ajouter
  une catégorie = une entrée (avant : trois listes à garder cohérentes).
- **Libellés regroupés** : un contact enrichi porte `labels: { clé: [...] }`,
  lu par `labelsOf(contact, clé)`, au lieu de clés `instances_labels`,
  `role_labels`... reconstruites par concaténation de chaînes dans trois
  fichiers (une faute de frappe y faisait disparaître des tags sans erreur).
- **Fonctions courtes** : `createFilterUI` (80 lignes), `renderCards` (65) et
  `loadDirectory` (57) sont découpées en étapes nommées ; `filterContacts` en
  trois prédicats. `setBadge`, `orderedValues`, `isBlank` et `currentCounts`
  remplacent du code écrit deux ou trois fois.
- **`pruneStaleFilters()`** renvoie un nouvel état au lieu de modifier son
  argument : `filters.js` n'a plus d'effet de bord.
- **Valeur d'une option de filtre** posée dans `data-value` à la création, au
  lieu d'être relue depuis le texte affiché.
- **Commentaires** réécrits : ils disent pourquoi le code est ainsi ; l'histoire
  des bugs est ici et dans les messages de commit.
- **CSS et HTML** reformatés (une règle ou un élément par ligne). Code mort
  retiré : six règles `[data-category]`, `.active-chip` et la zone vide
  `#activeFilters` (son espacement est repris par `.cards-grid`).
- **Tests** : 82 tests, dont un nouveau pour `labelsOf`. Les tests unitaires
  sont répartis par module (`tests/grist-data.test.mjs`, `enrich`,
  `etablissements`, `filters`, `load-directory`, `constants`) au lieu d'un seul
  fichier de 600 lignes ; leur contenu est inchangé.

## 1.7.1 — Pannes de lecture Grist visibles, chargement unique, test navigateur

Correctifs issus de l'audit qualité/sécurité. Aucun changement de règle
d'affichage : les contacts affichés avec des données saines sont les mêmes
qu'en 1.7.0 (vérifié par le test navigateur, voir ci-dessous).

- **Plus de « 0 contact » trompeur** : une lecture Grist qui échoue
  (Annuaire ou Etablissements illisibles, colonne `Etablissement2` ou
  `perimetre_all` absente d'Annuaire) affiche un bandeau d'erreur explicite
  (`#statusBanner`) au lieu d'un annuaire vide. Si des cartes sont déjà
  affichées, elles restent en place ; le bandeau disparaît au chargement réussi
  suivant.
- **Annuaire vide expliqué** : quand la table contient des lignes mais
  qu'aucun contact n'est affichable, le bandeau dit pourquoi (`perimetre_all`
  vide partout, `Etablissement2` vide partout, ou aucun établissement validé).
- **Table de référence illisible** (Actions, GT, Instances...) : on réutilise
  ses libellés du chargement précédent et le bandeau le signale. Avant, la
  table devenait vide en silence : les tags disparaissaient et les filtres
  cochés étaient effacés par `pruneStaleFilters()`.
- **Acronymes d'établissement en double** : deux lignes d'Etablissements de
  même acronyme et de statuts différents ne se départagent plus par leur ordre
  dans la table. On garde le plus strict (contacts masqués dans le doute) et le
  bandeau le signale.
- **Table Etablissements lue une seule fois** par chargement (elle l'était
  deux fois, pour les libellés puis pour les indicateurs). Nouvelle fonction
  `loadDirectory()` (grist-data.js) : lit toutes les tables, construit les
  contacts et renvoie les problèmes à signaler. `fetchTable()` et
  `fetchEtablissementsFlags()` sont remplacées par `labelMapFromRows()` et
  `etablissementFlagsFromRows()` (pures, sans lecture).
- **Lien mailto** : créé seulement pour une adresse simple. Une adresse saisie
  avec `?cc=...`, plusieurs destinataires ou des espaces reste affichée en
  texte, sans lien (`mailtoHref()`).
- **Console** : le diagnostic des contacts sans `Etablissement2` liste les
  identifiants de ligne Grist (plus les adresses email).
- **Recherche interne des menus de filtre** insensible aux accents, comme la
  recherche principale (`normalize()`).
- **Tests** : 56 tests unitaires (la 1.7.0 en annonçait 45 pour 44 réels) et
  20 scénarios dans un vrai navigateur (`tests/e2e.test.mjs`, Playwright
  optionnel, API Grist simulée, données de `tests/fixtures.mjs`). Workflow
  GitHub Actions `tests.yml` qui les exécute sur chaque PR.

Mesure (pas de correctif) : taper dans la recherche coûte 10 à 17 ms à
500 lignes d'Annuaire et 45 à 65 ms à 2 000 lignes ; pas de debounce
nécessaire à l'échelle actuelle.

## 1.7.0 — Défaut Partenaires désactivé, en-tête PUI Bordeaux, compteurs par option

- **Scope Fondateurs/Partenaires** : "Partenaires" est désormais décoché par
  défaut au chargement (Fondateurs reste coché). Le bouton "Réinitialiser" ne
  touche plus du tout ces 2 interrupteurs — un choix fait par l'utilisateur
  pendant la session (ex: activer Partenaires) survit à un clic sur
  "Réinitialiser", qui ne remet à zéro que les autres filtres/la recherche.
- **En-tête** : remplace le bloc eyebrow/titre/sous-titre ("Annuaire PUI
  Bordeaux" / "Annuaire des membres" / "Retrouvez les contacts...") par
  "PUI Bordeaux" (titre) / "Annuaire des accompagnateurs de l'innovation"
  (sous-titre) / "Pas de mauvaise porte, toujours le bon interlocuteur"
  (accroche, nouvelle classe `.tagline`). Classe `.eyebrow` (devenue inutile)
  retirée du CSS.
- **Compteurs par option de filtre** : chaque option d'un menu de filtre
  affiche désormais à droite le nombre de cartes qui correspondraient si on
  la cochait, compte tenu de tous les AUTRES filtres déjà actifs (recherche,
  scope, autres catégories) — pas seulement un total brut. Réutilise la
  classe `.option-count`, présente dans le CSS mais inutilisée jusqu'ici.
  - `filterContacts()` (filters.js) prend un 5e paramètre optionnel
    `excludeKey` : saute la vérification d'une catégorie, pour calculer son
    propre compte sans que sa propre sélection ne le fausse.
  - Nouvelle fonction pure `computeFilterCounts()` (filters.js), qui tallie
    par catégorie et par libellé normalisé (cohérent avec le matching
    insensible casse/accents déjà en place).
  - `createFilterUI()` affiche le compte initial ; nouvelle fonction
    `updateFilterCounts()` (render.js) rafraîchit TOUS les menus après
    chaque `refreshCards()` (recherche, scope, filtre, reset) sans perturber
    un menu ouvert (même principe que `updateFilterUI()`).
- **Tests** : couverture de `excludeKey` et `computeFilterCounts()` (45/45
  tests passent).

## 1.6.0 — Filtrage par statut d'établissement (fondateur/partenaire/ok_pour_apparaitre)

**Feature** : les cartes ne sont désormais visibles que si l'établissement du
contact est fondateur OU partenaire (jamais "autres"), ET a validé son
apparition (colonne `ok_pour_apparaitre`). Ces 4 colonnes booléennes vivent
dans la table Etablissements (cf. `grist_structure.txt`).

- Nouvelles fonctions pures (`grist-data.js`) : `fetchEtablissementsFlags()`
  (charge la table Etablissements et indexe fondateur/partenaire/
  ok_pour_apparaitre par id de ligne ET par libellé résolu — même ambiguïté
  d'encodage Grist que pour le reste de la table, voir refId()/refLabel()),
  `etablissementFlags()` (résout les indicateurs d'un contact) et
  `isEtablissementEligible()` (la règle d'éligibilité : ok_pour_apparaitre ET
  (fondateur OU partenaire) ; un contact sans établissement identifiable dans
  la table — repli Etablissement2, référence orpheline — est exclu par
  défaut, faute de validation à faire valoir).
- `enrich()` attache `etablissement_fondateur` / `etablissement_partenaire` /
  `etablissement_ok_pour_apparaitre` à chaque contact (3e paramètre optionnel
  `etabFlags`, rétrocompatible).
- `main.js` applique `isEtablissementEligible()` en filtre fixe (non
  désactivable) avant tout affichage.
- **UI** : 2 interrupteurs sobres "Fondateurs" / "Partenaires" dans la barre
  d'outils (cochés par défaut), pour affiner l'affichage parmi les contacts
  déjà éligibles ci-dessus — pilotés par `filterContacts(..., scope)`
  (`filters.js`), un 4e paramètre optionnel distinct des menus `FILTERS`
  existants (2 interrupteurs fixes, pas une liste de valeurs Grist).
- **Tests** : couverture complète des nouvelles fonctions pures et du
  paramètre `scope` de `filterContacts()`.

## 1.5.1 — Correctif urgent : tags Instances/Actions/GT/Communautés/Tâches disparus en prod

Régression introduite par le correctif "#7" de la 1.4.0 (qui retirait
l'affichage d'un id numérique brut quand une référence ne résolvait à aucun
libellé). Constatée en production le jour même du déploiement de 1.4.0/1.5.0 :
plus aucun tag Instances/Actions/GT/Communautés/Tâches sur aucune carte,
filtres correspondants inopérants (Établissement et recherche libre non
affectés).

**Cause réelle** : les tables liées à ces 5 colonnes ReferenceList ont, en
production, une "visible column" configurée — Grist envoie donc les items de
la liste déjà résolus en texte (ex. `['L', 'CME']`), pas en id numérique brut
(`['L', 7]`) comme supposé. `enrich()` cherchait
`referenceMaps['Instances'][String('CME')]`, qui échoue nécessairement (la
table est indexée par id numérique, pas par texte) — l'item était alors jeté
par le correctif 1.4.0 au lieu d'être affiché. Avant 1.4.0, un fallback
`|| text(id)` masquait ce cas par coïncidence (`text('CME') === 'CME'`) ; ce
même fallback affichait aussi, à tort, l'id numérique brut ("47") quand une
référence était réellement introuvable — les deux cas partageaient le même
code et ne pouvaient pas être distingués sans le corriger correctement.

C'est exactement le risque identifié — mais classé comme non confirmé,
donc non traité — lors de l'audit archi/sécurité (angle "invariants",
voir historique de la revue) : la même ambiguïté texte-déjà-résolu/id-brut
qui avait cassé Établissement (CHANGELOG 1.1.0-1.1.2) pouvait aussi affecter
les colonnes ReferenceList. Elle s'est avérée réelle.

- **Correctif** : nouvelle fonction `resolveListItem(item, referenceMap)`
  (grist-data.js), utilisée par `enrich()` pour chaque item d'une
  ReferenceList — gère le texte déjà résolu (retourné tel quel) ET l'id
  numérique brut (résolu via la table de référence, `''` si introuvable,
  toujours filtré ensuite). Signature volontairement proche de
  `refLabel()`/`refId()`, qui géraient déjà ce même risque pour les
  Références uniques (Établissement, Rôle PUI).
- **Tests** : régression figée explicitement — `resolveListItem` testé sur
  les 2 formes, et un test `enrich()` dédié reproduit le scénario exact
  constaté en prod (items ReferenceList pré-résolus en texte).

## 1.5.0 — Valeurs cochées en tête de menu + badge de comptage

- **Feature** : dans chaque menu de filtre, la ou les valeurs cochées
  remontent en tête de liste (le reste des options reste trié
  alphabétiquement en dessous) — nouvelle fonction pure
  `sortWithCheckedFirst()` (grist-data.js), utilisée à la construction du
  menu. Le bouton du filtre affiche en plus un badge avec le nombre de
  valeurs cochées (`.filter-count` — CSS déjà présente dans le projet mais
  inutilisée depuis le retrait de cette fonctionnalité en v0.98 ; simplement
  reconnectée).
- Une case cochée/décochée met à jour uniquement le menu concerné
  (`updateFilterUI()`, render.js) sans reconstruire tout le DOM des filtres —
  un autre menu resté ouvert, ou une recherche tapée dedans, n'est pas
  perturbé (même principe que le correctif 1.4.0 sur `createFilterUI`).
  Attention lors de la mise à jour de cette fonction : l'ordre au sein de
  chaque groupe (coché / non coché) est recalculé par tri explicite à chaque
  appel, pas déduit de l'ordre DOM existant — une valeur qui passe de cochée
  à non cochée doit reprendre sa place alphabétique, pas rester figée là où
  elle se trouvait juste avant (piège identifié et corrigé pendant le
  développement de cette version, voir le test associé dans
  `tests/data.test.mjs`).
- **Même comportement quelle que soit l'origine du clic** : cocher une case
  dans un menu, cliquer le badge établissement d'une carte, ou cliquer un tag
  de carte (Instances/Actions/GT/Compétences/Communautés/Tâches) déclenchent
  tous la même fonction `toggleFilter()` dans `main.js` — `updateFilterUI()`
  y est appelée une seule fois pour couvrir les trois cas. Point d'attention
  spécifique aux clics venus d'une carte : ils ne passent jamais par la case
  à cocher du menu (qui peut même ne pas être montée si le menu n'a jamais
  été ouvert) — `updateFilterUI()` resynchronise donc explicitement l'état
  `checked` de la case, pas seulement l'habillage visuel, sans quoi rouvrir
  le menu après un clic sur une carte aurait montré une case décochée pour un
  filtre pourtant actif.

## 1.4.0 — Audit & stabilisation (2) : 9 correctifs + refonte enrich()/constants.js

Suite à une revue d'architecture/sécurité complète (agents indépendants sur
8 angles : correction, invariants, traçage inter-fichiers, réutilisation,
simplification, efficacité, altitude, conventions — chaque candidat
re-vérifié indépendamment avant retenue). Aucun changement de périmètre
fonctionnel : les correctifs alignent le comportement sur `specs.md`, rien
n'est ajouté ni retiré côté fonctionnalités utilisateur.

**Correctifs (bugs) :**

- **Tag "Rôle PUI" invisible sur toutes les cartes, quelles que soient les
  données.** `enrich()` ne posait que `role_label` (singulier), jamais lu
  nulle part — `TAG_GROUPS`/`render.js` attendent `role_labels` (pluriel,
  convention commune à tous les groupes de tags). `enrich()` pose désormais
  `role_labels` comme un tableau (0 ou 1 élément), au même titre que les
  autres catégories.
- **Numéros de téléphone affichés sans leur 0 initial.** `numero_de_telephone`
  est une colonne Grist **Numeric** : un numéro saisi `0556789012` est stocké/
  renvoyé comme `556789012` (un type numérique ne peut pas porter de zéro
  initial). Nouvelle fonction `formatPhone()` (grist-data.js) qui rétablit le
  0 pour tout numéro à 9 chiffres et formate par paires ("05 56 78 90 12") ;
  tout format inattendu est renvoyé tel quel plutôt que déformé.
- **Filtre "Compétences" silencieusement inefficace en cas de casse/accents
  différents.** Le menu "Compétences" liste les libellés de la table
  `Competances`, mais chaque contact a ses tags dans 15 colonnes de texte
  libre (`competences_1`..`15`) — deux sources jamais recoupées. Nouvelle
  fonction `normalize()` (casse + accents, via `NFD` + `\p{Diacritic}`)
  utilisée pour le matching de tous les filtres catégorie ainsi que pour la
  recherche libre nom/prénom (strictement plus permissive que l'ancien
  `toLocaleLowerCase('fr-FR')` seul : aucune recherche qui fonctionnait avant
  ne peut cesser de fonctionner).
- **Sélection de filtre bloquée silencieusement à 0 résultat après un
  renommage côté Grist.** `activeFilters` est indexé par libellé (pas par
  id) ; renommer un établissement/une instance/etc. dans Grist laissait
  l'ancien libellé coché dans un Set sans case à cocher correspondante pour
  le décocher — seul "Réinitialiser" (qui vide tout) permettait de s'en
  sortir. Nouvelle fonction `pruneStaleFilters()` (filters.js), appelée à
  chaque rafraîchissement des tables de référence : retire une sélection
  qui n'est plus une option valide du menu, sans toucher à une sélection
  simplement sans contact correspondant pour l'instant (ce n'est pas la même
  chose).
- **Rendu périmé possible en cas d'éditions rapprochées dans Grist.**
  `window.grist.onRecords` peut se redéclencher avant la fin d'un appel
  précédent (8 `fetchTable()` en vol) ; sans garde, l'invocation la plus
  lente pouvait résoudre en dernier et écraser un affichage plus récent avec
  des données périmées. Nouveau `createRequestSequencer()` (grist-data.js) :
  seule l'invocation la plus récente est autorisée à appliquer son résultat.
- **Menus de filtres fermés/vidés à chaque édition, même sans rapport avec
  les filtres.** `createFilterUI()` (destructive : ferme tout menu ouvert,
  vide les recherches internes) et le rafraîchissement des 8 tables de
  référence s'exécutaient à chaque déclenchement de `onRecords`, y compris
  pour l'édition d'un seul champ d'un seul contact. Nouvelle fonction
  `referenceMapsEqual()` : la reconstruction des menus n'a lieu que si le
  contenu des tables de référence a réellement changé. `onRecords` est en
  plus désormais *debounced* (250 ms) pour absorber les rafales d'éditions.
- **Libellé de référence vide affichait l'id numérique brut comme tag.** Pour
  Instances/Actions/GT/Communautés/Tâches, un id sans libellé résolu
  retombait sur `text(id)` (ex: la carte affichait "47"). `enrich()` ignore
  désormais un id non résolu plutôt que d'afficher sa valeur numérique brute
  — cohérent avec le reste du widget, où un champ non renseigné est
  simplement absent plutôt qu'affiché avec une valeur factice.
- **Tri des menus de filtres non francophone.** `[...].sort()` par défaut
  classe par code UTF-16 (majuscules avant minuscules, ex: "UBM" avant
  "chu"), contrairement au reste du fichier qui utilise déjà
  `toLocaleLowerCase('fr-FR')`. Nouvelle fonction `compareLabels()`
  (`localeCompare(..., 'fr-FR')`), réutilisée pour ce tri.
- **Élément de template mort.** `<p class="structure detail-row">` dans le
  template de carte (`index.html`) n'était sélectionné nulle part dans
  `render.js` — retiré (aucun impact visuel, il était déjà invisible).

**Refactor (base saine, sans impact fonctionnel) :**

- `constants.js` est maintenant la seule source de la liste des tables à
  charger : `main.js` dérive `REFERENCE_TABLES` de `FILTERS` (+ nouveau
  `ROLE_REFERENCE` pour `Role_Dans_le_PUI`, qui n'a pas de filtre dédié) au
  lieu de dupliquer table/champ à la main — les deux listes avaient déjà
  divergé (`FILTERS.etablissement.field` valait encore `'acronyme'` seul).
- `TAG_GROUPS` ne contient plus `etablissement` (son entrée y était morte :
  l'établissement a son propre badge dédié sur la carte, pas une section de
  tags générique) — supprime un faux signal lors de la lecture du code.
- `enrich()` : les 5 blocs quasi identiques pour Instances/Actions/GT/
  Communautés/Tâches sont remplacés par une seule boucle pilotée par une
  table de correspondance (`LIST_REFERENCE_FIELDS`) — un futur ajout de
  catégorie est une ligne, pas un bloc copié-collé à 3 tokens à modifier
  (source du risque documenté lors de l'audit).
- `filters.js` : suppression du cas particulier `etablissement` dans
  `filterContacts()` — `enrich()` produit maintenant `etablissement_labels`
  au même format que toutes les autres catégories.
- Diagnostic console `[ETABLISSEMENT]` (main.js) : retrait de l'échantillon
  de valeur brute (question tranchée depuis la 1.1.2, devenu bruit à chaque
  chargement) ; conservation du signalement des références orphelines,
  toujours utile.

**Tests :** voir [`tests/data.test.mjs`](tests/data.test.mjs) — nouveaux tests
pour `normalize()`, `compareLabels()`, `formatPhone()`, `createRequestSequencer()`,
`referenceMapsEqual()`, `pruneStaleFilters()`, `fetchTable()` (succès, repli
multi-colonnes, erreur réseau — chemins jamais testés jusqu'ici), le
comportement révisé d'`enrich()` (dont un test qui verrouille explicitement
le mapping colonne→table→sortie pour les 5 catégories liste, contre une
future erreur de copier-coller sur `LIST_REFERENCE_FIELDS`). Voir aussi
[`TESTING.md`](TESTING.md), nouveau protocole de test manuel exhaustif à
exécuter avant chaque déploiement (complète les tests automatisés, qui ne
couvrent que les fonctions pures — pas `main.js`/`render.js`, DOM et
`window.grist` réels non simulables sans dépendance supplémentaire).

## 1.3.1 — Retour à 3 colonnes

La grille à 4 colonnes (1.3.0) ne convainc pas à l'usage. Retour à 3 colonnes
en gardant la carte compacte : `repeat(4,minmax(210px,1fr))` ->
`repeat(3,minmax(240px,1fr))`, gap inchangé (14px). Le style de carte
(avatar/police/tags resserrés) n'est pas concerné.

## 1.3.0 — Carte contact compacte, grille à 4 colonnes

Suite à trois maquettes comparées (dense/tags résumés+N/ligne condensée), la
direction "dense, même structure" a été retenue et implémentée (CSS uniquement,
structure HTML/JS inchangée) :

- Avatar 54px -> 38px, nom 18px -> 14px, badges/tags/titres de groupe resserrés
  d'environ 30%, espacements entre sections réduits.
- Grille de cartes : 3 colonnes (min 280px) -> 4 colonnes (min 210px), gap
  16px -> 14px. Le minimum de 210px reste sous la largeur réellement
  disponible à la largeur plancher du widget (`body{min-width:980px}`) pour
  éviter un débordement horizontal du dernier au premier chargement.
- Nom et badge établissement tronqués en ellipse (`text-overflow:ellipsis`)
  au-delà d'une largeur donnée — la carte compacte laisse moins de place aux
  cas rares de nom ou d'acronyme d'établissement très long.

## 1.2.0 — Recherche libre dans chaque dropdown de filtre

- **Feature** : un champ de texte apparaît en haut de chaque menu de filtre
  (Actions, Établissement, Instances...) pour rechercher parmi les options par
  nom, sans avoir à faire défiler la liste. Filtrage purement visuel côté DOM
  (`option.hidden`), n'affecte pas les cases cochées ni les contacts affichés.
  Le bouton "Réinitialiser" vide aussi ces champs (l'UI des filtres est
  reconstruite, comme pour les cases à cocher).

## 1.1.2 — Établissement : encodage réel confirmé (texte déjà résolu)

Le correctif 1.1.1 (hypothèse `['R', tableId, rowId]`) n'avait toujours aucun
effet visible. Le diagnostic console ajouté dans ce même correctif a permis de
trancher sans deviner : `contact.Etablissement` arrive en réalité comme une
**chaîne déjà résolue** (ex: `"UBM"`), pas un id ni un tableau encodé. La table
`Etablissements` a une "visible column" configurée côté Grist (probablement
`acronyme`), donc l'API renvoie directement le texte d'affichage — alors que
d'autres tables liées (Instances, Actions...) n'ont pas cette config et
renvoient un id brut à résoudre nous-mêmes. Le code faisait
`referenceMaps['Etablissements'][String(contact.Etablissement)]`, soit
`referenceMaps['Etablissements']["UBM"]` — une map indexée par id numérique,
donc échec systématique et silencieux, pour 100% des contacts (319/319 dans
les logs), indépendamment de l'état d'`acronyme`/`nom_complet` en base.

- **Correctif** : nouvelle fonction `refLabel(value, referenceMap)` qui gère
  les 3 formes possibles d'une Référence unique (texte déjà résolu / id nu /
  `['R', ...]`) plutôt que d'en supposer une seule. Appliquée à `Etablissement`
  et `Role_dans_le_PUI`. `refId()` est conservé comme brique interne mais ne
  traite plus une chaîne comme un id.
- **Tests** : cas `refLabel('UBM', ...)` ajouté — c'est la forme réellement
  observée en production, désormais couverte explicitement.

## 1.1.1 — Établissement toujours invisible : mauvais encodage de la Référence

Le correctif 1.1.0 n'avait aucun effet visible (confirmé par test en conditions
réelles) : il traitait le mauvais problème. La vraie cause :

- **Correctif** : `contact.Etablissement` est une colonne Référence **unique**
  (pas une liste). L'API Grist encode ce type `['R', tableId, rowId]`, pas un
  simple nombre — contrairement à une ReferenceList, dont les éléments internes
  restent des nombres nus une fois le marqueur `['L', ...]` retiré (c'est pour
  ça que les filtres Instances/Actions/GT etc. fonctionnaient déjà). Le code
  faisait `String(contact.Etablissement)` en supposant un nombre brut, ce qui
  donnait une clé du type `"R,Etablissements,42"` ne correspondant à rien dans
  la table de référence — échec silencieux, quel que soit l'état d'`acronyme`/
  `nom_complet`. Nouvelle fonction `refId()` qui normalise `['R', ...]` (ou un
  id déjà nu) vers l'id numérique. Appliquée à `Etablissement` et
  `Role_dans_le_PUI` (même type de colonne, même bug potentiel).
- **Outillage** : le diagnostic console `[ETABLISSEMENT] ...` affiche
  maintenant un exemple de valeur brute (avec son type JS) en plus des
  comptages, pour confirmer l'encodage réel sans avoir à deviner.

## 1.1.0 — Établissement invisible sur les cartes / filtre non fonctionnel

- **Correctif** : la référence `Etablissement` était bien renseignée côté
  Grist pour la plupart des contacts, mais son libellé ne se résolvait pas
  systématiquement — certaines lignes de la table `Etablissements` n'ont que
  `nom_complet` de rempli, pas `acronyme` (seule colonne utilisée jusqu'ici
  pour construire le libellé). `fetchTable()` accepte désormais une liste de
  colonnes de repli (`['acronyme', 'nom_complet']`) ; la première non vide
  gagne. Comme le filtre "Établissement" (dropdown + correspondance carte)
  est construit sur les mêmes libellés que les cartes, ce correctif répare
  aussi le filtre, sans logique supplémentaire côté filtre.
- **Outillage** : ajout d'un diagnostic console (`[ETABLISSEMENT] ...`) au
  chargement du widget, qui distingue "pas de référence Etablissement du
  tout" de "référence présente mais id introuvable dans la table
  Etablissements" (référence orpheline) — les deux donnent le même symptôme
  (rien ne s'affiche) mais pas la même cause côté données. Si un contact reste
  sans établissement après ce correctif, la console navigateur (F12) indique
  lequel des deux cas s'applique.
- **Tests** : `pickLabel()` (choix de la colonne de repli) et `enrich()`
  (résolution du libellé établissement, y compris le cas d'une référence
  orpheline) sont couverts par de nouveaux tests unitaires.

## 1.0.0 — Audit & stabilisation

- **Sécurité** : purge complète de l'historique git (`git filter-repo`) — l'ancien schéma complet du document Grist (fichiers `grist_structure.txt` et `grist_structure`) n'est plus reachable dans aucun commit, sur aucune branche. Historique réécrit, tous les hash de commit ont changé.
- **Sécurité** : `manifest.yml` et `window.grist.ready(...)` déclarent désormais `accessLevel: full`, confirmé comme l'accès réellement accordé au widget côté Grist (l'ancienne déclaration `read table` ne reflétait pas la réalité — le widget lit plusieurs tables tierces via `fetchTable`).
- **Sécurité** : `grist_structure.txt` ne contient plus que les tables/colonnes
  effectivement utilisées par le widget. La version précédente exposait, sur un
  dépôt public, le schéma complet du document Grist source (dont une table
  d'identifiants/session et une réplique d'un système d'authentification tiers
  avec des noms de colonnes évoquant des secrets — aucune valeur réelle n'était
  présente, seulement le schéma).
- **Correctif** : le filtre backend `perimetre_all` ("n'afficher que les
  contacts ayant au moins une valeur dans perimetre_all") ne filtrait en
  réalité rien. Grist encode les colonnes liste sous la forme `['L', ...]` ;
  une liste vide est `['L']` (longueur 1), donc le test `p.length > 0` était
  toujours vrai. Le filtre réutilise désormais `safeValues()`, qui retire déjà
  ce marqueur ailleurs dans le code (`isInScope()` dans `grist-data.js`).
  Test de non-régression ajouté dans `tests/data.test.mjs`.
- **Refactor** : `app.js` (345 lignes, monolithique) est réparti en modules ES
  natifs (`constants.js`, `grist-data.js`, `filters.js`, `render.js`,
  `main.js`), sans ajout de dépendance ni de build. La logique
  métier (filtrage, enrichissement des contacts) est désormais testable
  indépendamment du DOM.
- **Doc** : `manifest.yml` pointait vers une URL placeholder
  (`VOTRE-USER.github.io/grist-annuaire-widget`) ; corrigé vers l'URL GitHub
  Pages réelle. Ajout d'un `README.md` (architecture, tests, déploiement,
  accès Grist à vérifier) et de ce changelog.
- **Tests** : premiers tests unitaires (`node --test`), zéro dépendance.

## Historique antérieur

Voir `git log` — développement initial jusqu'à la v0.98 (voir `VERSION.md`
pour la dernière note de version avant cet audit).
