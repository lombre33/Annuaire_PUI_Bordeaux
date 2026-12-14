import { test } from 'node:test';
import assert from './support/assert.mjs';
import {
  loadDirectory, buildContacts, tableToRows, describeVisibility, createPeopleIndex, normalizeEmail, nameKey, attachmentProblem
} from '../grist-data.js';
import { createFakeGrist } from './support/fake-grist.js';
import { sampleTables, withShownEmail, ANA_EMAIL, BOB_EMAIL, BOB_SHOWN_EMAIL, IRIS_EMAIL } from './fixtures.mjs';

// ===== people : retrouver sa ligne de BDD par adresse e-mail, et savoir pourquoi on (n')apparaît (pas) =====

const quiet = { info() {}, warn() {} };

async function directory(tables = sampleTables()) {
  return loadDirectory(createFakeGrist({ tables }).docApi, { log: quiet });
}

const statusOf = async (people, email) => {
  const [person] = people.findByEmail(email);
  return person.status;
};

test('normalizeEmail ignores case and surrounding spaces, and tolerates empty values', () => {
  assert.equal(normalizeEmail('  Ana.Martin@CHU-Bordeaux.example '), 'ana.martin@chu-bordeaux.example');
  assert.equal(normalizeEmail(null), '');
  assert.equal(normalizeEmail(undefined), '');
});

test('loadDirectory returns an index of every BDD row by e-mail address, whatever the case and spaces', async () => {
  const { people } = await directory();
  const [ana] = people.findByEmail(` ${ANA_EMAIL.toUpperCase()} `);
  assert.equal(ana.row.id, 1, 'la ligne elle-même, dont l\'identifiant sert à l\'écriture');
  assert.equal(ana.name, 'Ana Martin');
  assert.equal(ana.etablissement, 'CHU');
  assert.equal(people.findByEmail(ANA_EMAIL).length, 1);
});

test('findByEmail finds nobody for an unknown, empty or missing address', async () => {
  const { people } = await directory();
  assert.deepEqual(people.findByEmail('inconnu@example.example'), []);
  assert.deepEqual(people.findByEmail(''), []);
  assert.deepEqual(people.findByEmail(null), []);
  assert.deepEqual(people.findByEmail(undefined), []);
  assert.deepEqual(people.findByEmail('   '), [], 'une adresse vide ne désigne pas les lignes sans e-mail');
});

test('findByEmail returns every row that carries the address (a duplicate is reported, not hidden)', async () => {
  const tables = sampleTables();
  tables.BDD.email[1] = ANA_EMAIL.toUpperCase(); // Bob a la même adresse qu'Ana
  const { people } = await directory(tables);
  assert.deepEqual(people.findByEmail(ANA_EMAIL).map(person => person.row.id), [1, 2]);
});

test('describeVisibility says what keeps each person out of the directory', async () => {
  const { people } = await directory();
  const expected = {
    [ANA_EMAIL]: { accepted: true, named: true, etablissement: 'ok', partnerOnly: false, pending: false, visible: true },
    [BOB_EMAIL]: { accepted: true, named: true, etablissement: 'ok', partnerOnly: true, pending: false, visible: true },
    'carla@clinique.example': { accepted: true, named: true, etablissement: 'not_eligible', partnerOnly: false, pending: false, visible: false },
    'dan@inserm.example': { accepted: true, named: true, etablissement: 'not_validated', partnerOnly: false, pending: false, visible: false },
    'eve@example.example': { accepted: true, named: true, etablissement: 'missing', partnerOnly: false, pending: false, visible: false },
    'fred@chu-bordeaux.example': { accepted: true, named: true, etablissement: 'unknown', partnerOnly: false, pending: false, visible: false },
    [IRIS_EMAIL]: { accepted: false, named: true, etablissement: 'ok', partnerOnly: false, pending: false, visible: false },
    'jules@chu-bordeaux.example': { accepted: false, named: true, etablissement: 'ok', partnerOnly: false, pending: false, visible: false },
    'x@chu-bordeaux.example': { accepted: true, named: false, etablissement: 'ok', partnerOnly: false, pending: false, visible: false }
  };
  for (const [email, status] of Object.entries(expected)) {
    assert.deepEqual(await statusOf(people, email), status, email);
  }
});

test('describeVisibility flags an establishment that Etablissements does not know', async () => {
  const tables = sampleTables();
  tables.BDD.Etablissement[0] = 99;
  const { people } = await directory(tables);
  assert.equal((await statusOf(people, ANA_EMAIL)).etablissement, 'unknown');
  assert.equal((await statusOf(people, ANA_EMAIL)).visible, false);
});

