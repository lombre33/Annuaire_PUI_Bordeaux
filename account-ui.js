// Bandeau « Ma présence » : la personne connectée voit sa situation dans
// l'annuaire et la change d'un clic ; elle ouvre de là la modification de sa fiche.
// Un responsable d'établissement y trouve le raccourci « Mon établissement », un administrateur
// le « mode admin ». Tant que la personne n'est pas identifiée, le bandeau garde sa place avec une copie
// grisée (`pending`). DOM seulement ; presence.js décrit la situation et décide du message.

import { PRESENCE_ANNOUNCE_MS } from './constants.js';
import { fillAvatar } from './avatar-ui.js';

const noop = () => {};

// Les éléments du bandeau dans index.html (#accountBar).
function accountParts(root) {
  const part = selector => root.querySelector(selector);
  return {
    avatar: part('.account-avatar'),
    name: part('.account-name'),
    detail: part('.account-detail'),
    switchButton: part('.presence-switch'),
    createButton: part('.account-create'),
    editButton: part('.account-edit'),
    etabButton: part('.account-etab'),
    adminButton: part('.account-admin'),
    requestsButton: part('.account-requests'),
    actions: part('.account-actions'),
    status: part('.account-status'),
    failure: part('.account-error')
  };
}

// L'avatar n'est refait que si les initiales ou la photo changent : la rafraîchir à chaque lecture
// de Grist la ferait clignoter, et une photo qui ne se charge pas serait redemandée à chaque fois.
function avatarPainter(avatar, attachments) {
  let shown = '';
  return ({ initials, photo = 0 }) => {
    const key = `${initials}|${photo}`;
    if (key === shown) return;
    shown = key;
    fillAvatar(avatar, { initials, photo, attachments });
  };
}

// Dans l'en-tête compact, l'interrupteur et « Modifier mon profil » occupent la deuxième
// rangée ; « Mode admin », sinon « Mon établissement », prend le coin de la première, à droite du
// nom. Le second de ces deux boutons, s'ils sont là tous deux, passe sur une troisième rangée.
// Sans interrupteur (un compte qui n'a pas de fiche), les boutons se rangent sur la deuxième
// rangée. La feuille de style lit `data-corner` et `no-switch` pour placer le nom et les boutons.
function buttonPlacer(root, { switchButton, adminButton, etabButton, createButton, editButton, requestsButton, actions }) {
  return () => {
    const withSwitch = !switchButton.hidden;
    const corner = !withSwitch ? '' : !adminButton.hidden ? 'admin' : !etabButton.hidden ? 'etab' : '';
    if (corner) root.dataset.corner = corner;
    else delete root.dataset.corner;
    root.classList.toggle('no-switch', !withSwitch);
    // Le bloc des boutons, vide, ne prend aucune place : même sans rien dedans, un élément de la
    // ligne ou de la grille coûte un écart (audit UI/UX, U46).
    actions.hidden = createButton.hidden && editButton.hidden && etabButton.hidden && adminButton.hidden && requestsButton.hidden;
  };
}

// Message passager sous le bandeau. `setStatus(message, tone)` : '' l'efface ; `tone` : 'info', 'error' pour un échec,
// 'stale' (comme 'info', mais pour un écran qui n'est plus à jour : la lecture suivante qui réussit l'efface, voir
// clearStale) ou 'done' (invisible, voir announce). Un nouveau message remplace le précédent et son délai. Un échec a sa
// propre région, `role="alert"` : les lecteurs d'écran l'annoncent tout de suite, au lieu d'attendre la fin de leur phrase
// comme pour la région d'état (audit UI/UX, U52).
function statusLine(status, failure) {
  let announceTimer = 0;
  const setStatus = (message, tone = 'info') => {
    clearTimeout(announceTimer);
    const failed = tone === 'error';
    status.textContent = failed ? '' : message;
    status.dataset.tone = failed ? 'info' : tone;
    status.classList.toggle('sr-only', tone === 'done');
    failure.textContent = failed ? message : '';
  };
  // Le résultat d'une écriture réussie, pour les lecteurs d'écran : la région d'état le
  // lit, mais il reste invisible, car l'écran dit déjà la même chose (le texte du bandeau
  // change et l'interrupteur bascule). Il s'efface seul, ou dès le message suivant.
  const announce = message => {
    setStatus(message, 'done');
    announceTimer = setTimeout(() => setStatus(''), PRESENCE_ANNOUNCE_MS);
  };
  const clearStale = () => {
    if (status.dataset.tone === 'stale') setStatus('');
  };
  return { setStatus, announce, clearStale };
}

