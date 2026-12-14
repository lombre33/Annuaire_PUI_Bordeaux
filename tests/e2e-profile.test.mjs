// Test navigateur de la modification d'une fiche : charge le vrai index.html dans
// Chromium, avec le faux document Grist de tests/support/fake-grist.js, et vérifie ce
// que voit et obtient la personne : qui a un bouton « Modifier », le formulaire, la
// relecture (la carte avant et la carte après, ce qui change repéré), l'écriture en une
// seule action Grist, les refus, les conflits et l'accessibilité de la fenêtre.
//
// Optionnel, comme e2e.test.mjs : nécessite Playwright (voir TESTING.md).

import { test } from 'node:test';
import assert from './support/assert.mjs';
import { sampleTables, withIdentity, withSchema, withShownEmail, HOSTILE_FIRST_NAME, ANA_EMAIL, IRIS_EMAIL, ADMIN_EMAIL, withoutUnlinked } from './fixtures.mjs';
import {
  assertFooterWraps, bddCalls, bddCell, changeFonction, focusReturnsTo, gridCard, openOwn, probeRemoved, reload, skip, toast, until, waitForCards,
  waitForEditButtons, withWidget
} from './support/browser.mjs';
import { FITS, assertTabStaysInDialog, dialogFit, profileDialogPage, spillOf, unnamedControls } from './support/dialog-page.mjs';

// ===== Outils =====

// Ana est connectée avec son adresse, administratrice dans ACL : elle peut modifier toutes
// les fiches. Ici elle n'administre pas : elle ne peut modifier que la sienne.
function memberTables() {
  const tables = withIdentity();
  tables.ACL.admin[0] = false;
  return tables;
}

// Une deuxième ligne de BDD avec la même adresse qu'Ana.
function withDuplicate(tables) {
  Object.keys(tables.BDD).forEach(column => {
    tables.BDD[column].push(column === 'id' ? 13 : structuredClone(tables.BDD[column][0]));
  });
  tables.BDD.prenom[12] = 'Ana-Doublon';
  return tables;
}

// Le téléphone est une colonne de texte, comme dans un document où elle n'est pas numérique.
function textPhoneTables() {
  const tables = withSchema(memberTables(), { phoneType: 'Text' });
  tables.BDD.numero_de_telephone = tables.BDD.numero_de_telephone.map(value => (value ? '05 36 49 90 12' : ''));
  return tables;
}

// Douze compétences de plus : la liste est assez longue pour proposer une recherche.
function manyCompetences() {
  const tables = memberTables();
  for (let n = 5; n <= 16; n += 1) {
    tables.Competences.id.push(n);
    tables.Competences.Competences.push(`Technique ${n}`);
    tables.Competences.Competences_corrigees.push(`Technique ${n}`);
    tables.Competences.Macro_competences.push(n <= 10 ? 'Technique' : 'Gestion');
  }
  return tables;
}

const { dialog, heading, headingIs, press, summary, notices, alert, alertText, isOpen, closed, column, review } = profileDialogPage();
const focusedId = page => page.evaluate(() => document.activeElement.id);
const closeSaved = page => dialog(page).locator('.dlg-foot').getByRole('button', { name: 'Fermer', exact: true });
const field = (page, key) => page.locator(`#profile-${key}`);
// Une liste déroulante à recherche (dropdown(), dom.js) : son bouton est `field`, son panneau `listOf`. Les valeurs montrées sont
// celles qui répondent à la recherche ; le bouton montre le choix.
const listOf = (page, key) => page.locator(`#profile-${key}-list`);
const optionOf = (page, key, label) => listOf(page, key).locator('.dd-option').filter({ hasText: new RegExp(`^${label}$`) });
const shownOptions = (page, key) => listOf(page, key).locator('.dd-option:not([hidden])').allTextContents();
const chosenOf = (page, key) => field(page, key).locator('.dd-value').textContent();
const noneOf = (page, key) => page.locator('.dd').filter({ has: field(page, key) }).locator('.dd-none');
async function pickOption(page, key, label) {
  await field(page, key).click();
  await optionOf(page, key, label).click();
}
// La confirmation d'un enregistrement sans réserve : la fenêtre se ferme et un message
// (visuel, plus une zone `status` pour les lecteurs d'écran) le dit.
const toastLive = page => page.locator('#toastLive');
async function savedWith(page, message) {
  await closed(page);
  await toast(page).waitFor({ state: 'visible' });
  assert.equal(await toast(page).textContent(), message);
  assert.equal(await toastLive(page).textContent(), message, 'une zone « status » l\'annonce aux lecteurs d\'écran');
  assert.equal(await toast(page).getAttribute('aria-hidden'), 'true', 'le message visuel n\'est pas lu deux fois');
}
// Valide la relecture : l'enregistrement se confirme par `message`.
async function validateWith(page, message) {
  await press(page, 'Valider').click();
  await savedWith(page, message);
}
// La légende des colonnes de la relecture.
const columnLabel = (page, tone) => page.locator(`#review-${tone}-title`).evaluate(node => node.firstChild.textContent);
const columnNote = (page, tone) => page.locator(`#review-${tone}-title small`).textContent();
const picker = (page, label) => dialog(page).locator('.grp').filter({ has: page.locator('.grp-title', { hasText: new RegExp(`^${label}$`) }) });
const chip = (page, group, label) => picker(page, group).locator('.pick', { hasText: new RegExp(`^${label}$`) });
const isPressed = async (page, group, label) => (await chip(page, group, label).getAttribute('aria-pressed')) === 'true';

// Le « mode admin » du bandeau : un interrupteur réservé aux administrateurs, éteint au départ.
const adminToggle = page => page.locator('#accountBar .account-admin');
const adminStrip = page => page.locator('#adminStrip');
const isAdminMode = async page => (await adminToggle(page).getAttribute('aria-pressed')) === 'true';

// Fait comme une personne qui bidouille le DOM : montre le bouton « Modifier » caché de la carte de `name`, le pointe vers la ligne
// `rowId` de BDD et clique dessus.
function forceEditButton(page, name, rowId) {
  return page.evaluate(([who, row]) => {
    const card = [...document.querySelectorAll('#cardsGrid .contact-card')].find(candidate => candidate.textContent.includes(who));
    const box = card.querySelector('.card-actions');
    box.hidden = false;
    const button = box.querySelector('.card-edit');
    button.dataset.rowId = String(row);
    button.click();
  }, [name, rowId]);
}

// Allume le mode admin et attend que les boutons « Modifier » des cartes soient là.
async function enableAdminMode(page, buttons = 4) {
  await waitForCards(page, 4);
  await adminToggle(page).waitFor();
  await adminToggle(page).click();
  await waitForEditButtons(page, buttons);
}

// Les changements d'Ana utilisés par la plupart des scénarios : une fonction, une instance
// remplacée, une compétence ajoutée.
async function changeAna(page) {
  await field(page, 'Fonction').fill('Cheffe de service');
  await chip(page, 'Instances', 'CME').click();
  await chip(page, 'Instances', 'COVIRIS').click();
  await chip(page, 'Compétences', 'Pharmacovigilance').click();
}

// ===== Qui voit un bouton « Modifier » =====

test('une personne ne voit « Modifier » que sur sa propre fiche, marquée « Votre fiche »', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page, logs }) => {
    await waitForCards(page, 4);
    await waitForEditButtons(page, 1);
    const mine = gridCard(page, 'Ana Martin');
    assert.equal(await mine.locator('.card-edit').isVisible(), true);
    assert.equal(await mine.locator('.card-edit').getAttribute('aria-label'), 'Modifier la fiche de Ana Martin');
    assert.equal(await mine.locator('.own-flag').textContent(), 'Votre fiche');
    assert.equal(await gridCard(page, 'Gina').locator('.card-actions').isHidden(), true);
    assert.equal(await gridCard(page, 'Hugo').locator('.card-actions').isHidden(), true);
    assert.equal(await page.locator('#accountBar .account-edit').textContent(), 'Modifier mon profil');
    assert.equal(await page.locator('#accountBar .account-create').isHidden(), true, 'elle a une fiche : rien à créer');
    assert.equal(await isOpen(page), false, 'la fenêtre reste fermée tant qu\'on ne la demande pas');
    assert.deepEqual(await Promise.all(logs.errors), []);
  }));

test('une administratrice ne modifie que sa fiche tant que le mode admin est éteint, et toutes une fois allumé', { skip }, () =>
  withWidget({ tables: withoutUnlinked(withIdentity()), user: ANA_EMAIL }, async ({ page, logs }) => {
    await waitForCards(page, 4);
    await waitForEditButtons(page, 1);
    assert.equal(await adminToggle(page).textContent(), 'Mode admin');
    assert.equal(await isAdminMode(page), false, 'éteint au départ');
    assert.equal(await adminStrip(page).isHidden(), true);
    assert.equal(await gridCard(page, 'Hugo Bernard').locator('.card-actions').isHidden(), true, 'rien sur la fiche d\'un autre');
    assert.equal(await gridCard(page, 'Ana Martin').locator('.card-edit').textContent(), '✎ Modifier');

    await adminToggle(page).click();
    await waitForEditButtons(page, 4);
    assert.equal(await isAdminMode(page), true);
    assert.equal(await adminStrip(page).isVisible(), true);
    assert.match(await adminStrip(page).textContent(), /^Mode admin : un bouton « Modifier la fiche » apparaît sur chaque carte\./);
    assert.equal(await gridCard(page, 'Hugo Bernard').locator('.card-edit').textContent(), '✎ Modifier la fiche');
    assert.equal(await gridCard(page, 'Hugo Bernard').locator('.card-edit').getAttribute('aria-label'), 'Modifier la fiche de Hugo Bernard');
    assert.equal(await gridCard(page, 'Ana Martin').locator('.card-edit').textContent(), '✎ Modifier', 'sa propre carte garde son libellé');
    assert.equal(await gridCard(page, 'Hugo Bernard').locator('.card-edit').getAttribute('title'), 'Modifier la fiche de Hugo Bernard (mode admin)');
    assert.equal(await gridCard(page, 'Ana Martin').locator('.card-edit').getAttribute('title'), 'Modifier ma fiche');
    assert.equal(await page.locator('#cardsGrid .own-flag:visible').count(), 1);
    assert.equal(await gridCard(page, 'Ana Martin').locator('.own-flag').isVisible(), true);

    await adminToggle(page).click();
    await waitForEditButtons(page, 1);
    assert.equal(await isAdminMode(page), false, 'on l\'éteint comme on l\'a allumé');
    assert.equal(await adminStrip(page).isHidden(), true);
    assert.deepEqual(await Promise.all(logs.errors), []);
  }));

// Sur téléphone, la maquette met le résumé du pied sur la ligne des boutons quand ils tiennent : le
// résumé ne réserve aucune largeur (1.17.0 ; avant, il en réservait 220 px et passait toujours au-dessus).
test('le résumé du pied du formulaire et de la relecture partage la ligne des boutons dès que tout tient', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe de service');
    assert.equal(await dialog(page).locator('.dlg-summary').textContent(), '1 champ modifié');
    await assertFooterWraps(page, '#profileDialog');

    await page.setViewportSize({ width: 390, height: 844 });
    await review(page);
    assert.equal(await dialog(page).locator('.dlg-summary').textContent(), '1 champ modifié');
    await assertFooterWraps(page, '#profileDialog');
  }));

// Les rectangles qui se recouvrent : la ligne d'actions ne doit jamais passer sous le badge.
const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test('le bouton « Modifier » est rangé sous la fonction, dans la colonne du nom, sans toucher au badge d\'établissement', { skip }, async () => {
  for (const width of [1280, 390, 320]) {
    await withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await waitForCards(page, 4);
      await waitForEditButtons(page, 1);
      await adminToggle(page).click();
      await waitForEditButtons(page, 4);
      for (const person of ['Ana Martin', 'Hugo Bernard']) { // Hugo n'a pas de fonction : la ligne suit son nom
        const card = gridCard(page, person);
        const boxOf = selector => (selector ? card.locator(selector) : card).boundingBox();
        const [frame, name, fonction, actions, badge] = await Promise.all(['', '.name', '.fonction', '.card-actions', '.etablissement-tag'].map(boxOf));
        const above = person === 'Ana Martin' ? fonction : name;
        assert.ok(actions.y >= above.y + above.height - 1, `${person} à ${width} px : la ligne d'actions est sous ${person === 'Ana Martin' ? 'la fonction' : 'le nom'}`);
        assert.ok(Math.abs(actions.x - name.x) <= 1, `${person} à ${width} px : alignée sur la colonne du nom`);
        assert.ok(actions.x + actions.width <= frame.x + frame.width + 0.5 && actions.x >= frame.x, `${person} à ${width} px : dans la carte`);
        assert.equal(overlaps(actions, badge), false, `${person} à ${width} px : le badge n'est pas recouvert`);
      }
    });
  }
});

