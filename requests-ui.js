// La fenêtre « À traiter » (index.html : #requestsDialog, 1.45.0 puis 1.47.0) : un administrateur y relit
//   - les fiches que des personnes ont créées elles-mêmes (les demandes) : il les valide, en corrigeant au besoin l'établissement, ou les refuse ;
//   - les fiches déjà validées dont la personne veut apparaître mais qui n'ont aucun établissement : il les rattache (1.47.0) ou, si elles n'ont pas à
//     figurer dans l'annuaire, les masque (1.47.2 : la case « Accepte d'apparaître » est décochée, la fiche passe dans les fiches masquées) ;
//   - un champ de recherche (1.47.2) filtre les trois listes sur le nom, l'adresse, la fonction et l'établissement.
// Une demande refusée est SUPPRIMÉE de BDD (la personne peut redemander) ; le bouton « Refuser » demande une confirmation, car rien ne la ramène.
// Les doublons possibles (une autre fiche au même nom) sont signalés sous chaque entrée : rien ne les fusionne, l'administrateur décide.
// DOM seulement : requests.js lit et écrit, main.js relit l'annuaire après chaque décision.

import { button, dropdown, el, foundText, matchesTerm, notice, searchField } from './dom.js';
import { createDialogShell } from './dialog-shell.js';

// Au plus ce nombre de fiches à rattacher sont dessinées d'un coup : le reste se rattache au fil des relectures (un annuaire importé peut en avoir des centaines).
export const UNLINKED_LIMIT = 50;

const plural = (count, one, many) => `${count} ${count > 1 ? many : one}`;

const COUNT_TEXT = (requests, unlinked, silent) => {
  if (requests + unlinked + silent === 0) return 'Rien à traiter';
  return [
    requests > 0 && plural(requests, 'demande à valider', 'demandes à valider'),
    unlinked > 0 && plural(unlinked, 'fiche à rattacher', 'fiches à rattacher'),
    silent > 0 && plural(silent, 'fiche masquée sans établissement', 'fiches masquées sans établissement')
  ].filter(Boolean).join(' · ');
};

// Ce que le domaine de l'adresse dit de la demande (requests.js, describeRequests) : une alerte à lire avant de valider, ou rien.
const DOMAIN_NOTES = {
  ok: { tone: 'ok', text: 'Le domaine de l’adresse est celui de l’établissement choisi.' },
  other: { tone: 'warn', text: 'Attention : le domaine de l’adresse n’est pas celui de l’établissement choisi. Vérifiez avant de valider.' }
};

const PROBLEM_TEXT = {
  missing: 'Aucun établissement n’est rattaché à cette fiche : elle ne peut pas apparaître dans l’annuaire.',
  unknown: 'L’établissement de cette fiche n’existe plus dans Etablissements : elle ne peut pas apparaître dans l’annuaire.'
};

// Où en est une autre fiche du même nom, en quelques mots.
function twinState(twin) {
  if (twin.pending) return 'demande en attente';
  return twin.visible ? 'affichée dans l’annuaire' : 'non affichée';
}

// Les autres fiches du même nom : un signalement, jamais une décision.
function twinsNote(twins) {
  const box = el('div', 'rq-twins');
  box.dataset.tone = 'warn';
  box.append(el('p', 'rq-twins-lead', twins.length > 1 ? 'Possible doublon : d’autres fiches portent ce nom.' : 'Possible doublon : une autre fiche porte ce nom.'));
  const list = el('ul', 'rq-twin-list');
  twins.forEach(twin => list.append(el('li', '', `${twin.email || 'sans adresse'} · ${twin.etablissement} · ${twinState(twin)}`)));
  box.append(list);
  return box;
}

function identityOf(item, lines = []) {
  const box = el('div', 'rq-main');
  box.append(el('p', 'rq-name', item.name), el('p', 'rq-mail', item.email || 'Sans adresse'));
  const meta = [...lines, item.fonction].filter(Boolean).join(' · ');
  if (meta) box.append(el('p', 'rq-meta', meta));
  return box;
}