// Le bandeau n'est montré qu'une fois la personne identifiée et l'annuaire lu, parfois après les cartes : il les repoussait alors
// (audit UI/UX, U50). `pending()` lui réserve sa place dès le départ avec une copie du bandeau, grisée et sans texte lisible : la
// même mise en page, donc la même hauteur, avec le message et les boutons les plus courants (une personne qui apparaît et qui peut
// modifier sa fiche). La copie n'est ni lue (`aria-hidden`) ni atteignable au clavier (`inert`) ; elle n'a pas d'identifiant, si bien que
// rien ne la prend pour le bandeau. Elle disparaît quand le vrai bandeau paraît, ou quand il est sûr qu'il ne paraîtra pas.
const ROOM_VIEW = { name: 'Prénom Nom', initials: '', photo: 0, accepted: true, tone: 'info', message: 'Vous apparaissez dans l\'annuaire.' };

function buildRoom(root) {
  const copy = root.cloneNode(true);
  copy.removeAttribute('id');
  copy.removeAttribute('aria-label');
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  copy.dataset.pending = 'true';
  root.after(copy);
  const bar = createAccountBar(copy, { onToggle: noop });
  bar.show(ROOM_VIEW);
  bar.setActions({ edit: true });
  return copy;
}

function roomKeeper(root) {
  let copy = null;
  return {
    keep() {
      if (!copy) copy = buildRoom(root);
      copy.hidden = false;
    },
    release() {
      if (copy) copy.hidden = true;
    }
  };
}

// Rend le focus au bouton quand la fenêtre qu'il a ouverte se ferme ; faux quand le bouton n'est pas là.
const focusIfShown = target => () => {
  if (target.hidden) return false;
  target.focus();
  return true;
};

// Les clics des boutons du bandeau. Pendant une écriture l'interrupteur est « hors service » (`aria-disabled`) sans être désactivé :
// un bouton désactivé perd le focus, et le clavier repartirait du haut de la page.
function bindClicks({ switchButton, createButton, editButton, etabButton, adminButton, requestsButton }, { onToggle, onEdit, onCreate, onEtab, onAdminMode, onRequests }) {
  switchButton.addEventListener('click', () => {
    if (switchButton.getAttribute('aria-disabled') !== 'true') onToggle();
  });
  createButton.addEventListener('click', () => onCreate());
  editButton.addEventListener('click', () => onEdit());
  etabButton.addEventListener('click', () => onEtab());
  adminButton.addEventListener('click', () => onAdminMode());
  requestsButton.addEventListener('click', () => onRequests());
}

// La pastille du nombre de demandes de fiche en attente, sur le bouton « Mode admin » (1.45.0) : un administrateur la voit même quand le mode
// admin est éteint. Un seul élément, réutilisé : la copie grisée du bandeau (buildRoom) part d'un bandeau qui l'a déjà.
function badgeOf(adminButton) {
  const existing = adminButton.querySelector('.account-badge');
  if (existing) return existing;
  const badge = document.createElement('span');
  badge.className = 'account-badge';
  badge.hidden = true;
  badge.setAttribute('aria-hidden', 'true');
  adminButton.append(badge);
  return badge;
}

const PENDING_SENTENCE = count => `${count} élément${count > 1 ? 's' : ''} à traiter`;