test('le bandeau « Ma présence » tient dans son cadre à toute largeur : le texte passe à la ligne au lieu de se laisser écraser par l\'interrupteur, et le bouton « Mode admin » ne le serre pas', { skip }, async () => {
  const parts = ['.account-avatar', '.account-identity', '.presence-switch', '.account-edit', '.account-admin'];
  // Ana n'est pas responsable d'établissement ici : le bandeau garde ses trois éléments (interrupteur,
  // « Modifier mon profil », « Mode admin »). Celui à quatre éléments, avec « Mon établissement », est
  // mesuré dans tests/e2e-etablissement.test.mjs.
  const adminOnly = withIdentity();
  adminOnly.ACL.Responsable_de_l_Etablissement[0] = 0;
  for (const width of [280, 320, 390, 560, 768, 860, 1000, 1180, 1280, 1440]) {
    await withWidget({ tables: adminOnly, user: ANA_EMAIL }, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await waitForCards(page, 4);
      await adminToggle(page).waitFor();
      const { bar, title, boxes, clipped, track, label } = await page.evaluate(selectors => {
        const rect = element => { const { x, y, width, height } = element.getBoundingClientRect(); return { x, y, width, height }; };
        const identity = document.querySelector('.account-identity');
        const labelElement = document.querySelector('.presence-label');
        return {
          bar: rect(document.getElementById('accountBar')),
          title: rect(document.querySelector('.page-title')),
          boxes: Object.fromEntries(selectors.map(selector => [selector, rect(document.querySelector(selector))])),
          clipped: identity.scrollWidth > identity.clientWidth + 1,
          track: rect(document.querySelector('.presence-track')),
          label: { ...rect(labelElement), lines: labelElement.getBoundingClientRect().height / parseFloat(getComputedStyle(labelElement).lineHeight) }
        };
      }, parts);
      for (const selector of parts) {
        const box = boxes[selector];
        assert.ok(box.x >= bar.x - 0.5 && box.x + box.width <= bar.x + bar.width + 0.5, `${selector} à ${width} px : dans le bandeau`);
      }
      for (let i = 0; i < parts.length; i += 1) {
        for (let j = i + 1; j < parts.length; j += 1) {
          assert.equal(overlaps(boxes[parts[i]], boxes[parts[j]]), false, `à ${width} px : ${parts[i]} et ${parts[j]} se recouvrent`);
        }
      }
      assert.equal(clipped, false, `à ${width} px : le nom et le message de la personne ne sont pas coupés`);
      assert.ok(boxes['.account-identity'].width >= 120, `à ${width} px : le texte garde de la largeur (${Math.round(boxes['.account-identity'].width)} px)`);
      assert.ok(Math.abs(track.width - 38) <= 0.5, `à ${width} px : la piste de l'interrupteur garde sa largeur (${Math.round(track.width)} px)`);
      if (width >= 860) {
        // Dans l'en-tête compact, « Mode admin » est dans le coin de la première rangée : l'interrupteur
        // garde la largeur de son étiquette (une ligne, deux avec une police plus large que prévue,
        // jamais trois qui débordent de la case) et le bandeau ne dépasse pas le titre.
        const toggle = boxes['.presence-switch'];
        assert.ok(boxes['.account-admin'].y + boxes['.account-admin'].height <= toggle.y + 0.5, `à ${width} px : « Mode admin » est au-dessus de l'interrupteur`);
        assert.ok(label.lines < 2.5, `à ${width} px : l'étiquette de l'interrupteur tient sur deux lignes au plus (${label.lines.toFixed(1)})`);
        assert.ok(label.y >= toggle.y - 0.5 && label.y + label.height <= toggle.y + toggle.height + 0.5
          && label.x >= toggle.x - 0.5 && label.x + label.width <= toggle.x + toggle.width + 0.5, `à ${width} px : l'étiquette reste dans la case de l'interrupteur`);
        assert.ok(bar.height <= title.height + 12, `à ${width} px : le bandeau fait ${Math.round(bar.height)} px, le titre ${Math.round(title.height)} px`);
      }
    });
  }
});

// Le bandeau « Ma présence » de 320 à 840 px (audit U46). Sous 860 px il se range en lignes qui se
// replient : avec une base de 150 px le texte se retrouvait serré à 153-199 px à côté de l'interrupteur
// (alors, le message de trois raisons prenait neuf lignes), et le bloc des boutons, vide, comptait quand même
// pour un écart de 14 px. La base est de 200 px : l'interrupteur passe sous le texte dès que celui-ci
// n'aurait plus 200 px (pas 15rem, que l'audit proposait : à 320 px l'avatar resterait seul sur sa ligne).
// Sept comptes : le plus chargé (administratrice et responsable : trois boutons),
// un nom de 47 caractères, le message de deux raisons, un nom sans aucune coupure possible, une table
// sans colonne « email » (aucun bouton : le bloc des boutons est vide), un administrateur sans fiche et
// un responsable sans fiche (deux boutons chacun).
test('le bandeau « Ma présence » de 320 à 840 px : le texte garde 200 px au moins, rien ne le recouvre ni ne le coupe, et le bloc des boutons vide ne prend aucune place (audit U46)', { skip }, async () => {
  const unbreakableAddress = `${'a'.repeat(60)}@example.test`;
  const accounts = [
    { label: 'administratrice et responsable', user: ANA_EMAIL, ready: '.account-admin', buttons: 3, patch: () => {} },
    { label: 'nom de 47 caractères', user: ANA_EMAIL, ready: '.account-admin', buttons: 3, patch: tables => {
      tables.BDD.prenom[0] = 'Marie-Christine';
      tables.BDD.nom[0] = 'de La Rochefoucauld-Montmorency';
    } },
    { label: 'nom sans coupure possible', user: ANA_EMAIL, ready: '.account-admin', buttons: 3, patch: tables => {
      tables.BDD.prenom[0] = 'Wolfeschlegelsteinhausenbergerdorff';
      tables.BDD.nom[0] = 'Sanspaceniarretpossibleaecrire';
    } },
    // Eve (ligne 5) devient Zoé, sans prénom, nom ni établissement : fiche masquée pour deux raisons.
    { label: 'fiche masquée pour deux raisons', user: 'zoe.eluard@example.test', ready: '.account-edit', buttons: 1, patch: tables => {
      Object.assign(tables.BDD.email, { 4: 'zoe.eluard@example.test' });
      tables.BDD.prenom[4] = '';
      tables.BDD.nom[4] = '';
      tables.BDD.Etablissement[4] = 0;
    } },
    // Depuis la 1.45.0, un compte sans fiche qui n'administre pas ne voit pas l'annuaire : son « Créer ma fiche » est celui de l'écran réservé (tests/e2e-validation.test.mjs).
    // Sans colonne « email » dans BDD, la fiche ne pourrait pas être reliée à la personne : aucun bouton, le bloc vide ne prend aucune place.
    // (Depuis la 1.45.2 un compte ordinaire sans colonne « email » lit l'écran « Vérification impossible » : seul un administrateur voit alors l'annuaire.)
    { label: 'BDD sans colonne email', user: unbreakableAddress, ready: '.account-name', buttons: 1, patch: tables => {
      delete tables.BDD.email;
      tables.ACL.id.push(4);
      tables.ACL.email.push(unbreakableAddress);
      tables.ACL.Responsable_de_l_Etablissement.push(0);
      tables.ACL.admin.push(true);
    } },
    // Administrateur sans fiche : ni interrupteur ni « Modifier mon profil », mais « Créer ma fiche » et « Mode admin ».
    { label: 'administrateur sans fiche', user: ADMIN_EMAIL, ready: '.account-admin', buttons: 2, patch: () => {} },
    // Responsable du CHU, sans fiche ni droit d'administrateur (une ligne de plus dans ACL) : « Créer ma fiche » et « Mon établissement ».
    { label: 'responsable sans fiche', user: 'responsable@example.test', ready: '.account-etab', buttons: 2, patch: tables => {
      tables.ACL.id.push(4);
      tables.ACL.email.push('responsable@example.test');
      tables.ACL.Responsable_de_l_Etablissement.push(1);
      tables.ACL.admin.push(false);
    } }
  ];
  const measure = () => {
    const bar = document.getElementById('accountBar');
    const part = selector => bar.querySelector(selector);
    const textBox = element => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getBoundingClientRect();
    };
    const barBox = bar.getBoundingClientRect();
    const switchBox = part('.presence-switch').getBoundingClientRect();
    const identity = part('.account-identity');
    const identityBox = identity.getBoundingClientRect();
    const avatarBox = part('.account-avatar').getBoundingClientRect();
    let overlap = 0;
    let outside = 0;
    for (const selector of ['.account-name', '.account-detail']) {
      const text = textBox(part(selector));
      if (switchBox.width > 0 && Math.min(text.right, switchBox.right) - Math.max(text.left, switchBox.left) > 0.5
        && Math.min(text.bottom, switchBox.bottom) - Math.max(text.top, switchBox.top) > 0.5) overlap += 1;
      outside = Math.max(outside, text.right - barBox.right, barBox.left - text.left);
    }
    return {
      identityWidth: identityBox.width,
      avatarBeside: avatarBox.top < identityBox.bottom - 1 && avatarBox.bottom > identityBox.top + 1,
      identityClipped: identity.scrollWidth > identity.clientWidth + 1,
      overlap,
      outside,
      pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      actionsDisplay: getComputedStyle(part('.account-actions')).display,
      buttonsShown: [...bar.querySelectorAll('.account-actions button')].filter(button => button.getClientRects().length > 0).length
    };
  };
  for (const { label, user, ready, buttons, patch } of accounts) {
    const tables = withIdentity();
    patch(tables);
    await withWidget({ tables, user }, async ({ page }) => {
      await page.locator('#accountBar:not([hidden])').waitFor();
      await page.locator(`#accountBar ${ready}`).waitFor();
      for (const width of [320, 360, 390, 480, 530, 570, 600, 620, 760, 780, 840]) {
        await page.setViewportSize({ width, height: 900 });
        const box = await page.evaluate(measure);
        const where = `${label}, ${width} px`;
        assert.ok(box.identityWidth >= 200, `${where} : le texte du bandeau garde 200 px au moins (${Math.round(box.identityWidth)} px)`);
        assert.equal(box.avatarBeside, true, `${where} : l'avatar reste à côté du texte, pas seul sur sa ligne`);
        assert.equal(box.identityClipped, false, `${where} : le nom et le message ne sont pas coupés`);
        assert.ok(box.outside <= 0.5, `${where} : le texte reste dans le bandeau (${Math.round(box.outside)} px de trop)`);
        assert.equal(box.overlap, 0, `${where} : l'interrupteur ne recouvre pas le texte`);
        assert.ok(box.pageOverflow <= 0, `${where} : pas de défilement horizontal (${box.pageOverflow} px)`);
        assert.equal(box.buttonsShown, buttons, `${where} : ${buttons} bouton(s) de profil affiché(s)`);
        assert.equal(box.actionsDisplay === 'none', buttons === 0, `${where} : le bloc des boutons ${buttons === 0 ? 'vide ne prend aucune place' : 'est affiché'} (display: ${box.actionsDisplay})`);
      }
    });
  }
});

test('le mode admin s\'allume au clavier, annonce son état, et garde le focus quand les cartes sont redessinées', { skip }, () =>
  withWidget({ tables: withoutUnlinked(withIdentity()), user: ANA_EMAIL }, async ({ page }) => {
    await waitForCards(page, 4);
    await waitForEditButtons(page, 1);
    assert.equal(await adminToggle(page).evaluate(node => node.tagName), 'BUTTON', 'un vrai bouton : Entrée et Espace l\'actionnent');
    await adminToggle(page).focus();
    await page.keyboard.press('Enter');
    await waitForEditButtons(page, 4);
    assert.equal(await adminToggle(page).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.evaluate(() => document.activeElement.className), 'account-admin', 'le focus ne bouge pas');
    await page.keyboard.press('Space');
    await waitForEditButtons(page, 1);
    assert.equal(await adminToggle(page).getAttribute('aria-pressed'), 'false');
    assert.equal(await adminToggle(page).getAttribute('title'), 'Mode admin : modifier la fiche de n\'importe quelle personne');
  }));

test('le mode admin reste allumé quand l\'annuaire est relu après une modification dans Grist', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await enableAdminMode(page);
    await changeFonction(page, { row: 9, name: 'Hugo Bernard', fonction: 'Directeur' });
    assert.equal(await isAdminMode(page), true);
    await waitForEditButtons(page, 4);
    assert.equal(await adminStrip(page).isVisible(), true);
  }));

test('un administrateur qui n\'a pas de fiche a un bandeau sans interrupteur de présence, et le mode admin pour modifier celles des autres', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ADMIN_EMAIL }, async ({ page, logs }) => {
    await waitForCards(page, 4);
    await adminToggle(page).waitFor();
    assert.equal(await page.locator('#accountBar').isVisible(), true);
    assert.equal(await page.locator('#accountBar .account-name').textContent(), 'Administrateur');
    assert.match(await page.locator('#accountBar .account-detail').textContent(), new RegExp(`^Connecté avec ${ADMIN_EMAIL.replace('.', '\\.')} : cette adresse ne figure pas dans l'annuaire, vous n'avez donc pas de fiche à modifier`));
    assert.equal(await page.locator('#accountBar .presence-switch').isHidden(), true, 'pas de fiche, pas de choix de présence');
    assert.equal(await page.locator('#accountBar .account-edit').isHidden(), true);
    assert.equal(await page.locator('#cardsGrid .card-actions:not([hidden])').count(), 0, 'rien à modifier tant que le mode est éteint');

    await adminToggle(page).click();
    await waitForEditButtons(page, 4);
    assert.equal(await page.locator('#cardsGrid .own-flag:visible').count(), 0);
    assert.ok(!JSON.stringify(await Promise.all([...logs.warnings, ...logs.infos])).includes('@'), 'aucune adresse dans la console');
  }));

// Depuis la 1.45.0, une adresse que ni BDD ni ACL ne connaissent ne voit pas l'annuaire : l'écran réservé (gate.js) remplace les cartes et le bandeau.
const waitForGate = page => page.locator('#gatePanel:not([hidden])').waitFor();

for (const [who, options, closed] of [
  ['un membre', { tables: memberTables(), user: ANA_EMAIL }, false],
  ['une personne dont la fiche est masquée', { tables: withIdentity(), user: IRIS_EMAIL }, false],
  ['une personne que ni BDD ni ACL ne connaissent', { tables: withIdentity(), user: 'inconnu@example.example' }, true]
]) {
  test(`${who} ne voit jamais « Mode admin », et ne peut pas l'allumer en forçant le bouton`, { skip }, () =>
    withWidget(options, async ({ page }) => {
      if (closed) {
        await waitForGate(page);
        await probeRemoved(page);
        assert.equal(await page.locator('#accountBar').isHidden(), true, 'l\'annuaire est fermé : ni bandeau ni bouton');
      } else {
        await waitForCards(page, 4);
        await probeRemoved(page);
        await page.locator('#accountBar:not([hidden])').waitFor();
      }
      assert.equal(await adminToggle(page).isHidden(), true);
      await page.evaluate(() => {
        const button = document.querySelector('#accountBar .account-admin');
        button.hidden = false;
        button.click();
      });
      assert.equal(await adminStrip(page).isHidden(), true, 'le verrou d\'interface tient ; Grist reste la vraie protection');
      assert.equal(await page.locator('#cardsGrid .card-edit:visible').filter({ hasText: 'Modifier la fiche' }).count(), 0);
      assert.equal(await page.locator('#cardsGrid .card-actions:not([hidden]) .card-edit').count(), options.user === ANA_EMAIL ? 1 : 0);
    }));
}

