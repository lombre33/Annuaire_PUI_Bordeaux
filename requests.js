// Les demandes de fiche en attente de validation (1.45.0, Antoine, 19 novembre 2026) : une personne qui n'est pas dans l'annuaire crée sa fiche
// (profile-save.js, createProfile), qui reste une DEMANDE (BDD.En_attente_validation vraie) tant qu'un administrateur ne l'a pas validée. Ici, ce
// que l'administrateur lit (la liste des demandes, avec ce qui aide à décider) et ce qu'il écrit : valider (la case passe à faux) ou refuser
// (la ligne est supprimée). Aucun DOM ; requests-ui.js dessine la fenêtre. Les écritures ne sont que des lignes de BDD, jamais une table.

import { CONSENT_COLUMN, ETABLISSEMENT_DOMAIN_COLUMN, ETABLISSEMENT_TABLE, MAIN_TABLE, PENDING_COLUMN } from './constants.js';
import { attachmentProblem, etablissementFlagsFromRows, refId, tableToRows, text } from './grist-data.js';
import { classifyWriteError } from './presence.js';
import { domainMatches, domainsOf, emailDomain } from './domains.js';

// Une erreur dont le message est une phrase française destinée à l'administrateur ; l'erreur d'origine reste dans `cause` et dans la console.
export class RequestError extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = 'RequestError';
  }
}

const FAILURES = {
  noEtablissement: 'Cette demande n\'est rattachée à aucun établissement qui existe\u00a0: choisissez-en un avant de valider. Rien n\'a été écrit.',
  etablissement: 'L\'établissement choisi n\'existe plus dans Etablissements\u00a0: rien n\'a été écrit. Fermez la fenêtre, rouvrez-la et choisissez-en un autre.',
  denied: 'Grist a refusé : vos droits ne permettent pas de traiter cette demande.',
  read: 'Grist n\'a pas pu relire la demande. Réessayez ; si le problème persiste, le détail est dans la console du navigateur.',
  other: 'La demande n\'a pas pu être traitée. Réessayez ; si le problème persiste, le détail est dans la console du navigateur.'
};

// Les autres fiches qui portent le même nom qu'une demande ou qu'une fiche à rattacher, pour que l'administrateur voie un doublon avant de décider
// (1.47.0) : { id, name, email, etablissement, visible, pending }. `twins` : people.twinsOf(id) (grist-data.js).
function describeTwins(twins) {
  return twins.map(({ row, name, etablissement, status }) => ({
    id: row.id,
    name: name || 'Sans nom',
    email: text(row.email),
    etablissement: etablissement || 'Sans établissement',
    visible: status.visible,
    pending: status.pending
  }));
}

// Ce que l'administrateur lit d'une demande : { id, name, email, etablissement, etablissementId, attached, fonction, domain, twins } ;
//   attached   la demande désigne un établissement qui existe dans Etablissements (sinon la valider telle quelle donnerait une fiche invisible)
//   domain   'ok' (le domaine de l'adresse est l'un de ceux de l'établissement choisi), 'other' (il ne l'est pas : à regarder avant de valider),
//            'unknown' (Etablissements n'a pas de colonne des domaines, ou l'établissement n'en déclare aucun : rien à comparer)
//   twins    les autres fiches du même nom (describeTwins), vide quand il n'y en a pas
// `persons` : people.pendingRequests() (grist-data.js) ; `etablissementRows` : les lignes d'Etablissements ; `twinsOf` : people.twinsOf.
export function describeRequests(persons, etablissementRows = [], { twinsOf = () => [] } = {}) {
  const byId = new Map(etablissementRows.filter(row => Number.isInteger(row.id)).map(row => [row.id, row]));
  return persons.map(({ row, name, etablissement }) => {
    const listed = domainsOf(byId.get(refId(row.Etablissement))?.[ETABLISSEMENT_DOMAIN_COLUMN]);
    const domain = emailDomain(row.email);
    return {
      id: row.id,
      name: name || 'Sans nom',
      email: text(row.email),
      etablissement: etablissement || 'Sans établissement',
      etablissementId: refId(row.Etablissement) || 0,
      attached: byId.has(refId(row.Etablissement) || 0),
      fonction: text(row.Fonction),
      domain: listed.length === 0 || !domain ? 'unknown' : domainMatches(domain, listed) ? 'ok' : 'other',
      twins: describeTwins(twinsOf(row.id))
    };
  });
}

