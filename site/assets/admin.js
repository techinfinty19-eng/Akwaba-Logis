// Administration : validation des annonces, comptes, signalements et zones.
(function () {
  'use strict';
  const U = window.UI;
  const E = window.Espaces;
  const { encadre, esc, fcfa, dateCourte, dateFr, icone, badge, image, lieu, pluriel, toast, ouvrir, fermer, confirmer, surEnvoi } = U;
  const DB = window.DB;
  let d = {};
  let moi = null;

  async function charger() {
    const [maisons, profils, signalements, zones] = await Promise.all(['maisons', 'profils', 'signalements', 'zones'].map((t) => DB.list(t)));
    d = { maisons, profils, signalements: signalements.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))), zones: zones.sort((a, b) => a.nom.localeCompare(b.nom)) };
  }
  const attente = () => d.maisons.filter((m) => m.validation === 'en_attente');
  const enLigne = () => d.maisons.filter((m) => m.validation === 'publiee' && m.en_ligne);
  const ouverts = () => d.signalements.filter((s) => s.statut === 'ouvert');
  const nomDe = (id) => (d.profils.find((p) => p.id === id) || {}).nom || 'Inconnu';
  const rendre = () => window.App.rendre();
  async function agir(action, message) {
    try { await action(); if (message) toast(message); } catch (e) { toast(e.message, true); }
    await rendre();
  }
  const page = (section, o) => E.cadre('admin', moi, section, Object.assign({ alertes: ouverts().length }, o));

  function tableAttente(liste) {
    if (!liste.length) return '<p class="sous">Aucune annonce en attente.</p>';
    return `<div class="tableau"><table><thead><tr><th>Annonce</th><th>Commune</th><th>Loyer</th><th>Envoyée le</th><th>Décision</th></tr></thead><tbody>${liste.map((m) => `<tr>
      <td data-label="Annonce"><a class="bien" href="#maison-${esc(m.id)}"><span class="vignette">${image(m, 0, true)}</span><span>${esc(m.titre)}<small>Par ${esc(nomDe(m.proprietaire_id))}</small></span></a></td>
      <td data-label="Commune">${esc(m.commune)}</td>
      <td data-label="Loyer">${fcfa(m.loyer)}</td>
      <td data-label="Envoyée le">${esc(dateCourte(m.created_at))}</td>
      <td class="actions-cellule"><button type="button" class="btn petit" data-valider="${esc(m.id)}">Valider</button>
        <button type="button" class="lien" data-corriger="${esc(m.id)}">À corriger</button>
        <button type="button" class="lien rouge" data-refuser="${esc(m.id)}">Refuser</button></td></tr>`).join('')}</tbody></table></div>`;
  }

  function listeSignalements(liste) {
    if (!liste.length) return '<p class="sous">Aucun signalement ouvert.</p>';
    return `<ul class="lignes">${liste.map((s) => {
      const m = d.maisons.find((x) => x.id === s.maison_id);
      return `<li><div class="avec-icone"><span class="rond rouge">${icone('drapeau', 16)}</span><div><p><b>${esc(s.motif)}</b></p><small>${esc(m ? m.titre : 'Annonce supprimée')}, signalé le ${esc(dateFr(s.created_at, { day: 'numeric', month: 'long' }))}${s.statut === 'traite' ? ' (traité)' : ''}</small></div></div>
        ${s.statut === 'ouvert' ? `<button type="button" class="lien" data-examiner="${esc(s.id)}">Examiner</button>` : ''}</li>`;
    }).join('')}</ul>`;
  }

  function motif(id, validation, titre) {
    const b = ouvrir(titre, `<form id="motif"><label class="champ">Message au propriétaire<textarea name="motif" rows="3" maxlength="400"></textarea></label><p class="erreur-form" role="alert"></p><button type="submit" class="btn large-btn">${validation === 'refusee' ? 'Refuser l’annonce' : 'Demander la correction'}</button></form>`);
    surEnvoi(b.querySelector('#motif'), async (v) => {
      if (v.motif.trim().length < 5) throw new Error('Expliquez en quelques mots ce qui ne va pas.');
      await DB.update('maisons', id, { validation, motif: v.motif.trim() });
      fermer();
      toast('Décision enregistrée');
      await rendre();
    });
  }

  function examiner(id) {
    const s = d.signalements.find((x) => x.id === id);
    const m = d.maisons.find((x) => x.id === s.maison_id);
    const b = ouvrir('Signalement', `<p><b>${esc(s.motif)}</b></p>${s.detail ? `<p>${esc(s.detail)}</p>` : ''}
      ${m ? `<p class="sous">${esc(m.titre)}, ${esc(lieu(m))}, par ${esc(nomDe(m.proprietaire_id))}. <a href="#maison-${esc(m.id)}" data-fermer-lien>Voir l’annonce</a></p>` : ''}
      <div class="actions droite"><button type="button" class="btn btn-contour" data-classer>Classer sans suite</button>${m ? '<button type="button" class="btn btn-danger" data-retirer>Retirer l’annonce</button>' : ''}</div>`);
    b.querySelector('[data-fermer-lien]')?.addEventListener('click', fermer);
    b.querySelector('[data-classer]').addEventListener('click', async () => { fermer(); await agir(() => DB.update('signalements', id, { statut: 'traite' }), 'Signalement classé'); });
    b.querySelector('[data-retirer]')?.addEventListener('click', async () => {
      fermer();
      await agir(async () => {
        await DB.update('maisons', m.id, { validation: 'refusee', motif: 'Annonce retirée après un signalement : ' + s.motif });
        await DB.update('signalements', id, { statut: 'traite' });
      }, 'Annonce retirée');
    });
  }

  const barres = () => {
    const n = {};
    enLigne().forEach((m) => { n[m.commune] = (n[m.commune] || 0) + 1; });
    const l = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const max = l.length ? l[0][1] : 1;
    return `<ul class="barres">${l.map(([c, v]) => `<li><span>${esc(c)}</span><i><b style="width:${(v / max) * 100}%"></b></i><em>${v}</em></li>`).join('')}</ul>`;
  };

  function exporter() {
    const cellule = (v) => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
    const lignes = [['Titre', 'Commune', 'Loyer', 'État', 'Disponibilité', 'Annonceur']].concat(d.maisons.map((m) => [m.titre, m.commune, m.loyer, m.validation, m.statut, nomDe(m.proprietaire_id)]));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lignes.map((l) => l.map(cellule).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `annonces ${DB.iso(new Date())}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function brancher(zone) {
    zone.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.valider) await agir(() => DB.update('maisons', b.dataset.valider, { validation: 'publiee', motif: '' }), 'Annonce mise en ligne');
      else if (b.dataset.corriger) motif(b.dataset.corriger, 'a_corriger', 'Demander une correction');
      else if (b.dataset.refuser) motif(b.dataset.refuser, 'refusee', 'Refuser l’annonce');
      else if (b.dataset.examiner) examiner(b.dataset.examiner);
      else if (b.dataset.exporter !== undefined) exporter();
      else if (b.dataset.verifier) {
        const p = d.profils.find((x) => x.id === b.dataset.verifier);
        await agir(() => DB.update('profils', p.id, { verifie: !p.verifie }), p.verifie ? 'Vérification retirée' : 'Identité marquée vérifiée');
      } else if (b.dataset.suspendre) {
        const p = d.profils.find((x) => x.id === b.dataset.suspendre);
        if (p.actif && !(await confirmer('Suspendre le compte', `${p.nom} ne pourra plus se connecter à son espace.`, 'Suspendre'))) return;
        await agir(() => DB.update('profils', p.id, { actif: !p.actif }), p.actif ? 'Compte suspendu' : 'Compte réactivé');
      } else if (b.dataset.zone) {
        await agir(() => DB.remove('zones', b.dataset.zone), 'Commune retirée');
      }
    });
  }

  async function afficher(ctx) {
    moi = ctx.moi;
    if (ctx.section === 'profil') { E.profil('admin', moi); return; }
    await charger();
    let zone;
    if (ctx.section === 'valider') {
      zone = page('valider', { titre: 'Annonces à valider', sous: pluriel(attente().length, 'annonce en attente', 'annonces en attente'), corps: E.panneau('En attente', tableAttente(attente())) });
    } else if (ctx.section === 'utilisateurs') {
      const ROLE = { client: 'Client', proprietaire: 'Propriétaire', admin: 'Admin' };
      zone = page('utilisateurs', {
        titre: 'Utilisateurs', sous: pluriel(d.profils.length, 'compte'),
        corps: E.panneau('Comptes', `<div class="tableau"><table><thead><tr><th>Nom</th><th>Rôle</th><th>Téléphone</th><th>Identité</th><th>Compte</th></tr></thead><tbody>${d.profils.map((p) => `<tr>
          <td data-label="Nom"><b>${esc(p.nom)}</b></td><td data-label="Rôle">${ROLE[p.role]}</td><td data-label="Téléphone">${esc(p.telephone)}</td>
          <td data-label="Identité">${p.role === 'proprietaire' ? `<button type="button" class="lien" data-verifier="${esc(p.id)}">${p.verifie ? 'Vérifiée (retirer)' : 'Marquer vérifiée'}</button>` : ''}</td>
          <td data-label="Compte">${p.role === 'admin' ? 'Actif' : `<button type="button" class="lien ${p.actif ? 'rouge' : ''}" data-suspendre="${esc(p.id)}">${p.actif ? 'Suspendre' : 'Réactiver'}</button>`}</td></tr>`).join('')}</tbody></table></div>`)
      });
    } else if (ctx.section === 'signalements') {
      zone = page('signalements', { titre: 'Signalements', sous: pluriel(ouverts().length, 'signalement ouvert', 'signalements ouverts'), corps: E.panneau('Tous les signalements', listeSignalements(d.signalements)) });
    } else if (ctx.section === 'contenus') {
      zone = page('contenus', {
        titre: 'Contenus et zones', sous: 'Les communes proposées dans le formulaire d’annonce.',
        corps: E.panneau('Communes', `<form id="zone" class="ajout"><input name="nom" maxlength="60" placeholder="Nouvelle commune ou ville" aria-label="Nouvelle commune ou ville"><button type="submit" class="btn">Ajouter</button><p class="erreur-form" role="alert"></p></form>
          <ul class="etiquettes">${d.zones.map((z) => `<li><button type="button" data-zone="${esc(z.id)}" aria-label="Retirer ${esc(z.nom)}">${esc(z.nom)} ${icone('croix', 12)}</button></li>`).join('')}</ul>`)
          + E.panneau('Textes du site', '<p class="sous">Le nom, les coordonnées et le bandeau de garanties se règlent dans le fichier <code>assets/config.js</code>.</p>')
      });
      surEnvoi(zone.querySelector('#zone'), async (v) => {
        const nom = v.nom.trim();
        if (nom.length < 2) throw new Error('Indiquez un nom.');
        if (d.zones.some((z) => z.nom.toLowerCase() === nom.toLowerCase())) throw new Error('Cette commune existe déjà.');
        await DB.insert('zones', { nom });
        toast('Commune ajoutée');
        await rendre();
      });
    } else {
      const aujourdhui = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      zone = page('', {
        titre: 'Vue d’ensemble', sous: aujourdhui.charAt(0).toUpperCase() + aujourdhui.slice(1),
        actions: (DB.demo ? '<button type="button" class="lien discret" id="reinit">Remettre les exemples</button>' : '') + (encadre ? '' : '<button type="button" class="btn btn-contour" data-exporter>Exporter le rapport</button>'),
        corps: `<div class="indicateurs">
            ${E.indicateur('maison', enLigne().length, 'Annonces en ligne')}
            ${E.indicateur('valide', attente().length, 'À valider')}
            ${E.indicateur('personnes', d.profils.length, 'Utilisateurs')}
            ${E.indicateur('drapeau', ouverts().length, 'Signalements ouverts')}
          </div>
          ${E.panneau('Annonces à valider', tableAttente(attente().slice(0, 4)), '<a class="lien" href="#admin-valider">Tout voir</a>')}
          <div class="colonnes">
            ${E.panneau('Signalements', listeSignalements(ouverts().slice(0, 3)), '<a class="lien" href="#admin-signalements">Tout voir</a>')}
            ${E.panneau('Annonces en ligne par commune', barres())}
          </div>`
      });
      document.getElementById('reinit')?.addEventListener('click', () => agir(async () => DB.reinitialiser(), 'Exemples remis'));
    }
    brancher(zone);
  }

  window.Admin = { afficher };
})();
