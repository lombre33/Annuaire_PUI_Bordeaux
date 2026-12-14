import { test } from 'node:test';
import assert from './support/assert.mjs';
import { RequestError, approveRequest, attachFiche, describeRequests, describeUnlinked, hideFiche, refuseRequest } from '../requests.js';
import { loadDirectory } from '../grist-data.js';
import { createFakeGrist } from './support/fake-grist.js';
import { logged, quiet } from './support/logs.mjs';
import { ADMIN_EMAIL, DOMAIN_COLUMN, withIdentity, withRequest, withValidation } from './fixtures.mjs';

// ===== requests : valider ou refuser une fiche demandée par la personne (1.45.0) =====

// Un document avec trois demandes : Zoé (domaine du CHU, établissement CHU), Léo (domaine du CHU, mais il demande l'UBM) et Mia (domaine d'un
// établissement qui n'en déclare aucun : INSERM a son domaine vidé).
function tablesWithRequests() {
  let tables = withValidation(withIdentity());
  tables.Etablissements[DOMAIN_COLUMN][3] = '';
  tables = withRequest(tables, { email: 'zoe@chu-bordeaux.example', prenom: 'Zoé', nom: 'Nouvelle', Etablissement: 1, Fonction: 'Pharmacienne' });
  tables = withRequest(tables, { email: 'leo@chu-bordeaux.example', prenom: 'Léo', nom: 'Voisin', Etablissement: 2 });
  tables = withRequest(tables, { email: 'mia@inserm.example', prenom: 'Mia', nom: 'Chercheuse', Etablissement: 4 });
  return tables;
}

async function world(options = {}) {
  const tables = options.tables ?? tablesWithRequests();
  const fake = createFakeGrist({ user: { email: ADMIN_EMAIL }, ...options, tables });
  const directory = await loadDirectory(fake.docApi, { log: quiet });
  const twinsOf = id => directory.people.twinsOf(id);
  return {
    ...fake, ...directory, tables,
    described: () => describeRequests(directory.people.pendingRequests(), directory.etablissementRows, { twinsOf }),
    unlinked: () => describeUnlinked(directory.people.unlinkedFiches(), directory.etabFlags, { twinsOf }),
    silent: () => describeUnlinked(directory.people.unlinkedWithoutConsent(), directory.etabFlags, { twinsOf })
  };
}
const writes = w => w.calls.filter(call => ['AddRecord', 'UpdateRecord', 'RemoveRecord'].includes(call.action));

test('describeRequests gives what helps to decide, and says whether the domain of the address is the one of the établissement asked for', async () => {
  const w = await world();
  assert.deepEqual(w.described().map(({ id, ...rest }) => rest), [
    { name: 'Zoé Nouvelle', email: 'zoe@chu-bordeaux.example', etablissement: 'CHU', etablissementId: 1, attached: true, fonction: 'Pharmacienne', domain: 'ok', twins: [] },
    { name: 'Léo Voisin', email: 'leo@chu-bordeaux.example', etablissement: 'UBM', etablissementId: 2, attached: true, fonction: '', domain: 'other', twins: [] },
    { name: 'Mia Chercheuse', email: 'mia@inserm.example', etablissement: 'INSERM', etablissementId: 4, attached: true, fonction: '', domain: 'unknown', twins: [] }
  ]);
  assert.deepEqual(w.described().map(request => request.id), [13, 14, 15]);
});

test('describeRequests copes with requests that have no name, no établissement or no domain column at all', () => {
  const person = { row: { id: 9, email: '', Etablissement: 0, Fonction: null }, name: '', etablissement: '' };
  assert.deepEqual(describeRequests([person], []), [{
    id: 9, name: 'Sans nom', email: '', etablissement: 'Sans établissement', etablissementId: 0, attached: false, fonction: '', domain: 'unknown', twins: []
  }]);
  assert.deepEqual(describeRequests([], []), []);
});

test('approveRequest turns the request into a fiche: the pending case becomes false, and nothing else is written', async () => {
  const w = await world();
  const [zoe] = w.described();
  assert.deepEqual(await approveRequest(w.docApi, zoe, { log: quiet }), { status: 'validated', corrected: false });
  assert.deepEqual(writes(w).map(({ action, table, rowId, values }) => ({ action, table, rowId, values })),
    [{ action: 'UpdateRecord', table: 'BDD', rowId: 13, values: { En_attente_validation: false } }]);
  const { people, contacts } = await loadDirectory(w.docApi, { log: quiet });
  assert.deepEqual(people.pendingRequests().map(person => person.name), ['Léo Voisin', 'Mia Chercheuse']);
  assert.equal(people.findByEmail('zoe@chu-bordeaux.example')[0].status.pending, false);
  // Zoé n'a pas encore accepté d'apparaître : validée, sa fiche n'est pas dans l'annuaire pour autant.
  assert.equal(contacts.some(contact => contact.email === 'zoe@chu-bordeaux.example'), false);
});

