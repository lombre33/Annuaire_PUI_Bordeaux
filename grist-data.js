// Lecture et enrichissement des données Grist. Rien ici ne touche le DOM ; seule
// loadDirectory() lit Grist, via le `docApi` qu'on lui passe (voir tests/).

import { ACTIONS_COLUMN, CATEGORIES, CONSENT_COLUMN, ETABLISSEMENT_NAMES, LIST_CATEGORIES, MAIN_TABLE, PENDING_COLUMN, REFERENCE_SOURCES, REFERENCE_TABLES, RESPONSIBLE_COLUMN, ROLE_COLUMN, TASK_ROLES, TASK_ROLE_COLUMN } from './constants.js';

export function text(value) {
  return value === null || value === undefined ? '' : String(value).trim();
}

// Des numéros entre crochets (« [0,14,21,30] ») ne sont pas un libellé : c'est ce que garde une cellule de liste de Grist quand ce qu'on y a écrit
// n'est pas une liste de références (Grist l'affiche en rouge). En pastille, ce texte ne dit rien à personne (retour d'Antoine du 16 novembre 2026,
// sous « Tâches » comme sous « Actions ») : il n'est jamais pris pour un libellé, d'où qu'il vienne (cellule de BDD ou libellé d'une table liée).
// Un texte de chiffres séparés par des virgules, sans crochets, vaut la même chose.
const ID_LIST_TEXT = /^(?:\[[\s\d,;]*\]|\d+(?:\s*[,;]\s*\d+)+)$/;
export const isIdListText = value => ID_LIST_TEXT.test(text(value));

// Ce que ces numéros désignent, pour une cellule de liste de références (BDD.Taches, BDD.Actions…) : des numéros de ligne de la table liée, quand le
// texte est entre crochets (« [0,14,21,30] », que Grist écrit avec le 0 d'une formule dont la recherche n'a rien trouvé). Antoine a confirmé la
// forme le 16 novembre 2026 avec la structure de son document : ces colonnes sont remplies par des formules `Taches.lookupOne(...)`, et les lignes
// 14, 21 et 30 de Taches sont des tâches de membre d'équipe. Le 0 ne désigne rien. Sans crochets (« 14, 21 »), le texte reste illisible : il ne dit
// pas ce qu'il désigne, et une mauvaise tâche sous le nom d'une personne est pire qu'aucune tâche. null si le texte n'est pas de cette forme.
const BRACKETED_IDS = /^\[\s*\d+(?:\s*[,;]\s*\d+)*\s*\]$|^\[\s*\]$/;
export function idsInText(value) {
  const cell = text(value);
  if (!BRACKETED_IDS.test(cell)) return null;
  return (cell.match(/\d+/g) ?? []).map(Number).filter(id => Number.isSafeInteger(id) && id > 0);
}

// Adresse e-mail comparée sans casse ni espaces autour : « Ana.Martin@CHU.example » et
// « ana.martin@chu.example » désignent la même personne.
export function normalizeEmail(value) {
  return text(value).toLowerCase();
}

// Comparaison insensible à la casse et aux accents : une compétence saisie à la
// main (« oncologie ») doit retrouver l'option « Oncologie » du menu.
//
// Les mêmes libellés reviennent sans cesse (ceux des tables de référence, pour chaque contact, à chaque lecture, comptage et filtre) :
// sur un grand annuaire, la décomposition et l'expression régulière prenaient les trois quarts du calcul. Le résultat est donc gardé,
// par texte. La mémoire est bornée : une saisie libre ou une recherche tapée lettre à lettre ne doit pas la faire grossir sans fin.
const NORMALIZED_LIMIT = 20000;
const normalizedTexts = new Map();

export function normalize(value) {
  const input = text(value);
  let result = normalizedTexts.get(input);
  if (result === undefined) {
    result = input.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr-FR');
    if (normalizedTexts.size >= NORMALIZED_LIMIT) normalizedTexts.clear();
    normalizedTexts.set(input, result);
  }
  return result;
}