// Les fiches validées qui ne peuvent pas apparaître faute d'établissement (people.unlinkedFiches(), 1.47.0) : { id, name, email, fonction,
// problem, accepted, twins } ; `problem` : 'missing' (aucun établissement) ou 'unknown' (la référence désigne une ligne qui n'existe pas).
export function describeUnlinked(persons, etabFlags, { twinsOf = () => [] } = {}) {
  return persons.map(({ row, name, status }) => ({
    id: row.id,
    name: name || 'Sans nom',
    email: text(row.email),
    fonction: text(row.Fonction),
    problem: attachmentProblem(row, etabFlags) ?? 'missing',
    accepted: status?.accepted === true,
    twins: describeTwins(twinsOf(row.id))
  }));
}

// Relit la ligne de la demande avant d'écrire : un autre administrateur a pu la valider ou la refuser entre-temps. Renvoie
// { status: 'ready' } ou { status: 'gone' } (la ligne n'existe plus) ou { status: 'done' } (elle n'est plus en attente). Lève une RequestError.
async function inspect(docApi, request, log) {
  let table;
  try {
    table = await docApi.fetchTable(MAIN_TABLE);
  } catch (error) {
    log.error('[PROFIL] lecture de BDD impossible :', error);
    throw new RequestError(FAILURES.read, error);
  }
  const row = tableToRows(table).find(candidate => candidate.id === request.id);
  if (!row) return { status: 'gone' };
  if (row[PENDING_COLUMN] !== true) return { status: 'done' };
  return { status: 'ready' };
}

async function write(docApi, action, log) {
  try {
    await docApi.applyUserActions([action]);
  } catch (error) {
    log.error('[PROFIL] écriture impossible :', error);
    throw new RequestError(FAILURES[classifyWriteError(error)] ?? FAILURES.other, error);
  }
}

// L'établissement qu'un administrateur choisit : il doit exister dans Etablissements au moment d'écrire (un autre administrateur a pu retirer la ligne).
// Renvoie les indicateurs de la table ; lève une RequestError.
async function checkEtablissement(docApi, etablissement, log) {
  let rows;
  try {
    rows = tableToRows(await docApi.fetchTable(ETABLISSEMENT_TABLE));
  } catch (error) {
    log.error('[PROFIL] lecture d\'Etablissements impossible :', error);
    throw new RequestError(FAILURES.read, error);
  }
  if (!Number.isInteger(etablissement) || etablissement <= 0 || !rows.some(row => row.id === etablissement)) throw new RequestError(FAILURES.etablissement);
  return etablissementFlagsFromRows(rows);
}

// Valide la demande : la fiche devient une fiche ordinaire (elle apparaît si la personne a accepté d'apparaître et si son établissement est
// éligible). `etablissement` (1.47.0) : l'identifiant d'un autre établissement que l'administrateur choisit en validant ; il s'écrit dans la même
// action que la validation (tout ou rien). Renvoie { status: 'validated' }, ou 'gone' / 'done' quand la demande n'était plus à traiter (rien n'est écrit).
export async function approveRequest(docApi, request, { log = console, etablissement = null } = {}) {
  const state = await inspect(docApi, request, log);
  if (state.status !== 'ready') return state;
  // Fermé par défaut : valider une demande sans établissement qui existe ferait une fiche que l'annuaire ne montrerait jamais.
  if (etablissement === null && request.attached !== true) throw new RequestError(FAILURES.noEtablissement);
  const values = { [PENDING_COLUMN]: false };
  if (etablissement !== null) {
    await checkEtablissement(docApi, etablissement, log);
    if (etablissement !== request.etablissementId) values.Etablissement = etablissement;
  }
  await write(docApi, ['UpdateRecord', MAIN_TABLE, request.id, values], log);
  return { status: 'validated', corrected: 'Etablissement' in values };
}

