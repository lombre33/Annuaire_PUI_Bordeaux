import { test } from 'node:test';
import assert from './support/assert.mjs';
import { describeGate } from '../gate.js';
import { loadDirectory } from '../grist-data.js';
import { createFakeGrist } from './support/fake-grist.js';
import { quiet } from './support/logs.mjs';
import { ADMIN_EMAIL, ANA_EMAIL, DOMAIN_COLUMN, NEW_EMAIL, sampleTables, withIdentity, withRequest, withValidation } from './fixtures.mjs';

// ===== gate : qui voit l'annuaire (1.45.0) =====

async function gateFor(identity, tables = withValidation(withIdentity())) {
  const { docApi } = createFakeGrist({ tables, user: { email: identity?.email ?? null } });
  const { people, etablissementRows, etabFlags } = await loadDirectory(docApi, { log: quiet });
  return describeGate({ identity, people, etablissementRows, etabFlags });
}
const ready = (email, extra = {}) => ({ status: 'ready', email, admin: false, etablissements: [], ...extra });

test('closed by default: nothing is shown before the identity is read, nor to a reader, nor to an account the widget could not identify', async () => {
  const checking = await gateFor(null);
  assert.equal(checking.open, false);
  assert.equal(checking.kind, 'checking');
  assert.equal(checking.title, 'Vérification de votre accès');
  assert.equal(checking.count, 'Vérification…');
  const reader = await gateFor({ status: 'viewer' });
  assert.equal(reader.open, false);
  assert.equal(reader.kind, 'readonly');
  assert.match(reader.text, /lecture seule/);
  const unknown = await gateFor({ status: 'unavailable', reason: 'lecture impossible' });
  assert.equal(unknown.open, false);
  assert.equal(unknown.kind, 'unidentified');
  assert.equal(unknown.title, 'Compte non reconnu');
  assert.match(unknown.text, /n’a pas pu lire quel est votre compte/);
  // Un statut que le widget ne connaît pas est refusé de la même façon : jamais ouvert à l'aveugle.
  assert.equal((await gateFor({ status: 'whatever' })).kind, 'unidentified');
});

test('an identified account waits for the directory, and is told when Grist refuses to give it', async () => {
  const waiting = describeGate({ identity: ready(NEW_EMAIL), people: null, etablissementRows: [] });
  assert.equal(waiting.open, false);
  assert.equal(waiting.kind, 'checking');
  const refused = describeGate({ identity: ready(NEW_EMAIL), people: null, etablissementRows: [], directoryFailed: true, directoryRefused: true });
  assert.equal(refused.open, false);
  assert.equal(refused.kind, 'unreadable');
  assert.equal(refused.title, 'Annuaire illisible');
  // Une panne (Grist indisponible, colonne absente) n'est pas un refus : l'écran le dit, le bandeau d'état offre « Réessayer ».
  const failed = describeGate({ identity: ready(NEW_EMAIL), people: null, etablissementRows: [], directoryFailed: true });
  assert.equal(failed.open, false);
  assert.equal(failed.kind, 'loadfailed');
  assert.equal(failed.count, 'Chargement impossible');
  // Un administrateur ou un responsable d'établissement n'attend pas la lecture de l'annuaire pour être reconnu.
  assert.deepEqual(describeGate({ identity: ready(ADMIN_EMAIL, { admin: true }), people: null, etablissementRows: [] }), { open: true });
  assert.deepEqual(describeGate({ identity: ready('responsable@example.test', { etablissements: [1] }), people: null, etablissementRows: [], directoryFailed: true }), { open: true });
});

test('a visitor without an account gets the sign-in screen, even before the directory is read', () => {
  const gate = describeGate({ identity: { status: 'anonymous', email: 'anon@getgrist.com' }, people: null, etablissementRows: [] });
  assert.equal(gate.open, false);
  assert.equal(gate.kind, 'anonymous');
  assert.equal(gate.count, 'Connexion requise');
  assert.match(gate.text, /Se connecter/);
});

test('a person whose fiche is validated sees the directory, and so does an administrator without a fiche', async () => {
  assert.deepEqual(await gateFor(ready(ANA_EMAIL)), { open: true });
  assert.deepEqual(await gateFor(ready(ADMIN_EMAIL, { admin: true })), { open: true });
  // Un responsable d'établissement (une ligne d'ACL) est dans l'annuaire sans y avoir de fiche : ses règles d'accès lui donnent la lecture.
  assert.deepEqual(await gateFor(ready('responsable@example.test', { etablissements: [1] })), { open: true });
  // Même un administrateur dont la seule ligne est une demande en attente.
  const tables = withValidation(withIdentity(), { pending: { 1: true } });
  assert.deepEqual(await gateFor(ready(ANA_EMAIL, { admin: true }), tables), { open: true });
});

test('a person whose only fiche is a pending request waits, and sees the directory once it is validated', async () => {
  const waiting = await gateFor(ready(ANA_EMAIL), withValidation(withIdentity(), { pending: { 1: true } }));
  assert.equal(waiting.open, false);
  assert.equal(waiting.kind, 'pending');
  assert.equal(waiting.title, 'Votre demande est en attente');
  assert.equal(waiting.count, 'Demande en attente');
  assert.deepEqual(await gateFor(ready(ANA_EMAIL), withValidation(withIdentity(), { pending: { 1: false } })), { open: true });
});

