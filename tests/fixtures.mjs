// Jeu de données de test partagé par les tests de pipeline (Node) et le test
// navigateur. Reproduit la structure Grist actuelle (table BDD) et les
// encodages constatés en production : colonnes en vecteurs, références en
// identifiant de ligne (0 = vide), listes ['L', ...], parfois déjà résolues en
// texte.
//
// Résultat attendu avec ces données (voir les tests) :
//   Fondateurs seuls   → Ana, Hostile, Gina, Hugo (4)
//   + Partenaires      → + Bob (5)
//   domaines           → Cancérologie : Ana ; Pharmacie : Bob ; Autres : Gina
//   actions des tâches → aucune : ses tâches et ses actions n'ont pas de numéro (voir
//                        withTaskActions pour les tâches rangées par action)
//   jamais affichés    → Carla (établissement « autres »), Dan (non validé),
//                        Eve (sans établissement), Fred (établissement absent d'Etablissements),
//                        le contact sans nom, Iris (a refusé d'apparaître) et
//                        Jules (n'a pas répondu : Accepte_apparaitre vide).
//   Tous les autres ont accepté d'apparaître : chaque règle de visibilité se
//   teste ainsi seule.

export const HOSTILE_FIRST_NAME = '<img src=x onerror="window.__xss=1">';