test('un administrateur dont le mode est éteint n\'ouvre rien en forçant un bouton « Modifier » sur la fiche d\'un autre', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await waitForCards(page, 4);
    await waitForEditButtons(page, 1);
    await forceEditButton(page, 'Gina', 9);
    assert.equal(await isOpen(page), false);
  }));

const settled = {
  probeRemoved,
  warned: (page, logs) => until(() => logs.warnings.length > 0, 'l\'avertissement sur l\'identité n\'est pas venu'),
  immediately: async () => {}
};

// `closed` : depuis la 1.45.0 l'annuaire n'est pas montré à cette personne (une adresse inconnue, ou une sonde que les règles d'accès bloquent, que le
// widget prend pour un visiteur sans compte) et, depuis la 1.45.2, ni à un visiteur sans compte ni à un compte Lecteur : l'écran réservé remplace les cartes.
for (const [who, options, wait, closed] of [
  ['un compte anonyme', { tables: withIdentity(), user: null }, settled.probeRemoved, true],
  ['une adresse que ni BDD ni ACL ne connaissent', { tables: withIdentity(), user: 'inconnu@example.example' }, settled.probeRemoved, true],
  ['un compte Lecteur', { tables: withIdentity(), user: ANA_EMAIL, readOnly: true }, settled.immediately, true],
  ['un document sans table-sonde que Grist refuse de créer', { tables: sampleTables(), user: ANA_EMAIL, denyWrites: ['Annuaire_Sonde'] }, settled.warned, true]
]) {
  test(`${who} : aucun bouton « Modifier », nulle part`, { skip }, () =>
    withWidget(options, async ({ page, logs }) => {
      await (closed ? waitForGate(page) : waitForCards(page, 4));
      await wait(page, logs);
      assert.equal(await page.locator('#cardsGrid .card-actions:not([hidden])').count(), 0);
      assert.equal(await page.locator('#accountBar .account-edit').isHidden(), true);
      assert.equal(await isOpen(page), false);
    }));
}

test('deux fiches pour la même adresse : chacune a son bouton, le bandeau ne propose pas « Modifier mon profil »', { skip }, () =>
  withWidget({ tables: withDuplicate(memberTables()), user: ANA_EMAIL }, async ({ page, logs }) => {
    await waitForCards(page, 5);
    await waitForEditButtons(page, 2);
    assert.equal(await page.locator('#accountBar').isVisible(), true, 'l\'interrupteur de présence reste proposé');
    assert.equal(await page.locator('#accountBar .account-edit').isHidden(), true, 'on ne sait pas laquelle ouvrir');
    assert.equal(await page.locator('#cardsGrid .own-flag:visible').count(), 2);
    assert.equal((await Promise.all(logs.warnings)).filter(line => line.includes('2 lignes de BDD portent la même adresse')).length, 1);
  }));

test('un bouton « Modifier » forcé dans le DOM sur une fiche qui n\'est pas à soi n\'ouvre rien', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await waitForCards(page, 4);
    await waitForEditButtons(page, 1);
    await forceEditButton(page, 'Gina', 9); // la fiche de Gina
    assert.equal(await isOpen(page), false, 'le verrou d\'interface tient ; Grist reste la vraie protection');
  }));

// ===== Le formulaire =====

test('« Modifier mon profil » ouvre le formulaire avec les valeurs de la fiche, sans rien écrire', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    assert.equal(await heading(page).textContent(), 'Modifier mon profil');
    assert.equal(await focusedId(page), 'profileTitle', 'le lecteur d\'écran entend le titre de l\'étape');
    assert.equal(await dialog(page).locator('.dlg-sub').textContent(),
      'Vous relisez vos modifications avant de les valider : elles s’appliquent ensuite tout de suite à votre fiche.');

    assert.equal(await dialog(page).locator('.ident-name').textContent(), 'Ana Martin');
    assert.equal(await dialog(page).locator('.ident-mail').textContent(), ANA_EMAIL);
    assert.equal(await dialog(page).locator('.et-pill').textContent(), 'CHU');
    assert.equal(await dialog(page).locator('.ident-lock').textContent(),
      'Verrouillé : l’e-mail et l’établissement sont liés à votre compte. Pour les corriger, contactez un administrateur.');
    assert.equal(await dialog(page).locator('input[type="email"], #profile-email, #profile-Etablissement').count(), 0, 'ni adresse ni établissement à modifier');

    assert.equal(await field(page, 'prenom').inputValue(), 'Ana');
    assert.equal(await field(page, 'nom').inputValue(), 'Martin');
    assert.equal(await field(page, 'Fonction').inputValue(), 'Pharmacienne');
    assert.equal(await field(page, 'numero_de_telephone').inputValue(), '05 36 49 90 12');
    assert.deepEqual(await dialog(page).locator('.grp-title').allTextContents(),
      ['Rôle dans le PUI', 'Instances', 'GT', 'Compétences', 'Communautés', 'Actions'], 'les rôles se cumulent : une liste à cocher, comme les autres');
    assert.equal(await isPressed(page, 'Rôle dans le PUI', 'Référent qualité'), true);
    assert.equal(await isPressed(page, 'Instances', 'CME'), true);
    assert.equal(await isPressed(page, 'Instances', 'COVIRIS'), false);
    assert.equal(await isPressed(page, 'Compétences', 'Oncologie'), true);
    assert.equal(await isPressed(page, 'Compétences', 'Hématologie'), true);
    assert.equal(await isPressed(page, 'Compétences', 'Pharmacovigilance'), false);
    assert.equal(await picker(page, 'Compétences').locator('.grp-count').textContent(), '2 sélectionnés');
    assert.deepEqual(await picker(page, 'Compétences').locator('.subgrp-title').allTextContents(), ['Cancérologie', 'Pharmacie', 'Autres'],
      'les compétences sont rangées par domaine, le détail reste disponible');

    assert.equal(await summary(page), 'Aucune modification');
    assert.equal(await press(page, 'Relire mes modifications').isDisabled(), true);
    assert.deepEqual(await bddCalls(page), []);
  }));

test('une saisie refusée est signalée sous son champ et ne laisse pas passer à la relecture', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    const phoneError = page.locator('#profile-numero_de_telephone-error');
    await field(page, 'numero_de_telephone').fill('12');
    assert.equal(await phoneError.textContent(), 'Un numéro français compte 10 chiffres, par exemple 05 36 49 90 12.');
    assert.equal(await field(page, 'numero_de_telephone').getAttribute('aria-invalid'), 'true');
    assert.equal(await summary(page), 'Corrigez le numéro de téléphone', 'le pied de fenêtre nomme le problème');
    assert.equal(await press(page, 'Relire mes modifications').isDisabled(), true);

    await field(page, 'numero_de_telephone').fill('05 36 49 90 12');
    assert.equal(await phoneError.isHidden(), true);
    assert.equal(await summary(page), 'Aucune modification');

    await field(page, 'Fonction').fill('=1+1');
    assert.equal(await page.locator('#profile-Fonction-error').textContent(), 'Ne peut pas commencer par = + - ou @.');
    assert.equal(await summary(page), 'Corrigez les champs signalés');
    await field(page, 'Fonction').fill('x'.repeat(201));
    assert.equal(await page.locator('#profile-Fonction-error').textContent(), '200 caractères au plus.');
    await field(page, 'Fonction').fill('Cheffe');
    assert.equal(await page.locator('#profile-Fonction-error').isHidden(), true);
    assert.equal(await press(page, 'Relire mes modifications').isEnabled(), true);

    await field(page, 'prenom').fill('');
    await field(page, 'nom').fill('');
    assert.equal(await page.locator('#profile-prenom-error').textContent(), 'Indiquez au moins un prénom ou un nom.');
    assert.equal(await page.locator('#profile-nom-error').textContent(), 'Indiquez au moins un prénom ou un nom.');
    assert.equal(await summary(page), 'Indiquez au moins un prénom ou un nom');
    assert.equal(await press(page, 'Relire mes modifications').isDisabled(), true);
    assert.deepEqual(await bddCalls(page), []);
  }));

test('le numéro saisi sans espaces est remis en forme en quittant le champ', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'numero_de_telephone').fill('0536499013');
    await field(page, 'numero_de_telephone').blur();
    assert.equal(await field(page, 'numero_de_telephone').inputValue(), '05 36 49 90 13');
    assert.equal(await summary(page), '1 champ modifié');
  }));

test('la recherche d\'une liste ne retire rien de la sélection, et masque les domaines vides ; une liste courte a la sienne aussi', { skip }, () =>
  withWidget({ tables: manyCompetences(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    const search = picker(page, 'Compétences').locator('input.pick-search');
    assert.equal(await search.count(), 1, 'une recherche est proposée');
    assert.equal(await search.getAttribute('aria-label'), 'Rechercher dans Compétences');
    await search.fill('technique 7');
    assert.deepEqual(await picker(page, 'Compétences').locator('.pick:not([hidden])').allTextContents(), ['Technique 7']);
    assert.deepEqual(await picker(page, 'Compétences').locator('.subgrp:not([hidden]) .subgrp-title').allTextContents(), ['Technique']);
    assert.equal(await picker(page, 'Compétences').locator('.fld-found').textContent(), '1 résultat');
    await chip(page, 'Compétences', 'Technique 7').click();
    await search.fill('');
    assert.equal(await picker(page, 'Compétences').locator('.pick[hidden]').count(), 0);
    assert.equal(await isPressed(page, 'Compétences', 'Oncologie'), true, 'la sélection de départ est intacte');
    assert.equal(await picker(page, 'Compétences').locator('.grp-count').textContent(), '3 sélectionnés');

    // Une liste de deux valeurs a la même recherche : sans accent ni casse, et rien n'est décoché.
    const instances = picker(page, 'Instances').locator('input.pick-search');
    assert.equal(await instances.count(), 1, 'même une liste courte a sa recherche');
    await instances.fill('covi');
    assert.deepEqual(await picker(page, 'Instances').locator('.pick:not([hidden])').allTextContents(), ['COVIRIS']);
    await instances.fill('zzz');
    assert.equal(await picker(page, 'Instances').locator('.pick:not([hidden])').count(), 0);
    assert.equal(await picker(page, 'Instances').locator('.fld-found').textContent(), 'Aucun résultat');
    await instances.fill('');
    assert.equal(await picker(page, 'Instances').locator('.pick[hidden]').count(), 0);
    assert.equal(await isPressed(page, 'Instances', 'CME'), true, 'la sélection de départ est intacte');
    assert.equal(await summary(page), '1 champ modifié', 'chercher ne modifie pas la fiche : seule la compétence cliquée compte');
  }));

test('Échap prévient avant d\'abandonner des modifications, puis ferme ; sans modification il ferme tout de suite', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await page.keyboard.press('Escape');
    await closed(page);

    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe');
    await page.keyboard.press('Escape');
    assert.equal(await isOpen(page), true, 'des modifications sont en cours : la fenêtre reste ouverte');
    const hint = dialog(page).locator('.dlg-hint');
    assert.equal(await hint.isVisible(), true);
    assert.equal(await hint.textContent(), 'Des modifications ne sont pas enregistrées. Appuyez encore sur Échap pour les abandonner.');

    // Une nouvelle saisie annule l'avertissement : il ne vaut que pour l'état présent.
    await field(page, 'Fonction').press('End');
    await page.keyboard.type('!');
    assert.equal(await hint.isHidden(), true);
    await page.keyboard.press('Escape');
    assert.equal(await isOpen(page), true);
    assert.equal(await hint.isVisible(), true);

    await page.keyboard.press('Escape');
    await closed(page);
    assert.deepEqual(await bddCalls(page), [], 'abandonner n\'écrit rien');
    assert.equal(await bddCell(page, 'Fonction'), 'Pharmacienne');
    await focusReturnsTo(page, '#accountBar .account-edit'); // le bouton qui a ouvert la fenêtre
  }));

test('« Annuler » et la croix ferment sans rien écrire, et la fenêtre rouverte repart de la fiche', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe');
    await press(page, 'Annuler').click();
    await closed(page);
    await openOwn(page);
    assert.equal(await field(page, 'Fonction').inputValue(), 'Pharmacienne', 'le brouillon abandonné n\'est pas gardé');
    await dialog(page).locator('[data-close]').click();
    await closed(page);
    assert.deepEqual(await bddCalls(page), []);
  }));

test('une mise à jour du document pendant la saisie ne ferme pas la fenêtre et ne touche pas au brouillon', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe');
    await page.evaluate(() => { window.__tables.BDD.Fonction[2] = 'Une autre modification'; });
    await reload(page);
    await page.waitForFunction(() => document.querySelector('#cardsGrid .contact-card') !== null);
    assert.equal(await isOpen(page), true);
    assert.equal(await field(page, 'Fonction').inputValue(), 'Cheffe');
    assert.equal(await summary(page), '1 champ modifié');
  }));

// ===== La relecture : la carte avant, la carte après =====

