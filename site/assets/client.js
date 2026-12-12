// Espace client : tableau de bord, recherches, réservations, favoris.
(function () {
  'use strict';
  const U = window.UI;
  const E = window.Espaces;
  const { esc, fcfa, dateFr, dateCourte, icone, badge, image, lieu, pluriel, toast, confirmer } = U;
  const DB = window.DB;

  async function donnees(moi) {
    const [maisons, demandes, messages, favoris] = await Promise.all([DB.list('maisons'), DB.list('demandes'), DB.list('messages'), window.Favoris.lire(moi)]);
    const miennes = demandes.filter((d) => d.client_id === moi.id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const maison = (id) => maisons.find((m) => m.id === id);
    const notifications = [];
    miennes.forEach((d) => {
      const m = maison(d.maison_id);
      if (!m) return;
      if (d.statut === 'confirmee') notifications.push(['valide', 'Votre visite est confirmée', `${m.titre}${d.date_souhaitee ? ', le ' + dateFr(d.date_souhaitee, { weekday: 'long', day: 'numeric', month: 'long' }) : ''}`]);
      const dernier = messages.filter((x) => x.demande_id === d.id).pop();
      if (dernier && dernier.auteur_id !== moi.id) notifications.push(['message', 'Le propriétaire vous a répondu', m.titre]);
    });
    return { maisons, maison, miennes, favoris, notifications, suivis: maisons.filter((m) => favoris.has(m.id)) };
  }

  function reservation(x, d) {
    const m = d.maison(x.maison_id);
    if (!m) return '';
    const ouverte = !['annulee', 'contrat'].includes(x.statut);
    return `<article class="reservation">
      <div class="reservation-haut">
        <a class="vignette" href="#maison-${esc(m.id)}">${image(m, 0, true)}</a>
        <div>
          <div class="ligne-titre"><h3><a href="#maison-${esc(m.id)}">${esc(m.titre)}</a></h3>${badge(x.statut)}</div>
          <p class="lieu">${icone('pin', 13)}${esc(lieu(m))}</p>
          <p class="prix-mini">${fcfa(m.loyer)}/mois</p>
          <p class="date">Demande du ${esc(dateCourte(x.created_at))}${x.date_souhaitee ? `. Visite souhaitée le ${esc(dateCourte(x.date_souhaitee))}` : ''}</p>
        </div>
      </div>
      ${x.statut === 'annulee' ? '' : E.suivi(x.statut)}
      <div class="actions">
        <button type="button" class="lien" data-discuter="${esc(x.id)}">${icone('message', 14)}Messages</button>
        ${ouverte ? `<button type="button" class="lien discret" data-annuler="${esc(x.id)}">Annuler la demande</button>` : ''}
      </div>
    </article>`;
  }

  const vide = (texte) => `<div class="vide"><p>${texte}</p><a class="btn" href="#annonces">Voir les maisons</a></div>`;

  function brancher(zone, moi, d) {
    zone.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      try {
        if (b.dataset.discuter) {
          const x = d.miennes.find((y) => y.id === b.dataset.discuter);
          await E.discussion(x, moi, d.maison(x.maison_id).titre);
        } else if (b.dataset.annuler && await confirmer('Annuler la demande', 'Le propriétaire verra que la visite est annulée.', 'Annuler la demande')) {
          await DB.update('demandes', b.dataset.annuler, { statut: 'annulee' });
          toast('Demande annulée');
          await window.App.rendre();
        }
      } catch (err) { toast(err.message, true); }
    });
  }

  async function afficher(ctx) {
    const moi = ctx.moi;
    if (ctx.section === 'profil') { E.profil('client', moi); return; }
    const d = await donnees(moi);
    const actives = d.miennes.filter((x) => x.statut !== 'annulee');
    const commun = { alertes: d.notifications.length, actions: '<a class="btn" href="#annonces">Chercher un logement</a>' };

    if (ctx.section === 'reservations') {
      brancher(E.cadre('client', moi, 'reservations', Object.assign(commun, {
        titre: 'Mes réservations', sous: 'Vos demandes de visite et leur avancement.',
        corps: E.panneau(pluriel(d.miennes.length, 'demande'), d.miennes.length ? d.miennes.map((x) => reservation(x, d)).join('') : vide('Vos demandes de visite s’afficheront ici.'))
      })), moi, d);
    } else if (ctx.section === 'favoris') {
      E.cadre('client', moi, 'favoris', Object.assign(commun, {
        titre: 'Mes favoris', sous: pluriel(d.suivis.length, 'logement enregistré', 'logements enregistrés'),
        corps: `<div data-liste-favoris>${d.suivis.length ? window.Favoris.grille(d.suivis, d.favoris, 'grille-serree') : vide('Touchez le cœur d’une maison pour la retrouver ici.')}</div>`
      }));
    } else if (ctx.section === 'recherches') {
      const liste = window.Recherches.lire().filter((r) => r.client === moi.id);
      const contenu = E.cadre('client', moi, 'recherches', Object.assign(commun, {
        titre: 'Mes recherches', sous: 'Enregistrées sur cet appareil.',
        corps: E.panneau('Recherches enregistrées', liste.length
          ? `<ul class="lignes">${liste.map((r) => `<li><p><b>${esc(r.nom)}</b></p><div class="actions"><button type="button" class="btn btn-contour" data-relancer="${esc(r.id)}">Relancer</button><button type="button" class="lien discret" data-oublier="${esc(r.id)}">Supprimer</button></div></li>`).join('')}</ul>`
          : vide('Dans la liste des annonces, réglez les filtres puis touchez « Enregistrer la recherche ».'))
      }));
      contenu.addEventListener('click', (e) => {
        const r = e.target.closest('[data-relancer]');
        const o = e.target.closest('[data-oublier]');
        if (r) window.Recherches.appliquer(liste.find((x) => x.id === r.dataset.relancer).filtres);
        if (o) { window.Recherches.garder(window.Recherches.lire().filter((x) => x.id !== o.dataset.oublier)); window.App.rendre(); }
      });
    } else {
      const contenu = E.cadre('client', moi, '', Object.assign(commun, {
        titre: 'Mon tableau de bord', sous: `Bonjour ${esc(moi.nom.split(' ')[0])}, voici où en sont vos recherches.`,
        corps: `<div class="indicateurs trois">
            ${E.indicateur('coeur', d.suivis.length, 'Annonces favorites')}
            ${E.indicateur('agenda', actives.length, 'Réservations en cours')}
            ${E.indicateur('cloche', d.notifications.length, 'Notifications')}
          </div>
          <div class="colonnes large-gauche">
            ${E.panneau('Mes réservations récentes', actives.length ? actives.slice(0, 2).map((x) => reservation(x, d)).join('') : vide('Aucune demande en cours.'), '<a class="lien" href="#client-reservations">Voir tout</a>')}
            <div class="pile">
              ${E.panneau('Notifications', d.notifications.length ? `<ul class="notes">${d.notifications.map(([ic, t, s]) => `<li><span class="rond">${icone(ic, 17)}</span><p><b>${esc(t)}</b><small>${esc(s)}</small></p></li>`).join('')}</ul>` : '<p class="sous">Rien de nouveau.</p>')}
              ${E.panneau('Mes favoris', d.suivis.length ? `<ul class="mini">${d.suivis.slice(0, 3).map((m) => `<li><a href="#maison-${esc(m.id)}"><span class="vignette">${image(m, 0, true)}</span><span><b>${esc(m.titre)}</b><em>${fcfa(m.loyer)}/mois</em></span></a></li>`).join('')}</ul>` : '<p class="sous">Aucun favori.</p>', '<a class="lien" href="#client-favoris">Voir tout</a>')}
            </div>
          </div>`
      }));
      brancher(contenu, moi, d);
    }
  }

  window.Client = { afficher };
})();
