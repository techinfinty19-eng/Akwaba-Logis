// Cadre commun aux espaces client, propriétaire et admin, suivi des visites et messages.
(function () {
  'use strict';
  const U = window.UI;
  const { esc, icone, logo, initiales, ouvrir, surEnvoi, dateFr, toast } = U;
  const DB = window.DB;

  const MENUS = {
    client: [['', 'grille', 'Mon tableau de bord'], ['recherches', 'loupe', 'Mes recherches'], ['reservations', 'agenda', 'Mes réservations'], ['favoris', 'coeur', 'Mes favoris'], ['profil', 'personne', 'Mon profil']],
    proprio: [['', 'grille', 'Mon tableau de bord'], ['annonces', 'maison', 'Mes annonces'], ['reservations', 'agenda', 'Mes réservations'], ['messages', 'message', 'Mes messages'], ['loyers', 'argent', 'Locataires et loyers'], ['profil', 'personne', 'Mon profil']],
    admin: [['', 'grille', 'Vue d’ensemble'], ['valider', 'valide', 'Annonces à valider'], ['utilisateurs', 'personnes', 'Utilisateurs'], ['signalements', 'drapeau', 'Signalements'], ['contenus', 'reglages', 'Contenus et zones']]
  };
  const ROLES = { client: 'Client', proprietaire: 'Propriétaire', admin: 'Administration' };

  function cadre(espace, moi, section, { titre, sous, actions, corps, alertes }) {
    const zone = document.getElementById('contenu');
    const lien = ([v, ic, t]) => `<a href="#${espace}${v ? '-' + v : ''}"${v === section ? ' aria-current="page"' : ''}>${icone(ic, 18)}<span>${t}</span></a>`;
    zone.innerHTML = `<div class="espace">
      <aside class="lateral">
        ${logo(true)}
        <div class="qui"><span class="avatar">${esc(initiales(moi.nom))}</span><p><b>${esc(moi.nom)}</b><small>${ROLES[moi.role]}</small></p></div>
        <nav aria-label="Mon espace">${MENUS[espace].map(lien).join('')}</nav>
        <button type="button" class="sortir" data-sortir>${icone('sortie', 18)}Déconnexion</button>
      </aside>
      <div class="espace-contenu">
        <div class="espace-tete">
          <div><h1>${titre}</h1>${sous ? `<p>${sous}</p>` : ''}</div>
          <div class="actions">${alertes !== undefined ? `<a class="cloche" href="#${espace}${espace === 'admin' ? '-signalements' : '-reservations'}" aria-label="${alertes} notification(s)">${icone('cloche', 20)}${alertes ? '<i></i>' : ''}</a>` : ''}${actions || ''}</div>
        </div>
        ${corps}
        <button type="button" class="sortir sortir-mobile" data-sortir>${icone('sortie', 18)}Déconnexion</button>
      </div>
    </div>`;
    zone.querySelectorAll('[data-sortir]').forEach((b) => b.addEventListener('click', async () => { await DB.deconnexion(); window.aller('accueil'); }));
    zone.querySelector('.lateral [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    return zone.querySelector('.espace-contenu');
  }

  const indicateur = (ic, valeur, libelle) => `<div class="indicateur"><span>${icone(ic, 22)}</span><p><b>${valeur}</b><small>${libelle}</small></p></div>`;
  const panneau = (titre, corps, lien, classe) => `<section class="panneau ${classe || ''}"><div class="panneau-tete"><h2>${titre}</h2>${lien || ''}</div>${corps}</section>`;

  const ETAPES = ['Demande envoyée', 'Confirmée', 'Visite', 'Contrat'];
  const RANG = { nouvelle: 1, confirmee: 2, visitee: 3, contrat: 4, annulee: 0 };
  const suivi = (statut) => `<ol class="suivi">${ETAPES.map((e, i) => `<li class="${i < RANG[statut] ? 'fait' : ''}">${e}</li>`).join('')}</ol>`;

  /* Messages d'une demande de visite, entre le demandeur et le propriétaire. */
  const nomAuteur = (msg, demande, moi) => (msg.auteur_id === moi.id ? 'Vous' : msg.auteur_id === demande.client_id ? demande.nom : 'Propriétaire');
  async function fil(demande, moi) {
    const messages = (await DB.list('messages')).filter((m) => m.demande_id === demande.id);
    const premier = demande.message ? [{ auteur_id: demande.client_id, texte: demande.message, created_at: demande.created_at }] : [];
    return premier.concat(messages);
  }
  const bulles = (liste, demande, moi) => (liste.length
    ? liste.map((m) => `<div class="bulle${m.auteur_id === moi.id ? ' moi' : ''}"><small>${esc(nomAuteur(m, demande, moi))}, ${esc(dateFr(m.created_at, { day: 'numeric', month: 'short' }))}</small><p>${esc(m.texte)}</p></div>`).join('')
    : '<p class="sous">Aucun message pour l’instant.</p>');
  const formMessage = '<form class="ecrire"><input name="texte" maxlength="1000" placeholder="Votre message" aria-label="Votre message" autocomplete="off"><button type="submit" class="btn">Envoyer</button></form>';
  function brancherMessage(form, demande, moi, apres) {
    surEnvoi(form, async (v) => {
      if (!v.texte.trim()) return;
      await DB.insert('messages', { demande_id: demande.id, auteur_id: moi.id, texte: v.texte.trim() });
      await apres();
    });
  }
  async function discussion(demande, moi, titre) {
    const b = ouvrir(titre, '<div class="fil-messages"></div>' + formMessage);
    const boite = b.querySelector('.fil-messages');
    const peindre = async () => { boite.innerHTML = bulles(await fil(demande, moi), demande, moi); boite.scrollTop = boite.scrollHeight; };
    brancherMessage(b.querySelector('.ecrire'), demande, moi, async () => { b.querySelector('.ecrire').reset(); await peindre(); toast('Message envoyé'); });
    await peindre();
  }

  function profil(espace, moi) {
    const contenu = cadre(espace, moi, 'profil', {
      titre: 'Mon profil', sous: 'Ces informations servent à vous contacter pour les visites.',
      corps: panneau('Mes informations', `<form id="profil" class="etroit">
        <label class="champ">Nom complet<input name="nom" maxlength="80" value="${esc(moi.nom)}"></label>
        <label class="champ">Téléphone<input name="telephone" type="tel" maxlength="20" value="${esc(moi.telephone)}"></label>
        <label class="champ">Adresse e-mail<input value="${esc(moi.email || '')}" disabled></label>
        <p class="erreur-form" role="alert"></p><button type="submit" class="btn">Enregistrer</button></form>`)
    });
    surEnvoi(contenu.querySelector('#profil'), async (v) => {
      if (v.nom.trim().length < 2) throw new Error('Indiquez votre nom.');
      if (!/^[0-9+ ().-]{8,20}$/.test(v.telephone.trim())) throw new Error('Indiquez un numéro de téléphone valide.');
      await DB.update('profils', moi.id, { nom: v.nom.trim(), telephone: v.telephone.trim() });
      toast('Profil enregistré');
      await window.App.rendre();
    });
  }

  window.Espaces = { cadre, indicateur, panneau, suivi, fil, bulles, formMessage, brancherMessage, discussion, profil };
})();