test('a person with a validated fiche and a pending one sees the directory', async () => {
  const tables = withRequest(withValidation(withIdentity()), { email: ANA_EMAIL, prenom: 'Ana', nom: 'Doublon', Etablissement: 1 });
  assert.deepEqual(await gateFor(ready(ANA_EMAIL), tables), { open: true });
});

test('a newcomer whose domain is the one of an établissement can ask for a fiche, for that établissement only', async () => {
  const gate = await gateFor(ready(NEW_EMAIL));
  assert.equal(gate.open, false);
  assert.equal(gate.kind, 'create');
  assert.deepEqual(gate.allowed, [1], 'chu-bordeaux.example : le CHU');
  assert.equal(gate.domain, 'chu-bordeaux.example');
  assert.match(gate.text, /@chu-bordeaux\.example/);
  assert.equal(gate.title, 'Vous n’êtes pas encore dans l’annuaire');
});

test('a newcomer whose domain is nobody\'s is told the directory is not for them', async () => {
  const gate = await gateFor(ready('zoe@webmail.example'));
  assert.equal(gate.open, false);
  assert.equal(gate.kind, 'denied');
  assert.equal(gate.allowed, undefined);
  assert.match(gate.text, /@webmail\.example/);
  assert.match(gate.text, /contactez un administrateur/);
});

test('without the column of domains the widget cannot tell, and the directory stays closed', async () => {
  const gate = await gateFor(ready(NEW_EMAIL), withIdentity(sampleTables()));
  assert.equal(gate.open, false);
  assert.equal(gate.kind, 'unverifiable');
  assert.equal(gate.title, 'Vérification impossible');
});

test('a document whose BDD has no « email » column for this account cannot find anyone: closed, and the screen says why', () => {
  const people = { hasEmailColumn: false, findByEmail: () => [] };
  const gate = describeGate({ identity: ready(NEW_EMAIL), people, etablissementRows: [] });
  assert.equal(gate.open, false);
  assert.equal(gate.kind, 'noemail');
  assert.equal(gate.title, 'Vérification impossible');
  assert.match(gate.text, /colonne « email »/);
  // Un administrateur, lui, reste reconnu par la sonde.
  assert.deepEqual(describeGate({ identity: ready(ADMIN_EMAIL, { admin: true }), people, etablissementRows: [] }), { open: true });
});


// ===== 1.47.0 : le domaine d'un laboratoire ou d'un organisme n'ouvre pas une liste vide =====

test('a domain that only belongs to a structure that is neither founder nor partner leads to a clear screen, not to an empty list', async () => {
  // Clinique (id 3) est une structure « autres » : ni fondatrice ni partenaire. Son domaine est connu, mais personne ne peut la choisir.
  const gate = await gateFor(ready('lea@clinique.example'));
  assert.equal(gate.open, false);
  assert.equal(gate.kind, 'unlisted');
  assert.equal(gate.title, 'Votre structure n’est pas un établissement du PUI');
  assert.equal(gate.count, 'Annuaire réservé');
  assert.match(gate.text, /@clinique\.example/);
  assert.match(gate.text, /ni fondatrice ni partenaire/);
  assert.match(gate.text, /Contactez un administrateur/);
  assert.equal(gate.allowed, undefined, 'aucun bouton « Créer ma fiche » : il ne mènerait nulle part');
});

test('a domain shared by a founder and a laboratory offers the founder only; the same domain written on the founder\'s line, with others, offers it too', async () => {
  const tables = withValidation(withIdentity());
  tables.Etablissements[DOMAIN_COLUMN][2] = 'chu-bordeaux.example'; // le domaine du CHU est aussi celui de la clinique « autres »
  const shared = await gateFor(ready(NEW_EMAIL), tables);
  assert.equal(shared.kind, 'create');
  assert.deepEqual(shared.allowed, [1], 'seul le CHU se choisit : la clinique « autres » n\'est pas proposée');
  // Les domaines d'un laboratoire écrits sur la ligne de son établissement (plusieurs, séparés par une espace ou une virgule) : la personne choisit cet établissement.
  const family = withValidation(withIdentity());
  family.Etablissements[DOMAIN_COLUMN][0] = 'chu-bordeaux.example, labo-chu.example intranet.labo-chu.example';
  for (const email of ['marie@labo-chu.example', 'marie@equipe.labo-chu.example', 'marie@intranet.labo-chu.example']) {
    const gate = await gateFor(ready(email), family);
    assert.equal(gate.kind, 'create', email);
    assert.deepEqual(gate.allowed, [1], email);
  }
  // Un nom qui ne fait que se terminer pareil n'est pas un sous-domaine.
  assert.equal((await gateFor(ready('marie@mon-labo-chu.example'), family)).kind, 'denied');
});

test('without the indicators of the établissements the gate behaves as before: every établissement that has the domain counts', async () => {
  const { docApi } = createFakeGrist({ tables: withValidation(withIdentity()), user: { email: 'lea@clinique.example' } });
  const { people, etablissementRows } = await loadDirectory(docApi, { log: quiet });
  const gate = describeGate({ identity: ready('lea@clinique.example'), people, etablissementRows });
  assert.equal(gate.kind, 'create');
  assert.deepEqual(gate.allowed, [3]);
});