test('"visible" agrees with buildContacts for every row of BDD: the person is told the truth', async () => {
  const tables = sampleTables();
  tables.BDD.Etablissement[0] = 99; // un établissement inconnu
  const { people, referenceMaps, etabFlags } = await directory(tables);
  const rows = tableToRows(tables.BDD);
  const shown = new Set(buildContacts(rows, referenceMaps, etabFlags).map(contact => contact.id));
  assert.ok(shown.size >= 4);
  for (const row of rows) {
    assert.equal(describeVisibility(row, referenceMaps, etabFlags).visible, shown.has(row.id), `ligne ${row.id}`);
  }
  // …et l'index renvoie le même verdict que describeVisibility.
  assert.equal(people.findByEmail(BOB_EMAIL)[0].status.visible, shown.has(2));
});

test('hasEmailColumn tells a BDD without an email column from an empty one', async () => {
  assert.equal((await directory()).people.hasEmailColumn, true);
  const without = sampleTables();
  delete without.BDD.email;
  const { people } = await directory(without);
  assert.equal(people.hasEmailColumn, false);
  assert.deepEqual(people.findByEmail(ANA_EMAIL), []);
  assert.equal(createPeopleIndex([], {}, {}).hasEmailColumn, true, 'aucune ligne : rien à reprocher à la table');
});

// ===== findById : la fiche qu'on veut modifier, désignée par son identifiant de ligne =====

test('findById finds a row by its identifier whether or not it appears in the directory, with the same verdict as findByEmail', async () => {
  const { people } = await directory();
  const ana = people.findById(1);
  assert.equal(ana.row.id, 1);
  assert.equal(ana.name, 'Ana Martin');
  assert.equal(ana.etablissement, 'CHU');
  assert.deepEqual(ana.status, people.findByEmail(ANA_EMAIL)[0].status);
  const iris = people.findById(11); // a refusé d'apparaître : absente de l'annuaire, mais retrouvable
  assert.equal(iris.status.visible, false);
  assert.equal(iris.row.email, IRIS_EMAIL);
});

test('findById finds nothing for an identifier BDD does not hold, and finds a row without e-mail', async () => {
  const { people } = await directory();
  for (const unknown of [0, 99, -1, null, undefined, '1', NaN]) {
    assert.equal(people.findById(unknown), null, String(unknown));
  }
  assert.equal(people.findById(10).row.email, '', 'Hugo n\'a pas d\'adresse : sa ligne reste retrouvable par son identifiant');
});

test('findById gives the row as stored, so what a form shows and what it writes come from the same cells', async () => {
  const tables = sampleTables();
  const { people } = await directory(tables);
  assert.deepEqual(people.findById(2).row, tableToRows(tables.BDD)[1]);
});

test('findByEmail looks at email only, never at the address a person chose to show; columns lists those of BDD, an empty one included', async () => {
  const { people } = await directory(withShownEmail());
  assert.equal(people.findByEmail(BOB_EMAIL).length, 1);
  assert.deepEqual(people.findByEmail(BOB_SHOWN_EMAIL), [], 'l\'adresse affichée ne désigne personne');
  assert.ok(['email', 'email_affiche', 'Accepte_apparaitre'].every(column => people.columns.includes(column)));
  const empty = sampleTables();
  Object.keys(empty.BDD).forEach(column => { empty.BDD[column] = []; });
  assert.deepEqual((await directory(empty)).people.columns, Object.keys(empty.BDD));
});


// ===== 1.47.0 : le même nom, et les fiches sans établissement =====

test('nameKey writes a name the same way whatever the order, the case, the accents, the hyphens and the apostrophes', () => {
  const key = nameKey({ prenom: 'Marie-Claire', nom: 'Dupont' });
  assert.equal(key, 'claire dupont marie');
  for (const row of [{ prenom: 'marie claire', nom: 'DUPONT' }, { prenom: 'DUPONT', nom: 'Marie Claire' }, { prenom: 'Marié-Claire', nom: ' Dupont ' }]) {
    assert.equal(nameKey(row), key, JSON.stringify(row));
  }
  assert.equal(nameKey({ prenom: 'Jean', nom: 'D\u2019Arcy' }), nameKey({ prenom: 'Jean', nom: "d'arcy" }));
  // Un prénom seul, un nom seul ou rien : pas un nom qui désigne quelqu'un.
  for (const row of [{ prenom: 'Marie', nom: '' }, { prenom: '', nom: 'Dupont' }, { prenom: null, nom: null }, {}, null]) assert.equal(nameKey(row), '', JSON.stringify(row));
});