test('la relecture montre la carte avant et la carte après, ce qui change est repéré, et rien n\'est écrit', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page, logs }) => {
    await openOwn(page);
    await changeAna(page);
    assert.equal(await summary(page), '3 champs modifiés');
    await review(page);
    assert.equal(await focusedId(page), 'profileTitle');
    assert.equal(await dialog(page).locator('.dlg-sub').textContent(),
      'Voici votre carte telle qu’elle est aujourd’hui et telle qu’elle apparaîtra. Les changements sont repérés sur la carte « Après ».');
    assert.equal(await dialog(page).evaluate(node => node.classList.contains('dlg-review')), true, 'la fenêtre s\'élargit pour deux cartes');

    const before = column(page, 'before').locator('.contact-card');
    const after = column(page, 'after').locator('.contact-card');
    assert.equal(await columnLabel(page, 'before'), 'Avant');
    assert.equal(await columnNote(page, 'before'), 'telle qu’elle est aujourd’hui');
    assert.equal(await columnLabel(page, 'after'), 'Après');
    assert.equal(await columnNote(page, 'after'), 'telle qu’elle apparaîtra');
    assert.equal(await column(page, 'after').getAttribute('aria-labelledby'), 'review-after-title');
    assert.equal(await notices(page).count(), 0, 'Ana figure dans l\'annuaire : rien à signaler');
    assert.equal(await before.evaluate(node => node.classList.contains('rv-card')), true);

    // Avant : la carte de l'annuaire, sans aucun repère.
    assert.equal(await before.locator('.name').textContent(), 'Ana Martin');
    assert.equal(await before.locator('.fonction').textContent(), 'Pharmacienne');
    // Le rôle est la première section de pastilles de la carte (1.39.0) ; Ana a une action dans la colonne Actions de BDD, sans tâche : elle
    // s'affiche (1.41.0) et fait d'elle un « Membre d'une action ».
    assert.deepEqual(await before.locator('.tag').allTextContents(),
      ['Référent qualité', 'Membre d’une action', 'CME', 'Vaccination', 'Oncologie', 'Hématologie', 'Réseau douleur']);
    assert.equal(await before.locator('.mk, .mk-gone, .mk-pill, .tag-add, .tag-del, .rv-ring').count(), 0);

    // Après : ce qui change se voit (contour, pastille écrite pour un texte, « + » pour un tag
    // ajouté, trait rouge pour un tag retiré) et se dit (texte pour les lecteurs d'écran).
    assert.equal(await after.locator('.fonction').textContent(), 'Cheffe de service modifié');
    assert.equal(await after.locator('.fonction .mk').textContent(), 'Cheffe de service');
    assert.equal(await after.locator('.fonction .mk-pill').isVisible(), true);
    assert.equal(await after.locator('.mk-pill').count(), 1, 'une seule ligne de texte a changé');
    assert.deepEqual(await after.locator('.tag.tag-add').allTextContents(), ['COVIRIS (ajouté)', 'Pharmacovigilance (ajouté)']);
    assert.deepEqual(await after.locator('.tag.tag-del').allTextContents(), ['CME (retiré)']);
    assert.equal(await after.locator('.name .mk, .tel .mk, .email .mk, .rv-ring').count(), 0, 'ce qui ne change pas n\'est pas repéré');
    assert.deepEqual(await after.locator('.tag:not(.tag-add):not(.tag-del)').allTextContents(),
      ['Référent qualité', 'Membre d’une action', 'Vaccination', 'Oncologie', 'Hématologie', 'Réseau douleur'],
      'l\'action de la colonne Actions n\'est pas une modification de la fiche : ni ajoutée ni retirée');

    // Le titre de chaque groupe de pastilles garde 8 px sous lui, la mise en page validée : il les perdit en 1.33.0, quand les titres
    // de groupe cessèrent d'être des `h3` que `.rv-col h3` atteignait (et reprirent les 3 px de la grille), et la fenêtre baissa de 30 px.
    for (const card of [before, after]) {
      const gaps = await card.locator('.tag-group').evaluateAll(groups => groups.map(group => {
        const title = group.querySelector('.tag-group-title').getBoundingClientRect();
        return Math.round(group.querySelector('.tag-group-values').getBoundingClientRect().top - title.bottom);
      }));
      assert.ok(gaps.length >= 3, 'Ana a au moins trois groupes de pastilles');
      assert.deepEqual([...new Set(gaps)], [8], 'huit pixels entre le titre d\'un groupe et ses pastilles, comme sur la carte validée');
    }

    // Les deux cartes sont des aperçus : rien n'y est cliquable.
    for (const card of [before, after]) {
      assert.equal(await card.locator('a.email').getAttribute('href'), null);
      assert.equal(await card.locator('.etablissement-tag').isDisabled(), true);
      assert.equal(await card.locator('button.tag').count(), 0);
      assert.equal(await card.locator('.card-actions').isHidden(), true);
    }

    // La légende (un exemple de chaque repère) et le détail.
    assert.equal(await dialog(page).locator('.rv-legend').textContent(),
      '+ Exemple ajouté ou modifié : contour vert et pastilleExemple retiré : barré en rouge');
    assert.equal(await dialog(page).locator('.rv-legend .lg').evaluateAll(nodes => nodes.every(node => node.getAttribute('aria-hidden') === 'true')), true,
      'les exemples sont décoratifs : le texte de la légende suffit');
    assert.equal(await dialog(page).locator('.recap-title').textContent(), 'Détail des changements');
    assert.deepEqual(await dialog(page).locator('.recap .diff-label').allTextContents(), ['Fonction', 'Instances', 'Compétences']);
    const first = dialog(page).locator('.recap .diff-row').first();
    assert.equal(await first.locator('del').textContent(), 'Pharmacienne');
    assert.equal(await first.locator('ins').textContent(), 'Cheffe de service');
    assert.match(await dialog(page).locator('.recap .chg-add').first().textContent(), /COVIRIS/);
    assert.match(await dialog(page).locator('.recap .chg-del').first().textContent(), /CME/);
    assert.equal(await summary(page), '3 champs modifiés');

    // Sur grand écran, avant et après sont côte à côte.
    const left = await column(page, 'before').boundingBox();
    const right = await column(page, 'after').boundingBox();
    assert.ok(right.x > left.x + left.width - 1, 'avant à gauche, après à droite');
    assert.ok(Math.abs(right.y - left.y) < 4);

    // Rien n'est écrit, et l'annuaire derrière la fenêtre n'a pas bougé.
    assert.deepEqual(await bddCalls(page), []);
    assert.equal(await gridCard(page, 'Ana Martin').locator('.fonction').textContent(), 'Pharmacienne');
    assert.deepEqual(await Promise.all(logs.errors), []);
  }));

test('« Retour » ramène au formulaire avec le brouillon intact, puis on relit à nouveau', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await changeAna(page);
    await review(page);
    await press(page, 'Retour').click();
    await headingIs(page, 'Modifier mon profil');
    assert.equal(await focusedId(page), 'profileTitle');
    assert.equal(await field(page, 'Fonction').inputValue(), 'Cheffe de service');
    assert.equal(await isPressed(page, 'Instances', 'CME'), false);
    assert.equal(await isPressed(page, 'Instances', 'COVIRIS'), true);
    assert.equal(await isPressed(page, 'Compétences', 'Pharmacovigilance'), true);
    assert.equal(await summary(page), '3 champs modifiés');
    await field(page, 'Fonction').fill('Directrice');
    await review(page);
    assert.match(await column(page, 'after').locator('.fonction').textContent(), /^Directrice/);
    assert.deepEqual(await bddCalls(page), []);
  }));

test('une relecture qui changerait tout en rien (les valeurs d\'origine remises) n\'est pas proposée', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe');
    await chip(page, 'Instances', 'COVIRIS').click();
    await field(page, 'Fonction').fill('Pharmacienne');
    await chip(page, 'Instances', 'COVIRIS').click();
    assert.equal(await summary(page), 'Aucune modification');
    assert.equal(await press(page, 'Relire mes modifications').isDisabled(), true);
  }));

// ===== Valider : l'écriture =====

test('« Valider » écrit en une seule action Grist, confirme, puis l\'annuaire et le formulaire montrent la fiche à jour', { skip }, () =>
  withWidget({ tables: withSchema(memberTables()), user: ANA_EMAIL }, async ({ page, logs }) => {
    await openOwn(page);
    await changeAna(page);
    await review(page);
    await press(page, 'Valider').click();
    // Grist a tout gardé : la fenêtre se ferme et un message le confirme, rien d'autre à lire.
    await savedWith(page, 'Vos modifications sont enregistrées.');

    assert.deepEqual(await bddCalls(page), [{
      action: 'UpdateRecord', table: 'BDD', rowId: 1, ok: true,
      values: { Fonction: 'Cheffe de service', Instances: ['L', 3], Competences: ['L', 1, 2, 3] }
    }]);
    assert.equal(await isOpen(page), false);

    // L'annuaire derrière la fenêtre a été relu.
    await until(async () => (await gridCard(page, 'Ana Martin').locator('.fonction').textContent()) === 'Cheffe de service',
      'la carte de l\'annuaire n\'a pas été mise à jour');
    assert.deepEqual(await gridCard(page, 'Ana Martin').locator('.tag').allTextContents(),
      ['Référent qualité', 'Membre d’une action', 'COVIRIS', 'Vaccination', 'Oncologie', 'Hématologie', 'Pharmacovigilance', 'Réseau douleur']);

    await waitForCards(page, 4);
    await focusReturnsTo(page, '#accountBar .account-edit');

    // La fenêtre rouverte montre la fiche enregistrée.
    await openOwn(page);
    assert.equal(await field(page, 'Fonction').inputValue(), 'Cheffe de service');
    assert.equal(await isPressed(page, 'Instances', 'COVIRIS'), true);
    assert.equal(await isPressed(page, 'Instances', 'CME'), false);
    assert.equal(await summary(page), 'Aucune modification');

    // Les colonnes que le widget ne modifie jamais n'ont pas bougé.
    assert.equal(await bddCell(page, 'email'), ANA_EMAIL);
    assert.equal(await bddCell(page, 'Accepte_apparaitre'), true);
    assert.deepEqual(await bddCell(page, 'perimetre'), ['L', 1]);
    assert.equal(await bddCell(page, 'Etablissement'), 1);

    // La console ne dit rien de la personne.
    assert.deepEqual(await Promise.all(logs.errors), []);
    // Seule l'alerte du jeu d'exemple (Eve n'a pas d'établissement) : rien de la modification.
    assert.deepEqual((await Promise.all(logs.warnings)).filter(line => !line.startsWith('[ETABLISSEMENT]')), []);
    assert.ok(!JSON.stringify(await Promise.all([...logs.warnings, ...logs.infos])).includes('@'), 'aucune adresse dans la console');
  }));

test('le message de confirmation disparaît de lui-même, et un nouvel enregistrement le remplace et relance son délai', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await page.clock.install();
    await field(page, 'Fonction').fill('Cheffe');
    await review(page);
    await validateWith(page, 'Vos modifications sont enregistrées.');

    await page.clock.fastForward(5500);
    assert.equal(await toast(page).isVisible(), true, 'le message reste lisible quelques secondes');
    await page.clock.fastForward(1000);
    assert.equal(await toast(page).isHidden(), true);
    assert.equal(await toastLive(page).textContent(), '', 'la zone « status » est vidée avec lui');

    // Un enregistrement remet le message ; un autre, fait pendant qu'il est encore là, le
    // remplace et relance son délai (l'ancien délai ne le retire pas trop tôt).
    for (const [function_, wait] of [['Directrice', 3000], ['Cheffe de pôle', 0]]) {
      await waitForCards(page, 4);
      await openOwn(page);
      await field(page, 'Fonction').fill(function_);
      await review(page);
      await validateWith(page, 'Vos modifications sont enregistrées.');
      if (wait) {
        await page.clock.fastForward(wait);
        assert.equal(await toast(page).isVisible(), true);
      }
    }
    await page.clock.fastForward(5500);
    assert.equal(await toast(page).isVisible(), true, 'le délai est reparti du dernier enregistrement');
    await page.clock.fastForward(1000);
    assert.equal(await toast(page).isHidden(), true);
    assert.equal(await toastLive(page).textContent(), '');
  }));

// Grist peut accepter l'écriture sans tout garder (une formule, un déclencheur, une règle) ou ne
// plus répondre ensuite : la fenêtre ne se ferme pas sur un message trop beau pour être vrai.
const afterWrite = (page, effect) => page.evaluate(code => {
  const docApi = window.__fake.docApi;
  const write = docApi.applyUserActions.bind(docApi);
  docApi.applyUserActions = async actions => {
    const result = await write(actions);
    new Function(code)();
    return result;
  };
}, effect);

test('si Grist n\'a pas tout gardé, la fenêtre reste ouverte pour le dire, sans message de confirmation', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe');
    await review(page);
    await afterWrite(page, "window.__tables.BDD.Fonction[0] = 'Pharmacienne';"); // l'ancienne valeur revient
    await press(page, 'Valider').click();
    await headingIs(page, 'Fiche enregistrée');
    assert.equal(await dialog(page).locator('.dlg-sub').textContent(), 'Votre fiche est à jour.');
    const alert = dialog(page).locator('.notice-ko');
    assert.equal(await alert.getAttribute('role'), 'alert');
    assert.equal(await alert.textContent(),
      'Grist n\'a pas gardé tout ce qui était demandé (Fonction). Vérifiez la fiche dans Grist ou contactez un administrateur.');
    assert.equal(await dialog(page).locator('.sent h3').textContent(), 'Vos modifications sont enregistrées');
    assert.equal(await dialog(page).locator('.sent .recap-title').textContent(), 'Ce qui a changé');
    assert.equal(await dialog(page).locator('.sent .diff-row').count(), 1);
    assert.equal(await focusedId(page), 'profileTitle');
    assert.equal(await toast(page).isHidden(), true, 'pas de confirmation quand tout n\'est pas confirmé');
    assert.equal(await toastLive(page).textContent(), '');
    await closeSaved(page).click();
    await closed(page);
    await focusReturnsTo(page, '#accountBar .account-edit');
  }));

test('si l\'annuaire ne se recharge pas après l\'écriture, la fenêtre le dit et reste ouverte', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe');
    await review(page);
    await afterWrite(page, "window.__failTables = ['BDD'];"); // Grist ne répond plus pour BDD
    await press(page, 'Valider').click();
    await headingIs(page, 'Fiche enregistrée');
    const notice = dialog(page).locator('.notice-pending');
    assert.equal(await notice.getAttribute('role'), 'status');
    assert.equal(await notice.textContent(),
      'Les modifications sont enregistrées, mais l\'annuaire n\'a pas pu être rechargé. Rechargez la page pour les voir.');
    assert.equal(await dialog(page).locator('.notice-ko').count(), 0, 'rien n\'est perdu : seule la relecture de l\'annuaire a échoué');
    assert.equal(await toast(page).isHidden(), true);
    assert.deepEqual((await bddCalls(page)).map(call => call.ok), [true]);
  }));

test('le focus revient au bouton de la fiche modifiée, même quand les cartes ont été redessinées', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await enableAdminMode(page);
    const hugo = gridCard(page, 'Hugo Bernard').locator('.card-edit');
    await hugo.focus();
    await page.keyboard.press('Enter');
    await dialog(page).waitFor();
    await field(page, 'Fonction').fill('Directeur');
    await press(page, 'Relire les modifications').click();
    await headingIs(page, 'Relire avant de valider');
    await validateWith(page, 'La fiche de Hugo Bernard est enregistrée.');
    await focusReturnsTo(page, '#cardsGrid .card-edit[data-row-id="10"]'); // la carte de Hugo, redessinée
  }));