test('a validated fiche appears in the directory once the person agreed to appear', async () => {
  const tables = tablesWithRequests();
  tables.BDD.Accepte_apparaitre[12] = true;
  const w = await world({ tables });
  await approveRequest(w.docApi, w.described()[0], { log: quiet });
  const { contacts } = await loadDirectory(w.docApi, { log: quiet });
  assert.equal(contacts.some(contact => contact.email === 'zoe@chu-bordeaux.example'), true);
});

test('refuseRequest deletes the row, and only that one', async () => {
  const w = await world();
  const [, leo] = w.described();
  assert.deepEqual(await refuseRequest(w.docApi, leo, { log: quiet }), { status: 'refused' });
  assert.deepEqual(writes(w).map(({ action, table, rowId }) => ({ action, table, rowId })), [{ action: 'RemoveRecord', table: 'BDD', rowId: 14 }]);
  assert.equal(w.tables.BDD.id.length, 14);
  assert.equal(w.tables.BDD.email.includes('leo@chu-bordeaux.example'), false);
  assert.equal(w.tables.BDD.email.includes('zoe@chu-bordeaux.example'), true);
});

test('a request another administrator already dealt with is not written again: it was validated, or it is gone', async () => {
  const w = await world();
  const [zoe, leo] = w.described();
  w.tables.BDD.En_attente_validation[12] = false; // un autre administrateur a validé Zoé
  assert.deepEqual(await approveRequest(w.docApi, zoe, { log: quiet }), { status: 'done' });
  assert.deepEqual(await refuseRequest(w.docApi, zoe, { log: quiet }), { status: 'done' }, 'refuser une fiche validée la supprimerait : jamais');
  w.tables.BDD.En_attente_validation[13] = null; // Léo n'est plus en attente non plus
  assert.deepEqual(await refuseRequest(w.docApi, leo, { log: quiet }), { status: 'done' });
  await w.docApi.applyUserActions([['RemoveRecord', 'BDD', 15]]); // Mia a été supprimée
  assert.deepEqual(await approveRequest(w.docApi, { id: 15 }, { log: quiet }), { status: 'gone' });
  assert.deepEqual(await refuseRequest(w.docApi, { id: 15 }, { log: quiet }), { status: 'gone' });
  assert.equal(writes(w).length, 1, 'seule la suppression simulée ci-dessus est passée');
});