// `root` : l'élément #accountBar de index.html. `onToggle` : appelé quand la
// personne clique sur l'interrupteur (jamais pendant une écriture). `onEdit` : appelé
// par le bouton « Modifier mon profil », `onCreate` par « Créer ma fiche » (un compte qui n'a pas
// de fiche). `onEtab` : appelé par le bouton « Mon établissement ».
// `onAdminMode` : appelé par le bouton « Mode admin », `onRequests` par « À traiter ». `attachments` (attachments.js) : de quoi
// montrer la photo de profil de la personne à la place de ses initiales.
export function createAccountBar(root, { onToggle, onEdit = noop, onCreate = noop, onEtab = noop, onAdminMode = noop, onRequests = noop, attachments = null }) {
  const parts = accountParts(root);
  const { name, detail, switchButton, createButton, editButton, etabButton, adminButton, requestsButton } = parts;
  const badge = badgeOf(adminButton);
  const paintAvatar = avatarPainter(parts.avatar, attachments);
  const placeButtons = buttonPlacer(root, parts);
  const { setStatus, announce, clearStale } = statusLine(parts.status, parts.failure);
  const room = roomKeeper(root);
  const focusEdit = focusIfShown(editButton);
  const focusCreate = focusIfShown(createButton);
  const focusEtab = focusIfShown(etabButton);
  const focusRequests = focusIfShown(requestsButton);

  bindClicks(parts, { onToggle, onEdit, onCreate, onEtab, onAdminMode, onRequests });

  return {
    // `view` : { name, initials, photo, accepted, tone, message } (voir describePresence ; `photo` :
    // l'identifiant de la photo de profil dans Grist, 0 sans photo) et, pour un compte qui n'a pas de
    // fiche, `switchable: false` (pas d'interrupteur à montrer).
    show(view) {
      paintAvatar(view);
      name.textContent = view.name;
      detail.textContent = view.message;
      detail.dataset.tone = view.tone;
      switchButton.setAttribute('aria-checked', String(view.accepted));
      switchButton.hidden = view.switchable === false;
      placeButtons();
      root.hidden = false;
      room.release();
    },

    hide() {
      root.hidden = true;
      room.release();
    },

    // Garde la place du bandeau en attendant de savoir ce qu'il dira (voir roomKeeper).
    pending: room.keep,

    // Les boutons du bandeau. « Modifier mon profil » : montré seulement quand la fiche de
    // la personne est identifiée sans ambiguïté. « Créer ma fiche » : montré seulement quand elle
    // n'en a pas. « Mon établissement » : montré aux responsables
    // d'au moins un établissement, que sa carte soit affichée ou non. « Mode admin » : montré aux
    // seuls administrateurs ; `adminMode` dit s'il est allumé. `pending` : le nombre de demandes de fiche à valider (1.45.0), en pastille sur
    // « Mode admin » même éteint ; `requests` : montrer « À traiter » (en mode admin ; depuis la 1.47.0 la pastille compte aussi les fiches sans établissement).
    setActions({ create = false, edit = false, etab = false, admin = false, adminMode = false, pending = 0, requests = false } = {}) {
      createButton.hidden = !create;
      editButton.hidden = !edit;
      etabButton.hidden = !etab;
      adminButton.hidden = !admin;
      requestsButton.hidden = !(admin && requests);
      const waiting = admin ? pending : 0;
      badge.hidden = waiting === 0;
      badge.textContent = waiting === 0 ? '' : waiting > 99 ? '99+' : String(waiting);
      requestsButton.textContent = waiting > 0 ? `À traiter (${waiting})` : 'À traiter';
      if (waiting > 0) adminButton.setAttribute('aria-label', `Mode admin, ${PENDING_SENTENCE(waiting)}`);
      else adminButton.removeAttribute('aria-label');
      placeButtons();
      adminButton.setAttribute('aria-pressed', String(admin && adminMode));
      adminButton.title = (adminMode
        ? 'Quitter le mode admin'
        : 'Mode admin : modifier la fiche de n\'importe quelle personne') + (waiting > 0 ? `. ${PENDING_SENTENCE(waiting)}.` : '');
    },

    // Le focus revient au bouton « Modifier mon profil », « Créer ma fiche » (quand la fenêtre se ferme sans que la
    // fiche soit créée) ou « Mon établissement » quand la fenêtre qu'il a ouverte se ferme.
    focusEdit,
    focusCreate,
    focusEtab,
    focusRequests,

    // Pendant une écriture l'interrupteur est gelé : un deuxième clic ne doit pas
    // partir avant que le premier ait abouti. Il garde le focus (voir plus haut).
    setBusy(busy) {
      if (busy) switchButton.setAttribute('aria-disabled', 'true');
      else switchButton.removeAttribute('aria-disabled');
      switchButton.setAttribute('aria-busy', String(busy));
    },

    setStatus,
    announce,
    clearStale
  };
}