test('une administratrice modifie la fiche de quelqu\'un d\'autre : la fenêtre le dit, et seule cette fiche est écrite', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await enableAdminMode(page);
    await gridCard(page, 'Hugo Bernard').locator('.card-edit').click();
    await dialog(page).waitFor();
    assert.equal(await heading(page).textContent(), 'Modifier la fiche de Hugo Bernard');
    assert.equal(await dialog(page).locator('.dlg-sub').textContent(),
      'Mode admin : vous modifiez la fiche d’une autre personne. Vous relisez les modifications avant de les valider, elles s’appliquent ensuite tout de suite.');
    assert.equal(await dialog(page).locator('.ident-name').textContent(), 'Hugo Bernard');
    assert.equal(await dialog(page).locator('.ident-lock').count(), 0, 'l\'administrateur peut changer l\'e-mail et l\'établissement : rien n\'est verrouillé');

    await field(page, 'Fonction').fill('Directeur');
    await press(page, 'Relire les modifications').click();
    await headingIs(page, 'Relire avant de valider');
    assert.equal(await dialog(page).locator('.dlg-sub').textContent(),
      'Voici la carte de Hugo Bernard telle qu’elle est aujourd’hui et telle qu’elle apparaîtra. Les changements sont repérés sur la carte « Après ».');
    assert.match(await column(page, 'after').locator('.fonction').textContent(), /^Directeur/);
    await validateWith(page, 'La fiche de Hugo Bernard est enregistrée.');

    assert.deepEqual(await bddCalls(page), [{ action: 'UpdateRecord', table: 'BDD', rowId: 10, ok: true, values: { Fonction: 'Directeur' } }]);
    assert.deepEqual(await bddCell(page, 'Instances', 9), ['L', 999], 'la valeur que le formulaire ne montre pas est conservée');
    await until(async () => (await gridCard(page, 'Hugo Bernard').locator('.fonction').textContent()) === 'Directeur', 'la carte n\'a pas été mise à jour');
  }));

test('sa propre fiche garde le titre « Modifier mon profil », même pour une administratrice en mode admin', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await enableAdminMode(page);
    await gridCard(page, 'Ana Martin').locator('.card-edit').click();
    await dialog(page).waitFor();
    assert.equal(await heading(page).textContent(), 'Modifier mon profil');
    assert.equal(await press(page, 'Relire mes modifications').count(), 1);
  }));

// ===== L'administrateur change aussi l'e-mail et l'établissement d'une autre personne =====

// Allume le mode admin, puis ouvre la fiche de la personne dont la carte porte `name`.
async function openOther(page, name) {
  await enableAdminMode(page);
  await gridCard(page, name).locator('.card-edit').click();
  await dialog(page).waitFor();
}

const selectedLabel = page => chosenOf(page, 'Etablissement');

test('un administrateur voit l\'e-mail et l\'établissement d\'une autre personne comme des champs à modifier, une personne ne les voit pas', { skip }, async () => {
  await withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await openOther(page, 'Hostile');
    assert.equal(await field(page, 'email').getAttribute('type'), 'email');
    assert.equal(await field(page, 'email').inputValue(), 'hostile@chu-bordeaux.example');
    assert.equal(await selectedLabel(page), 'CHU');
    await field(page, 'Etablissement').click();
    assert.deepEqual(await shownOptions(page, 'Etablissement'),
      ['CHU', 'INSERM', 'Institut Bergonié', 'UBM'],
      'les acronymes (le nom complet de celui qui n\'en a pas) des seuls établissements fondateurs ou partenaires (pas la Clinique, une structure « autres »), sans option vide : celui d\'une personne ne se vide pas');
    assert.equal(await dialog(page).locator('input.pick-search[aria-controls="profile-Etablissement-list"]').isVisible(), true, 'la liste des établissements a sa recherche, en haut du panneau');
    await page.keyboard.press('Escape');
    assert.equal(await field(page, 'Etablissement').getAttribute('aria-expanded'), 'false');
    assert.equal(await dialog(page).locator('.ident-lock').count(), 0, 'rien n\'est verrouillé pour un administrateur');
    assert.equal(await dialog(page).locator('#profile-email-hint').count(), 0, 'la mise en garde sur les droits est dite à la relecture, pas dans le formulaire');
    assert.equal(await field(page, 'email').getAttribute('aria-describedby'), 'profile-email-error');
    assert.equal(await field(page, 'Etablissement').getAttribute('aria-describedby'), 'profile-Etablissement-error profile-Etablissement-warning');
    assert.equal(await summary(page), 'Aucune modification');
    assert.deepEqual(await bddCalls(page), []);
  });
  // Sa propre fiche, même pour un administrateur en mode admin : verrouillée.
  await withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await enableAdminMode(page);
    await gridCard(page, 'Ana Martin').locator('.card-edit').click();
    await dialog(page).waitFor();
    assert.equal(await field(page, 'email').count(), 0);
    assert.equal(await field(page, 'Etablissement').count(), 0);
    assert.match(await dialog(page).locator('.ident-lock').textContent(), /^Verrouillé sur votre propre fiche : l’e-mail et l’établissement sont liés à votre compte\.$/);
  });
  await withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    assert.equal(await field(page, 'email').count(), 0);
    assert.equal(await field(page, 'Etablissement').count(), 0);
    assert.match(await dialog(page).locator('.ident-lock').textContent(), /^Verrouillé : l’e-mail et l’établissement sont liés à votre compte\. Pour les corriger, contactez un administrateur\.$/);
  });
});

test('le nouvel e-mail et le nouvel établissement se voient sur la carte après et dans le détail, et s\'écrivent en une seule action', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page, logs }) => {
    await openOther(page, 'Hugo Bernard'); // pas d'adresse, au CHU
    assert.equal(await field(page, 'email').inputValue(), '');
    await field(page, 'email').fill('  Hugo.Bernard@CHU-Bordeaux.example ');
    await pickOption(page, 'Etablissement', 'Institut Bergonié');
    assert.equal(await summary(page), '2 champs modifiés');
    await press(page, 'Relire les modifications').click();
    await headingIs(page, 'Relire avant de valider');
    // Il reste dans l'annuaire : seul l'avis sur les droits (table ACL) accompagne le changement d'adresse.
    assert.deepEqual(await notices(page).allTextContents(), [
      'L’adresse change dans BDD, pas dans la table ACL : si cette personne est administratrice ou responsable d’un établissement, ses droits restent attachés à son ancienne adresse.'
    ]);
    assert.equal(await notices(page).first().getAttribute('role'), 'status');

    const before = column(page, 'before').locator('.contact-card');
    const after = column(page, 'after').locator('.contact-card');
    assert.equal(await before.locator('.etablissement-tag').textContent(), 'CHU');
    assert.equal(await before.locator('a.email').isHidden(), true, 'Hugo n\'avait pas d\'adresse');
    // L'établissement change : un anneau repère le badge et la pastille se lit dessous, dans la
    // colonne de droite de la carte (le badge, lui, reste lisible).
    assert.equal(await after.locator('.etablissement-tag').textContent(), 'Institut Bergonié');
    assert.equal(await after.locator('.etablissement-tag').evaluate(node => node.classList.contains('rv-ring')), true);
    assert.equal(await after.locator('.etab-col .mk-pill').textContent(), 'modifié');
    assert.equal(await after.locator('a.email').textContent(), 'hugo.bernard@chu-bordeaux.example ajouté');
    assert.equal(await after.locator('a.email .mk').textContent(), 'hugo.bernard@chu-bordeaux.example');
    assert.equal(await after.locator('a.email').getAttribute('href'), null, 'un aperçu n\'est pas cliquable');
    assert.equal(await after.locator('.etablissement-tag').isDisabled(), true);
    assert.deepEqual(await after.locator('.etablissement-tag').evaluate(badge => {
      const style = getComputedStyle(badge);
      const pill = badge.closest('.etab-col').querySelector('.mk-pill').getBoundingClientRect();
      const card = badge.closest('.contact-card').getBoundingClientRect();
      const frame = badge.getBoundingClientRect();
      return {
        color: style.color,
        background: style.backgroundColor,
        pillBelow: pill.top >= frame.bottom - 0.5,
        pillInsideCard: pill.left >= card.left && pill.right <= card.right + 0.5,
        clipped: badge.scrollWidth > badge.clientWidth + 1
      };
    }), { color: 'rgb(255, 255, 255)', background: 'rgb(20, 124, 114)', pillBelow: true, pillInsideCard: true, clipped: false });
    assert.equal(await before.locator('.mk-pill').count(), 0);
    assert.deepEqual(await dialog(page).locator('.recap .diff-label').allTextContents(), ['E-mail', 'Établissement']);
    const rows = dialog(page).locator('.recap .diff-row');
    assert.equal(await rows.nth(0).locator('.none').first().textContent(), 'non renseigné');
    assert.equal(await rows.nth(0).locator('ins').textContent(), 'hugo.bernard@chu-bordeaux.example');
    assert.equal(await rows.nth(1).locator('del').textContent(), 'CHU');
    assert.equal(await rows.nth(1).locator('ins').textContent(), 'Institut Bergonié');
    assert.deepEqual(await bddCalls(page), [], 'la relecture n\'écrit rien');

    await validateWith(page, 'La fiche de Hugo Bernard est enregistrée.');
    assert.deepEqual(await bddCalls(page), [{
      action: 'UpdateRecord', table: 'BDD', rowId: 10, ok: true, values: { email: 'hugo.bernard@chu-bordeaux.example', Etablissement: 5 }
    }]);
    assert.deepEqual(await bddCell(page, 'Instances', 9), ['L', 999], 'ce que la fenêtre ne montre pas est conservé');
    await until(async () => (await gridCard(page, 'Hugo Bernard').locator('.etablissement-tag').textContent()) === 'Institut Bergonié', 'la carte n\'a pas été mise à jour');
    assert.equal(await gridCard(page, 'Hugo Bernard').locator('a.email').textContent(), 'hugo.bernard@chu-bordeaux.example');
    assert.equal(await gridCard(page, 'Hugo Bernard').locator('a.email').getAttribute('href'), 'mailto:hugo.bernard@chu-bordeaux.example');
    assert.deepEqual(await Promise.all(logs.errors), []);
  }));

test('déplacer une personne dans un établissement qui n\'a pas validé sa présence la retire de l\'annuaire, et la relecture le dit d\'abord', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await openOther(page, 'Hugo Bernard');
    const warning = page.locator('#profile-Etablissement-warning');
    assert.equal(await warning.isHidden(), true, 'CHU a validé sa présence : rien à dire');
    await pickOption(page, 'Etablissement', 'INSERM');
    assert.equal(await warning.textContent(), 'Cet établissement n’a pas validé sa présence : la fiche ne sera pas visible dans l’annuaire.');
    assert.equal(await warning.isVisible(), true, 'la mise en garde se lit dès le formulaire');
    await pickOption(page, 'Etablissement', 'Institut Bergonié');
    assert.equal(await warning.isHidden(), true);
    await pickOption(page, 'Etablissement', 'INSERM');
    await press(page, 'Relire les modifications').click();
    await headingIs(page, 'Relire avant de valider');
    assert.deepEqual(await notices(page).allTextContents(), [
      'INSERM n’a pas validé sa présence : après cette modification, la fiche ne sera plus visible dans l’annuaire.'
    ]);
    assert.equal(await column(page, 'after').locator('.etablissement-tag').textContent(), 'INSERM');
    assert.equal(await column(page, 'after').locator('.etab-col .mk-pill').textContent(), 'modifié');
    await validateWith(page, 'La fiche de Hugo Bernard est enregistrée.');
    assert.deepEqual((await bddCalls(page)).map(call => call.values), [{ Etablissement: 4 }]);
    await waitForCards(page, 3);
    assert.equal(await gridCard(page, 'Hugo Bernard').count(), 0, 'la carte a quitté l\'annuaire');
  }));

test('un e-mail refusé est signalé sous son champ : mal formé, déjà pris, vidé ; un établissement ne se vide pas', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await openOther(page, 'Hostile');
    const emailError = page.locator('#profile-email-error');
    const relire = press(page, 'Relire les modifications');
    await field(page, 'email').fill('hostile@');
    assert.equal(await emailError.textContent(), 'Indiquez une adresse e-mail valide.');
    assert.equal(await field(page, 'email').getAttribute('aria-invalid'), 'true');
    assert.equal(await summary(page), 'Corrigez l’adresse e-mail');
    assert.equal(await relire.isDisabled(), true);

    // Une fiche visible dans l'annuaire se nomme (son nom s'y lit déjà) ; une fiche masquée, non.
    await field(page, 'email').fill('ANA.Martin@chu-bordeaux.example');
    assert.equal(await emailError.textContent(), 'Cette adresse est déjà utilisée par Ana Martin.');
    assert.equal(await relire.isDisabled(), true);
    await field(page, 'email').fill(IRIS_EMAIL);
    assert.equal(await emailError.textContent(), 'Cette adresse est déjà utilisée par une autre fiche.', 'le nom d\'une fiche masquée ne se dévoile pas');

    await field(page, 'email').fill('   ');
    assert.equal(await emailError.textContent(), 'Indiquez une adresse e-mail valide.');
    assert.equal(await relire.isDisabled(), true);

    await field(page, 'email').fill('=cmd@chu.example');
    assert.equal(await emailError.textContent(), 'Ne peut pas commencer par = + - ou @.');

    await field(page, 'email').fill('hostile.nouveau@chu-bordeaux.example');
    assert.equal(await emailError.isHidden(), true);
    assert.equal(await field(page, 'email').getAttribute('aria-invalid'), 'false');
    assert.equal(await relire.isEnabled(), true);
    // Revenir à l'adresse d'origine, écrite autrement, n'est pas une modification.
    await field(page, 'email').fill('HOSTILE@chu-bordeaux.example');
    assert.equal(await summary(page), 'Aucune modification');
    assert.deepEqual(await bddCalls(page), []);
  }));