// `dialog` : le <dialog> de index.html. Renvoie { open, refresh }.
//   list()            les demandes en attente (describeRequests)
//   listUnlinked()    les fiches validées sans établissement dont la personne veut apparaître (describeUnlinked)
//   listSilent()      les fiches validées sans établissement dont la case « Accepte d'apparaître » est décochée (1.47.1 ; masquées ou jamais acceptées) : rangées à part, repliées
//   choices(item)     les établissements que l'administrateur peut choisir : [{ id, label }] (profile.js, etablissementChoices)
//   decide(kind, item, { etablissement })
//                     'approve', 'refuse', 'attach' ou 'hide' (masquer, 1.47.2) ; `etablissement` : l'identifiant choisi, ou null quand il n'a rien changé. Rend { message }
//                     et lève une erreur dont le message est lisible ; main.js relit l'annuaire ensuite.
export function createRequestsDialog(dialog, { list, listUnlinked = () => [], listSilent = () => [], choices = () => [], decide }) {
  let busy = false;
  let returnFocus = null;
  let announcement = '';
  // Ce qui est affiché en ce moment (une confirmation de refus, une erreur) : la recherche redessine les listes sans le perdre.
  let view = { confirming: null, error: null };
  // La recherche (1.47.2) : le texte tapé, déjà normalisé par searchField. Le champ ne se redessine jamais (il garde le focus pendant la frappe) ; seules les listes le sont.
  let term = '';
  const searchInput = searchField({ label: 'Rechercher dans les fiches à traiter', placeholder: 'Rechercher une personne, une adresse, un établissement…', onTerm: value => { term = value; draw(); } });
  const searchStatus = el('p', 'rq-found');
  searchStatus.setAttribute('role', 'status');
  const searchBox = el('div', 'rq-search');
  searchBox.append(searchInput, searchStatus);
  const results = el('div', 'rq-results');
  // La section des fiches masquées est repliée ; ce que l'administrateur en a fait survit au redessin qui suit une décision.
  let silentOpen = false;
  // L'établissement choisi pour chaque entrée (clé : « request-12 » ou « fiche-12 »), tant que la fenêtre reste ouverte et que l'entrée existe.
  const picked = new Map();
  let pickers = [];
  const shell = createDialogShell(dialog, { isSaving: () => busy, hasUnsaved: () => false });
  dialog.addEventListener('close', () => {
    shell.reset();
    announcement = '';
    silentOpen = false;
    term = '';
    searchInput.value = '';
    view = { confirming: null, error: null };
    picked.clear();
    const target = returnFocus;
    returnFocus = null;
    target?.();
  });

  // Le choix d'établissement d'une entrée : une liste déroulante à recherche (dom.js), qui part de l'établissement de la demande quand il existe.
  function etablissementPicker(item, key, initial) {
    const field = el('div', 'rq-etab');
    const label = el('span', 'fld-label');
    label.id = `rq-etab-label-${key}`;
    label.append('Établissement', el('span', 'sr-only', ` de ${item.name}`));
    const value = picked.has(key) ? picked.get(key) : initial;
    const pick = dropdown({
      id: `rq-etab-${key}`,
      labelId: label.id,
      options: choices(item),
      value,
      placeholder: 'Choisir…',
      searchLabel: 'Rechercher un établissement',
      onChange: id => picked.set(key, id)
    });
    pickers.push(pick);
    field.append(label, pick.element);
    return { field, current: () => (picked.has(key) ? picked.get(key) : initial) };
  }

  // La rangée du choix d'établissement et des boutons.
  function controlsOf(chooser, actions) {
    const row = el('div', 'rq-controls');
    row.append(chooser.field, actions);
    return row;
  }

  // La demande `request`, avec son choix d'établissement et ses boutons. « Refuser » passe par une confirmation sur place.
  function requestItem(request, { confirming, error }) {
    const li = el('li', 'rq-item');
    const actions = el('div', 'rq-actions');
    const initial = request.attached ? request.etablissementId : 0;
    const chooser = etablissementPicker(request, `request-${request.id}`, initial);
    const approve = () => {
      const chosen = chooser.current();
      run('approve', request, { etablissement: chosen > 0 && !(chosen === request.etablissementId && request.attached) ? chosen : null });
    };
    if (confirming === request.id) {
      actions.append(
        button('Confirmer le refus', 'btn btn-danger', () => run('refuse', request)),
        button('Annuler', 'btn', () => render({ confirming: null }))
      );
    } else {
      actions.append(
        button('Valider', 'btn btn-ok', approve),
        button('Refuser', 'btn btn-danger', () => render({ confirming: request.id }))
      );
    }
    const identity = identityOf(request, [request.attached ? '' : 'Sans établissement']);
    const note = DOMAIN_NOTES[request.domain];
    if (note) {
      const line = el('p', 'rq-domain', note.text);
      line.dataset.tone = note.tone;
      identity.append(line);
    }
    if (request.twins.length > 0) identity.append(twinsNote(request.twins));
    li.append(identity, controlsOf(chooser, actions));
    if (confirming === request.id) {
      li.append(el('p', 'rq-confirm', 'Refuser supprime la demande de BDD. La personne pourra en refaire une.'));
    }
    if (error?.id === `request-${request.id}`) li.append(notice('ko', error.message, 'alert'));
    return li;
  }

  // Une fiche validée sans établissement, avec son choix, « Rattacher » et, tant que la personne veut apparaître, « Masquer » (1.47.2).
  function ficheItem(fiche, { error }) {
    const li = el('li', 'rq-item');
    const key = `fiche-${fiche.id}`;
    const chooser = etablissementPicker(fiche, key, 0);
    const identity = identityOf(fiche);
    identity.append(el('p', 'rq-problem', PROBLEM_TEXT[fiche.problem] ?? PROBLEM_TEXT.missing));
    if (!fiche.accepted) identity.append(el('p', 'rq-silent-note', 'Cette personne n’a pas (encore) accepté d’apparaître dans l’annuaire, ou sa fiche a été masquée : rattachée, sa fiche restera masquée tant que la case « Accepte d’apparaître » n’est pas cochée.'));
    if (fiche.twins.length > 0) identity.append(twinsNote(fiche.twins));
    const attach = button('Rattacher', 'btn btn-ok', () => {
      const chosen = chooser.current();
      if (!(chosen > 0)) {
        render({ error: { id: key, message: 'Choisissez d’abord un établissement.' } });
        return;
      }
      run('attach', fiche, { etablissement: chosen });
    });
    const actions = el('div', 'rq-actions');
    actions.append(attach);
    // Masquer décoche la case de BDD : une fiche déjà masquée n'a rien à masquer de plus.
    if (fiche.accepted) actions.append(button('Masquer', 'btn', () => run('hide', fiche)));
    li.append(identity, controlsOf(chooser, actions));
    if (error?.id === key) li.append(notice('ko', error.message, 'alert'));
    return li;
  }

  // Les fiches sans établissement dont la case « Accepte d'apparaître » est décochée (jamais acceptée, ou masquée ici) : repliées, non comptées dans la pastille.
  // `count` : combien il y en a en tout (la recherche peut n'en laisser que quelques-unes). Une recherche en cours ouvre la section, sans changer ce que l'administrateur en avait fait.
  function silentSection(silent, count, { error }) {
    const box = el('details', 'rq-section rq-more');
    box.open = silentOpen || term !== '';
    box.addEventListener('toggle', () => { if (term === '') silentOpen = box.open; });
    box.append(el('summary', 'rq-heading', `Fiches masquées sans établissement (${counted(silent.length, count)})`));
    box.append(el('p', 'rq-lead', 'Ces fiches n’apparaissent pas dans l’annuaire : la case « Accepte d’apparaître » est décochée (une ligne ajoutée à la main ou importée l’a souvent vide, ou vous venez de les masquer). Rattacher une fiche la met en ordre, mais elle reste masquée tant que la case n’est pas cochée.'));
    const ul = el('ul', 'rq-list');
    ul.append(...silent.slice(0, UNLINKED_LIMIT).map(fiche => ficheItem(fiche, { error })));
    box.append(ul);
    const rest = silent.length - UNLINKED_LIMIT;
    if (rest > 0) box.append(el('p', 'rq-lead', `Et ${plural(rest, 'autre fiche', 'autres fiches')} : ${term === '' ? 'elles viendront après celles-ci' : 'précisez la recherche pour les voir'}.`));
    return box;
  }

  // « 3 » sans recherche, « 2 sur 3 » avec : combien de lignes la recherche laisse, sur combien il y en a.
  function counted(shown, total) {
    return term === '' ? `${total}` : `${shown} sur ${total}`;
  }

  // Vrai quand chaque mot de la recherche se trouve dans le nom, l'adresse, la fonction ou l'établissement de l'entrée (casse et accents ignorés).
  function matches(item) {
    if (term === '') return true;
    const haystack = [item.name, item.email, item.fonction, item.etablissement].filter(Boolean).join(' ');
    return term.split(/\s+/).filter(Boolean).every(word => matchesTerm(haystack, word));
  }

  function section(title, count, total, lead, items) {
    const box = el('section', 'rq-section');
    const heading = el('h3', 'rq-heading', `${title} (${counted(count, total)})`);
    box.append(heading, el('p', 'rq-lead', lead));
    const ul = el('ul', 'rq-list');
    ul.append(...items);
    box.append(ul);
    return box;
  }

  function render({ confirming = null, error = null } = {}) {
    view = { confirming, error };
    draw();
  }

  // Dessine les listes (la recherche, elle, reste en place). Appelé par render() et à chaque frappe.
  function draw() {
    const { confirming, error } = view;
    const requests = list();
    const unlinked = listUnlinked();
    const silent = listSilent();
    const total = requests.length + unlinked.length + silent.length;
    pickers = [];
    // Une entrée qui n'existe plus ne garde pas son choix.
    const live = new Set([...requests.map(request => `request-${request.id}`), ...unlinked.map(fiche => `fiche-${fiche.id}`), ...silent.map(fiche => `fiche-${fiche.id}`)]);
    [...picked.keys()].filter(key => !live.has(key)).forEach(key => picked.delete(key));
    shell.setHeading('À traiter', COUNT_TEXT(requests.length, unlinked.length, silent.length));
    const foundRequests = requests.filter(matches);
    const foundUnlinked = unlinked.filter(matches);
    const foundSilent = silent.filter(matches);
    const found = foundRequests.length + foundUnlinked.length + foundSilent.length;
    searchBox.hidden = total === 0;
    searchStatus.textContent = foundText(term, found);
    const parts = [];
    if (announcement) {
      const done = el('p', 'rq-done', announcement);
      done.setAttribute('role', 'status');
      parts.push(done);
    }
    if (total === 0) {
      parts.push(el('p', 'rq-empty', 'Il n’y a rien à traiter pour le moment : aucune demande à valider et aucune fiche sans établissement.'));
    } else if (found === 0) {
      parts.push(el('p', 'rq-empty', 'Aucune demande ni aucune fiche ne correspond à cette recherche.'));
    }
    if (foundRequests.length > 0) {
      parts.push(section('Demandes à valider', foundRequests.length, requests.length,
        'Ces personnes ont créé leur fiche. Elle n’apparaît dans l’annuaire, et la personne n’y accède, qu’une fois validée. Vous pouvez changer l’établissement avant de valider.',
        foundRequests.map(request => requestItem(request, { confirming, error }))));
    }
    if (foundUnlinked.length > 0) {
      const shown = foundUnlinked.slice(0, UNLINKED_LIMIT);
      const rest = foundUnlinked.length - shown.length;
      const box = section('Fiches à rattacher', foundUnlinked.length, unlinked.length,
        'Ces personnes veulent apparaître dans l’annuaire, mais leur fiche n’a pas d’établissement : rattachez-les à leur établissement pour qu’elles s’affichent. « Masquer » décoche leur case « Accepte d’apparaître » dans BDD : la fiche quitte cette liste et passe dans les fiches masquées, plus bas.',
        shown.map(fiche => ficheItem(fiche, { error })));
      if (rest > 0) box.append(el('p', 'rq-lead', `Et ${plural(rest, 'autre fiche', 'autres fiches')} : ${term === '' ? 'elles viendront après celles-ci' : 'précisez la recherche pour les voir'}.`));
      parts.push(box);
    }
    if (foundSilent.length > 0) parts.push(silentSection(foundSilent, silent.length, { error }));
    if (shell.body.firstElementChild !== searchBox) shell.body.replaceChildren(searchBox, results);
    results.replaceChildren(...parts);
    shell.showActions(button('Fermer', 'btn', shell.close));
  }

  // Une décision : tous les boutons attendent la fin (jamais deux écritures à la fois), puis la liste est relue.
  async function run(kind, item, extra = {}) {
    if (busy) return;
    busy = true;
    dialog.setAttribute('aria-busy', 'true');
    dialog.querySelectorAll('.rq-actions .btn').forEach(node => node.setAttribute('aria-disabled', 'true'));
    pickers.forEach(pick => pick.setDisabled(true));
    const key = kind === 'attach' || kind === 'hide' ? `fiche-${item.id}` : `request-${item.id}`;
    try {
      const result = await decide(kind, item, extra);
      announcement = result.message;
      picked.delete(key);
      busy = false;
      render();
    } catch (error) {
      busy = false;
      announcement = '';
      render({ error: { id: key, message: error?.message || 'La demande n’a pas pu être traitée.' } });
    } finally {
      busy = false;
      dialog.removeAttribute('aria-busy');
    }
  }

  return {
    // `onClose` : où rendre le focus à la fermeture.
    open(onClose) {
      returnFocus = onClose ?? null;
      announcement = '';
      render();
      if (!dialog.open) dialog.showModal();
      shell.announceStep();
    },

    // Redessine la liste quand l'annuaire vient d'être relu (une autre personne a pu envoyer une demande).
    refresh() {
      if (dialog.open && !busy) render();
    }
  };
}