// Relit BDD et Etablissements avant d'écrire sur une fiche validée sans établissement. Renvoie { row, etabFlags } (la ligne telle que Grist l'a maintenant), ou
// null quand la ligne n'existe plus. Lève une RequestError.
async function readFiche(docApi, fiche, log) {
  let table;
  let etabRows;
  try {
    [table, etabRows] = await Promise.all([docApi.fetchTable(MAIN_TABLE), docApi.fetchTable(ETABLISSEMENT_TABLE)]);
  } catch (error) {
    log.error('[PROFIL] lecture impossible :', error);
    throw new RequestError(FAILURES.read, error);
  }
  const row = tableToRows(table).find(candidate => candidate.id === fiche.id);
  return row ? { row, etabFlags: etablissementFlagsFromRows(tableToRows(etabRows)) } : null;
}

// Rattache une fiche validée qui n'a pas d'établissement (1.47.0) : relit la ligne, vérifie qu'elle n'est toujours ni en attente ni rattachée à
// une ligne qui existe, puis n'écrit QUE la référence `Etablissement`. Renvoie { status: 'attached' }, ou 'gone' (la ligne n'existe plus) / 'done'
// (un autre administrateur l'a déjà rattachée, ou c'est une demande en attente : rien n'est écrit). Lève une RequestError.
export async function attachFiche(docApi, fiche, etablissement, { log = console } = {}) {
  const found = await readFiche(docApi, fiche, log);
  if (!found) return { status: 'gone' };
  if (found.row[PENDING_COLUMN] === true || !attachmentProblem(found.row, found.etabFlags)) return { status: 'done' };
  await checkEtablissement(docApi, etablissement, log);
  await write(docApi, ['UpdateRecord', MAIN_TABLE, fiche.id, { Etablissement: etablissement }], log);
  return { status: 'attached' };
}

// Masque une fiche validée sans établissement (1.47.2) : relit la ligne, vérifie qu'elle est toujours validée, sans établissement et cochée « Accepte
// d'apparaître », puis n'écrit QUE cette case, à faux. Rien n'est supprimé ; la fiche passe dans les fiches masquées de « À traiter » (la personne, ou
// un administrateur dans Grist, peut recocher la case). Renvoie { status: 'hidden' }, ou 'gone' / 'done' (déjà masquée, rattachée entre-temps, ou
// demande en attente : rien n'est écrit, pour ne jamais masquer une fiche qu'un autre administrateur vient de rendre visible). Lève une RequestError.
export async function hideFiche(docApi, fiche, { log = console } = {}) {
  const found = await readFiche(docApi, fiche, log);
  if (!found) return { status: 'gone' };
  const { row, etabFlags } = found;
  if (row[PENDING_COLUMN] === true || !attachmentProblem(row, etabFlags) || row[CONSENT_COLUMN] !== true) return { status: 'done' };
  await write(docApi, ['UpdateRecord', MAIN_TABLE, fiche.id, { [CONSENT_COLUMN]: false }], log);
  return { status: 'hidden' };
}

// Refuse la demande : la ligne est supprimée (la personne peut redemander). Renvoie { status: 'refused' }, ou 'gone' / 'done' sans rien écrire.
export async function refuseRequest(docApi, request, { log = console } = {}) {
  const state = await inspect(docApi, request, log);
  if (state.status !== 'ready') return state;
  await write(docApi, ['RemoveRecord', MAIN_TABLE, request.id], log);
  return { status: 'refused' };
}