test('une adresse prise par une autre fiche pendant la relecture n\'est pas écrite : la fenêtre le dit et reste sur la relecture', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await openOther(page, 'Hugo Bernard');
    await field(page, 'email').fill('convoite@exemple.example');
    await press(page, 'Relire les modifications').click();
    await headingIs(page, 'Relire avant de valider');
    await page.evaluate(() => { window.__tables.BDD.email[3] = 'Convoite@Exemple.example'; }); // Dan, hors de la vue
    await press(page, 'Valider').click();
    await alert(page).waitFor();
    assert.match(await alertText(page), /Cette adresse e-mail est maintenant celle d'une autre fiche : rien n'a été modifié\./);
    assert.equal(await heading(page).textContent(), 'Relire avant de valider');
    assert.deepEqual(await bddCalls(page), []);
    assert.equal(await bddCell(page, 'email', 9), '');
    // On peut revenir à la fiche et en choisir une autre.
    await press(page, 'Retour').click();
    await headingIs(page, 'Modifier la fiche de Hugo Bernard');
    assert.equal(await field(page, 'email').inputValue(), 'convoite@exemple.example', 'le brouillon est intact');
  }));

for (const width of [280, 360]) {
  test(`dans un cadre de ${width} px, le formulaire d'un administrateur et sa relecture de l'e-mail et de l'établissement tiennent dans l'écran`, { skip }, () =>
    withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 });
      await openOther(page, 'Hostile');
      assert.deepEqual(await dialogFit(page, '#profileDialog'), FITS);
      await field(page, 'email').fill('une.adresse.assez.longue.pour.mettre.la.mise.en.page.a.l.epreuve@laboratoire-de-recherche-bordeaux.example.example');
      await pickOption(page, 'Etablissement', 'Institut Bergonié');
      assert.deepEqual(await dialogFit(page, '#profileDialog'), FITS);
      await press(page, 'Relire les modifications').click();
      await headingIs(page, 'Relire avant de valider');
      assert.deepEqual(await dialogFit(page, '#profileDialog'), FITS);
      assert.deepEqual(await spillOf(column(page, 'after').locator('.contact-card')), [], 'rien ne sort de la carte « Après »');
    }));
}

// ===== L'administrateur règle « Accepte d'apparaître » sur la fiche d'une autre personne (1.38.0) =====

const consentBox = page => field(page, 'Accepte_apparaitre');
const WITHDRAWN_NOTICE = 'Après cette modification, la fiche ne sera plus visible dans l’annuaire et vous ne pourrez plus l’ouvrir ici. '
  + 'La personne la réaffiche avec l’interrupteur « Apparaître dans l’annuaire » de sa page.';

test('la fenêtre d\'un administrateur s\'ouvre sur la case « Accepte d’apparaître dans l’annuaire », cochée, après l\'identité et avant les champs ; une personne ne l\'a pas sur sa fiche', { skip }, async () => {
  await withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await openOther(page, 'Hugo Bernard');
    assert.equal(await consentBox(page).getAttribute('type'), 'checkbox');
    assert.equal(await consentBox(page).isChecked(), true, 'Hugo figure dans l\'annuaire : il a accepté d\'apparaître');
    assert.equal(await dialog(page).getByRole('checkbox', { name: 'Accepte d’apparaître dans l’annuaire' }).count(), 1);
    assert.match(await dialog(page).locator('#profile-Accepte_apparaitre-help').textContent(), /^Décochée, la fiche n’apparaît pas dans l’annuaire\./);
    assert.equal(await consentBox(page).getAttribute('aria-describedby'), 'profile-Accepte_apparaitre-help');
    assert.deepEqual(await page.evaluate(() => {
      const follows = (first, second) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
      const box = document.getElementById('profile-Accepte_apparaitre');
      return {
        afterIdentity: follows(document.querySelector('#profileDialog .ident'), box),
        beforeFirstName: follows(box, document.getElementById('profile-prenom')),
        beforeEmail: follows(box, document.getElementById('profile-email'))
      };
    }), { afterIdentity: true, beforeFirstName: true, beforeEmail: true });
    assert.equal(await summary(page), 'Aucune modification');
    assert.deepEqual(await unnamedControls(dialog(page)), []);
    assert.deepEqual(await bddCalls(page), []);
  });
  // Sa propre fiche, même pour une administratrice en mode admin : l'interrupteur du bandeau règle ce choix.
  await withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await enableAdminMode(page);
    await gridCard(page, 'Ana Martin').locator('.card-edit').click();
    await dialog(page).waitFor();
    assert.equal(await consentBox(page).count(), 0);
  });
  await withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    assert.equal(await consentBox(page).count(), 0);
  });
});

test('décocher la case retire la fiche de l\'annuaire : la relecture le dit, l\'écriture tient en une seule action, et le focus revient au nombre de résultats', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page, logs }) => {
    await openOther(page, 'Hugo Bernard');
    await consentBox(page).uncheck();
    assert.equal(await summary(page), '1 champ modifié');
    await press(page, 'Relire les modifications').click();
    await headingIs(page, 'Relire avant de valider');
    assert.deepEqual(await notices(page).allTextContents(), [WITHDRAWN_NOTICE]);
    assert.equal(await notices(page).first().getAttribute('role'), 'status');
    assert.deepEqual(await dialog(page).locator('.recap .diff-label').allTextContents(), ['Accepte d’apparaître dans l’annuaire']);
    assert.equal(await dialog(page).locator('.recap .diff-row del').textContent(), 'Oui');
    assert.equal(await dialog(page).locator('.recap .diff-row ins').textContent(), 'Non');
    assert.deepEqual(await bddCalls(page), [], 'la relecture n\'écrit rien');

    await validateWith(page, 'La fiche de Hugo Bernard est enregistrée.');
    assert.deepEqual(await bddCalls(page), [{ action: 'UpdateRecord', table: 'BDD', rowId: 10, ok: true, values: { Accepte_apparaitre: false } }]);
    assert.equal(await bddCell(page, 'Accepte_apparaitre', 9), false);
    assert.equal(await bddCell(page, 'Accepte_apparaitre', 0), true, 'les autres fiches gardent leur choix');
    await waitForCards(page, 3);
    assert.equal(await gridCard(page, 'Hugo Bernard').count(), 0, 'la carte a quitté l\'annuaire');
    await focusReturnsTo(page, '#resultCount'); // le bouton « Modifier » de la fiche a disparu avec sa carte
    assert.deepEqual(await Promise.all(logs.errors), []);
  }));

test('décocher la case avec une autre modification les écrit ensemble, et la recocher avant de relire n\'est plus une modification', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await openOther(page, 'Hugo Bernard');
    await field(page, 'Fonction').fill('Directeur');
    await consentBox(page).uncheck();
    assert.equal(await summary(page), '2 champs modifiés');
    // Recocher la case revient à l'état d'origine : seule la fonction reste modifiée.
    await consentBox(page).check();
    assert.equal(await summary(page), '1 champ modifié');
    await consentBox(page).uncheck();
    await press(page, 'Relire les modifications').click();
    await headingIs(page, 'Relire avant de valider');
    assert.deepEqual(await dialog(page).locator('.recap .diff-label').allTextContents(), ['Accepte d’apparaître dans l’annuaire', 'Fonction'], 'la case, puis les champs, dans l\'ordre de la fenêtre');
    await validateWith(page, 'La fiche de Hugo Bernard est enregistrée.');
    assert.deepEqual((await bddCalls(page)).map(call => call.values), [{ Accepte_apparaitre: false, Fonction: 'Directeur' }]);
    await waitForCards(page, 3);
  }));

test('la case garde son état quand on revient de la relecture, et une personne qui s\'est masquée elle-même pendant la relecture ne fait rien écrire de plus', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page }) => {
    await openOther(page, 'Hugo Bernard');
    await consentBox(page).uncheck();
    await press(page, 'Relire les modifications').click();
    await headingIs(page, 'Relire avant de valider');
    await press(page, 'Retour').click();
    await headingIs(page, 'Modifier la fiche de Hugo Bernard');
    assert.equal(await consentBox(page).isChecked(), false, 'le brouillon est intact');
    await press(page, 'Relire les modifications').click();
    await headingIs(page, 'Relire avant de valider');
    // La personne a décoché elle-même l'interrupteur de son bandeau pendant que l'administrateur relisait.
    await page.evaluate(() => { window.__tables.BDD.Accepte_apparaitre[9] = false; });
    await press(page, 'Valider').click();
    await alert(page).waitFor();
    assert.match(await alertText(page), /Ces modifications sont déjà dans la fiche : il n'y a rien à enregistrer\./);
    assert.equal(await heading(page).textContent(), 'Relire avant de valider');
    assert.deepEqual(await bddCalls(page), [], 'rien n\'est écrit : la fiche est déjà telle que l\'administrateur la voulait');
  }));

test('une personne qui n\'apparaît pas dans l\'annuaire modifie quand même sa fiche depuis le bandeau', { skip }, () =>
  withWidget({ tables: withIdentity(), user: IRIS_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Ingénieure');
    await review(page);
    assert.equal(await column(page, 'before').locator('.name').textContent(), 'Iris Refus');
    assert.deepEqual(await notices(page).allTextContents(), [
      'Votre fiche est masquée de l’annuaire : vous n’avez pas accepté d’apparaître (interrupteur en haut de page).'
    ]);
    assert.equal(await notices(page).first().getAttribute('role'), 'status');
    await validateWith(page, 'Vos modifications sont enregistrées.');
    assert.deepEqual((await bddCalls(page)).map(call => [call.action, call.rowId, call.values]), [['UpdateRecord', 11, { Fonction: 'Ingénieure' }]]);
    assert.equal(await bddCell(page, 'Accepte_apparaitre', 10), false, 'modifier sa fiche ne change pas son choix de présence');
    await waitForCards(page, 4);
  }));

for (const [type, tables, written] of [
  ['numérique', withSchema(memberTables()), 536499013],
  ['de texte', textPhoneTables(), '05 36 49 90 13']
]) {
  test(`le téléphone s'écrit dans la forme de sa colonne (${type}) et s'affiche pareil`, { skip }, () =>
    withWidget({ tables, user: ANA_EMAIL }, async ({ page }) => {
      await openOwn(page);
      assert.equal(await field(page, 'numero_de_telephone').inputValue(), '05 36 49 90 12');
      await field(page, 'numero_de_telephone').fill('0536499013');
      await field(page, 'numero_de_telephone').blur();
      await review(page);
      assert.equal(await column(page, 'before').locator('.tel').textContent(), '☎ 05 36 49 90 12');
      assert.equal(await column(page, 'after').locator('.tel').textContent(), '☎ 05 36 49 90 13 modifié');
      await validateWith(page, 'Vos modifications sont enregistrées.');
      assert.deepEqual((await bddCalls(page)).map(call => call.values), [{ numero_de_telephone: written }]);
      await until(async () => (await gridCard(page, 'Ana Martin').locator('.tel').textContent()) === '☎ 05 36 49 90 13', 'le numéro n\'a pas été mis à jour');
    }));
}

test('vider le téléphone barre l\'ancien numéro dans la carte après, et écrit une cellule vide', { skip }, () =>
  withWidget({ tables: withSchema(memberTables()), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'numero_de_telephone').fill('');
    await review(page);
    const tel = column(page, 'after').locator('.tel');
    assert.equal(await tel.textContent(), '☎ 05 36 49 90 12 supprimé');
    assert.equal(await tel.locator('.mk-gone').textContent(), '☎ 05 36 49 90 12', 'l\'ancien numéro reste lisible, barré');
    assert.equal(await tel.locator('.mk-pill-del').textContent(), 'supprimé');
    assert.equal(await dialog(page).locator('.recap .diff-row .none').textContent(), 'supprimé');
    await validateWith(page, 'Vos modifications sont enregistrées.');
    assert.deepEqual((await bddCalls(page)).map(call => call.values), [{ numero_de_telephone: null }]);
    await until(async () => (await gridCard(page, 'Ana Martin').locator('.tel').textContent()) === '', 'le numéro n\'a pas disparu de la carte');
  }));

test('changer le rôle ou le nom se voit sur la carte après, et le retirer barre l\'ancien', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'prenom').fill('Anna');
    await chip(page, 'Rôle dans le PUI', 'Référent qualité').click();
    await review(page);
    const after = column(page, 'after').locator('.contact-card');
    assert.equal(await after.locator('.name').textContent(), 'Anna Martin modifié');
    assert.equal(await after.locator('.name .mk').textContent(), 'Anna Martin');
    assert.deepEqual(await after.locator('.tag.tag-del').allTextContents(), ['Référent qualité (retiré)']);
    assert.equal(await after.locator('.tag-group[aria-label="Rôle dans le PUI"] .tag-role.tag-del').count(), 1, 'le rôle retiré reste barré, dans la section du rôle de la carte');
    await validateWith(page, 'Vos modifications sont enregistrées.');
    assert.deepEqual((await bddCalls(page)).map(call => call.values), [{ prenom: 'Anna', Role_dans_le_PUI: ['L'] }]);
    await until(async () => (await page.locator('#cardsGrid .name').allTextContents()).includes('Anna Martin'), 'le prénom n\'a pas été mis à jour');
  }));

test('la relecture dit pourquoi une fiche acceptée reste hors de l\'annuaire : son établissement n\'est pas validé', { skip }, () =>
  withWidget({ tables: withIdentity(), user: 'dan@inserm.example' }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Chargé de projet');
    await review(page);
    assert.deepEqual(await notices(page).allTextContents(), [
      'Votre établissement n’a pas validé sa présence : votre fiche reste masquée dans l’annuaire.'
    ]);
    await press(page, 'Retour').click();
    await headingIs(page, 'Modifier mon profil');
    assert.equal(await notices(page).count(), 0, 'l\'avis ne vaut que pour la relecture');
  }));

test('une ligne ajoutée porte la pastille « ajouté », sur la carte après seulement', { skip }, () =>
  withWidget({ tables: withIdentity(), user: 'bob@u-bordeaux-montaigne.example' }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'numero_de_telephone').fill('0536499014');
    await field(page, 'prenom').fill('Robert');
    await review(page);
    const after = column(page, 'after').locator('.contact-card');
    assert.equal(await after.locator('.tel').textContent(), '☎ 05 36 49 90 14 ajouté');
    assert.equal(await after.locator('.name').textContent(), 'Robert Durand modifié');
    assert.equal(await column(page, 'before').locator('.mk-pill').count(), 0, 'la carte avant n\'a aucun repère');
    assert.equal(await notices(page).count(), 0, 'Bob est partenaire, validé : sa fiche figure dans l\'annuaire');
  }));