test('a refusal by the access rules, or a failing read, is told in French and logged, and nothing is written', async () => {
  const denied = await world({ denyWrites: ['BDD'] });
  const first = logged();
  for (const act of [approveRequest, refuseRequest]) {
    await assert.rejects(act(denied.docApi, denied.described()[0], { log: first.log }), error => error instanceof RequestError
      && /Grist a refusé/.test(error.message) && /droits/.test(error.message) && Boolean(error.cause));
  }
  assert.equal(first.lines.error.length, 2, 'la console garde le détail');
  assert.equal(denied.tables.BDD.id.length, 15);

  const unreadable = await world();
  const request = unreadable.described()[0];
  const failures = { tables: ['BDD'] };
  const flaky = createFakeGrist({ tables: unreadable.tables, failTables: () => failures.tables });
  await assert.rejects(approveRequest(flaky.docApi, request, { log: quiet }), error => error instanceof RequestError && /n'a pas pu relire la demande/.test(error.message));
  assert.deepEqual(writes(flaky), []);
});


// ===== 1.47.0 : corriger l'établissement en validant, rattacher une fiche sans établissement, repérer les doublons =====

// Ajoute à `tables` une fiche VALIDÉE (pas une demande) : la dernière ligne ajoutée par withRequest, dont la case d'attente est décochée.
function withFiche(tables, values) {
  const copy = withRequest(tables, values);
  copy.BDD.En_attente_validation[copy.BDD.id.length - 1] = false;
  return copy;
}
const etablissementsOf = tables => Object.fromEntries(tables.BDD.id.map((id, index) => [id, tables.BDD.Etablissement[index]]));
const namesOf = contacts => contacts.map(contact => `${contact.prenom} ${contact.nom}`).sort();

test('an administrator can change the établissement while validating: one single write, nothing else moves, and the fiche appears under the new one', async () => {
  const tables = tablesWithRequests();
  tables.BDD.Accepte_apparaitre[13] = true; // Léo veut apparaître
  const w = await world({ tables });
  const before = await loadDirectory(w.docApi, { log: quiet });
  const leo = w.described()[1]; // il demande l'UBM avec une adresse du CHU
  assert.equal(leo.domain, 'other');
  assert.deepEqual(await approveRequest(w.docApi, leo, { log: quiet, etablissement: 1 }), { status: 'validated', corrected: true });
  assert.deepEqual(writes(w).map(({ action, table, rowId, values }) => ({ action, table, rowId, values })),
    [{ action: 'UpdateRecord', table: 'BDD', rowId: 14, values: { En_attente_validation: false, Etablissement: 1 } }]);
  const after = await loadDirectory(w.docApi, { log: quiet });
  // Nombre de contacts : un de plus (Léo), et c'est le seul qui s'ajoute.
  assert.deepEqual(namesOf(after.contacts), [...namesOf(before.contacts), 'Léo Voisin'].sort());
  assert.equal(after.contacts.find(contact => contact.nom === 'Voisin').etablissement_label, 'CHU');
  // Établissement des autres fiches : inchangé.
  const was = etablissementsOf(tables);
  const now = etablissementsOf(w.tables);
  assert.deepEqual({ ...now, 14: was[14] }, was);
  assert.equal(now[14], 1);
});

test('validating with the choice already made, or without any, writes no établissement', async () => {
  const w = await world();
  const [zoe, leo] = w.described();
  await approveRequest(w.docApi, zoe, { log: quiet, etablissement: zoe.etablissementId });
  assert.deepEqual(writes(w).map(call => call.values), [{ En_attente_validation: false }]);
  await approveRequest(w.docApi, leo, { log: quiet });
  assert.deepEqual(writes(w).map(call => call.values), [{ En_attente_validation: false }, { En_attente_validation: false }]);
});

test('a request with no établissement that exists cannot be validated as it is: it would be a fiche nobody sees', async () => {
  let tables = tablesWithRequests();
  tables = withRequest(tables, { email: 'nina@chu-bordeaux.example', prenom: 'Nina', nom: 'Sansetab', Etablissement: 99 });
  const w = await world({ tables });
  const nina = w.described().find(request => request.name === 'Nina Sansetab');
  assert.equal(nina.attached, false);
  await assert.rejects(approveRequest(w.docApi, nina, { log: quiet }), error => error instanceof RequestError && /aucun établissement qui existe/.test(error.message));
  await assert.rejects(approveRequest(w.docApi, nina, { log: quiet, etablissement: 99 }), error => error instanceof RequestError && /n'existe plus/.test(error.message));
  assert.deepEqual(writes(w), []);
  assert.deepEqual(await approveRequest(w.docApi, nina, { log: quiet, etablissement: 2 }), { status: 'validated', corrected: true });
  assert.deepEqual(writes(w).map(call => call.values), [{ En_attente_validation: false, Etablissement: 2 }]);
});

test('an établissement that is not in Etablissements is refused, in French, and nothing is written', async () => {
  const w = await world();
  const [zoe] = w.described();
  for (const bad of [999, 0, -3, 1.5, '2']) {
    await assert.rejects(approveRequest(w.docApi, zoe, { log: quiet, etablissement: bad }), error => error instanceof RequestError && /n'existe plus/.test(error.message), String(bad));
  }
  assert.deepEqual(writes(w), []);
  const denied = await world({ denyWrites: ['BDD'] });
  await assert.rejects(approveRequest(denied.docApi, denied.described()[0], { log: quiet, etablissement: 2 }), error => error instanceof RequestError && /Grist a refusé/.test(error.message));
  assert.equal(denied.tables.BDD.En_attente_validation[12], true);
  assert.equal(denied.tables.BDD.Etablissement[12], 1);
});

test('unlinkedFiches lists the validated fiches whose person wants to appear but that have no établissement that exists, and only those', async () => {
  const tables = withRequest(withValidation(withIdentity()), { email: 'wait@example.test', prenom: 'Wanda', nom: 'Attente', Etablissement: 0, Accepte_apparaitre: true });
  const w = await world({ tables });
  // Eve n'a aucun établissement, Fred en désigne un qui n'existe pas ; Wanda est une demande (pas une fiche), Jules et Iris n'ont pas accepté d'apparaître,
  // la ligne sans nom n'est personne : aucun des quatre n'est à rattacher.
  assert.deepEqual(w.unlinked().map(({ id, name, problem }) => ({ id, name, problem })), [
    { id: 5, name: 'Eve Sans', problem: 'missing' },
    { id: 7, name: 'Fred Inconnu', problem: 'unknown' }
  ]);
  assert.deepEqual(w.people.pendingRequests().map(person => person.name), ['Wanda Attente']);
});

test('a fiche whose établissement exists is never to attach, whatever that établissement is (an « autres » structure hides its people on purpose)', async () => {
  const w = await world({ tables: withValidation(withIdentity()) });
  const ids = w.unlinked().map(fiche => fiche.id);
  assert.equal(ids.includes(3), false, 'Carla : une clinique « autres »');
  assert.equal(ids.includes(4), false, 'Dan : un établissement non validé');
});

test('attachFiche writes the établissement of that fiche and nothing else: one more contact, every other établissement unchanged', async () => {
  const w = await world({ tables: withValidation(withIdentity()) });
  const before = await loadDirectory(w.docApi, { log: quiet });
  const [eve] = w.unlinked();
  assert.deepEqual(await attachFiche(w.docApi, eve, 2, { log: quiet }), { status: 'attached' });
  assert.deepEqual(writes(w).map(({ action, table, rowId, values }) => ({ action, table, rowId, values })),
    [{ action: 'UpdateRecord', table: 'BDD', rowId: 5, values: { Etablissement: 2 } }]);
  const after = await loadDirectory(w.docApi, { log: quiet });
  assert.deepEqual(namesOf(after.contacts), [...namesOf(before.contacts), 'Eve Sans'].sort());
  assert.equal(after.contacts.find(contact => contact.nom === 'Sans').etablissement_label, 'UBM');
  assert.deepEqual(after.people.unlinkedFiches().map(person => person.name), ['Fred Inconnu']);
  const was = etablissementsOf(withValidation(withIdentity()));
  assert.deepEqual({ ...etablissementsOf(w.tables), 5: was[5] }, was);
});

test('attachFiche does not write when the fiche was dealt with meanwhile, and refuses a bad établissement', async () => {
  const w = await world({ tables: withValidation(withIdentity()) });
  const [eve, fred] = w.unlinked();
  w.tables.BDD.Etablissement[4] = 1; // un autre administrateur a rattaché Eve
  assert.deepEqual(await attachFiche(w.docApi, eve, 2, { log: quiet }), { status: 'done' });
  await w.docApi.applyUserActions([['RemoveRecord', 'BDD', 7]]); // Fred a été supprimé
  assert.deepEqual(await attachFiche(w.docApi, fred, 2, { log: quiet }), { status: 'gone' });
  assert.equal(writes(w).length, 1, 'seule la suppression simulée ci-dessus est passée');
  // Une demande en attente n'est pas une fiche : on ne la « rattache » pas, on la valide.
  const requests = await world();
  const [zoe] = requests.described();
  requests.tables.BDD.Etablissement[12] = 0;
  assert.deepEqual(await attachFiche(requests.docApi, zoe, 2, { log: quiet }), { status: 'done' });
  assert.deepEqual(writes(requests), []);
  // Un établissement qui n'existe pas, ou une écriture refusée par Grist.
  const again = await world({ tables: withValidation(withIdentity()) });
  await assert.rejects(attachFiche(again.docApi, again.unlinked()[0], 999, { log: quiet }), error => error instanceof RequestError && /n'existe plus/.test(error.message));
  const denied = await world({ tables: withValidation(withIdentity()), denyWrites: ['BDD'] });
  await assert.rejects(attachFiche(denied.docApi, denied.unlinked()[0], 2, { log: quiet }), error => error instanceof RequestError && /Grist a refusé/.test(error.message));
  assert.equal(denied.tables.BDD.Etablissement[4], 0);
});

test('a person who already has a fiche under another address is signalled as a possible duplicate, on a request and on a fiche to attach', async () => {
  // Marie Curie est déjà dans l'annuaire (CHU, visible) sous une adresse de l'université ; elle redemande une fiche avec l'adresse de son laboratoire,
  // et une autre fiche du même nom attend un établissement.
  let tables = withValidation(withIdentity());
  tables = withFiche(tables, { email: 'marie.curie@u-bordeaux.example', prenom: 'Marie', nom: 'Curie', Etablissement: 1, Accepte_apparaitre: true });
  tables = withRequest(tables, { email: 'marie.curie@labo.example', prenom: 'MARIE', nom: 'curie', Etablissement: 1 });
  // Même prénom seulement, ou même nom seulement : pas un doublon.
  tables = withRequest(tables, { email: 'marie.dupont@chu-bordeaux.example', prenom: 'Marie', nom: 'Dupont', Etablissement: 1 });
  tables = withRequest(tables, { email: 'pierre.curie@chu-bordeaux.example', prenom: 'Pierre', nom: 'Curie', Etablissement: 1 });
  tables = withFiche(tables, { email: 'curie.marie@autre.example', prenom: 'Curie', nom: 'Marie', Etablissement: 0, Accepte_apparaitre: true });
  const w = await world({ tables });
  const [request] = w.described();
  assert.deepEqual(request.twins.map(({ id, ...twin }) => twin), [
    { name: 'Marie Curie', email: 'marie.curie@u-bordeaux.example', etablissement: 'CHU', visible: true, pending: false },
    { name: 'Curie Marie', email: 'curie.marie@autre.example', etablissement: 'Sans établissement', visible: false, pending: false }
  ]);
  const [lonely] = w.unlinked().filter(fiche => fiche.email === 'curie.marie@autre.example');
  assert.deepEqual(lonely.twins.map(twin => `${twin.email} ${twin.pending ? 'en attente' : 'validée'}`), [
    'marie.curie@u-bordeaux.example validée', 'marie.curie@labo.example en attente'
  ]);
  assert.deepEqual(w.described().filter(item => item.name !== 'MARIE curie').map(item => item.twins), [[], []]);
});

// ===== 1.47.1 : une fiche sans établissement dont la personne n'a pas accepté d'apparaître se retrouve aussi =====

test('a validated fiche added by hand (no establishment, no answer about appearing, not pending) is found apart, and attaching it writes the établissement only', async () => {
  // Le cas de la personne d'un laboratoire : une ligne validée (case d'attente vide), sans établissement, dont l'accord n'a jamais été donné.
  const tables = withFiche(withValidation(withIdentity()), { email: 'lina@labo.example', prenom: 'Lina', nom: 'Labo', Etablissement: 0, Accepte_apparaitre: null });
  const w = await world({ tables });
  const lina = w.silent().find(fiche => fiche.name === 'Lina Labo');
  assert.deepEqual({ ...lina, id: undefined }, { id: undefined, name: 'Lina Labo', email: 'lina@labo.example', fonction: '', problem: 'missing', accepted: false, twins: [] });
  assert.equal(w.unlinked().some(fiche => fiche.name === 'Lina Labo'), false, 'elle ne compte pas parmi celles qui veulent apparaître (pastille)');
  assert.equal(w.described().some(request => request.name === 'Lina Labo'), false, 'ce n\'est pas une demande : la case d\'attente est vide');

  const before = await loadDirectory(w.docApi, { log: quiet });
  assert.deepEqual(await attachFiche(w.docApi, lina, 1, { log: quiet }), { status: 'attached' });
  assert.deepEqual(writes(w).map(({ action, table, rowId, values }) => ({ action, table, rowId, values })), [{ action: 'UpdateRecord', table: 'BDD', rowId: lina.id, values: { Etablissement: 1 } }]);
  // Rattachée mais sans accord : toujours masquée, le nombre de contacts ne bouge pas, l'établissement des autres fiches non plus.
  const after = await loadDirectory(w.docApi, { log: quiet });
  assert.deepEqual(namesOf(after.contacts), namesOf(before.contacts));
  assert.equal(after.people.unlinkedWithoutConsent().some(person => person.name === 'Lina Labo'), false, 'plus rien à rattacher');
  // Quand elle accepte d'apparaître, elle entre dans l'annuaire : un contact de plus, un seul.
  w.tables.BDD.Accepte_apparaitre[w.tables.BDD.id.indexOf(lina.id)] = true;
  const accepted = await loadDirectory(w.docApi, { log: quiet });
  assert.deepEqual(namesOf(accepted.contacts), [...namesOf(before.contacts), 'Lina Labo'].sort());
  assert.equal(accepted.contacts.find(contact => contact.nom === 'Labo').etablissement_label, 'CHU');
});

test('a pending request with no établissement at all is listed as a request, and cannot be validated without a choice', async () => {
  const tables = withRequest(withValidation(withIdentity()), { email: 'marc@labo.example', prenom: 'Marc', nom: 'Demande', Etablissement: 0, Accepte_apparaitre: true });
  const w = await world({ tables });
  const marc = w.described().find(request => request.name === 'Marc Demande');
  assert.deepEqual({ etablissement: marc.etablissement, etablissementId: marc.etablissementId, attached: marc.attached }, { etablissement: 'Sans établissement', etablissementId: 0, attached: false });
  assert.equal(w.silent().some(fiche => fiche.name === 'Marc Demande'), false);
  await assert.rejects(approveRequest(w.docApi, marc, { log: quiet }), error => error instanceof RequestError && /aucun établissement qui existe/.test(error.message));
  assert.deepEqual(writes(w), []);
  assert.deepEqual(await approveRequest(w.docApi, marc, { log: quiet, etablissement: 1 }), { status: 'validated', corrected: true });
  assert.deepEqual(writes(w).map(call => call.values), [{ En_attente_validation: false, Etablissement: 1 }]);
});

// ===== 1.47.2 : masquer une fiche sans établissement =====

test('hideFiche writes only the case « Accepte d\'apparaître », leaves the établissement alone, moves the fiche to the masked ones and changes no contact', async () => {
  const w = await world({ tables: withValidation(withIdentity()) });
  const before = await loadDirectory(w.docApi, { log: quiet });
  const [eve] = w.unlinked();
  assert.equal(eve.accepted, true);
  assert.deepEqual(await hideFiche(w.docApi, eve, { log: quiet }), { status: 'hidden' });
  assert.deepEqual(writes(w).map(({ action, table, rowId, values }) => ({ action, table, rowId, values })),
    [{ action: 'UpdateRecord', table: 'BDD', rowId: 5, values: { Accepte_apparaitre: false } }]);
  const after = await loadDirectory(w.docApi, { log: quiet });
  assert.deepEqual(namesOf(after.contacts), namesOf(before.contacts), 'elle n\'apparaissait pas : le nombre de contacts ne bouge pas');
  assert.deepEqual(after.people.unlinkedFiches().map(person => person.name), ['Fred Inconnu']);
  const masked = describeUnlinked(after.people.unlinkedWithoutConsent(), after.etabFlags);
  assert.deepEqual(masked.map(fiche => [fiche.name, fiche.accepted, fiche.problem]), [['Eve Sans', false, 'missing']]);
  assert.equal(w.tables.BDD.Etablissement[4], 0);
  const was = etablissementsOf(withValidation(withIdentity()));
  assert.deepEqual(etablissementsOf(w.tables), was);
});

test('hideFiche writes nothing when the fiche was dealt with meanwhile, and says so when Grist refuses', async () => {
  const w = await world({ tables: withValidation(withIdentity()) });
  const [eve, fred] = w.unlinked();
  w.tables.BDD.Etablissement[4] = 1; // un autre administrateur a rattaché Eve : elle apparaît, on ne la masque pas
  assert.deepEqual(await hideFiche(w.docApi, eve, { log: quiet }), { status: 'done' });
  w.tables.BDD.Accepte_apparaitre[6] = false; // Fred est déjà masqué
  assert.deepEqual(await hideFiche(w.docApi, fred, { log: quiet }), { status: 'done' });
  await w.docApi.applyUserActions([['RemoveRecord', 'BDD', 7]]);
  assert.deepEqual(await hideFiche(w.docApi, fred, { log: quiet }), { status: 'gone' });
  assert.equal(writes(w).length, 1, 'seule la suppression simulée ci-dessus est passée');
  const requests = await world();
  const [zoe] = requests.described();
  requests.tables.BDD.Etablissement[12] = 0;
  assert.deepEqual(await hideFiche(requests.docApi, zoe, { log: quiet }), { status: 'done' }, 'une demande en attente n\'est pas une fiche : on la refuse ou on la valide');
  assert.deepEqual(writes(requests), []);
  const denied = await world({ tables: withValidation(withIdentity()), denyWrites: ['BDD'] });
  await assert.rejects(hideFiche(denied.docApi, denied.unlinked()[0], { log: quiet }), error => error instanceof RequestError && /Grist a refusé/.test(error.message));
  assert.equal(denied.tables.BDD.Accepte_apparaitre[4], true);
});