test('twinsOf finds the other rows of the same name, even under another address, and never the row itself', async () => {
  const tables = sampleTables();
  const ana = tables.BDD.id.indexOf(1);
  tables.BDD.id.push(50);
  Object.keys(tables.BDD).filter(key => key !== 'id').forEach(key => tables.BDD[key].push(tables.BDD[key][ana]));
  tables.BDD.email[tables.BDD.email.length - 1] = 'ana.martin@labo.example';
  tables.BDD.prenom[tables.BDD.prenom.length - 1] = 'ANA';
  tables.BDD.nom[tables.BDD.nom.length - 1] = 'martin';
  const { people } = await directory(tables);
  assert.deepEqual(people.twinsOf(1).map(twin => twin.row.id), [50]);
  assert.deepEqual(people.twinsOf(50).map(twin => twin.row.id), [1]);
  assert.deepEqual(people.twinsOf(2), []);
  assert.deepEqual(people.twinsOf(8), [], 'une ligne sans nom n\'a pas de sosie');
  assert.deepEqual(people.twinsOf(12345), []);
});

test('attachmentProblem tells an empty reference from one that points nowhere, and says nothing about a structure that exists', async () => {
  const { etabFlags } = await directory();
  assert.equal(attachmentProblem({ Etablissement: 0 }, etabFlags), 'missing');
  assert.equal(attachmentProblem({ Etablissement: null }, etabFlags), 'missing');
  assert.equal(attachmentProblem({ Etablissement: 99 }, etabFlags), 'unknown');
  assert.equal(attachmentProblem({ Etablissement: 1 }, etabFlags), null);
  assert.equal(attachmentProblem({ Etablissement: 3 }, etabFlags), null, 'une structure « autres » existe : ce n\'est pas un rattachement qui manque');
  assert.equal(attachmentProblem({ Etablissement: 4 }, etabFlags), null, 'un établissement non validé non plus');
});

test('unlinkedFiches counts the fiches nobody sees for want of an établissement, and follows the consent the person just gave', async () => {
  const { people } = await directory();
  assert.deepEqual(people.unlinkedFiches().map(person => `${person.name} ${person.status.etablissement}`), ['Eve Sans missing', 'Fred Inconnu unknown']);
  // Eve retire son accord : elle ne veut plus apparaître, il n'y a plus rien à rattacher pour elle.
  people.rememberConsent([5], false);
  assert.deepEqual(people.unlinkedFiches().map(person => person.name), ['Fred Inconnu']);
  // Elle n'est pas perdue pour autant : l'administrateur la retrouve parmi celles dont la personne n'a pas accepté (1.47.1).
  assert.deepEqual(people.unlinkedWithoutConsent().map(person => person.name), ['Eve Sans']);
});

test('unlinkedWithoutConsent finds the validated fiches with no établissement whose person never answered or refused, and never a pending request', async () => {
  const tables = sampleTables();
  // Une ligne ajoutée à la main : validée (aucune case d'attente), nommée, sans établissement et sans réponse sur l'accord.
  tables.BDD.id.push(60);
  Object.keys(tables.BDD).filter(key => key !== 'id').forEach(key => tables.BDD[key].push(Array.isArray(tables.BDD[key][0]) ? ['L'] : typeof tables.BDD[key][0] === 'number' ? 0 : ''));
  const at = tables.BDD.id.indexOf(60);
  tables.BDD.prenom[at] = 'Lina';
  tables.BDD.nom[at] = 'Labo';
  tables.BDD.email[at] = 'lina@labo.example';
  tables.BDD.Accepte_apparaitre[at] = null;
  tables.BDD.En_attente_validation = tables.BDD.id.map(() => false);
  const { people } = await directory(tables);
  assert.deepEqual(people.unlinkedWithoutConsent().map(person => person.name), ['Lina Labo']);
  assert.deepEqual(people.unlinkedFiches().map(person => person.name), ['Eve Sans', 'Fred Inconnu'], 'ceux qui veulent apparaître restent seuls dans l\'autre liste');
  // Une demande en attente sans établissement n'est ni l'une ni l'autre : c'est une demande.
  tables.BDD.En_attente_validation[at] = true;
  const pending = (await directory(tables)).people;
  assert.deepEqual(pending.unlinkedWithoutConsent(), []);
  assert.deepEqual(pending.pendingRequests().map(person => person.name), ['Lina Labo']);
});