// ===== Les refus, les conflits, les lenteurs =====

for (const [rule, options] of [
  ['une règle d\'accès sur la table', { denyWrites: ['BDD'] }],
  ['une règle d\'accès sur la ligne', { denyRows: { BDD: [1] } }]
]) {
  test(`Grist refuse l'écriture (${rule}) : message clair, la relecture reste ouverte, rien ne change`, { skip }, () =>
    withWidget({ tables: memberTables(), user: ANA_EMAIL, ...options }, async ({ page, logs }) => {
      await openOwn(page);
      await field(page, 'Fonction').fill('Cheffe');
      await review(page);
      await press(page, 'Valider').click();
      await alert(page).waitFor();
      assert.match(await alertText(page), /^Grist a refusé la modification : vos droits ne permettent pas de changer cette fiche/);
      assert.equal(await heading(page).textContent(), 'Relire avant de valider');
      assert.equal(await press(page, 'Valider').isEnabled(), true, 'on peut réessayer');
      assert.equal(await dialog(page).locator('[data-close]').isEnabled(), true);
      assert.deepEqual((await bddCalls(page)).map(call => call.ok), [false]);
      assert.equal(await bddCell(page, 'Fonction'), 'Pharmacienne');
      assert.ok((await Promise.all(logs.errors)).some(line => line.includes('[PROFIL] écriture impossible')), 'la cause reste dans la console');

      // Le brouillon est intact.
      await press(page, 'Retour').click();
      assert.equal(await field(page, 'Fonction').inputValue(), 'Cheffe');
    }));
}

test('si la fiche change dans Grist pendant la relecture, rien n\'est écrit : on relit ce qui s\'y trouve, puis on valide', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe de service');
    await review(page);
    assert.equal(await column(page, 'before').locator('.fonction').textContent(), 'Pharmacienne');

    // Quelqu'un d'autre change la fonction pendant que la personne relit.
    await page.evaluate(() => { window.__tables.BDD.Fonction[0] = 'Directrice'; });
    await press(page, 'Valider').click();
    await page.waitForFunction(() => document.querySelector('#profileDialog .notice') !== null);
    assert.match(await notices(page).first().textContent(), /^La fiche a changé dans Grist pendant la relecture\. Relisez ce qui suit, puis validez à nouveau\./);
    assert.equal(await heading(page).textContent(), 'Relire avant de valider');
    assert.equal(await column(page, 'before').locator('.fonction').textContent(), 'Directrice', 'la carte avant est celle d\'aujourd\'hui');
    assert.deepEqual(await bddCalls(page), [], 'la première validation n\'a rien écrit');
    assert.equal(await bddCell(page, 'Fonction'), 'Directrice');

    await validateWith(page, 'Vos modifications sont enregistrées.');
    assert.deepEqual((await bddCalls(page)).map(call => call.values), [{ Fonction: 'Cheffe de service' }]);
  }));

test('ce qu\'un autre a changé dans une autre colonne pendant la relecture n\'est pas écrasé', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'numero_de_telephone').fill('0536499013');
    await review(page);
    await page.evaluate(() => { window.__tables.BDD.Fonction[0] = 'Directrice'; });
    await validateWith(page, 'Vos modifications sont enregistrées.');
    assert.equal(await bddCell(page, 'Fonction'), 'Directrice');
    assert.equal(await bddCell(page, 'numero_de_telephone'), 536499013);
  }));

test('si les champs modifiés ont changé dans Grist avant la relecture, la fenêtre le dit', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe de service');
    await page.evaluate(() => { window.__tables.BDD.Fonction[0] = 'Directrice'; });
    await review(page);
    assert.match(await notices(page).first().textContent(), /ont changé dans Grist depuis l'ouverture de la fenêtre : Fonction\./);
    assert.equal(await column(page, 'before').locator('.fonction').textContent(), 'Directrice');
    assert.deepEqual(await dialog(page).locator('.recap .diff-row del').allTextContents(), ['Directrice']);
  }));

test('si la fiche a été supprimée pendant la relecture, la fenêtre le dit et n\'écrit rien', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe');
    await review(page);
    await page.evaluate(() => {
      const table = window.__tables.BDD;
      const at = table.id.indexOf(1);
      Object.keys(table).forEach(column => table[column].splice(at, 1));
    });
    await press(page, 'Valider').click();
    await alert(page).waitFor();
    assert.equal(await alertText(page), 'Cette fiche n\'existe plus dans Grist : rien n\'a été modifié.');
    assert.deepEqual(await bddCalls(page), []);
  }));

test('si Grist ne répond pas pour la relecture, la fenêtre reste sur le formulaire avec son brouillon', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe');
    await page.evaluate(() => { window.__failTables = ['BDD']; });
    await press(page, 'Relire mes modifications').click();
    await alert(page).waitFor();
    assert.match(await alertText(page), /^La fiche n'a pas pu être relue dans Grist : rien n'a été modifié\./);
    assert.equal(await heading(page).textContent(), 'Modifier mon profil');
    assert.equal(await field(page, 'Fonction').inputValue(), 'Cheffe');
    assert.equal(await press(page, 'Relire mes modifications').isEnabled(), true);
    await page.evaluate(() => { window.__failTables = []; });
    await review(page);
    assert.deepEqual(await notices(page).count(), 0);
  }));

test('un double clic sur « Valider » n\'écrit qu\'une fois, et la fenêtre ne se ferme pas pendant l\'écriture', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL, delay: 300 }, async ({ page }) => {
    await openOwn(page);
    await field(page, 'Fonction').fill('Cheffe');
    await review(page);
    await press(page, 'Valider').dblclick();
    assert.equal(await press(page, 'Enregistrement…').isDisabled(), true);
    assert.equal(await dialog(page).locator('[data-close]').isDisabled(), true);
    assert.equal(await press(page, 'Retour').isDisabled(), true);
    // Ni Échap (même répété : le navigateur ne laisse pas annuler « cancel » indéfiniment), ni une
    // demande de fermeture venue d'ailleurs (le bouton « retour » d'Android) ne ferme la fenêtre.
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    const prevented = await page.evaluate(() => [1, 2, 3].map(() => !document.getElementById('profileDialog').dispatchEvent(new Event('cancel', { cancelable: true }))));
    assert.deepEqual(prevented, [true, true, true]);
    assert.equal(await isOpen(page), true, 'Échap ne ferme pas la fenêtre pendant l\'enregistrement');
    await savedWith(page, 'Vos modifications sont enregistrées.');
    assert.equal((await bddCalls(page)).length, 1);
  }));

// ===== Sécurité et accessibilité =====

test('un prénom piégé reste du texte dans la fenêtre : titre, cartes de relecture et confirmation', { skip }, () =>
  withWidget({ tables: withIdentity(), user: ANA_EMAIL }, async ({ page, logs }) => {
    await enableAdminMode(page);
    const hostileName = `${HOSTILE_FIRST_NAME} Hostile`;
    await gridCard(page, 'Hostile').locator('.card-edit').click();
    await dialog(page).waitFor();
    assert.equal(await heading(page).textContent(), `Modifier la fiche de ${hostileName}`);
    assert.equal(await dialog(page).locator('.ident-name').textContent(), hostileName);
    await field(page, 'Fonction').fill('Test');
    await press(page, 'Relire les modifications').click();
    await headingIs(page, 'Relire avant de valider');
    assert.equal(await dialog(page).locator('.dlg-sub').textContent(),
      `Voici la carte de ${hostileName} telle qu’elle est aujourd’hui et telle qu’elle apparaîtra. Les changements sont repérés sur la carte « Après ».`);
    assert.equal(await column(page, 'after').locator('.name').textContent(), hostileName);
    await validateWith(page, `La fiche de ${hostileName} est enregistrée.`);
    assert.equal(await page.locator('#toast img, #toastLive img, #profileDialog img').count(), 0);
    assert.equal(await page.evaluate(() => window.__xss), undefined, 'aucun script de la fiche ne s\'est exécuté');
    assert.deepEqual(await Promise.all(logs.errors), []);
  }));

test('la fenêtre est une vraie boîte de dialogue : nommée, modale, et le reste de la page est inerte', { skip }, () =>
  withWidget({ tables: memberTables(), user: ANA_EMAIL }, async ({ page }) => {
    await openOwn(page);
    assert.equal(await dialog(page).getAttribute('aria-labelledby'), 'profileTitle');
    assert.equal(await page.evaluate(() => document.getElementById('profileDialog').matches(':modal')), true);
    await assertTabStaysInDialog(page, 'profileDialog', 40);
    assert.deepEqual(await unnamedControls(dialog(page)), [], 'chaque contrôle a un nom : étiquette ou texte');
  }));

// Le cadre d'un widget Grist peut être très étroit : la fenêtre doit y tenir sans défilement
// horizontal, jusque dans la relecture la plus chargée (avis, pastilles, listes de tags).
for (const width of [280, 320, 360]) {
  test(`dans un cadre de ${width} px, la fenêtre tient dans l'écran et la relecture empile la carte avant sous la carte après`, { skip }, () =>
    withWidget({ tables: withIdentity(), user: 'dan@inserm.example' }, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 });
      await waitForCards(page, 4);
      await page.locator('#accountBar .account-edit').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0, 'le bandeau « Ma présence » tient dans le cadre');
      await openOwn(page);
      // La page ne défile pas de côté, la fenêtre tient dans l'écran, et aucun de ses éléments
      // (boutons du pied compris) n'en sort.
      assert.deepEqual(await dialogFit(page, '#profileDialog'), FITS);
      await field(page, 'Fonction').fill('Chargé de projet transversal des instances et des groupes de travail');
      await field(page, 'prenom').fill('Daniel');
      await chip(page, 'Instances', 'CME').click();
      await review(page);
      assert.equal(await notices(page).count(), 1, 'l\'avis « fiche masquée » est dans la relecture');
      assert.equal(await column(page, 'after').locator('.mk-pill').count(), 2, 'deux lignes de texte ont changé : le nom et la fonction');
      assert.deepEqual(await dialogFit(page, '#profileDialog'), FITS);
      const before = await column(page, 'before').boundingBox();
      const after = await column(page, 'after').boundingBox();
      assert.ok(after.y >= before.y + before.height - 1, 'les deux cartes sont l\'une sous l\'autre');
      assert.ok(Math.abs(after.x - before.x) < 2);
      // Rien ne déborde de la carte « Après » : ni la pastille, ni le texte, ni les tags.
      const cardBox = await column(page, 'after').locator('.contact-card').boundingBox();
      assert.deepEqual(await spillOf(column(page, 'after').locator('.contact-card')), [], `rien ne sort de la carte (largeur ${Math.round(cardBox.width)} px)`);
      // Les boutons du pied restent accessibles sans défiler la fenêtre entière.
      const validate = await press(page, 'Valider').boundingBox();
      assert.ok(validate.y + validate.height <= 640 + 0.5, 'le bouton « Valider » est visible');
    }));
}

// ===== Créer sa fiche =====