export function sampleTables() {
  return {
    BDD: {
      id: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      prenom: ['Ana', 'Bob', 'Carla', 'Dan', 'Eve', HOSTILE_FIRST_NAME, 'Fred', '', 'Gina', 'Hugo', 'Iris', 'Jules'],
      nom: ['Martin', 'Durand', 'Lopez', 'Petit', 'Sans', 'Hostile', 'Inconnu', '', 'Bergonié', 'Bernard', 'Refus', 'Sansreponse'],
      email: ['ana.martin@chu-bordeaux.example', 'bob@u-bordeaux-montaigne.example', 'carla@clinique.example', 'dan@inserm.example',
        'eve@example.example', 'hostile@chu-bordeaux.example', 'fred@chu-bordeaux.example', 'x@chu-bordeaux.example',
        'gina@bergonie.example?cc=intrus@example.example', '', 'iris@chu-bordeaux.example', 'jules@chu-bordeaux.example'],
      Fonction: ['Pharmacienne', 'Chargé de mission', '', '', '', '', '', '', 'Directrice', '', '', ''],
      // Référence vers Etablissements : identifiant de ligne, 0 quand elle est vide.
      Etablissement: [1, 2, 3, 4, 0, 1, 99, 1, 5, 1, 1, 1],
      Instances: [['L', 1], ['L', 1, 3], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L', 999], ['L'], ['L']],
      // Une liste arrive en identifiants, parfois déjà résolue en texte.
      Actions: [['L', 'Vaccination'], ['L', 2], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L']],
      GT: [['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L']],
      Communautes: [['L', 2], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L']],
      Taches: [['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L']],
      // Ana : deux compétences du même domaine ; Bob : un autre domaine ; Gina :
      // une compétence que Macro_competences ne classe pas.
      Competences: [['L', 1, 2], ['L', 3], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L', 4], ['L'], ['L'], ['L']],
      // Hugo n'a aucun périmètre (['L'] : une liste vide) et apparaît quand même : le périmètre ne décide de rien.
      perimetre: [['L', 1], ['L', 2], ['L', 1], ['L', 1], ['L', 1], ['L', 1], ['L', 1], ['L', 1], ['L', 3], ['L'], ['L', 1], ['L', 1]],
      // Colonnes facultatives, rajoutées dans BDD sous ces noms : Numeric (le 0
      // initial est perdu) et Liste de références vers Role_Dans_le_PUI (Antoine l'a passée de Référence en liste le 16 novembre 2026, 1.42.0 ;
      // withSingleRole rend l'ancienne forme).
      numero_de_telephone: [536499012, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      Role_dans_le_PUI: [['L', 1], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L'], ['L']],
      // Case à cocher : seul `true` vaut accord. Iris a refusé, Jules n'a pas
      // répondu (cellule vide).
      Accepte_apparaitre: [true, true, true, true, true, true, true, true, true, true, false, null]
    },
    Etablissements: {
      id: [1, 2, 3, 4, 5],
      acronyme: ['CHU', 'UBM', 'Clinique', 'INSERM', ''],
      nom_complet: ['CHU de Bordeaux', 'Université Bordeaux Montaigne', 'Clinique du Parc', 'INSERM', 'Institut Bergonié'],
      fondateur: [true, false, false, true, true],
      partenaire: [false, true, false, false, false],
      autres: [false, false, true, false, false],
      ok_pour_apparaitre: [true, true, true, false, true]
    },
    // Chaque table de référence : libellé brut + libellé « corrigé ». Dès qu'une table remplit un
    // libellé corrigé, seul celui-là compte (ses lignes sans libellé corrigé sont ignorées) ; une
    // table qui n'en remplit aucun garde ses libellés bruts. Ici INSTANCES et Competences ont leur
    // colonne corrigée remplie, les autres tables lisent leurs libellés bruts.
    INSTANCES: {
      id: [1, 2, 3],
      Instances: ['CME', '', 'Coviris (ancien nom)'],
      Instances_Corrigees: ['CME', '', 'COVIRIS']
    },
    Actions: { id: [1, 2], Actions: ['Vaccination', 'Audit'], Actions_corrigees: ['', ''] },
    Communautes: {
      id: [1, 2],
      communautes: ['Soins palliatifs', 'Réseau douleur'],
      communautes_corrigees: ['', '']
    },
    Taches: { id: [1], Taches: ['Relecture'], Taches_corrige: [''], Taches_role: [''] },
    GT: { id: [1], GT: ['GT qualité'], GT_corrige: [''] },
    // Macro_competences : texte libre, parfois écrit autrement (id 2 : casse
    // différente du domaine de l'id 1) ou laissé vide (id 4).
    Competences: {
      id: [1, 2, 3, 4],
      Competences: ['oncologie', 'hematologie', 'Pharmacovigilance', 'Divers'],
      Competences_corrigees: ['Oncologie', 'Hématologie', 'Pharmacovigilance', 'Divers'],
      Macro_competences: ['Cancérologie', 'cancérologie', 'Pharmacie', '']
    },
    Role_Dans_le_PUI: { id: [1], Role: ['Référent qualité'] }
  };
}

// Un document où les colonnes facultatives de BDD (téléphone, rôle PUI) n'existent
// pas : le widget doit s'afficher sans elles, sans erreur ni ligne vide.
export function withoutOptionalColumns(tables) {
  const copy = structuredClone(tables);
  delete copy.BDD.numero_de_telephone;
  delete copy.BDD.Role_dans_le_PUI;
  return copy;
}

// Le référentiel C.U.R.I.E (1.38.0) : la colonne facultative `referenciel_C_U_R_I_E` de Competences, qui range les compétences d'une autre
// façon que les domaines. Comme dans le VRAI document (structure et capture d'Antoine du 16 novembre 2026, 1.43.1), c'est une Référence vers la
// table `Referentiel_competences_CURIE` (colonne `Competence`) : Grist n'envoie que le numéro de ligne de cette table (3, 13…), 0 quand la
// Référence est vide, et le texte « — aucune correspondance — » quand elle est invalide. Les tests de la 1.38.0 avaient des noms de groupe que
// j'avais imaginés (« Groupe C ») ; ceux de la 1.41.1 avaient des numéros qu'ils croyaient être les groupes : le menu montrait « N° 13 ».
// Les libellés des lignes sont ceux de sa capture, avec ses numéros de ligne (3, 13, 15, 16, 18).
export const CURIE = {
  projet: 'Compétences en gestion de projet.', // ligne 3
  innovation: 'Connaissance de l’écosystème d’innovation.', // ligne 13
  donnees: 'Maîtrise des outils de visualisation et de traitement de données.', // ligne 15
  collaboration: 'Connaissance des dispositifs de collaboration public/privé.', // ligne 16 : aucune compétence ne l'a
  animation: 'Animation de sessions collectives ou d’accompagnement individuel.' // ligne 18
};
export const NO_CURIE_MATCH = '— aucune correspondance —';

// La table du référentiel, telle que Grist l'envoie.
export function curieTable() {
  return {
    id: [3, 13, 15, 16, 18],
    Competence: [CURIE.projet, CURIE.innovation, CURIE.donnees, CURIE.collaboration, CURIE.animation]
  };
}

// Avec ces données (périmètre par défaut ; Bob est partenaire) :
//   « Compétences en gestion de projet. »         → Oncologie (Ana)
//   « Connaissance de l’écosystème d’innovation. » → Hématologie (Ana) et Pharmacovigilance (Bob)
//   (rien) → Divers (Gina) : « — aucune correspondance — » n'est pas un groupe, la compétence reste sous « Classique »
// Les domaines restent ceux de la base (Cancérologie : Oncologie, Hématologie ; Pharmacie : Pharmacovigilance ; Autres : Divers), de quoi
// voir qu'un groupe C.U.R.I.E coupe un domaine en deux.
export function withCurie(tables = sampleTables()) {
  const copy = structuredClone(tables);
  copy.Referentiel_competences_CURIE = curieTable();
  copy.Competences.referenciel_C_U_R_I_E = [3, 13, 13, NO_CURIE_MATCH];
  return copy;
}

// Le même référentiel avec de quoi remplir un menu, comme dans le document d'Antoine : quatorze compétences (« Compétence 1 » à
// « Compétence 14 ») dont la colonne dit, dans l'ordre, quatre fois « — aucune correspondance — », 0 deux fois (la Référence vide), la ligne 3
// trois fois, la 13 deux fois, la 18 deux fois et la 15 une fois, dans le désordre des numéros ; la ligne 16 du référentiel n'a aucune
// compétence. Ana porte les compétences 1, 5, 7 et 10, Bob les 2, 8 et 12 et Gina les 3 et 9. Groupes attendus sous « C.U.R.I.E », dans l'ordre
// alphabétique de leur libellé : Animation (compétences 12, 13), Compétences en gestion de projet (7, 8, 9), Connaissance de l’écosystème
// d’innovation (10, 11), Maîtrise des outils (14) ; la compétence 1 à 6 (« — aucune correspondance — » et 0) n'y est pas, et reste sous
// « Classique ».
export function withCurieCodes(tables = sampleTables()) {
  const copy = structuredClone(tables);
  const values = [
    NO_CURIE_MATCH, NO_CURIE_MATCH, NO_CURIE_MATCH, NO_CURIE_MATCH,
    0, 0, 3, 3, 3, 13, 13, 18, 18, 15
  ];
  const domains = ['Cancérologie', 'Pharmacie', 'Autres'];
  copy.Competences = {
    id: values.map((_, index) => index + 1),
    Competences: values.map((_, index) => `compétence ${index + 1}`),
    Competences_corrigees: values.map((_, index) => `Compétence ${index + 1}`),
    Macro_competences: values.map((_, index) => domains[index % domains.length]),
    referenciel_C_U_R_I_E: values
  };
  copy.Referentiel_competences_CURIE = curieTable();
  copy.BDD.Competences[0] = ['L', 1, 5, 7, 10]; // Ana
  copy.BDD.Competences[1] = ['L', 2, 8, 12]; // Bob
  copy.BDD.Competences[8] = ['L', 3, 9]; // Gina
  return copy;
}

// Le document avec une ligne de plus dans Etablissements : `row` donne sa valeur à chaque colonne (id, acronyme, …).
export function withEtablissement(tables, row) {
  const copy = structuredClone(tables);
  Object.entries(row).forEach(([column, value]) => copy.Etablissements[column].push(value));
  return copy;
}

// Le document où Ana (la première fiche, la dernière de la grille) porte de longues listes de valeurs, de quoi essayer les cartes très
// chargées (1.31.0, la barre d'outils des pastilles) : 9 compétences (« Compétence 1 » à « Compétence 9 »), 6 actions (« Action 1 » à
// « Action 6 » : depuis la 1.39.0 les actions d'une personne sont ses tâches, la table Taches), 5 communautés (« Communauté 1 » à « Communauté 5 »)
// et son instance de départ (CME), soit 21 pastilles, plus ses deux rôles (« Référent qualité », que la fiche porte, et « Membre d'une action »,
// que ses actions lui donnent) : 23 en tout. Les trois tables de référence sont remplacées : les autres personnes y gardent leurs numéros de ligne,
// donc d'autres libellés (Bob porte la compétence 3, Gina la 4), sans rapport avec ceux de la base.
export function withLongTagLists(tables = sampleTables()) {
  const copy = structuredClone(tables);
  const rows = count => Array.from({ length: count }, (_, index) => index + 1);
  const named = (word, count) => rows(count).map(number => `${word} ${number}`);
  copy.Competences = {
    id: rows(9), Competences: named('comp', 9), Competences_corrigees: named('Compétence', 9), Macro_competences: rows(9).map(() => 'Cancérologie')
  };
  copy.Taches = { id: rows(6), Taches: named('Action', 6), Taches_corrige: rows(6).map(() => ''), Taches_role: rows(6).map(() => '') };
  copy.Communautes = { id: rows(5), communautes: named('Communauté', 5), communautes_corrigees: rows(5).map(() => '') };
  copy.BDD.Competences[0] = ['L', ...rows(9)];
  copy.BDD.Taches[0] = ['L', ...rows(6)];
  copy.BDD.Communautes[0] = ['L', ...rows(5)];
  return copy;
}

// Le document avec `extra` fiches de plus dans BDD, de quoi remplir plus d'un écran de cartes. Chacune copie l'une des quatre premières
// (Ana, Bob, Carla, Dan : des cartes de formes différentes, avec ou sans compétences, tâches, fonction), sous le nom « Copie n »
// (n = 1, 2, … dans l'ordre) et une adresse à elle ; toutes sont au CHU, établissement fondateur validé, et ont accepté d'apparaître :
// elles s'ajoutent aux 4 cartes de départ (Ana, Hostile, Gina, Hugo).
export function withClones(tables, extra) {
  const copy = structuredClone(tables);
  const { BDD } = copy;
  const first = BDD.id.length;
  for (let n = 1; n <= extra; n += 1) {
    const model = (n - 1) % 4;
    Object.entries(BDD).forEach(([column, values]) => {
      if (column === 'id') values.push(first + n);
      else if (column === 'prenom') values.push('Copie');
      else if (column === 'nom') values.push(String(n));
      else if (column === 'email') values.push(`copie${n}@annuaire.example`);
      else if (column === 'Etablissement') values.push(1);
      else if (column === 'Accepte_apparaitre') values.push(true);
      else values.push(structuredClone(values[model]));
    });
  }
  return copy;
}

// Le document avec, dans Etablissements, une 2e ligne « CHU » non validée (la première l'est) : deux établissements portent le
// même acronyme, et aucune personne n'est rattachée à la seconde.
export const withDuplicateCHU = tables => withEtablissement(tables, {
  id: 6, acronyme: 'CHU', nom_complet: 'CHU (doublon)', fondateur: true, partenaire: false, autres: false, ok_pour_apparaitre: false
});

// La colonne `Role_dans_le_PUI` telle qu'elle était avant le 16 novembre 2026 : une Référence simple (un identifiant de ligne, 0 pour aucun), que
// le widget lit toujours et à laquelle il n'écrit qu'un seul rôle.
export function withSingleRole(tables = sampleTables()) {
  const copy = structuredClone(tables);
  copy.BDD.Role_dans_le_PUI = copy.BDD.Role_dans_le_PUI.map(cell => (Array.isArray(cell) ? cell.filter(item => item !== 'L')[0] ?? 0 : cell));
  return copy;
}

// Les tâches rangées par action : le numéro avant le point du libellé d'une tâche est celui
// de son action, que la table Actions porte dans son libellé. Les deux actions de la base de
// départ sont numérotées, et quatre tâches sont portées par BDD.Taches. Avec ces données
// (périmètre par défaut ; Bob est partenaire) :
//   Action 1 : Vaccination  → 1.1 Relecture (Ana), 1.2 Rappel vaccinal (Gina ; libellé corrigé : le brut
//                             s'écrit « 1.2 rappel vaccinal »)
//   Action 2 : Audit        → 2.1 Inspection (Ana, Bob)
//   Sans action             → Veille (Hugo), une tâche sans numéro
export function withTaskActions(tables = sampleTables()) {
  const copy = structuredClone(tables);
  copy.Actions.Actions = ['Action 1 : Vaccination', 'Action 2 : Audit'];
  copy.BDD.Actions[0] = ['L', 1]; // Ana : la ligne numérotée, plus le texte « Vaccination »
  copy.Taches = {
    id: [1, 2, 3, 4],
    Taches: ['1.1 Relecture', '1.2 rappel vaccinal', '2.1 Inspection', 'Veille'],
    Taches_corrige: ['1.1 Relecture', '1.2 Rappel vaccinal', '2.1 Inspection', 'Veille'],
    Taches_role: ['', '', '', '']
  };
  const tasksOf = { 1: ['L', 1, 3], 2: ['L', 3], 9: ['L', 2], 10: ['L', 4] };
  copy.BDD.Taches = copy.BDD.id.map(id => tasksOf[id] || ['L']);
  return copy;
}

// Les actions que la carte montre sans tâche (1.41.0, retour d'Antoine du 16 novembre 2026 : « ceux qui n'avaient que des actions de renseigné et pas
// le détail des tâches, on affiche que les actions »), d'après la forme de son document : BDD.Actions et BDD.Taches sont des listes de références
// remplies par des formules, et une cellule peut garder du texte (« [0,14,21,30] », le 0 d'une recherche qui n'a rien trouvé). Avec ces données :
//   Ana (Martin)    : tâches 1.1 et 2.1 ; ses actions 1 et 2 portent le numéro de ses tâches : les tâches seules
//   Bob (Durand)    : (au CHU, donc affiché) aucune tâche, l'action « Action 2 : Audit » seule
//   Gina (Bergonié) : BDD.Taches vaut le texte « [0,2] » (la tâche 2, « 1.2 Rappel vaccinal »), l'action « Axe Outils » (sans numéro)
//   Hugo (Bernard)  : la tâche « Veille » (sans numéro), l'action « Action 1 : Vaccination » (aucune tâche 1.x chez lui)
export function withHeldActions(tables = withTaskActions()) {
  const copy = structuredClone(tables);
  copy.Actions = { id: [1, 2, 3], Actions: ['Action 1 : Vaccination', 'Action 2 : Audit', 'Axe Outils'], Actions_corrigees: ['', '', ''] };
  const at = id => copy.BDD.id.indexOf(id);
  copy.BDD.Actions[at(1)] = ['L', 1, 2];
  copy.BDD.Etablissement[at(2)] = 1; // Bob est au CHU : sa carte est affichée par défaut (un partenaire est masqué)
  copy.BDD.Taches[at(2)] = ['L'];
  copy.BDD.Actions[at(2)] = ['L', 2];
  copy.BDD.Taches[at(9)] = '[0,2]';
  copy.BDD.Actions[at(9)] = ['L', 3];
  copy.BDD.Actions[at(10)] = ['L', 1];
  return copy;
}

// La colonne `Taches_responsable` de BDD (1.40.0) : les actions dont chaque personne est responsable, parmi celles qu'elle a. `flags` : { identifiant
// de ligne de BDD → cellule } ; par défaut Ana (1) est responsable de « 1.1 Relecture » (tâche 1), personne d'autre ne l'est.
export function withResponsibleColumn(tables = withTaskActions(), flags = { 1: ['L', 1] }) {
  const copy = structuredClone(tables);
  copy.BDD.Taches_responsable = copy.BDD.id.map(id => flags[id] || ['L']);
  return copy;
}

// Les trois façons de ne rien pouvoir ranger par action : aucune action numérotée, aucune tâche numérotée, aucun numéro en commun
// entre les tâches et les actions. Le menu des tâches reste alors à plat.
export function unrankableTaskTables() {
  const noNumberedAction = withTaskActions();
  noNumberedAction.Actions.Actions = ['Vaccination', 'Audit'];
  const noNumberedTask = withTaskActions();
  noNumberedTask.Taches.Taches = ['Relecture', 'Rappel vaccinal', 'Inspection', 'Veille'];
  noNumberedTask.Taches.Taches_corrige = ['', '', '', ''];
  const noCommonNumber = withTaskActions();
  noCommonNumber.Taches.Taches = ['7.1 Relecture', '7.2 Rappel vaccinal', '8.1 Inspection', '8.2 Veille'];
  noCommonNumber.Taches.Taches_corrige = ['', '', '', ''];
  return { 'aucune action numérotée': noNumberedAction, 'aucune tâche numérotée': noNumberedTask, 'aucun numéro en commun': noCommonNumber };
}

// Adresses de personnes de l'exemple. Ana figure dans BDD et dans ACL (administratrice et
// responsable du CHU, écrite avec des majuscules dans ACL) ; ADMIN_EMAIL est administrateur sans
// ligne dans BDD ; Iris a refusé d'apparaître ; Bob est partenaire (UBM) et responsable de son
// établissement.
export const ANA_EMAIL = 'ana.martin@chu-bordeaux.example';
export const BOB_EMAIL = 'bob@u-bordeaux-montaigne.example';
export const IRIS_EMAIL = 'iris@chu-bordeaux.example';
export const ADMIN_EMAIL = 'admin@chu-bordeaux.example';

// Le document complété de la colonne facultative `email_affiche` de BDD : l'adresse que la carte montre
// à la place de `email` quand elle n'est pas vide. Bob en a une (une boîte de service), les autres non.
// NEW_EMAIL est une personne connectée qui n'a ni fiche dans BDD ni ligne dans ACL.
export const BOB_SHOWN_EMAIL = 'contact@u-bordeaux-montaigne.example';
export const NEW_EMAIL = 'zoe.nouvelle@chu-bordeaux.example';
export function withShownEmail(tables = sampleTables()) {
  const copy = structuredClone(tables);
  copy.BDD.email_affiche = copy.BDD.id.map(id => (id === 2 ? BOB_SHOWN_EMAIL : ''));
  return copy;
}

// Le document complété de ce qu'exige la validation des nouvelles fiches (1.45.0) : la colonne `En_attente_validation` de BDD (une case à cocher,
// fausse pour toutes les fiches existantes : des fiches validées) et la colonne des domaines d'Etablissements, qui donne à chaque établissement le
// domaine des adresses de l'exemple (le CHU : `chu-bordeaux.example`, etc.). `pending` : { identifiant de ligne de BDD → vrai } pour les
// demandes en attente.
export const DOMAIN_COLUMN = ['nom', 'de', 'domaine'].join('_');
export function withValidation(tables = sampleTables(), { pending = {} } = {}) {
  const copy = structuredClone(tables);
  copy.BDD.En_attente_validation = copy.BDD.id.map(id => pending[id] === true);
  copy.Etablissements[DOMAIN_COLUMN] = ['chu-bordeaux.example', 'u-bordeaux-montaigne.example', 'clinique.example', 'inserm.example', 'bergonie.example'];
  return copy;
}

// L'exemple a deux fiches qui veulent apparaître et n'ont aucun établissement qui existe : Eve (aucun) et Fred (une ligne qui n'existe pas). Depuis la
// 1.47.0 l'administrateur les voit à rattacher (pastille de « Mode admin », fenêtre « À traiter »), et depuis la 1.47.1 même sans leur accord (section repliée).
// Ce jeu-ci les retire de ces listes sans toucher au reste de l'exemple (cartes, nombre de contacts) : elles n'ont plus de nom, comme la ligne 8, et ne sont
// personne.
export function withoutUnlinked(tables = sampleTables()) {
  const copy = structuredClone(tables);
  [5, 7].forEach(id => {
    const at = copy.BDD.id.indexOf(id);
    copy.BDD.Accepte_apparaitre[at] = false;
    copy.BDD.prenom[at] = '';
    copy.BDD.nom[at] = '';
  });
  return copy;
}

// Le document de départ : Ana (CHU) part, Hugo (CHU) reprend ses valeurs.
//   Ana  : Instances CME ; Communautés « Réseau douleur » ; Compétences Oncologie et Hématologie ; actions 1.1 et 2.1 dont elle est responsable de la 1.1 ;
//          rôle « Référent qualité »
//   Hugo : une instance inconnue (999), la compétence Hématologie (qu'Ana a aussi), l'action « Veille », aucun rôle
export function departureTables() {
  const tables = withIdentity(withResponsibleColumn(withTaskActions()));
  const at = id => tables.BDD.id.indexOf(id);
  tables.BDD.Competences[at(10)] = ['L', 2];
  return tables;
}

// Une demande en attente de plus dans BDD (une fiche créée par la personne), avec la forme des autres lignes. `values` : ce qui la distingue.
export function withRequest(tables, values) {
  const copy = structuredClone(tables);
  const id = Math.max(...copy.BDD.id) + 1;
  Object.keys(copy.BDD).forEach(column => {
    const template = copy.BDD[column].at(-1);
    copy.BDD[column].push(column in values ? values[column] : Array.isArray(template) ? ['L'] : typeof template === 'boolean' ? false : template === null ? null : typeof template === 'number' ? 0 : '');
  });
  copy.BDD.id[copy.BDD.id.length - 1] = id;
  copy.BDD.En_attente_validation[copy.BDD.id.length - 1] = true;
  return copy;
}

// Le document complété des deux tables que le widget lit pour identifier la
// personne connectée (GRIST_SETUP.md) : ACL, et la table-sonde, vide au repos.
export function withIdentity(tables = sampleTables()) {
  const copy = structuredClone(tables);
  copy.ACL = {
    id: [1, 2, 3],
    email: ['Ana.Martin@CHU-Bordeaux.example', ADMIN_EMAIL, BOB_EMAIL],
    Responsable_de_l_Etablissement: [1, 0, 2],
    admin: [true, true, false]
  };
  copy.Annuaire_Sonde = { id: [], Email: [], Admin: [], Responsable_de: [] };
  return copy;
}

// Les métadonnées que Grist expose par fetchTable('_grist_Tables') et
// fetchTable('_grist_Tables_column') : le type des colonnes de BDD qui comptent pour
// écrire (le téléphone est Numeric, comme dans le document d'origine).
export function withSchema(tables = sampleTables(), { phoneType = 'Numeric' } = {}) {
  const copy = structuredClone(tables);
  copy._grist_Tables = { id: [1, 2], tableId: ['BDD', 'Etablissements'] };
  const bdd = [
    ['prenom', 'Text'], ['nom', 'Text'], ['email', 'Text'], ['Fonction', 'Text'], ['numero_de_telephone', phoneType],
    ['Etablissement', 'Ref:Etablissements'], ['Role_dans_le_PUI', 'RefList:Role_Dans_le_PUI'],
    ['Instances', 'RefList:INSTANCES'], ['Actions', 'RefList:Actions'], ['GT', 'RefList:GT'],
    ['Communautes', 'RefList:Communautes'], ['Taches', 'RefList:Taches'], ['Competences', 'RefList:Competences'],
    ['perimetre', 'RefList:REMMAPING_PERIMETRES_COMPETENCES'], ['Accepte_apparaitre', 'Bool'],
    ...('Avatar' in tables.BDD ? [['Avatar', 'Attachments']] : [])
  ];
  copy._grist_Tables_column = {
    id: bdd.map((_, index) => index + 1),
    parentId: bdd.map(() => 1),
    colId: bdd.map(([colId]) => colId),
    type: bdd.map(([, type]) => type)
  };
  return copy;
}

// Les photos de profil : la colonne Avatar de BDD (pièces jointes). Les fichiers 500 à 599 sont des
// portraits que tests/support/fake-attachments.mjs dessine. Ana a le 501, Bob le 502, Hostile un
// fichier qui n'est pas une image (998 : les initiales restent), Hugo une cellule vide (null, comme
// Grist en donne pour une pièce jointe jamais remplie) et les autres une liste vide.
export const AVATAR_FILES = { 1: 501, 2: 502, 6: 998 };
export function withAvatars(tables = sampleTables()) {
  const copy = structuredClone(tables);
  copy.BDD.Avatar = copy.BDD.id.map(id => (id === 10 ? null : AVATAR_FILES[id] ? ['L', AVATAR_FILES[id]] : ['L']));
  return copy;
}

// Noms affichés (« Prénom Nom ») dans l'ordre des cartes, périmètre par défaut : les cartes
// sont triées par nom de famille (Bergonié, Bernard, Hostile, Martin), pas dans l'ordre des
// lignes de la table.
export const DEFAULT_CARD_NAMES = [
  'Gina Bergonié',
  'Hugo Bernard',
  `${HOSTILE_FIRST_NAME} Hostile`,
  'Ana Martin'
];

// Le document complété pour l'habillage (GRIST_SETUP.md) : logos et ordre du bandeau
// dans Etablissements. Les nombres sont des identifiants de pièces jointes (['L', 11] :
// le fichier 11).
//   fondateurs du bandeau : Institut Bergonié (ordre 1), puis CHU (ordre 2) ; INSERM
//   n'y figure pas (n'a pas validé sa présence) ;
//   logos des cartes : CHU 11, UBM 12, INSERM 14 ; Clinique et Bergonié n'en ont pas.
export function withBranding(tables = sampleTables()) {
  const copy = structuredClone(tables);
  copy.Etablissements.logo = [['L', 11], ['L', 12], ['L'], ['L', 14], null];
  copy.Etablissements.ordre_bandeau = [2, 0, 0, 0, 1];
  return copy;
}