// Comparaison de la recherche principale, un peu plus tolérante que normalize() (qui sert
// aux menus et aux sélections) : « œ » et « æ » s'écrivent comme on les tape (« coeur »),
// l'apostrophe disparaît (« d'arcy », « d’arcy » et « darcy » se valent), les tirets, les
// points et les soulignés valent des espaces (« marie-christine » = « marie christine »,
// « J.-P. » = « j p ») et les espaces se réduisent à un seul. Les lettres que la
// décomposition accentuée ne touche pas (ß, ø, ł, đ) prennent leur écriture ordinaire.
const LETTER_FOLDS = { œ: 'oe', æ: 'ae', ß: 'ss', ø: 'o', ł: 'l', đ: 'd' };
export function normalizeForSearch(value) {
  return normalize(value)
    .replace(/[œæßøłđ]/g, letter => LETTER_FOLDS[letter])
    .replace(/['’‘ʼ′＇`´]/g, '')
    .replace(/[\p{Pd}_.]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Tri alphabétique français (« chu » avant « UBM »), les nombres dans l'ordre (« 1.2 »
// avant « 1.10 ») ; .sort() seul trie par code UTF-16, majuscules d'abord.
export function compareLabels(a, b) {
  return text(a).localeCompare(text(b), 'fr-FR', { numeric: true });
}

// Ordre des cartes : nom de famille, puis prénom, alphabétique français (« Éluard » avec les E,
// « de Gaulle » avec les D). Une personne sans nom de famille se range d'après son prénom.
// Un seul collateur partagé : en construire un par comparaison coûterait cher sur un
// grand annuaire.
const NAME_COLLATOR = new Intl.Collator('fr-FR');
export function compareContacts(a, b) {
  return NAME_COLLATOR.compare(text(a.nom) || text(a.prenom), text(b.nom) || text(b.prenom))
    || NAME_COLLATOR.compare(text(a.prenom), text(b.prenom));
}

// Remonte les valeurs cochées en tête. `sortedValues` doit déjà être trié :
// chaque groupe garde cet ordre.
export function sortWithCheckedFirst(sortedValues, selected) {
  const checked = sortedValues.filter(value => selected.has(value));
  const unchecked = sortedValues.filter(value => !selected.has(value));
  return [...checked, ...unchecked];
}

// Cellule Grist non renseignée : vide, ou 0 (valeur d'une Référence sans cible
// et d'un Numeric vide).
function isBlank(value) {
  return value === null || value === undefined || value === '' || value === 0;
}

// numero_de_telephone est Numeric dans Grist, qui perd le 0 initial (536499012).
// On le rétablit ; un format inattendu est renvoyé tel quel plutôt que déformé.
export function formatPhone(value) {
  if (isBlank(value)) return '';
  const raw = text(value);
  const digits = raw.replace(/\D/g, '');
  if (/^\d{9}$/.test(digits)) return `0${digits}`.match(/.{1,2}/g).join(' ');
  if (/^0\d{9}$/.test(digits)) return digits.match(/.{1,2}/g).join(' ');
  return raw;
}

// La valeur que `object` garde pour `key`, jamais celle qu'il hérite d'Object : un dictionnaire dont les clés sont des
// libellés (« constructor », « toString »… sont des libellés possibles) ne rend rien pour un libellé qu'il n'a pas.
export function ownValue(object, key) {
  return object && Object.hasOwn(object, key) ? object[key] : undefined;
}

// Grist encode une liste ['L', item1, item2, ...] : une liste vide vaut ['L']
// (longueur 1). Il faut retirer le marqueur pour savoir si elle contient quelque chose.
export function safeValues(value) {
  if (Array.isArray(value)) return value.filter(item => item !== 'L' && !isBlank(item));
  return isBlank(value) ? [] : [value];
}

// Les éléments d'une cellule de liste de références : ses valeurs, ou les numéros de ligne que contient un texte « [0,14,21,30] » (idsInText).
// Une Référence simple (un identifiant, ou ['R', table, id]) se lit comme une liste d'un élément : une colonne qui passe de référence à liste, ou
// l'inverse (BDD.Role_dans_le_PUI, 1.42.0), se lit sans rien changer.
export function listItems(cell) {
  if (Array.isArray(cell) && cell[0] === 'R') return refId(cell) ? [refId(cell)] : [];
  return (typeof cell === 'string' && idsInText(cell)) || safeValues(cell);
}

// Table Grist en colonnes ({ id: [...], nom: [...] }) → tableau de lignes.
export function tableToRows(table) {
  if (!table || typeof table !== 'object') return [];
  if (Array.isArray(table)) return table;

  const ids = Array.isArray(table.id) ? table.id : [];
  return ids.map((id, index) => {
    const row = { id };
    Object.keys(table).forEach(key => {
      if (key !== 'id' && Array.isArray(table[key])) {
        row[key] = table[key][index] ?? null;
      }
    });
    return row;
  });
}

// Le texte d'une cellule de libellé. Une liste de choix (['L', 'C', 'R']) se lit « C / R » : sans son marqueur ni ses virgules, et
// sans deviner un rangement multiple que le widget ne sait pas faire (la colonne du référentiel C.U.R.I.E est un texte ou un choix).
const labelText = value => {
  const label = Array.isArray(value) ? safeValues(value).map(text).filter(Boolean).join(' / ') : text(value);
  return isIdListText(label) ? '' : label;
};

// Première valeur non vide parmi plusieurs colonnes candidates, dans l'ordre.
export function pickLabel(row, fields) {
  return fields.map(field => labelText(row[field])).find(Boolean) || '';
}

// Une Référence simple arrive sous 3 formes selon la « visible column » de la
// table liée : texte déjà résolu (« UBM », cas constaté sur Etablissements),
// ['R', table, id], ou id nu. refId() ne renvoie un id que pour les deux
// dernières : une chaîne est du texte déjà résolu (voir refLabel()).
export function refId(value) {
  if (Array.isArray(value)) {
    return value[0] === 'R' && value.length >= 3 ? value[2] : null;
  }
  if (typeof value === 'string') return null;
  return value || null;
}

// Libellé d'une Référence simple, quelle que soit sa forme.
export function refLabel(value, referenceMap) {
  if (typeof value === 'string') return isIdListText(value) ? '' : text(value);
  const id = refId(value);
  return (id && referenceMap?.[String(id)]) || '';
}

// Vrai si la Référence ne pointe sur rien : ni id, ni texte déjà résolu.
export function isEmptyReference(value) {
  return !refId(value) && !(typeof value === 'string' && text(value));
}

// id → libellé d'une table de référence. `labelFields` : une colonne, ou
// plusieurs essayées dans l'ordre (acronyme, sinon nom complet). Les lignes sans
// libellé sont ignorées. `format` : ce que devient le libellé lu (un libellé vide
// le retire : voir referentialLabel).
export function labelMapFromRows(rows, labelFields, format = label => label) {
  const fields = [].concat(labelFields);
  const map = {};
  rows.forEach(row => {
    if (row.id === null || row.id === undefined) return;
    const label = format(pickLabel(row, fields));
    if (label) map[String(row.id)] = label;
  });
  return map;
}

// ===== COLONNE D'UN RÉFÉRENTIEL (C.U.R.I.E) =====
// Une colonne de regroupement qui est une Référence vers une table de référentiel (`referential` dans constants.js) : dans le document
// d'Antoine, `Competences.referenciel_C_U_R_I_E` renvoie à `Referentiel_competences_CURIE` (colonne `Competence`). Grist n'envoie que le
// numéro de ligne de cette table (3, 13, 15…), ou le texte « — aucune correspondance — » quand la Référence est invalide, ou 0 quand elle est
// vide (capture du 16 novembre 2026). Le groupe porte le libellé de la ligne désignée : jamais le numéro, ni le signe du vide.

// Une valeur qui dit « rien » : vide, 0, ou un texte qui le dit (« — aucune correspondance — », « Aucun », « n/a », « néant », « sans
// objet », « - »…), sans tenir compte de la casse, des accents ni de la ponctuation autour. Ce n'est pas un groupe.
const NO_MATCH = /^(?:0+|aucune?(?: [\p{L}']+){0,3}|pas de [\p{L}]+|neant|vide|n ?[./]? ?a|sans (?:objet|correspondance|valeur|reponse)|non (?:applicable|renseigne|defini|classe))$/u;
const AROUND = /^[\p{P}\p{S}\s]+|[\p{P}\p{S}\s]+$/gu;
export function isNoMatch(value) {
  const bare = normalize(value).replace(AROUND, '').replace(/\s+/g, ' ');
  return bare === '' || NO_MATCH.test(bare);
}

// Le libellé du groupe d'après la valeur de la colonne d'un référentiel, '' quand la valeur ne nomme rien (la ligne n'a pas de groupe) :
// - un numéro (un nombre de Grist, ou un texte de chiffres) est celui d'une ligne du référentiel : on prend son libellé dans `names`
//   (id → libellé, voir readReferentialNames). 0 (une Référence vide), une ligne que la table n'a pas ou sans libellé : aucun groupe, jamais
//   « 13 » ni « N° 13 » comme titre (1.41.1 : « N° 13 » ne disait rien à Antoine, 1.43.1) ;
// - un texte est son propre libellé (une colonne de texte ou de choix, ou une valeur écrite à la main), sauf s'il dit « rien ».
export function referentialLabel(value, names = {}) {
  const raw = Array.isArray(value) ? refId(value) : value;
  const isNumber = typeof raw === 'number' || (typeof raw === 'string' && /^\s*\d+\s*$/.test(raw));
  const label = isNumber ? text(names[String(Number(raw))]) : text(raw);
  return isNoMatch(label) ? '' : label;
}

// `fn` ne s'exécute qu'après `wait` ms sans nouvel appel, avec les arguments du dernier : une rafale d'appels (les éditions d'un
// tableur) n'en fait qu'un. Le tout premier appel passe sans attendre : c'est celui du chargement, qu'aucune rafale n'accompagne,
// et l'attendre retardait de `wait` ms l'ouverture de l'annuaire.
export function debounce(fn, wait) {
  let timer = null;
  let first = true;
  return (...args) => {
    clearTimeout(timer);
    if (first) {
      first = false;
      fn(...args);
      return;
    }
    timer = setTimeout(() => fn(...args), wait);
  };
}

// Chaque lecture prend un numéro ; seule la plus récente peut appliquer son
// résultat, pour qu'une lecture lente n'écrase pas un affichage plus récent.
export function createRequestSequencer() {
  let latest = 0;
  return {
    next: () => ++latest,
    isLatest: id => id === latest
  };
}

// Compare deux jeux de tables id → libellé par contenu : reconstruire les menus
// de filtres ferme ceux qui sont ouverts, donc seulement si un libellé a changé.
export function referenceMapsEqual(a, b) {
  const tablesA = Object.keys(a);
  const tablesB = Object.keys(b);
  if (tablesA.length !== tablesB.length) return false;
  return tablesA.every(table => {
    const mapA = a[table] || {};
    const mapB = b[table] || {};
    const idsA = Object.keys(mapA);
    const idsB = Object.keys(mapB);
    if (idsA.length !== idsB.length) return false;
    return idsA.every(id => mapA[id] === mapB[id]);
  });
}

// Un élément de ReferenceList arrive en id numérique ou déjà résolu en texte
// (« CME »), comme une Référence simple. Ne traiter que l'id fait disparaître
// les tags des cartes (CHANGELOG 1.5.1).
export function resolveListItem(item, referenceMap) {
  if (typeof item === 'string') return isIdListText(item) ? '' : text(item);
  return referenceMap?.[String(item)] || '';
}

// Un libellé par valeur distincte, à la casse et aux accents près : le compte
// d'une option de menu compte les contacts, pas leurs lignes de table liées.
export function uniqueLabels(labels) {
  const seen = new Set();
  return labels.filter(label => {
    const key = normalize(label);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// libellé normalisé → identifiant de ligne (la plus petite en cas de doublon),
// calculé une fois par table de libellés plutôt qu'à chaque contact.
const rowIdsByLabel = new WeakMap();
function rowIdByLabel(detailMap, label) {
  if (!rowIdsByLabel.has(detailMap)) {
    const index = new Map();
    Object.entries(detailMap).forEach(([id, known]) => {
      const key = normalize(known);
      if (!index.has(key)) index.set(key, id);
    });
    rowIdsByLabel.set(detailMap, index);
  }
  return rowIdsByLabel.get(detailMap).get(normalize(label));
}

// Regroupement d'un élément de ReferenceList (par exemple le domaine d'une
// compétence). Un identifiant désigne une ligne ; un texte déjà résolu désigne
// la ligne par son libellé de détail, à retrouver dans `detailMap`.
function resolveGroupItem(item, groupMap, detailMap) {
  const id = typeof item === 'string' ? rowIdByLabel(detailMap || {}, item) : item;
  return (id && groupMap?.[String(id)]) || '';
}

// Libellés des catégories dont BDD porte une ReferenceList. Un id sans
// libellé est ignoré plutôt qu'affiché brut (« 47 » n'aide personne).
function listLabels(contact, referenceMaps) {
  return Object.fromEntries(LIST_CATEGORIES.map(({ key, column, groups }) => {
    const resolve = groups
      ? item => resolveGroupItem(item, referenceMaps[key], referenceMaps[groups])
      : item => resolveListItem(item, referenceMaps[key]);
    return [key, uniqueLabels(listItems(contact[column]).map(resolve).filter(Boolean))];
  }));
}

// ===== LES ACTIONS QUE LA CARTE MONTRE SANS TÂCHE =====
// La section « Actions » d'une carte porte les tâches de la personne (BDD.Taches), rangées par numéro d'action (demande d'Antoine du 16 novembre
// 2026, 1.39.0). Mais des personnes n'ont une action que dans la colonne BDD.Actions, sans le détail des tâches : la 1.39.0, qui ne lisait plus cette
// colonne, leur retirait toute action (« ceux qui avaient des Actions, la catégorie a disparu »). Comportement voulu par Antoine : « ceux qui
// n'avaient que des actions de renseigné et pas le détail des tâches, on affiche que les actions ». Une action de la colonne Actions s'affiche donc
// tant qu'aucune des tâches de la personne n'est de ce numéro (« Action 2 : Processus métiers » et la tâche « 2.1 » se recouvrent : la tâche seule).
// Une action sans numéro s'affiche toujours. `taskLabels` : les libellés des tâches de la personne (listLabels). Rend les libellés de ces actions.
export function heldActionsOf(contact, referenceMaps, taskLabels) {
  const held = uniqueLabels(listItems(contact[ACTIONS_COLUMN]).map(item => resolveListItem(item, referenceMaps.actions)).filter(Boolean));
  if (held.length === 0) return NO_LABELS;
  const taskKeys = new Set(taskLabels.map(normalize));
  const covered = new Set(taskLabels.map(taskActionNumber).filter(number => number !== null));
  const shown = held.filter(label => {
    const number = actionNumber(label);
    return !taskKeys.has(normalize(label)) && (number === null || !covered.has(number));
  });
  return shown.length > 0 ? shown : NO_LABELS;
}

// Aucune action à ajouter : la même liste vide pour tous les contacts (un annuaire en compte des milliers).
const NO_LABELS = Object.freeze([]);

// Les libellés d'une catégorie tels que la fiche les écrit dans Grist, sans les actions que la carte ajoute d'elle-même (heldActionsOf) : ce
// que la fenêtre de profil modifie, et donc ce que la relecture compare. Une action ajoutée à la carte n'est pas un ajout de la personne, et
// celle qu'une tâche vient recouvrir n'est pas un retrait.
export function recordedLabelsOf(contact, key) {
  const labels = labelsOf(contact, key);
  return key === 'taches' && contact.heldActions?.length > 0 ? labels.filter(label => !contact.heldActions.includes(label)) : labels;
}

// Libellé normalisé de la ligne `id`, calculé une fois par table de libellés : normalize() coûte cher
// et les mêmes tâches reviennent d'un contact à l'autre.
const normalizedLabels = new WeakMap();
function normalizedLabel(labelMap, id) {
  if (!normalizedLabels.has(labelMap)) normalizedLabels.set(labelMap, new Map());
  const cache = normalizedLabels.get(labelMap);
  if (!cache.has(id)) cache.set(id, normalize(labelMap[id]));
  return cache.get(id);
}

// Le rôle de la personne dans chacune de ses tâches : { libellé normalisé de la tâche → [rôles] }. Il se lit
// sur les lignes brutes de Taches que BDD.Taches désigne pour elle (par identifiant de ligne), pas sur le
// libellé corrigé : plusieurs lignes brutes le partagent, et un rôle voisin n'est pas le sien. Une étiquette
// qui regroupe plusieurs lignes de la personne les donne toutes, sans doublon. Une tâche sans rôle, ou dont la
// ligne n'a pas de libellé corrigé (elle n'est pas affichée), n'a pas d'entrée.
function taskRolesOf(contact, referenceMaps) {
  const roles = referenceMaps[TASK_ROLES];
  const labels = referenceMaps.taches;
  if (!roles || !labels || Object.keys(roles).length === 0) return {};
  const byLabel = new Map();
  listItems(contact.Taches).forEach(item => {
    const role = Number.isSafeInteger(item) && roles[item];
    if (!role || !labels[item]) return;
    const label = normalizedLabel(labels, item);
    byLabel.set(label, [...(byLabel.get(label) ?? []), role]);
  });
  return Object.fromEntries([...byLabel].map(([label, list]) => [label, list.length > 1 ? uniqueLabels(list) : list]));
}

// ===== RÔLES DANS LE PUI =====
// Les rôles que la personne a choisis (BDD.Role_dans_le_PUI, une liste depuis la 1.42.0 : ils se cumulent) ne disent pas tout : une personne qui a au moins une action est « Membre
// d'une action », qu'elle ait aussi un autre rôle ou non (demande d'Antoine du 16 novembre 2026 : « le widget le met et le retire »). Ce rôle-là
// n'est écrit nulle part : il se calcule à chaque lecture d'après les actions de la personne (BDD.Taches). Une personne qui perd sa dernière
// action le perd donc d'elle-même, et celle dont Grist, un import ou un administrateur change les actions n'attend personne. Si la table des
// rôles le porte déjà (« Membre d'une action »), sa valeur écrite dans BDD est ignorée : seul le calcul compte. Il se lit comme les autres
// rôles (filtre, pastille de carte) ; un rôle de la table qui ne porte pas ce nom (« Coordinateur de communauté ») reste tel quel.
//
// « Responsable d'une action » se calcule de la même façon (1.40.0) d'après les actions que la personne a cochées « Responsable de » dans son
// profil (BDD.Taches_responsable, voir responsibleActions) : le rôle reste celui du filtre, mais la carte l'écrit avec les actions, « Responsable
// de l'action 1.2 » (`roleTexts`, tagText).
//
// Le nom d'un rôle calculé est celui que la table des rôles porte quand elle en a un qui lui ressemble (casse, accents, apostrophes et tournure
// ignorés : « Membre de l'action » vaut « Membre d'une action »), sinon celui-ci ; `known` et `responsibleKnown` disent si la table l'a (le menu
// du filtre les propose aussi quand elle ne l'a pas : main.js, refreshFilterMenus).
export const MEMBER_ROLE = 'Membre d’une action';
export const RESPONSIBLE_ROLE = 'Responsable d’une action';
const MEMBER_ROLE_PATTERN = /^membre\b.*\baction/;
const RESPONSIBLE_ROLE_PATTERN = /^responsable\b.*\b(?:action|tache)/;
// Les mots d'un rôle, sans casse, accents ni ponctuation : « Membre d'une action » et « membre d’une  Action » s'écrivent pareil.
const roleWords = value => normalize(value).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const automaticRolesOf = new WeakMap();
export function automaticRoles(roleMap) {
  if (!roleMap || typeof roleMap !== 'object') {
    return { member: MEMBER_ROLE, known: false, responsible: RESPONSIBLE_ROLE, responsibleKnown: false };
  }
  if (!automaticRolesOf.has(roleMap)) {
    const labels = Object.entries(roleMap).sort(([a], [b]) => Number(a) - Number(b)).map(([, known]) => known);
    const member = labels.find(known => MEMBER_ROLE_PATTERN.test(roleWords(known)));
    const responsible = labels.find(known => RESPONSIBLE_ROLE_PATTERN.test(roleWords(known)));
    automaticRolesOf.set(roleMap, {
      member: member ?? MEMBER_ROLE, known: member !== undefined,
      responsible: responsible ?? RESPONSIBLE_ROLE, responsibleKnown: responsible !== undefined
    });
  }
  return automaticRolesOf.get(roleMap);
}

// Les rôles que le menu du filtre propose : ceux de la table, plus les rôles calculés quand elle ne les a pas (une personne les a, calculés,
// même si aucune ligne de la table ne les porte). Leur clé n'est pas un identifiant de ligne : ces rôles n'en ont pas, et la liste de la
// fenêtre de profil, elle, ne lit que la table. « Responsable d'une action » n'est proposé que si le document a la colonne qui le fait
// exister (`responsible` : BDD.Taches_responsable est là) : sans elle personne ne peut l'avoir, et l'option ne filtrerait rien.
export function filterableRoles(roleMap, { responsible: columnExists = false } = {}) {
  const { member, known, responsible, responsibleKnown } = automaticRoles(roleMap);
  const addResponsible = columnExists && !responsibleKnown;
  if (known && !addResponsible) return roleMap;
  return { ...roleMap, ...(known ? {} : { membre: member }), ...(addResponsible ? { responsable: responsible } : {}) };
}

// Les rôles d'une personne, dans l'ordre où la carte les écrit : celui qu'elle a choisi (sauf les rôles calculés, que le calcul seul décide),
// puis « Membre d'une action » si elle a au moins une action, puis « Responsable d'une action » si elle en a coché au moins une dont elle est
// responsable. `stored` : les libellés de BDD.Role_dans_le_PUI ; `hasActions` : la personne a au moins une action ; `roleMap` : les libellés de
// la table des rôles ; `isResponsible` : elle est responsable d'au moins une de ses actions (responsibleActions). Un « Responsable d'une
// action » choisi à la main reste tel quel tant que la personne n'a coché aucune action : il ne dit alors rien de plus.
export function roleEntries(stored, hasActions, roleMap, isResponsible = false) {
  const { member, responsible } = automaticRoles(roleMap);
  // `stored` : les libellés des rôles que la personne a (plusieurs depuis la 1.42.0), ou un seul libellé.
  const chosen = [stored].flat().filter(Boolean).filter(role => {
    const own = roleWords(role);
    return own && own !== roleWords(member) && !(isResponsible && own === roleWords(responsible));
  });
  return [...chosen, ...(hasActions ? [member] : []), ...(isResponsible ? [responsible] : [])];
}

// Les actions dont la personne est responsable : celles de BDD.Taches_responsable (une liste de lignes de Taches, comme BDD.Taches) qu'elle a
// aussi, comparées par libellé corrigé (plusieurs lignes brutes de Taches peuvent le partager : celle qu'elle a cochée dans « Responsable de »
// n'est pas forcément celle de ses actions). Une action cochée qu'elle n'a plus ne compte pas. Triées dans l'ordre des numéros. `held` : les
// libellés de ses actions (listLabels). La colonne absente de BDD (le widget la crée, schema.js) ou vide : aucune.
export function responsibleActions(contact, referenceMaps, held) {
  const flagged = listItems(contact[RESPONSIBLE_COLUMN]);
  if (flagged.length === 0 || held.length === 0) return [];
  const heldKeys = new Set(held.map(normalize));
  const labels = flagged.map(item => resolveListItem(item, referenceMaps.taches)).filter(label => label && heldKeys.has(normalize(label)));
  return uniqueLabels(labels).sort(compareLabels);
}

// Le texte de la pastille « Responsable d'une action » d'une personne : « Responsable de l'action 1.2 », ou « Responsable des actions 1.2, 1.3 »
// (demande d'Antoine du 16 novembre 2026 : « Responsable de l'action x.y »). Le numéro d'une action est celui de son libellé (taskCode) ; une
// action sans numéro s'écrit par son libellé.
export function responsibleText(actions) {
  const codes = [...new Set(actions.map(label => taskCode(label) ?? label))];
  return codes.length === 1 ? `Responsable de l’action ${codes[0]}` : `Responsable des actions ${codes.join(', ')}`;
}

// Le texte d'une pastille de la carte : son libellé, sauf pour le rôle « Responsable d'une action », qui dit de quelles actions (`roleTexts`,
// calculé par enrich). Le libellé reste ce que le filtre, les compteurs et les clics lisent ; le texte, lui, est ce qu'on affiche et ce que la
// relecture compare.
export function tagText(contact, key, label) {
  return (key === 'role' ? ownValue(contact.roleTexts, normalize(label)) : undefined) ?? label;
}

// Ajoute à un contact `labels` (pour chaque catégorie, la liste de ses libellés), `taskRoles`
// et les indicateurs de son établissement. `etabFlags` est optionnel : sans lui,
// aucun indicateur n'est vrai et le contact n'est pas éligible.
export function enrich(contact, referenceMaps, etabFlags) {
  // BDD.Etablissement est une Référence directe vers la ligne d'Etablissements
  // (jamais le nom de domaine de l'e-mail). refLabel() en gère les formes
  // possibles : identifiant de ligne, ['R', table, id] ou texte déjà résolu.
  const etablissement = refLabel(contact.Etablissement, referenceMaps.etablissement);
  const lists = listLabels(contact, referenceMaps);
  const actions = responsibleActions(contact, referenceMaps, lists.taches);
  // Les actions de la colonne BDD.Actions qu'aucune tâche de la personne ne recouvre s'ajoutent à ses tâches (heldActionsOf) : la carte les
  // montre, sans filtre, et la personne a une action, donc le rôle « Membre d'une action », qu'elle ait des tâches ou non.
  const heldActions = heldActionsOf(contact, referenceMaps, lists.taches);
  const shownActions = heldActions.length > 0 ? [...lists.taches, ...heldActions] : lists.taches;
  const chosenRoles = uniqueLabels(listItems(contact.Role_dans_le_PUI).map(item => resolveListItem(item, referenceMaps.role)).filter(Boolean));
  const roles = roleEntries(chosenRoles, shownActions.length > 0, referenceMaps.role, actions.length > 0);
  const flags = etablissementFlags(contact, etabFlags);

  return {
    ...contact,
    // L'établissement n'a qu'une valeur mais prend la même forme de liste que les autres
    // catégories : filters.js et render.js n'ont ainsi pas de cas particulier (le badge de la
    // carte utilise `etablissement_label`). Le rôle en a plusieurs (voir roleEntries).
    labels: {
      ...lists,
      taches: shownActions,
      etablissement: etablissement ? [etablissement] : [],
      role: roles
    },
    // Ceux des libellés de `labels.taches` qui sont des actions sans tâche : la carte les montre sans filtre (render.js).
    heldActions,
    taskRoles: taskRolesOf(contact, referenceMaps),
    // Le texte de la pastille du rôle « Responsable d'une action » (tagText) ; rien pour une personne qui n'en est pas responsable.
    roleTexts: actions.length > 0 ? { [normalize(automaticRoles(referenceMaps.role).responsible)]: responsibleText(actions) } : {},
    etablissement_label: etablissement,
    etablissement_fondateur: flags?.fondateur === true,
    etablissement_partenaire: flags?.partenaire === true,
    etablissement_ok_pour_apparaitre: flags?.ok_pour_apparaitre === true
  };
}

// Libellés d'un contact enrichi pour une catégorie (liste vide si aucun).
export function labelsOf(contact, key) {
  return contact.labels?.[key] ?? [];
}

// « Prénom Nom » tel que la carte l'affiche ; « Sans nom » quand les deux manquent.
export function displayName(contact) {
  return `${text(contact.prenom)} ${text(contact.nom)}`.trim() || 'Sans nom';
}

// ===== INDICATEURS D'UN ÉTABLISSEMENT =====
// Colonnes booléennes de la table Etablissements (specs.md) : fondateur,
// partenaire, autres (jamais affiché) et ok_pour_apparaitre (validation, verrou
// global). Indexées par id de ligne (byId) : c'est ainsi qu'un contact retrouve
// son établissement via BDD.Etablissement, et que le menu du filtre se restreint.
// byLabel (acronyme-sinon-nom-complet) ne sert que si Grist envoie la Référence
// déjà résolue en texte.
//
// Dans ce cas, deux lignes de même libellé et de statuts différents ne se
// départagent pas par leur ordre : on garde le plus strict (vrai seulement s'il
// l'est partout, donc contacts masqués dans le doute) et le libellé est listé
// dans `conflicts`.
const ETABLISSEMENT_LABEL_FIELDS = CATEGORIES.etablissement.field;

const FLAG_NAMES = ['fondateur', 'partenaire', 'ok_pour_apparaitre'];

function strictestFlags(a, b) {
  return Object.fromEntries(FLAG_NAMES.map(name => [name, a[name] && b[name]]));
}

export function etablissementFlagsFromRows(rows) {
  const byId = {};
  const byLabel = new Map(); // un libellé peut être « __proto__ » : un objet ordinaire ne le garderait pas
  const conflicts = new Set();
  rows.forEach(row => {
    if (row.id === null || row.id === undefined) return;
    const flags = Object.fromEntries(FLAG_NAMES.map(name => [name, row[name] === true]));
    byId[String(row.id)] = flags;
    const label = pickLabel(row, ETABLISSEMENT_LABEL_FIELDS);
    if (!label) return;
    const known = byLabel.get(label);
    if (known && FLAG_NAMES.some(name => known[name] !== flags[name])) conflicts.add(label);
    byLabel.set(label, known ? strictestFlags(known, flags) : flags);
  });
  return { byId, byLabel: Object.fromEntries(byLabel), conflicts: [...conflicts] };
}

// Indicateurs de l'établissement d'un contact, d'après BDD.Etablissement : par
// identifiant de ligne quand la Référence en donne un (cas normal avec
// fetchTable), par libellé quand Grist l'a déjà résolue en texte. null si elle
// est vide ou ne correspond à aucune ligne d'Etablissements.
export function etablissementFlags(contact, etabFlags) {
  const cell = contact?.Etablissement;
  const id = refId(cell);
  if (id) return etabFlags?.byId?.[String(id)] || null;
  const label = typeof cell === 'string' ? text(cell) : '';
  return (label && ownValue(etabFlags?.byLabel, label)) || null;
}

// Éligible = établissement validé (ok_pour_apparaitre) ET fondateur ou
// partenaire, jamais « autres ». Un établissement inconnu n'a aucun indicateur :
// exclu plutôt qu'affiché sans validation.
export function isEtablissementEligible(contact) {
  return contact.etablissement_ok_pour_apparaitre === true &&
    (contact.etablissement_fondateur === true || contact.etablissement_partenaire === true);
}

// Options du menu Établissement : les établissements dont une fiche peut s'afficher, donc validés
// (ok_pour_apparaitre) ET fondateurs ou partenaires, jamais « autres » (comme isEtablissementEligible).
// `scope` : les interrupteurs Fondateurs/Partenaires, lus comme pour les cartes (matchesScope, filters.js) :
// un partenaire n'a pas d'option tant que Partenaires est éteint, un fondateur tant que Fondateurs l'est ;
// sans `scope`, aucun interrupteur ne retire rien. Les libellés affichés sur les cartes viennent de
// referenceMaps, non restreint.
export function filterVisibleEstablishments(labelMap, etabFlags, scope) {
  const { fondateur, partenaire } = scope ?? { fondateur: true, partenaire: true };
  const result = {};
  Object.entries(labelMap || {}).forEach(([id, label]) => {
    const flags = etabFlags?.byId?.[id];
    if (flags?.ok_pour_apparaitre === true && ((fondateur && flags.fondateur) || (partenaire && flags.partenaire))) result[id] = label;
  });
  return result;
}

// ===== ADRESSE AFFICHÉE =====
// L'adresse que la carte montre : celle que la personne a choisi d'afficher (BDD.email_affiche,
// colonne facultative) quand elle n'est pas vide, sinon l'adresse de son compte (BDD.email). Elle
// ne sert qu'à l'affichage : qui est connecté, les droits et l'unicité des adresses restent fondés
// sur `email`.
export function shownEmail(contact) {
  return text(contact?.email_affiche) || text(contact?.email);
}

// ===== LIEN MAILTO =====
// Une adresse saisie à la main peut contenir des paramètres (`?cc=...`) ou
// plusieurs destinataires : on ne fabrique le lien que pour une adresse simple,
// sinon le texte reste affiché sans lien.
const SAFE_EMAIL = /^[^\s@,;?#&%<>"]+@[^\s@,;?#&%<>"]+$/;

export function mailtoHref(email) {
  const address = text(email);
  return SAFE_EMAIL.test(address) ? `mailto:${address}` : '';
}

// ===== EFFECTIFS =====
// Un effectif écrit à la française : « 1 234 contacts », l'espace insécable fine entre les milliers que le navigateur donne à la langue
// (jamais un nombre coupé en fin de ligne). Pour les phrases ; les nombres des pastilles de menu restent des chiffres seuls.
const COUNT_FORMAT = new Intl.NumberFormat('fr-FR');
export const formatCount = count => COUNT_FORMAT.format(count);

// Le compteur de contacts : « 12 contacts », ou « 12 sur 245 contacts » quand la recherche ou un filtre écarte des contacts : il dit
// combien sont masqués (audit UI/UX, U36). `total` : ce que les interrupteurs Fondateurs/Partenaires laissent voir (countInScope,
// filters.js), si bien que la vue d'arrivée, sans recherche ni filtre, reste « 245 contacts » comme dans la maquette.
export function contactCountText(shown, total) {
  if (shown >= total) return `${formatCount(shown)} contact${shown > 1 ? 's' : ''}`;
  return `${formatCount(shown)} sur ${formatCount(total)} contacts`;
}

// ===== LIEN TEL =====
// Le numéro que montre la carte (formatPhone) devient un lien `tel:` quand il se compose sans équivoque : des chiffres, des
// séparateurs usuels (espace, point, tiret) et un « + » devant pour un numéro international. Une saisie libre (« poste 23 »,
// deux numéros, « (0) » après l'indicatif...) reste du texte : composer un numéro déduit à la place de la personne serait
// pire que de ne rien proposer. De 6 à 15 chiffres (le plus long numéro international en compte 15).
const DIALABLE_PHONE = /^\+?[\d\s.-]+$/;

export function telHref(phone) {
  const shown = text(phone);
  if (!DIALABLE_PHONE.test(shown)) return '';
  const digits = shown.replace(/\D/g, '');
  if (digits.length < 6 || digits.length > 15) return '';
  return `tel:${shown.startsWith('+') ? '+' : ''}${digits}`;
}

// ===== CHARGEMENT COMPLET DE L'ANNUAIRE =====

// Sans l'une de ces colonnes aucun contact n'est affichable : mieux vaut une
// erreur explicite qu'un annuaire vide. Accepte_apparaitre en fait partie : sans
// elle on ne sait pas qui a accepté d'apparaître, et afficher tout le monde dans
// le doute serait pire qu'afficher personne. Les autres colonnes de BDD
// (Fonction, email, numero_de_telephone, Role_dans_le_PUI…) sont facultatives :
// absentes, elles ne s'affichent simplement pas. `perimetre` n'en fait plus partie : depuis la
// 1.27.0 il ne décide plus de qui apparaît, le widget ne le lit plus.
const REQUIRED_COLUMNS = ['nom', 'prenom', 'Etablissement', CONSENT_COLUMN];

// Colonnes d'Etablissements dont dépend l'éligibilité des contacts (specs.md) :
// l'une d'elles renommée, et plus aucun contact ne s'affiche.
const REQUIRED_ETABLISSEMENT_COLUMNS = ['fondateur', 'partenaire', 'ok_pour_apparaitre'];

// Lecture impossible d'une donnée indispensable. `message` est une phrase
// française destinée au bandeau d'état.
export class DirectoryLoadError extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = 'DirectoryLoadError';
  }
}

// Le bandeau d'état quand l'annuaire ne se charge pas : ce qui manque (la table ou la colonne, que `DirectoryLoadError` nomme), le geste
// qui répare le plus souvent (le bouton « Réessayer » du bandeau, status-ui.js), puis qui prévenir. `retried` : une nouvelle tentative
// vient d'échouer, ce que le message dit pour qu'un clic sans effet ne passe pas pour un bouton mort (audit UI/UX, U30).
export function describeLoadFailure(error, { retried = false } = {}) {
  const reason = error instanceof DirectoryLoadError ? ` (${error.message})` : '';
  return `Impossible de charger l'annuaire depuis Grist${reason}. ${retried ? 'La nouvelle tentative a échoué. ' : ''}`
    + `Cliquez sur « Réessayer » ; si le problème persiste, prévenez la personne qui gère l'annuaire (le détail est dans la console du navigateur).`;
}

// Une personne n'apparaît que si elle l'a accepté (BDD.Accepte_apparaitre, une
// case à cocher) : seul `true` vaut accord. Vide, faux, 0 ou texte : pas d'accord.
export function hasAccepted(record) {
  return record[CONSENT_COLUMN] === true;
}

// Une demande de fiche attend la validation d'un administrateur (1.45.0, BDD.En_attente_validation) : seul `true` vaut attente. Vide, faux ou
// colonne absente : la fiche est validée, comme toutes celles qui existaient avant la colonne.
export function isPendingRow(record) {
  return record?.[PENDING_COLUMN] === true;
}

// `rows` : les lignes de BDD. Une personne apparaît si sa fiche est validée (pas une demande en attente), si elle a accepté (Accepte_apparaitre),
// si elle a un nom ou un prénom et si son établissement est éligible : rien d'autre ne compte, pas même `perimetre`.
export function buildContacts(rows, referenceMaps, etabFlags) {
  return rows
    .filter(row => !isPendingRow(row))
    .filter(hasAccepted)
    .map(row => enrich(row, referenceMaps, etabFlags))
    .filter(contact => contact.nom || contact.prenom)
    .filter(isEtablissementEligible)
    .sort(compareContacts);
}

// Pourquoi une ligne de BDD apparaît dans l'annuaire, ou non : reprend, critère
// par critère, ceux de buildContacts() (un test vérifie que les deux concordent).
//   accepted, named            accord de la personne, nom ou prénom
//   etablissement              'ok', ou ce qui l'empêche : 'missing' (aucun),
//                              'unknown' (absent d'Etablissements), 'not_validated'
//                              (ok_pour_apparaitre) ou 'not_eligible' (ni fondateur
//                              ni partenaire)
//   partnerOnly                affichée seulement avec l'interrupteur Partenaires
//   pending                    la fiche est une demande qui attend la validation d'un administrateur (1.45.0)
//   visible                    tous les critères sont réunis
export function describeVisibility(row, referenceMaps, etabFlags) {
  const contact = enrich(row, referenceMaps, etabFlags);
  const flags = etablissementFlags(row, etabFlags);
  const eligible = isEtablissementEligible(contact);
  let etablissement = 'ok';
  if (!eligible) {
    if (isEmptyReference(row.Etablissement)) etablissement = 'missing';
    else if (!flags) etablissement = 'unknown';
    else if (!flags.ok_pour_apparaitre) etablissement = 'not_validated';
    else etablissement = 'not_eligible';
  }
  const accepted = hasAccepted(row);
  const named = Boolean(contact.nom || contact.prenom);
  const pending = isPendingRow(row);
  return {
    accepted,
    named,
    etablissement,
    partnerOnly: eligible && !contact.etablissement_fondateur,
    pending,
    visible: !pending && accepted && named && eligible
  };
}

// La clé de comparaison du nom d'une fiche (1.47.0) : prénom et nom sans casse, accents, tirets ni apostrophes, dans n'importe quel ordre
// (« Marie-Claire Dupont » = « DUPONT Marie Claire »). '' quand il manque le prénom ou le nom : un nom seul ne désigne pas une personne.
export function nameKey(row) {
  if (!text(row?.prenom) || !text(row?.nom)) return '';
  return [...new Set(normalizeForSearch(`${text(row.prenom)} ${text(row.nom)}`).split(' ').filter(Boolean))].sort().join(' ');
}

// Pourquoi l'établissement d'une fiche ne peut pas la faire apparaître : 'missing' (la référence est vide), 'unknown' (elle désigne une ligne
// qui n'existe pas dans Etablissements), ou null (la fiche est rattachée à une ligne qui existe : fondateur, partenaire ou autre, ce n'est
// pas ici la question). Les mêmes mots que describeVisibility (`etablissement`).
export function attachmentProblem(row, etabFlags) {
  if (isEmptyReference(row?.Etablissement)) return 'missing';
  return etablissementFlags(row, etabFlags) ? null : 'unknown';
}

// Toutes les lignes de BDD, affichées ou non, retrouvables par adresse e-mail (la
// personne connectée) ou par identifiant de ligne (la fiche qu'on veut modifier) :
// c'est ce qui permet de dire à une personne pourquoi elle n'apparaît pas. Une
// adresse peut figurer sur plusieurs lignes ; findByEmail() les renvoie toutes.
// Deux index construits d'un seul passage : jamais de recherche linéaire par appel. `columns` :
// les colonnes de BDD (à défaut, celles de sa première ligne), pour proposer à une personne sans
// fiche les champs que la table porte.
export function createPeopleIndex(rows, referenceMaps, etabFlags, columns = rows.length ? Object.keys(rows[0]) : []) {
  const byEmail = new Map();
  const byId = new Map();
  rows.forEach(row => {
    byId.set(row.id, row);
    const key = normalizeEmail(row.email);
    if (!key) return;
    if (!byEmail.has(key)) byEmail.set(key, []);
    byEmail.get(key).push(row);
  });
  // Le choix de présence qu'une écriture réussie a enregistré dans Grist, quand la relecture qui devait le montrer
  // a échoué : sans lui, l'interrupteur resterait sur l'ancien état et un deuxième clic réécrirait la même valeur.
  // L'index suivant, construit d'une lecture réussie, repart sans cette mémoire.
  const written = new Map();
  let byName = null;
  const unlinkedRows = () => rows.filter(row => !isPendingRow(row) && (text(row.nom) || text(row.prenom)) && attachmentProblem(row, etabFlags));
  const current = row => (written.has(row.id) ? { ...row, [CONSENT_COLUMN]: written.get(row.id) } : row);
  const entry = source => {
    const row = current(source);
    return {
      row,
      name: `${text(row.prenom)} ${text(row.nom)}`.trim(),
      etablissement: refLabel(row.Etablissement, referenceMaps.etablissement),
      status: describeVisibility(row, referenceMaps, etabFlags)
    };
  };
  return {
    columns,
    hasEmailColumn: rows.length === 0 || 'email' in rows[0],
    findByEmail(email) {
      const key = normalizeEmail(email);
      return (key ? byEmail.get(key) || [] : []).map(entry);
    },
    findById(id) {
      return byId.has(id) ? entry(byId.get(id)) : null;
    },
    // Les demandes de fiche en attente de validation (1.45.0), de la plus ancienne à la plus récente (l'ordre des lignes de BDD). Un
    // administrateur les voit ; les autres personnes n'en lisent d'ordinaire aucune (règles d'accès, GRIST_SETUP.md).
    pendingRequests() {
      return rows.filter(isPendingRow).map(entry);
    },
    hasPendingColumn: columns.includes(PENDING_COLUMN),
    // Les AUTRES lignes de BDD qui portent le même nom (prénom et nom, nameKey) que la ligne `id`, adresse différente ou non : un doublon possible
    // (1.47.0). Une personne qui a plusieurs adresses (université, laboratoire, organisme) se retrouve ainsi sur deux lignes.
    twinsOf(id) {
      if (!byName) {
        byName = new Map();
        rows.forEach(row => {
          const key = nameKey(row);
          if (!key) return;
          if (!byName.has(key)) byName.set(key, []);
          byName.get(key).push(row);
        });
      }
      const row = byId.get(id);
      const key = row ? nameKey(row) : '';
      return key ? (byName.get(key) || []).filter(other => other.id !== id).map(entry) : [];
    },
    // Les fiches VALIDÉES dont la personne a accepté d'apparaître et qui ne s'affichent pas parce qu'aucun établissement n'est rattaché (la référence est
    // vide ou désigne une ligne qui n'existe pas) : un administrateur les rattache (1.47.0). Une fiche en attente n'en fait pas partie (c'est une demande).
    unlinkedFiches() {
      return unlinkedRows().filter(row => hasAccepted(current(row))).map(entry);
    },
    // Les mêmes fiches sans établissement, mais dont la personne n'a PAS (ou pas encore) accepté d'apparaître (1.47.1) : une ligne ajoutée à la main ou importée
    // a souvent la case vide. Rattachée, elle resterait masquée ; un administrateur la retrouve pourtant ici, sans que la pastille les compte (un import peut
    // en laisser des centaines).
    unlinkedWithoutConsent() {
      return unlinkedRows().filter(row => !hasAccepted(current(row))).map(entry);
    },
    // Les fiches validées d'un établissement que l'annuaire ne montre pas faute d'accord (1.46.0 ; depuis la 1.46.1, c'est aussi ce que devient la fiche d'une
    // personne qui part : le départ décoche `Accepte_apparaitre`), dans l'ordre des lignes de BDD : le responsable les relit pour en réactiver une. Une fiche
    // en attente de validation n'en fait pas partie (elle n'est pas encore une fiche).
    withoutConsentOf(etablissementId) {
      return rows.filter(row => !isPendingRow(row) && !hasAccepted(row) && refId(row.Etablissement) === etablissementId).map(entry);
    },
    // `ids` : les lignes de BDD dont Grist a enregistré le choix `accepted`.
    rememberConsent(ids, accepted) {
      ids.forEach(id => written.set(id, accepted));
    }
  };
}

// Quand la table contient des lignes mais qu'aucun contact n'est affichable, dit pourquoi (colonne vide, établissements non
// validés...) au lieu de laisser un « 0 contact » inexpliqué. `message` : la phrase du bandeau, en clair pour qui consulte l'annuaire ;
// `detail` : la même cause avec le nom des colonnes, pour la console, à l'usage de qui gère le document (audit UI/UX, U30).
function describeEmptyDirectory(rows, contacts) {
  if (contacts.length > 0 || rows.length === 0) return null;
  if (rows.every(row => isEmptyReference(row.Etablissement))) {
    return {
      message: 'Aucun contact ne peut s\'afficher : aucun n\'est rattaché à un établissement. Prévenez la personne qui gère l\'annuaire.',
      detail: 'Etablissement est vide pour tous les contacts : aucun ne peut s\'afficher. Vérifiez cette colonne dans Grist.'
    };
  }
  if (!rows.some(hasAccepted)) {
    return {
      message: 'Personne n\'a encore accepté d\'apparaître dans l\'annuaire.',
      detail: 'Personne n\'a accepté d\'apparaître : Accepte_apparaitre n\'est coché pour aucun contact. '
        + 'Cochez cette colonne dans Grist pour les personnes qui doivent figurer dans l\'annuaire.'
    };
  }
  return {
    message: 'Aucun contact ne remplit les conditions pour s\'afficher (un nom, un établissement validé, fondateur ou partenaire). '
      + 'Prévenez la personne qui gère l\'annuaire.',
    detail: `Aucun contact affichable alors que la table ${MAIN_TABLE} contient des lignes : vérifiez les noms et Etablissement `
      + '(établissement validé, fondateur ou partenaire).'
  };
}

// Lit toutes les tables en parallèle : { nom de table → résultat de Promise.allSettled }.
async function readAllTables(docApi) {
  const names = [MAIN_TABLE, ...REFERENCE_TABLES];
  // async : une erreur levée de façon synchrone par docApi devient un rejet.
  const settled = await Promise.allSettled(names.map(async name => docApi.fetchTable(name)));
  return Object.fromEntries(names.map((name, index) => [name, settled[index]]));
}

// Sans ces tables rien ne peut s'afficher : leur lecture ratée est une erreur.
function requireReadable(results, log) {
  [MAIN_TABLE, 'Etablissements'].forEach(name => {
    if (results[name].status === 'fulfilled') return;
    log.warn(`[REFS] Impossible de charger ${name}`, results[name].reason);
    throw new DirectoryLoadError(`table « ${name} » illisible`, results[name].reason);
  });
}

// Colonnes de `columns` qui manquent à la table (lue en lignes). Une table vide
// ne permet pas de les vérifier : rien n'est signalé.
function missingColumns(rows, columns) {
  return rows.length ? columns.filter(column => !(column in rows[0])) : [];
}

function requireColumns(table, columns, rows) {
  const missing = missingColumns(rows, columns);
  if (missing.length) {
    throw new DirectoryLoadError(`colonne « ${missing.join(' », « ')} » absente de la table ${table}`);
  }
}

// Libellés d'un regroupement (les compétences macro) pour chaque ligne de la
// catégorie qu'il regroupe, `detailMap` : une ligne que le regroupement ne couvre
// pas prend le libellé `fallback`, pour qu'aucun de ses contacts ne devienne
// introuvable. Deux écritures d'un même regroupement (casse, accents) n'en font
// qu'un, celle de la plus petite ligne.
export function groupLabelMap(groupMap, detailMap, fallback) {
  const spellings = new Map();
  const result = {};
  Object.keys(detailMap).forEach(id => {
    const label = text(groupMap[id]) || fallback;
    if (!label) return;
    const key = normalize(label);
    if (!spellings.has(key)) spellings.set(key, label);
    result[id] = spellings.get(key);
  });
  return result;
}

// Lit la colonne de libellé d'une catégorie : { map: id → libellé,
// labelColumnsMissing } (aucune colonne de libellé n'existe : le menu et les tags
// seraient vides en silence). Une catégorie `corrected` (voir constants.js) lit sa seule
// colonne corrigée dès que la table en remplit au moins une : une ligne qui n'en a pas est
// laissée de côté, la console dit combien, au lieu d'être montrée avec son libellé brut.
function readReferenceMap({ key, table, field, corrected, optional, referential }, result, log, names) {
  const rows = tableToRows(result.value);
  const labelFields = [].concat(field);
  const correctedOnly = corrected === true && rows.some(row => text(row[labelFields[0]]));
  const map = labelMapFromRows(rows, correctedOnly ? labelFields.slice(0, 1) : labelFields, referential ? label => referentialLabel(label, names) : undefined);
  const withoutLabel = rows.length - Object.keys(map).length;
  log.info(`[REFS] ${key} (${table}): ${Object.keys(map).length} entrées`
    + (withoutLabel ? ` (${withoutLabel} ligne(s) sans ${correctedOnly ? `${labelFields[0]}, ignorée(s)` : labelFields.join('/')})` : ''));
  const absent = missingColumns(rows, labelFields);
  // Une colonne facultative (le rangement C.U.R.I.E) qui manque n'est pas une anomalie : la console le dit, rien de plus.
  if (absent.length && optional) log.info(`[REFS] ${table}: colonne(s) facultative(s) absente(s) : ${absent.join(', ')}`);
  else if (absent.length) log.warn(`[REFS] ${table}: colonne(s) de libellé introuvable(s) : ${absent.join(', ')}`);
  return { map, labelColumnsMissing: absent.length === labelFields.length };
}

// id → libellé des lignes de la table d'un référentiel (`referential` dans constants.js), qui nomme les groupes d'un regroupement dont la
// colonne est une Référence. Une table absente ou illisible ne donne aucun nom : la console le dit, aucun bandeau (le rangement est facultatif),
// et les numéros de la colonne n'ont alors pas de groupe.
function readReferentialNames({ key, referential }, results, log) {
  const result = results[referential.table];
  if (result.status === 'rejected') {
    log.info(`[REFS] ${key} : la table ${referential.table} est absente ou illisible, ses lignes ne peuvent pas nommer les groupes.`, result.reason?.message || result.reason || '');
    return {};
  }
  const rows = tableToRows(result.value);
  const names = labelMapFromRows(rows, referential.field);
  const absent = missingColumns(rows, [].concat(referential.field));
  log.info(`[REFS] ${key} (${referential.table}) : ${Object.keys(names).length} libellé(s)`
    + (absent.length === [].concat(referential.field).length ? ` ; colonne(s) introuvable(s) : ${absent.join(', ')}` : ''));
  return names;
}

// Le rôle de chaque ligne de la table des tâches (colonne facultative `Taches_role`, voir TASK_ROLES dans
// constants.js) : identifiant de ligne → rôle, sans les lignes qui n'en ont pas. Sans la colonne, ou vide,
// il n'y a simplement aucun rôle à montrer : rien n'est signalé. Une table illisible garde les rôles précédents.
function readTaskRoles(result, previousMaps) {
  if (result.status === 'rejected') return previousMaps[TASK_ROLES] ?? {};
  return labelMapFromRows(tableToRows(result.value), [TASK_ROLE_COLUMN]);
}

// ===== TÂCHES RANGÉES PAR ACTION =====
// Aucune colonne ne relie une tâche à son action : le numéro avant le point du libellé de la
// tâche (« 1.3 Animer le réseau ») est celui de son action, que la table Actions porte dans
// son libellé (« Action 1 : Gouvernance »). Voir `numberedIn` dans constants.js.

// « 1.3 Animer le réseau », « T1.3 », « Tâche n° 1.3 : … » → 1. Un libellé qui ne commence
// pas par un numéro de la forme 1.3 n'a pas d'action (« 2 formations » non plus).
const TASK_ACTION_NUMBER = /^\s*(?:t(?:[aâ]che)?\.?\s*)?(?:n\s*°\s*)?(\d+)\s*\.\s*\d/i;

// « Action 1 : Gouvernance », « Action n° 1 », « A1 », « 1. Gouvernance », « 1 - Gouvernance »
// → 1. Un numéro de la forme 1.3 est celui d'une tâche, pas d'une action.
const ACTION_NUMBER = /^\s*(?:action|a)?\s*(?:n\s*°\s*)?(\d+)(?!\d|\s*[.,]\s*\d)/i;

// Des crochets en tête (« [ PUI ] Action 1: Pilotage », « [X][Y] 1.3 Animer ») sont un préfixe que la
// personne a ajouté aux libellés, pas le numéro : on les ignore pour lire le numéro. Le libellé, lui,
// reste entier (c'est lui que le menu affiche).
const LEADING_BRACKETS = /^(?:\s*\[[^\]]*\])+/;

const numberIn = (pattern, label) => {
  const match = pattern.exec(text(label).replace(LEADING_BRACKETS, ''));
  return match ? Number(match[1]) : null;
};

// Le numéro de l'action d'une tâche d'après son libellé ; null sans numéro.
export const taskActionNumber = label => numberIn(TASK_ACTION_NUMBER, label);

// Le numéro complet d'une tâche d'après son libellé : « 1.3 Animer le réseau », « T1.3 » et « Tâche n° 1.3 : … » → « 1.3 » ; null sans
// numéro de la forme 1.3. C'est ce que la pastille « Responsable de l'action 1.3 » écrit.
const TASK_CODE = /^\s*(?:t(?:[aâ]che)?\.?\s*)?(?:n\s*°\s*)?(\d+)\s*\.\s*(\d+)/i;
export function taskCode(label) {
  const match = TASK_CODE.exec(text(label).replace(LEADING_BRACKETS, ''));
  return match ? `${Number(match[1])}.${Number(match[2])}` : null;
}

// Le numéro d'une action d'après son libellé ; null sans numéro.
export const actionNumber = label => numberIn(ACTION_NUMBER, label);

// numéro → libellé de l'action qui le porte (la plus petite ligne si deux le portent).
function actionLabelsByNumber(actionMap) {
  const byNumber = new Map();
  Object.entries(actionMap)
    .sort(([a], [b]) => Number(a) - Number(b))
    .forEach(([, label]) => {
      const number = actionNumber(label);
      if (number !== null && !byNumber.has(number)) byNumber.set(number, label);
    });
  return byNumber;
}

// id de tâche → libellé de son action, pour les tâches dont le numéro est celui d'une action.
function groupsFromNumbers(detailMap, actionMap) {
  const actions = actionLabelsByNumber(actionMap);
  const groupMap = {};
  Object.entries(detailMap).forEach(([id, label]) => {
    const action = actions.get(taskActionNumber(label));
    if (action) groupMap[id] = action;
  });
  return groupMap;
}

// Complète un regroupement avec le libellé de repli des lignes non classées ; la
// console dit lesquelles, pour les classer dans Grist. Un regroupement déduit des
// numéros (`numberedIn`) qui ne classe aucune ligne ne range rien : le menu reste à
// plat plutôt que de tout cacher sous le seul groupe de repli.
function completeGroupMap({ key, table, groups, fallback, numberedIn }, referenceMaps, log) {
  const detailMap = referenceMaps[groups] || {};
  const groupMap = numberedIn ? groupsFromNumbers(detailMap, referenceMaps[numberedIn] || {}) : referenceMaps[key] || {};
  const ids = Object.keys(detailMap);
  const unclassified = ids.filter(id => !text(groupMap[id]));
  if (numberedIn && unclassified.length === ids.length) {
    if (ids.length) {
      const numbered = Object.values(detailMap).filter(label => taskActionNumber(label) !== null).length;
      const actions = actionLabelsByNumber(referenceMaps[numberedIn] || {}).size;
      log.info(`[REFS] ${table}: aucune ligne n'est rattachée à une action pour ${key} `
        + `(${numbered} sur ${ids.length} ont un numéro, ${actions} action(s) en ont un) : le menu reste à plat.`);
    }
    return {};
  }
  if (unclassified.length) {
    log.info(`[REFS] ${table}: ${unclassified.length} ligne(s) sans regroupement pour ${key}, `
      + `${fallback ? `classées sous « ${fallback} »` : 'laissées de côté (elles restent dans les autres rangements)'} (identifiants de ligne) :`,
    unclassified.slice(0, 20));
  }
  return groupLabelMap(groupMap, detailMap, fallback);
}

// Les libellés de chaque catégorie. Une table illisible garde les libellés
// précédents de ses catégories ; `unreadable` la signale, `unlabeled` les
// catégories dont aucune colonne de libellé n'existe.
function readReferenceMaps(results, previousMaps, log) {
  // La table d'un référentiel est facultative comme sa colonne : sa lecture ratée est dite par readReferentialNames, sans bandeau.
  const referentialTables = new Set(REFERENCE_SOURCES.filter(source => source.referential).map(source => source.referential.table));
  const unreadable = REFERENCE_TABLES.filter(table => results[table].status === 'rejected' && !referentialTables.has(table));
  unreadable.forEach(table => log.warn(`[REFS] Impossible de charger ${table}`, results[table].reason));

  const referenceMaps = {};
  const unlabeled = [];
  const withoutLabelColumn = new Set();
  REFERENCE_SOURCES.forEach(source => {
    if (source.numberedIn) return; // déduit des libellés déjà lus, voir completeGroupMap
    const result = results[source.table];
    if (result.status === 'rejected') {
      referenceMaps[source.key] = previousMaps[source.key] ?? {};
      // Un rangement facultatif que la lecture d'avant n'offrait pas ne s'offre pas davantage parce que la table est illisible : classer
      // toutes les compétences sous le seul groupe de repli ferait un faux onglet.
      if (source.optional && Object.keys(referenceMaps[source.key]).length === 0) withoutLabelColumn.add(source.key);
      return;
    }
    const read = readReferenceMap(source, result, log, source.referential ? readReferentialNames(source, results, log) : undefined);
    referenceMaps[source.key] = read.map;
    if (read.labelColumnsMissing) {
      // Une colonne facultative absente ne s'annonce pas au bandeau : le rangement qu'elle donnerait n'est simplement pas proposé.
      if (!source.optional) unlabeled.push({ table: source.table, fields: [].concat(source.field) });
      withoutLabelColumn.add(source.key);
    } else if (source.optional && Object.keys(read.map).length === 0) {
      // Une colonne facultative vide ne range rien : classer toutes les lignes sous le seul groupe de repli n'aiderait personne.
      log.info(`[REFS] ${source.key} (${source.table}) : colonne ${[].concat(source.field).join('/')} vide`
        + `${source.referential ? ` ou sans aucune ligne que ${source.referential.table} nomme` : ''}, le rangement correspondant n'est pas proposé.`);
      withoutLabelColumn.add(source.key);
    }
  });
  referenceMaps[TASK_ROLES] = readTaskRoles(results[CATEGORIES.taches.table], previousMaps);
  // Les regroupements se complètent une fois toutes les maps lues. Sans colonne
  // de regroupement, rien n'est classé : un filtre vide vaut mieux qu'un filtre
  // où tout le monde est « Autres ». Celui qui se déduit des numéros n'a rien à
  // garder d'une lecture ratée : il se recalcule sur les libellés des deux tables.
  REFERENCE_SOURCES
    .filter(source => source.groups && !withoutLabelColumn.has(source.key))
    .forEach(source => { referenceMaps[source.key] = completeGroupMap(source, referenceMaps, log); });
  return { referenceMaps, unreadable, unlabeled };
}

// Les contacts sans Etablissement ne s'affichent pas. Seuls leurs identifiants
// de ligne sont journalisés : la console peut être partagée pendant une démo.
function warnAboutMissingEtablissement(rows, log) {
  const ids = rows.filter(row => isEmptyReference(row.Etablissement)).map(row => row.id);
  if (!ids.length) return;
  log.warn(`[ETABLISSEMENT] ${ids.length}/${rows.length} contact(s) sans Etablissement `
    + 'renseigné (identifiants de ligne Grist) :', ids.slice(0, 20));
}

// Les personnes dont la carte montre une action de la colonne BDD.Actions faute de tâche de ce numéro (heldActionsOf) : la console en donne le
// nombre, jamais les noms. Pour ces personnes le filtre « Actions » ne trouve rien (il cherche des tâches) : leur ajouter des tâches dans Grist les y
// rend visibles.
function reportHeldActions(contacts, log) {
  const count = contacts.filter(contact => contact.heldActions?.length > 0).length;
  if (count) {
    log.info(`[REFS] ${count} contact(s) affichable(s) ont une action dans la colonne ${ACTIONS_COLUMN} de BDD sans tâche de ce numéro : `
      + 'leur carte montre l\'action, sans filtre ; le filtre « Actions » ne les trouve que par leurs tâches.');
  }
}

// Les cellules de liste que Grist n'a pas pu lire comme une liste de références : du texte fait de numéros (« [0,14,21,30] »), que Grist affiche en
// rouge. Entre crochets, le widget les lit comme des numéros de ligne de la table liée (listItems) ; sans crochets, il ne les montre pas. Dans les
// deux cas la console dit où elles sont (identifiants de ligne de BDD et forme du texte, jamais un nom) pour les corriger dans Grist : la fiche d'une
// telle personne ne peut pas être modifiée depuis le widget tant que la cellule est du texte (profile-save.js).
function warnAboutTextInLists(rows, log) {
  const columns = [...new Set([...LIST_CATEGORIES.map(({ column }) => column), ACTIONS_COLUMN, RESPONSIBLE_COLUMN, ROLE_COLUMN])];
  columns.forEach(column => {
    const bad = rows.filter(row => typeof row[column] === 'string' && isIdListText(row[column]));
    if (bad.length === 0) return;
    const readable = bad.filter(row => idsInText(row[column]) !== null).length;
    const examples = [...new Set(bad.map(row => text(row[column])))].slice(0, 3).join(' ; ');
    log.warn(`[LISTES] ${MAIN_TABLE}.${column} : ${bad.length} cellule(s) contiennent un texte de numéros au lieu d'une liste de références `
      + `(exemples : ${examples} ; identifiants de ligne : ${bad.slice(0, 20).map(row => row.id).join(', ')}). `
      + `Le widget en lit ${readable} comme des numéros de ligne (le 0 est ignoré)${bad.length > readable ? ` et ne montre pas les ${bad.length - readable} autre(s)` : ''} ; `
      + 'Grist les affiche en rouge. À corriger dans Grist : ces fiches ne sont pas modifiables depuis le widget.');
  });
}

// Les personnes qui n'ont pas accepté d'apparaître sont normales, pas une anomalie : la console en
// donne seulement le nombre (jamais leurs noms).
function logWithoutConsent(rows, log) {
  const count = rows.filter(row => !hasAccepted(row)).length;
  if (count) log.info(`[CONSENTEMENT] ${count}/${rows.length} contact(s) masqué(s) : Accepte_apparaitre n'est pas coché.`);
}

// Des acronymes en double ne masquent des contacts que lorsque Grist envoie
// l'établissement en texte : avec un identifiant de ligne, chaque contact garde
// le statut de sa propre ligne d'Etablissements.
function resolvedByLabel(rows) {
  return rows.some(row => typeof row.Etablissement === 'string' && text(row.Etablissement));
}

// Messages du bandeau d'état pour tout ce qui rend l'annuaire incomplet.
function directoryIssues({ unreadable, unlabeled, etabFlags, rows, emptyReason }) {
  const issues = [];
  if (unreadable.length) {
    issues.push(`Tables illisibles (${unreadable.join(', ')}) : des libellés ou des tags peuvent manquer.`);
  }
  if (unlabeled.length) {
    const expected = unlabeled.map(({ table, fields }) => `${table} (${fields.join(' ou ')})`).join(', ');
    issues.push(`Colonne de libellé introuvable : ${expected}. Les tags et le filtre correspondants restent vides.`);
  }
  if (etabFlags.conflicts.length && resolvedByLabel(rows)) {
    issues.push(`Acronymes en double dans Etablissements (${etabFlags.conflicts.join(', ')}) avec des statuts `
      + 'différents : leurs contacts sont masqués.');
  }
  if (emptyReason) issues.push(emptyReason);
  return issues;
}

// Lit BDD et toutes les tables de référence (chacune une seule fois) et
// renvoie { contacts, referenceMaps, etabFlags, people, etablissementRows, issues } ;
// `people` est l'index des lignes de BDD par adresse e-mail (createPeopleIndex).
// `etablissementRows` : les lignes brutes d'Etablissements, dont branding.js tire les logos.
//
// BDD et Etablissements sont indispensables : leur lecture ratée lève une
// DirectoryLoadError (l'appelant garde l'affichage précédent). Une autre table
// illisible n'empêche pas l'affichage : on réutilise ses libellés précédents
// (`previousMaps`) et on le signale dans `issues`, messages français destinés
// au bandeau d'état.
export async function loadDirectory(docApi, { previousMaps = {}, log = console } = {}) {
  const results = await readAllTables(docApi);
  requireReadable(results, log);

  const rows = tableToRows(results[MAIN_TABLE].value);
  requireColumns(MAIN_TABLE, REQUIRED_COLUMNS, rows);
  const etablissementRows = tableToRows(results.Etablissements.value);
  requireColumns('Etablissements', REQUIRED_ETABLISSEMENT_COLUMNS, etablissementRows);

  const { referenceMaps, unreadable, unlabeled } = readReferenceMaps(results, previousMaps, log);
  referenceMaps[ETABLISSEMENT_NAMES] = labelMapFromRows(etablissementRows, ['nom_complet', 'acronyme']);
  const etabFlags = etablissementFlagsFromRows(etablissementRows);
  const contacts = buildContacts(rows, referenceMaps, etabFlags);
  // Les demandes en attente (1.45.0) ne sont ni des contacts ni une anomalie : les avertissements ne parlent que des fiches validées.
  const validated = rows.filter(row => !isPendingRow(row));
  const waiting = rows.length - validated.length;
  log.info(`[GRIST] Enregistrements reçus: ${rows.length} (contacts affichables : ${contacts.length}${waiting ? `, demandes en attente : ${waiting}` : ''})`);
  reportHeldActions(contacts, log);
  warnAboutTextInLists(rows, log);
  warnAboutMissingEtablissement(validated, log);
  logWithoutConsent(validated, log);

  const empty = describeEmptyDirectory(validated, contacts);
  if (empty) log.warn(`[GRIST] ${empty.detail}`);
  // Les colonnes de BDD viennent de la table elle-même : une table vide en a aussi.
  const mainTable = results[MAIN_TABLE].value;
  const columns = mainTable && typeof mainTable === 'object' && !Array.isArray(mainTable) ? Object.keys(mainTable) : undefined;
  return {
    contacts,
    referenceMaps,
    etabFlags,
    people: createPeopleIndex(rows, referenceMaps, etabFlags, columns),
    etablissementRows,
    issues: directoryIssues({ unreadable, unlabeled, etabFlags, rows, emptyReason: empty?.message })
  };
}