test('« Créer ma fiche » : une personne sans fiche remplit la fenêtre, relit une seule carte, et une ligne publiée est ajoutée à BDD', { skip }, () =>
  withWidget({ tables: withSchema(withShownEmail(withIdentity())), user: ADMIN_EMAIL }, async ({ page, logs }) => {
    await waitForCards(page, 4);
    const create = page.locator('#accountBar .account-create');
    await create.waitFor();
    assert.equal(await create.textContent(), 'Créer ma fiche');
    assert.equal(await page.locator('#accountBar .account-edit').isHidden(), true, 'pas de fiche à modifier');
    assert.equal(await page.locator('#accountBar .presence-switch').isHidden(), true);

    await create.click();
    await dialog(page).waitFor();
    assert.equal(await heading(page).textContent(), 'Créer ma fiche');
    assert.equal(await dialog(page).locator('.ident-mail').textContent(), ADMIN_EMAIL, 'l\'adresse du compte, qui ne se saisit pas');
    assert.equal(await dialog(page).locator('#profile-email').count(), 0);
    assert.equal(await summary(page), 'Aucun champ rempli', 'la case « Apparaître dans l’annuaire » n\'est pas un champ à remplir');
    assert.equal(await press(page, 'Relire ma fiche').isDisabled(), true);
    assert.equal(await chosenOf(page, 'Etablissement'), 'Choisir…');
    const publish = field(page, 'Accepte_apparaitre');
    assert.equal(await publish.isChecked(), true, 'cochée d\'avance : la fiche se publie');
    assert.equal(await dialog(page).getByRole('checkbox', { name: 'Apparaître dans l’annuaire' }).count(), 1, 'la case a son nom accessible');

    // Le formulaire réclame un nom puis un établissement, une fois commencé seulement.
    await field(page, 'Fonction').fill('Chargée de mission');
    assert.equal(await summary(page), 'Indiquez au moins un prénom ou un nom');
    await field(page, 'prenom').fill('Zoé');
    await field(page, 'nom').fill('Nouvelle');
    assert.equal(await summary(page), 'Choisissez votre établissement');
    assert.equal(await page.locator('#profile-Etablissement-error').textContent(), 'Choisissez votre établissement.');

    // La liste déroulante n'offre que les acronymes (le nom complet de l'établissement qui n'en a pas) des établissements
    // fondateurs ou partenaires, jamais une structure « autres » (la Clinique). Sa recherche, en haut du panneau, ne garde
    // en direct que ce qui répond.
    const etablissements = field(page, 'Etablissement');
    const search = dialog(page).locator('input.pick-search[aria-controls="profile-Etablissement-list"]');
    assert.equal(await search.isHidden(), true, 'la recherche est dans le panneau, fermé tant que la liste n\'est pas ouverte');
    await etablissements.click();
    assert.equal(await search.isVisible(), true, 'le panneau ouvert montre la recherche');
    assert.deepEqual(await shownOptions(page, 'Etablissement'), ['CHU', 'INSERM', 'Institut Bergonié', 'UBM']);
    await search.fill('ber');
    assert.deepEqual(await shownOptions(page, 'Etablissement'), ['Institut Bergonié']);
    await search.fill('cl');
    assert.deepEqual(await shownOptions(page, 'Etablissement'), [], 'la Clinique, une structure « autres », n\'est pas proposée, même cherchée');
    assert.equal(await noneOf(page, 'Etablissement').isVisible(), true);
    await search.fill('chu');
    await optionOf(page, 'Etablissement', 'CHU').click();
    assert.equal(await selectedLabel(page), 'CHU');
    assert.equal(await etablissements.getAttribute('aria-expanded'), 'false', 'choisir referme le panneau');
    await etablissements.click();
    assert.deepEqual(await shownOptions(page, 'Etablissement'), ['CHU', 'INSERM', 'Institut Bergonié', 'UBM'], 'rouverte, la liste est entière : la recherche est vidée');
    await page.keyboard.press('Escape');
    assert.equal(await summary(page), '4 champs remplis');
    await press(page, 'Relire ma fiche').click();

    await headingIs(page, 'Relire avant de publier');
    assert.equal(await dialog(page).locator('.rv-col-before').count(), 0, 'pas de carte « avant » pour une fiche qui n\'existe pas');
    assert.equal(await column(page, 'after').locator('.name').textContent(), 'Zoé Nouvelle');
    assert.equal(await column(page, 'after').locator('.email').textContent(), ADMIN_EMAIL);
    assert.equal(await dialog(page).locator('.notice').count(), 0, 'rien ne retient la fiche : aucun avis de fiche masquée, ni de périmètre');
    assert.deepEqual(await bddCalls(page), [], 'la relecture n\'écrit rien');
    await press(page, 'Publier ma fiche').click();
    await savedWith(page, 'Votre fiche est publiée : elle apparaît dans l’annuaire.');

    // Une seule ligne ajoutée à BDD, avec l'adresse du compte et le choix d'apparaître ; le widget n'écrit pas de
    // périmètre (il n'en a plus besoin), aucune autre table touchée.
    assert.deepEqual(await bddCalls(page), [{
      action: 'AddRecord', table: 'BDD', rowId: 13, ok: true,
      values: { email: ADMIN_EMAIL, Accepte_apparaitre: true, prenom: 'Zoé', nom: 'Nouvelle', Etablissement: 1, Fonction: 'Chargée de mission' }
    }]);
    assert.deepEqual(await page.evaluate(() => window.__fake.calls.filter(call => !['BDD', 'Annuaire_Sonde'].includes(call.table))), []);
    await waitForCards(page, 5); // la fiche, sans aucun périmètre, apparaît tout de suite, sans recharger la page

    // Le bandeau a changé : la fiche existe, l'interrupteur est déjà allumé, plus de bouton « Créer ».
    await page.locator('#accountBar .presence-switch').waitFor();
    assert.equal(await page.locator('#accountBar .presence-switch').getAttribute('aria-checked'), 'true');
    assert.equal(await create.isHidden(), true);
    assert.equal(await page.locator('#accountBar .account-edit').isVisible(), true);
    assert.equal(await page.locator('#accountBar .account-name').textContent(), 'Zoé Nouvelle');
    await focusReturnsTo(page, '#accountBar .account-edit');

    // Le bandeau dit que la fiche apparaît (et non qu'elle reste masquée faute de périmètre), et la carte est là, sans pastille vide.
    await until(async () => (await page.locator('#accountBar .account-detail').textContent()).includes('Vous apparaissez dans l\'annuaire'), 'le bandeau ne dit pas que la fiche apparaît');
    assert.equal(await gridCard(page, 'Zoé Nouvelle').locator('.fonction').textContent(), 'Chargée de mission');
    assert.equal(await gridCard(page, 'Zoé Nouvelle').locator('.etablissement-tag').textContent(), 'CHU');
    assert.equal(await gridCard(page, 'Zoé Nouvelle').locator('.card-tags .tag').count(), 0, 'sans périmètre ni liste, aucune étiquette');
    assert.equal(await page.locator('#statusBanner').isHidden(), true, 'aucun bandeau d\'erreur');
    assert.deepEqual(await Promise.all(logs.errors), []);
    assert.ok(!JSON.stringify(await Promise.all([...logs.warnings, ...logs.infos])).includes('@'), 'aucune adresse dans la console');
  }));

// La liste déroulante à recherche (dropdown(), dom.js), au clavier et à la souris : la recherche trie en direct, les flèches et
// Entrée choisissent, Échap ne referme que le panneau, un clic ailleurs aussi.
test('la liste déroulante des établissements : recherche en direct, flèches et Entrée, Échap ne ferme que le panneau, un clic ailleurs le referme', { skip }, () =>
  withWidget({ tables: withSchema(withShownEmail(withIdentity())), user: ADMIN_EMAIL }, async ({ page }) => {
    await waitForCards(page, 4);
    await page.locator('#accountBar .account-create').click();
    await dialog(page).waitFor();
    const trigger = field(page, 'Etablissement');
    const search = dialog(page).locator('input.pick-search[aria-controls="profile-Etablissement-list"]');
    const active = () => dialog(page).locator('.dd-option.active').textContent();
    assert.equal(await trigger.evaluate(node => node.tagName), 'BUTTON', 'une seule liste : plus de champ de recherche à côté ni de liste native');
    assert.equal(await dialog(page).locator('select').count(), 0);

    // Entrée ouvre le panneau et met le focus dans la recherche ; chaque frappe trie ; Entrée choisit le premier résultat.
    await trigger.focus();
    await page.keyboard.press('Enter');
    assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
    assert.equal(await search.evaluate(node => node === document.activeElement), true, 'le focus est dans la recherche');
    await page.keyboard.type('ber');
    assert.deepEqual(await shownOptions(page, 'Etablissement'), ['Institut Bergonié']);
    assert.equal(await search.getAttribute('aria-activedescendant'), await optionOf(page, 'Etablissement', 'Institut Bergonié').getAttribute('id'));
    await page.keyboard.press('Enter');
    assert.equal(await chosenOf(page, 'Etablissement'), 'Institut Bergonié');
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(await focusedId(page), 'profile-Etablissement', 'le focus revient au bouton');

    // Rouvert, le panneau désigne le choix actuel ; les flèches parcourent ; Échap referme le panneau sans fermer la fenêtre
    // ni changer le choix.
    await page.keyboard.press('ArrowDown');
    assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
    assert.equal(await active(), 'Institut Bergonié');
    await page.keyboard.press('ArrowDown');
    assert.equal(await active(), 'UBM');
    await page.keyboard.press('ArrowDown');
    assert.equal(await active(), 'UBM', 'la dernière valeur est le bout de la liste');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    assert.equal(await active(), 'INSERM');
    await page.keyboard.press('Escape');
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(await isOpen(page), true, 'Échap ne referme que le panneau : la fenêtre reste ouverte');
    assert.equal(await dialog(page).locator('.dlg-hint').isHidden(), true, 'la touche n\'a pas atteint la fenêtre : pas d\'avertissement « Des modifications ne sont pas enregistrées »');
    assert.equal(await chosenOf(page, 'Etablissement'), 'Institut Bergonié', 'Échap ne change pas le choix');
    assert.equal(await focusedId(page), 'profile-Etablissement');

    // Un clic ailleurs referme le panneau ; à la réouverture la recherche est vide.
    await trigger.click();
    await search.fill('zzz');
    assert.equal(await noneOf(page, 'Etablissement').isVisible(), true);
    await dialog(page).locator('.dlg-sub').click();
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
    await trigger.click();
    assert.equal(await search.inputValue(), '');
    assert.equal((await shownOptions(page, 'Etablissement')).length, 4);

    // Tabulation vers le champ suivant : le panneau se referme.
    await page.keyboard.press('Tab');
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(await isOpen(page), true);
  }));

test('la liste déroulante sur un écran tactile : le panneau s\'ouvre sans prendre le focus, et un appui sur une valeur la choisit', { skip }, () =>
  withWidget({
    tables: withSchema(withShownEmail(withIdentity())), user: ADMIN_EMAIL, contextOptions: { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }
  }, async ({ page }) => {
    await waitForCards(page, 4);
    await page.locator('#accountBar .account-create').tap();
    await dialog(page).waitFor();
    const trigger = field(page, 'Etablissement');
    await trigger.tap();
    assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
    assert.equal(await dialog(page).locator('input.pick-search[aria-controls="profile-Etablissement-list"]').evaluate(node => node === document.activeElement), false,
      'le clavier du téléphone ne s\'ouvre pas tout seul : il cacherait les valeurs');
    assert.deepEqual(await shownOptions(page, 'Etablissement'), ['CHU', 'INSERM', 'Institut Bergonié', 'UBM']);
    const box = await optionOf(page, 'Etablissement', 'INSERM').boundingBox();
    assert.ok(box.height >= 40, `une cible pour un doigt (${box.height} px)`);
    await optionOf(page, 'Etablissement', 'INSERM').tap();
    assert.equal(await chosenOf(page, 'Etablissement'), 'INSERM');
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  }));

test('« Créer ma fiche » avec la case « Apparaître dans l’annuaire » décochée : la fiche est créée sans accord, le bouton reste « Créer ma fiche »', { skip }, () =>
  withWidget({ tables: withSchema(withShownEmail(withIdentity())), user: ADMIN_EMAIL }, async ({ page }) => {
    await waitForCards(page, 4);
    await page.locator('#accountBar .account-create').click();
    await dialog(page).waitFor();
    await field(page, 'prenom').fill('Zoé');
    await field(page, 'nom').fill('Nouvelle');
    await pickOption(page, 'Etablissement', 'CHU');
    await field(page, 'Accepte_apparaitre').uncheck();
    assert.equal(await summary(page), '3 champs remplis', 'la case ne change pas ce qui est rempli');
    await press(page, 'Relire ma fiche').click();

    await headingIs(page, 'Relire avant de créer');
    assert.match(await dialog(page).locator('.notice').first().textContent(), /Votre fiche est masquée de l’annuaire : vous n’avez pas accepté d’apparaître/);
    await press(page, 'Retour').click();
    assert.equal(await field(page, 'Accepte_apparaitre').isChecked(), false, 'le retour garde le choix');
    await press(page, 'Relire ma fiche').click();
    await press(page, 'Créer ma fiche').click();
    await savedWith(page, 'Votre fiche est créée. Pour apparaître dans l’annuaire, activez l’interrupteur « Apparaître dans l\'annuaire ».');

    assert.deepEqual(await bddCalls(page), [{
      action: 'AddRecord', table: 'BDD', rowId: 13, ok: true,
      values: { email: ADMIN_EMAIL, Accepte_apparaitre: false, prenom: 'Zoé', nom: 'Nouvelle', Etablissement: 1 }
    }]);
    await page.locator('#accountBar .presence-switch').waitFor();
    assert.equal(await page.locator('#accountBar .presence-switch').getAttribute('aria-checked'), 'false', 'l\'interrupteur reste éteint');
  }));

// ===== E-mail affiché =====

test('l\'e-mail affiché remplace l\'adresse du compte sur la carte et dans son lien, se modifie dans la fenêtre et se vide pour revenir à l\'adresse du compte', { skip }, () => {
  const tables = withSchema(withShownEmail(memberTables()));
  tables.BDD.email_affiche[9] = 'hugo@exemple.example'; // Hugo : une adresse affichée, et aucune adresse de compte
  return withWidget({ tables, user: ANA_EMAIL }, async ({ page, logs }) => {
    await waitForCards(page, 4);
    const shown = name => gridCard(page, name).locator('.email');
    assert.equal(await shown('Hugo Bernard').textContent(), 'hugo@exemple.example');
    assert.equal(await shown('Hugo Bernard').getAttribute('href'), 'mailto:hugo@exemple.example');
    assert.equal(await shown('Ana Martin').textContent(), ANA_EMAIL, 'sans adresse affichée, celle du compte');

    await openOwn(page);
    assert.equal(await field(page, 'email_affiche').inputValue(), '');
    assert.match(await page.locator('#profile-email_affiche-hint').textContent(), /^Facultatif : l’adresse montrée sur la carte/);
    await field(page, 'email_affiche').fill('pas une adresse');
    assert.equal(await summary(page), 'Corrigez l’adresse e-mail');
    assert.equal(await press(page, 'Relire mes modifications').isDisabled(), true);
    await field(page, 'email_affiche').fill(' Contact@CHU-Bordeaux.example ');
    await review(page);
    assert.equal(await column(page, 'before').locator('.email').textContent(), ANA_EMAIL);
    assert.match(await column(page, 'after').locator('.email').textContent(), /^contact@chu-bordeaux\.example/);
    await validateWith(page, 'Vos modifications sont enregistrées.');

    // Une seule colonne écrite : l'adresse du compte, qui désigne la personne, n'a pas bougé.
    assert.deepEqual(await bddCalls(page), [{ action: 'UpdateRecord', table: 'BDD', rowId: 1, ok: true, values: { email_affiche: 'contact@chu-bordeaux.example' } }]);
    assert.equal(await bddCell(page, 'email'), ANA_EMAIL);
    await until(async () => (await shown('Ana Martin').textContent()) === 'contact@chu-bordeaux.example', 'la carte n\'a pas pris l\'adresse affichée');
    assert.equal(await shown('Ana Martin').getAttribute('href'), 'mailto:contact@chu-bordeaux.example');
    assert.equal(await gridCard(page, 'Ana Martin').locator('.card-edit').isVisible(), true, 'elle reste reconnue par l\'adresse de son compte');

    // Vidée, la carte revient à l'adresse du compte.
    await focusReturnsTo(page, '#accountBar .account-edit');
    await openOwn(page);
    assert.equal(await field(page, 'email_affiche').inputValue(), 'contact@chu-bordeaux.example');
    await field(page, 'email_affiche').fill('');
    await review(page);
    await validateWith(page, 'Vos modifications sont enregistrées.');
    await until(async () => (await shown('Ana Martin').textContent()) === ANA_EMAIL, 'la carte n\'est pas revenue à l\'adresse du compte');
    assert.equal(await bddCell(page, 'email_affiche'), '');
    assert.deepEqual(await Promise.all(logs.errors), []);
  });
});
