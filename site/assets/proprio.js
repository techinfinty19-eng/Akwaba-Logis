// Espace propriétaire : annonces, publication, réservations, messages, locataires et loyers.
(function () {
  'use strict';
  const U = window.UI;
  const E = window.Espaces;
  const { encadre, esc, fcfa, dateFr, dateCourte, moisFr, enDate, icone, badge, image, lieu, pluriel, carte, toast, ouvrir, fermer, confirmer, lienWhatsApp, surEnvoi } = U;
  const DB = window.DB;
  const C = window.CONFIG;
  const MOYENS = ['Wave', 'Orange Money', 'MTN MoMo', 'Espèces', 'Virement'];
  const EQUIPEMENTS = ['Climatisation', 'Parking', 'Gardiennage', 'Piscine', 'Jardin', 'Terrasse', 'Balcon', 'Cuisine équipée', 'Forage', 'Portail électrique', 'Compteur individuel', 'Eau courante', 'Meublé', 'Wi-Fi'];
  const option = (v, t, choisi) => `<option value="${esc(v)}"${String(choisi) === String(v) ? ' selected' : ''}>${esc(t)}</option>`;
  const debutMois = (date, plus) => DB.iso(new Date(date.getFullYear(), date.getMonth() + (plus || 0), 1));
  let d = {};
  let moi = null;

  async function charger() {
    const [maisons, demandes, messages, locataires, contrats, paiements, zones] = await Promise.all(
      ['maisons', 'demandes', 'messages', 'locataires', 'contrats', 'paiements', 'zones'].map((t) => DB.list(t)));
    const miennes = maisons.filter((m) => m.proprietaire_id === moi.id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const ids = new Set(miennes.map((m) => m.id));
    const recues = demandes.filter((x) => ids.has(x.maison_id)).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const mesContrats = contrats.filter((c) => ids.has(c.maison_id));
    const idsContrats = new Set(mesContrats.map((c) => c.id));
    d = { maisons: miennes, demandes: recues, messages, locataires: locataires.filter((l) => l.proprietaire_id === moi.id), contrats: mesContrats, paiements: paiements.filter((p) => idsContrats.has(p.contrat_id)), zones };
  }
  const maison = (id) => d.maisons.find((m) => m.id === id) || { titre: 'Maison supprimée', commune: '', quartier: '', loyer: 0, photos: [] };
  const locataire = (id) => d.locataires.find((l) => l.id === id) || { nom: 'Locataire inconnu', telephone: '' };
  const contratActif = (maisonId) => d.contrats.find((c) => c.actif && c.maison_id === maisonId);
  const nouvelles = () => d.demandes.filter((x) => x.statut === 'nouvelle');
  const rendre = () => window.App.rendre();
  async function agir(action, message) {
    try { await action(); if (message) toast(message); } catch (e) { toast(e.message, true); }
    await rendre();
  }
  const publierBouton = '<a class="btn" href="#proprio-publier">Publier une annonce</a>';
  const page = (section, o) => E.cadre('proprio', moi, section, Object.assign({ alertes: nouvelles().length }, o));

  /* ---------- Tableau de bord ---------- */
  function courbe() {
    const auj = new Date();
    const mois = [...Array(6)].map((_, i) => new Date(auj.getFullYear(), auj.getMonth() - 5 + i, 1));
    const n = mois.map((m) => d.demandes.filter((x) => { const t = new Date(x.created_at); return t.getFullYear() === m.getFullYear() && t.getMonth() === m.getMonth(); }).length);
    const max = Math.max(4, Math.ceil(Math.max(...n) / 4) * 4);
    const x = (i) => 40 + i * 124;
    const y = (v) => 170 - (v / max) * 138;
    const points = n.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    const nom = (m) => m.toLocaleDateString('fr-FR', { month: 'short' });
    return `<svg class="courbe" viewBox="0 0 700 204" role="img" aria-label="Demandes par mois : ${mois.map((m, i) => `${nom(m)} ${n[i]}`).join(', ')}">
      ${[0, 1, 2, 3, 4].map((k) => { const v = (max / 4) * k; return `<line x1="28" x2="690" y1="${y(v)}" y2="${y(v)}"/><text x="4" y="${y(v) + 4}">${v}</text>`; }).join('')}
      <polygon points="${x(0)},170 ${points} ${x(5)},170"/><polyline points="${points}"/>
      ${n.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="5"/><text class="valeur" x="${x(i)}" y="${y(v) - 11}">${v}</text><text class="mois" x="${x(i)}" y="194">${esc(nom(mois[i]))}</text>`).join('')}
    </svg>`;
  }

  function tableAnnonces(liste, complete) {
    if (!liste.length) return `<div class="vide"><p>Publiez votre première annonce.</p>${publierBouton}</div>`;
    return `<div class="tableau"><table><thead><tr><th>Bien</th><th>Loyer par mois</th><th>Annonce</th><th>Disponibilité</th><th>Demandes</th><th><span class="sr">Actions</span></th></tr></thead><tbody>
      ${liste.map((m) => {
        const loue = !!contratActif(m.id);
        const dispo = complete
          ? `<select data-statut="${esc(m.id)}" aria-label="Disponibilité">${[['disponible', 'Disponible'], ['bientot', 'Bientôt libre'], ['louee', 'Louée']].filter(([v]) => !loue || v === 'louee').map(([v, t]) => option(v, t, m.statut)).join('')}</select>`
          : { disponible: 'Disponible', bientot: 'Bientôt libre', louee: 'Louée' }[m.statut];
        return `<tr>
          <td data-label="Bien"><a class="bien" href="#maison-${esc(m.id)}"><span class="vignette">${image(m, 0, true)}</span><span>${esc(m.titre)}</span></a></td>
          <td data-label="Loyer">${fcfa(m.loyer)}</td>
          <td data-label="Annonce">${badge(m.validation)}${!m.en_ligne ? ' ' + badge('brouillon', 'Retirée') : ''}${m.motif && ['a_corriger', 'refusee'].includes(m.validation) ? `<small class="motif">${esc(m.motif)}</small>` : ''}</td>
          <td data-label="Disponibilité">${dispo}</td>
          <td data-label="Demandes">${d.demandes.filter((x) => x.maison_id === m.id).length}</td>
          <td class="actions-cellule"><a class="lien" href="#proprio-publier-${esc(m.id)}">Modifier</a>
            <button type="button" class="lien discret" data-ligne="${esc(m.id)}">${m.en_ligne ? 'Désactiver' : 'Réactiver'}</button>
            ${complete ? `<button type="button" class="lien rouge" data-supprimer="${esc(m.id)}">Supprimer</button>` : ''}</td>
        </tr>`;
      }).join('')}</tbody></table></div>`;
  }

  function brancherAnnonces(zone) {
    zone.addEventListener('change', (e) => {
      if (e.target.dataset.statut) agir(() => DB.update('maisons', e.target.dataset.statut, { statut: e.target.value }), 'Disponibilité mise à jour');
    });
    zone.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.ligne) {
        const m = maison(b.dataset.ligne);
        await agir(() => DB.update('maisons', m.id, { en_ligne: !m.en_ligne }), m.en_ligne ? 'Annonce retirée du site' : 'Annonce réactivée');
      } else if (b.dataset.supprimer) {
        const m = maison(b.dataset.supprimer);
        if (await confirmer('Supprimer l’annonce', `« ${m.titre} » et ses demandes de visite seront effacées.`, 'Supprimer')) await agir(() => DB.remove('maisons', m.id), 'Annonce supprimée');
      }
    });
  }

  function tableauDeBord() {
    const courant = debutMois(new Date());
    const n = nouvelles().length;
    const zone = page('', {
      titre: 'Mon tableau de bord', sous: `Bonjour ${esc(moi.nom)}, ${n ? pluriel(n, 'demande attend', 'demandes attendent') + ' votre réponse.' : 'aucune demande en attente.'}`,
      actions: publierBouton,
      corps: `<div class="indicateurs">
          ${E.indicateur('maison', d.maisons.length, 'Mes annonces')}
          ${E.indicateur('message', d.demandes.filter((x) => debutMois(new Date(x.created_at)) === courant).length, 'Demandes ce mois-ci')}
          ${E.indicateur('valide', d.contrats.filter((c) => c.actif).length, 'Locations actives')}
          ${E.indicateur('agenda', d.demandes.filter((x) => x.statut === 'confirmee').length, 'Visites à venir')}
        </div>
        <div class="colonnes large-gauche">
          ${E.panneau('Activité récente', courbe(), '<span class="note">Demandes des 6 derniers mois</span>')}
          <div class="promo"><h2>Un autre logement libre ?</h2>${publierBouton}</div>
        </div>
        ${E.panneau('Mes annonces', tableAnnonces(d.maisons.slice(0, 4)), d.maisons.length > 4 ? `<a class="lien" href="#proprio-annonces">Voir les ${d.maisons.length}</a>` : '')}`
    });
    brancherAnnonces(zone);
  }

  /* ---------- Publier / modifier ---------- */
  // Réduit la photo avant l'envoi pour épargner les données mobiles.
  async function reduire(fichier) {
    const img = await createImageBitmap(fichier);
    const max = DB.demo ? 900 : 1600;
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const toile = document.createElement('canvas');
    toile.width = Math.round(img.width * k);
    toile.height = Math.round(img.height * k);
    toile.getContext('2d').drawImage(img, 0, 0, toile.width, toile.height);
    return new Promise((ok, ko) => toile.toBlob((b) => (b ? ok(b) : ko(new Error('Photo illisible.'))), 'image/jpeg', 0.8));
  }

  function publier(id) {
    const existant = id ? d.maisons.find((m) => m.id === id) : null;
    if (id && !existant) { window.aller('proprio-annonces'); return; }
    const m = existant || { titre: '', type: 'Appartement', ville: 'Abidjan', commune: '', quartier: '', chambres: 2, douches: 1, garages: 0, surface: '', loyer: '', avance_mois: 2, caution_mois: 2, statut: 'disponible', libre_le: '', equipements: [], description: '', photos: [], validation: 'brouillon' };
    let photos = m.photos.slice();
    const nombre = (nom, label, valeur, attrs) => `<label class="champ">${label}<input name="${nom}" type="number" inputmode="numeric" value="${esc(valeur)}" ${attrs}></label>`;
    const relu = m.validation === 'publiee';
    const attente = m.validation === 'en_attente';
    const zone = page('annonces', {
      titre: existant ? 'Modifier l’annonce' : 'Publier une annonce',
      sous: relu ? 'Si vous changez le texte, les photos ou le loyer, l’annonce sera relue avant de revenir en ligne.' : 'Votre annonce est relue avant d’être mise en ligne.',
      actions: relu || attente
        ? '<button type="submit" form="f-annonce" class="btn" value="garder">Enregistrer les modifications</button>'
        : '<button type="submit" form="f-annonce" class="btn btn-contour" value="brouillon">Enregistrer le brouillon</button><button type="submit" form="f-annonce" class="btn" value="envoyer">Envoyer pour validation</button>',
      corps: `${m.motif && ['a_corriger', 'refusee'].includes(m.validation) ? `<p class="avis">Retour de l’équipe : ${esc(m.motif)}</p>` : ''}
      <div class="colonnes publier">
        <form id="f-annonce" class="pile" novalidate>
          ${E.panneau('Le bien', `
            <label class="champ">Titre de l’annonce<input name="titre" maxlength="120" value="${esc(m.titre)}" placeholder="Villa moderne à Cocody"></label>
            <div class="trio">
              <label class="champ">Type de bien<select name="type">${['Studio', 'Appartement', 'Maison', 'Villa'].map((t) => option(t, t, m.type)).join('')}</select></label>
              <label class="champ">Ville<input name="ville" maxlength="60" value="${esc(m.ville)}"></label>
              <label class="champ">Commune<input name="commune" list="communes" maxlength="60" value="${esc(m.commune)}"></label>
            </div>
            <label class="champ">Quartier<input name="quartier" maxlength="80" value="${esc(m.quartier)}"></label>
            <div class="quatre">
              ${nombre('chambres', 'Chambres', m.chambres, 'min="0" max="20"')}
              ${nombre('douches', 'Salles de bain', m.douches, 'min="0" max="10"')}
              ${nombre('garages', 'Garages', m.garages, 'min="0" max="10"')}
              ${nombre('surface', 'Surface (m²)', m.surface || '', 'min="1"')}
            </div>
            <label class="champ">Description<textarea name="description" rows="4" maxlength="2000">${esc(m.description)}</textarea></label>
            <fieldset class="cases"><legend>Équipements</legend>${[...new Set(EQUIPEMENTS.concat(m.equipements))].map((e) => `<label class="coche"><input type="checkbox" name="equipements" value="${esc(e)}"${m.equipements.includes(e) ? ' checked' : ''}>${esc(e)}</label>`).join('')}</fieldset>
            <datalist id="communes">${d.zones.map((z) => `<option value="${esc(z.nom)}">`).join('')}</datalist>`)}
          ${E.panneau('Photos', `<div class="photos" id="apercus"></div>
            <input type="file" id="fichiers" class="sr" accept="image/jpeg,image/png,image/webp" multiple>`, '<span class="note">5 à 12 photos conseillées</span>')}
          ${E.panneau('Loyer et conditions', `<div class="duo">
              ${nombre('loyer', 'Loyer mensuel (FCFA)', m.loyer, 'min="1" step="1"')}
              <label class="champ">Disponible à partir du<input name="libre_le" type="date" value="${esc(m.libre_le || '')}"></label>
              <label class="champ">Avance (2 mois au maximum)<select name="avance_mois">${[0, 1, 2].map((n) => option(n, n + ' mois', m.avance_mois)).join('')}</select></label>
              <label class="champ">Caution (2 mois au maximum)<select name="caution_mois">${[0, 1, 2].map((n) => option(n, n + ' mois', m.caution_mois)).join('')}</select></label>
            </div>`)}
          <p class="erreur-form" role="alert"></p>
        </form>
        <aside class="pile">
          <h2 class="titre-apercu">Aperçu de l’annonce</h2>
          <div id="apercu" inert></div>
          ${E.panneau('Une annonce qui attire', `<ul class="conseils">${['Photos prises de jour, pièce par pièce', 'Loyer et conditions indiqués clairement', 'Quartier précis et repères proches'].map((t) => `<li>${icone('coche', 15)}${t}</li>`).join('')}</ul>`)}
        </aside>
      </div>`
    });

    const form = zone.querySelector('#f-annonce');
    const valeurs = () => {
      const f = new FormData(form);
      const v = Object.fromEntries(f);
      const libre = v.libre_le && v.libre_le > DB.iso(new Date()) ? v.libre_le : null;
      return {
        titre: v.titre.trim(), type: v.type, ville: v.ville.trim() || 'Abidjan', commune: v.commune.trim(), quartier: v.quartier.trim(),
        chambres: Number(v.chambres || 0), douches: Number(v.douches || 0), garages: Number(v.garages || 0), surface: v.surface ? Number(v.surface) : null,
        loyer: Math.round(Number(v.loyer || 0)), avance_mois: Number(v.avance_mois), caution_mois: Number(v.caution_mois),
        libre_le: libre, statut: m.statut === 'louee' ? 'louee' : libre ? 'bientot' : 'disponible',
        equipements: f.getAll('equipements'), description: v.description.trim(), photos
      };
    };
    const apercu = () => {
      const v = valeurs();
      zone.querySelector('#apercu').innerHTML = carte(Object.assign({}, v, { id: 'apercu', titre: v.titre || 'Titre de votre annonce', commune: v.commune || 'Commune' }), false);
    };
    const vignettes = () => {
      zone.querySelector('#apercus').innerHTML = photos.map((p, i) => `<figure><img src="${esc(DB.photo(p, true))}" alt="Photo ${i + 1}">${i === 0 ? '<figcaption>Principale</figcaption>' : `<button type="button" class="premiere" data-premiere="${i}">Mettre en premier</button>`}<button type="button" class="retirer" data-retirer="${i}" aria-label="Retirer la photo ${i + 1}">${icone('croix', 14)}</button></figure>`).join('')
        + `<label class="ajouter" for="fichiers" tabindex="0">${icone('photo', 24)}<span>Ajouter des photos</span></label>`;
    };
    const champFichiers = zone.querySelector('#fichiers');
    zone.querySelector('#apercus').addEventListener('click', (e) => {
      const r = e.target.closest('[data-retirer]');
      const p = e.target.closest('[data-premiere]');
      if (r) photos.splice(Number(r.dataset.retirer), 1);
      if (p) photos.unshift(...photos.splice(Number(p.dataset.premiere), 1));
      if (r || p) { vignettes(); apercu(); }
    });
    zone.querySelector('#apercus').addEventListener('keydown', (e) => { if (e.target.classList.contains('ajouter') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); champFichiers.click(); } });
    champFichiers.addEventListener('change', async () => {
      try {
        for (const f of champFichiers.files) {
          if (photos.length >= 12) { toast('12 photos au maximum.', true); break; }
          photos.push(await DB.upload(await reduire(f)));
        }
      } catch (err) { toast(err.message, true); }
      champFichiers.value = '';
      vignettes();
      apercu();
    });
    form.addEventListener('input', apercu);
    surEnvoi(form, async (_, bouton) => {
      const v = valeurs();
      const choix = bouton ? bouton.value : 'brouillon';
      if (v.titre.length < 3) throw new Error('Donnez un titre d’au moins 3 caractères.');
      if (v.commune.length < 2) throw new Error('Indiquez la commune.');
      if (!(v.loyer > 0)) throw new Error('Indiquez le loyer mensuel.');
      if (choix === 'envoyer' && !v.photos.length) throw new Error('Ajoutez au moins une photo avant d’envoyer.');
      if (choix === 'brouillon') v.validation = 'brouillon';
      if (choix === 'envoyer') v.validation = 'en_attente';
      if (existant) await DB.update('maisons', existant.id, v);
      else await DB.insert('maisons', Object.assign(v, { proprietaire_id: moi.id, en_ligne: true, motif: '' }));
      toast(choix === 'envoyer' ? 'Annonce envoyée pour validation' : 'Annonce enregistrée');
      window.aller('proprio-annonces');
    });
    // Un bouton placé hors du formulaire peut être désactivé pendant l'envoi.
    vignettes();
    apercu();
  }

  /* ---------- Réservations (demandes de visite) ---------- */
  const SUIVANT = { nouvelle: ['confirmee', 'Confirmer la visite'], confirmee: ['visitee', 'Visite faite'], visitee: ['contrat', 'Contrat signé'] };
  let filtreDemandes = 'encours';
  function reservations() {
    const liste = d.demandes.filter((x) => filtreDemandes === 'toutes' || !['annulee', 'contrat'].includes(x.statut));
    const zone = page('reservations', {
      titre: 'Mes réservations', sous: 'Les demandes de visite reçues pour vos logements.',
      corps: `<div class="bascule court">${[['encours', 'En cours'], ['toutes', 'Toutes']].map(([v, t]) => `<button type="button" data-filtre="${v}" aria-pressed="${filtreDemandes === v}">${t}</button>`).join('')}</div>
        ${E.panneau(pluriel(liste.length, 'demande'), liste.length ? liste.map((x) => {
          const m = maison(x.maison_id);
          const s = SUIVANT[x.statut];
          return `<article class="reservation">
            <div class="reservation-haut"><span class="vignette">${image(m, 0, true)}</span><div>
              <div class="ligne-titre"><h3>${esc(x.nom)}</h3>${badge(x.statut)}</div>
              <p class="lieu">${esc(m.titre)}</p>
              <p class="date">Reçue le ${esc(dateCourte(x.created_at))}${x.date_souhaitee ? `. Visite souhaitée le ${esc(dateCourte(x.date_souhaitee))}` : ''}. Téléphone : ${esc(x.telephone)}</p>
              ${x.message ? `<q>${esc(x.message)}</q>` : ''}</div></div>
            <div class="actions">
              ${s ? `<button type="button" class="btn" data-suite="${esc(x.id)}" data-vers="${s[0]}">${s[1]}</button>` : ''}
              <a class="btn btn-contour" target="_blank" rel="noopener" href="${esc(lienWhatsApp(x.telephone, `Bonjour ${x.nom}, au sujet de votre demande de visite pour « ${m.titre} ».`))}">WhatsApp</a>
              ${x.client_id ? `<button type="button" class="lien" data-discuter="${esc(x.id)}">${icone('message', 14)}Messages</button>` : ''}
              ${s ? `<button type="button" class="lien discret" data-suite="${esc(x.id)}" data-vers="annulee">Annuler</button>` : ''}
            </div></article>`;
        }).join('') : '<p class="sous">Les demandes envoyées depuis le site s’afficheront ici.</p>')}`
    });
    zone.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.filtre) { filtreDemandes = b.dataset.filtre; rendre(); }
      else if (b.dataset.suite) {
        if (b.dataset.vers === 'annulee' && !(await confirmer('Annuler la demande', 'La visite sera marquée annulée.', 'Annuler la demande'))) return;
        await agir(() => DB.update('demandes', b.dataset.suite, { statut: b.dataset.vers }), 'Suivi mis à jour');
      } else if (b.dataset.discuter) {
        const x = d.demandes.find((y) => y.id === b.dataset.discuter);
        await E.discussion(x, moi, x.nom);
      }
    });
  }

  /* ---------- Messages ---------- */
  async function messages(id) {
    const fils = d.demandes.filter((x) => x.client_id && (x.message || d.messages.some((m) => m.demande_id === x.id)));
    const x = fils.find((y) => y.id === id) || fils[0];
    const zone = page('messages', {
      titre: 'Mes messages', sous: 'Vos échanges avec les personnes qui ont un compte.',
      corps: x ? `<div class="messagerie">
          <ul>${fils.map((y) => `<li><a href="#proprio-messages-${esc(y.id)}"${y === x ? ' aria-current="page"' : ''}><span class="avatar">${esc(U.initiales(y.nom))}</span><span><b>${esc(y.nom)}</b><small>${esc(maison(y.maison_id).titre)}</small></span></a></li>`).join('')}</ul>
          <section class="panneau"><div class="panneau-tete"><h2>${esc(x.nom)}</h2><a class="lien" href="#maison-${esc(x.maison_id)}">Voir l’annonce</a></div><div class="fil-messages"></div>${E.formMessage}</section>
        </div>` : '<div class="vide"><p>Les messages de vos visiteurs inscrits s’afficheront ici.</p></div>'
    });
    if (!x) return;
    const boite = zone.querySelector('.fil-messages');
    boite.innerHTML = E.bulles(await E.fil(x, moi), x, moi);
    E.brancherMessage(zone.querySelector('.ecrire'), x, moi, async () => { toast('Message envoyé'); await rendre(); });
  }

  /* ---------- Locataires et loyers ---------- */
  /* Mois par mois depuis le début du contrat (jusqu'à `plus` mois d'avenir). */
  function echeances(c, plus) {
    const auj = new Date();
    const courant = debutMois(auj);
    let fin = debutMois(auj, plus || 0);
    if (c.fin && debutMois(enDate(c.fin)) < fin) fin = debutMois(enDate(c.fin));
    let avance = C.AVANCE_COUVRE_PREMIERS_MOIS ? c.avance : 0;
    const liste = [];
    const depart = enDate(c.debut);
    for (let i = 0; i < 600; i++) {
      const mois = debutMois(depart, i);
      if (mois > fin) break;
      const couvert = Math.min(avance, c.loyer);
      avance -= couvert;
      const paye = d.paiements.filter((p) => p.contrat_id === c.id && p.mois === mois).reduce((s, p) => s + p.montant, 0);
      const reste = Math.max(0, c.loyer - couvert - paye);
      const retard = reste > 0 && (mois < courant || (mois === courant && auj.getDate() > C.JOUR_ECHEANCE));
      liste.push({ mois, couvert, paye, reste, retard });
    }
    return liste;
  }
  function etatLoyer(c) {
    const retards = echeances(c).filter((e) => e.retard);
    if (retards.length) return `<span class="badge badge-rouge">En retard : ${fcfa(retards.reduce((s, e) => s + e.reste, 0))}</span>`;
    if (!c.actif) return '<span class="badge badge-gris">Terminé</span>';
    const e = echeances(c).find((x) => x.mois === debutMois(new Date()));
    if (!e) return '<span class="badge badge-gris">Commence bientôt</span>';
    if (e.reste > 0) return `<span class="badge badge-orange">À payer ce mois : ${fcfa(e.reste)}</span>`;
    return `<span class="badge badge-vert-pale">${e.paye ? 'Payé ce mois' : 'Couvert par l’avance'}</span>`;
  }

  function loyers() {
    const ligne = (c) => {
      const doit = echeances(c, c.actif ? 3 : 0).some((e) => e.reste > 0);
      return `<li><div><p><b>${esc(locataire(c.locataire_id).nom)}</b> ${etatLoyer(c)}</p>
        <small>${esc(maison(c.maison_id).titre)}. ${fcfa(c.loyer)} par mois depuis le ${esc(dateFr(c.debut))}${c.fin ? ', terminé le ' + esc(dateFr(c.fin)) : ''}. Caution ${fcfa(c.caution)}, avance ${fcfa(c.avance)}.</small></div>
        <div class="actions">${doit ? `<button type="button" class="btn" data-payer="${esc(c.id)}">Enregistrer un paiement</button>` : ''}
        ${c.actif ? `<button type="button" class="lien rouge" data-terminer="${esc(c.id)}">Terminer le contrat</button>` : ''}</div></li>`;
    };
    const paiements = d.paiements.slice().sort((a, b) => String(b.paye_le).localeCompare(String(a.paye_le)));
    const actifs = d.contrats.filter((c) => c.actif);
    const finis = d.contrats.filter((c) => !c.actif);
    const zone = page('loyers', {
      titre: 'Locataires et loyers', sous: 'Contrats en cours, paiements reçus et reçus à remettre.',
      actions: '<button type="button" class="btn" data-contrat>Nouveau contrat</button>',
      corps: `${E.panneau('Contrats en cours', actifs.length ? `<ul class="lignes">${actifs.map(ligne).join('')}</ul>` : '<p class="sous">Aucun contrat en cours.</p>')}
        ${finis.length ? E.panneau('Contrats terminés', `<ul class="lignes">${finis.map(ligne).join('')}</ul>`) : ''}
        ${E.panneau('Paiements reçus', paiements.length ? `<ul class="lignes">${paiements.map((p) => {
          const c = d.contrats.find((x) => x.id === p.contrat_id) || {};
          return `<li><div><p><b>${fcfa(p.montant)}</b>, ${esc(moisFr(p.mois))}</p><small>${esc(locataire(c.locataire_id).nom)}. Payé le ${esc(dateFr(p.paye_le))} par ${esc(p.moyen)}.</small></div><button type="button" class="btn btn-contour" data-recu="${esc(p.id)}">Reçu</button></li>`;
        }).join('')}</ul>` : '<p class="sous">Aucun paiement enregistré.</p>')}`
    });
    zone.addEventListener('click', async (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.hasAttribute('data-contrat')) formulaireContrat();
      else if (t.dataset.payer) formulairePaiement(t.dataset.payer);
      else if (t.dataset.recu) recu(t.dataset.recu);
      else if (t.dataset.terminer) {
        const c = d.contrats.find((x) => x.id === t.dataset.terminer);
        if (await confirmer('Terminer le contrat', `Le contrat de ${locataire(c.locataire_id).nom} prend fin aujourd’hui et la maison redevient disponible.`, 'Terminer le contrat')) {
          const auj = DB.iso(new Date());
          await agir(() => DB.update('contrats', c.id, { actif: false, fin: auj < c.debut ? c.debut : auj }), 'Contrat terminé');
        }
      }
    });
  }

  function formulaireContrat() {
    const libres = d.maisons.filter((m) => !contratActif(m.id));
    if (!libres.length) { toast('Toutes vos maisons ont déjà un contrat en cours.', true); return; }
    const b = ouvrir('Nouveau contrat', `<form id="f-contrat">
      <label class="champ">Maison<select name="maison">${libres.map((m) => option(m.id, `${m.titre} (${m.commune})`)).join('')}</select></label>
      <label class="champ">Nom du locataire<input name="nom" required minlength="2" maxlength="80"></label>
      <div class="duo">
        <label class="champ">Téléphone<input name="telephone" type="tel" required maxlength="20"></label>
        <label class="champ">E-mail (facultatif)<input name="email" type="email" maxlength="120"></label>
        <label class="champ">Début du contrat<input name="debut" type="date" required value="${DB.iso(new Date())}"></label>
        <label class="champ">Loyer par mois (FCFA)<input name="loyer" type="number" inputmode="numeric" required min="1"></label>
        <label class="champ">Caution (mois)<input name="caution_mois" type="number" required min="0" max="2" step="1"></label>
        <label class="champ">Avance (mois)<input name="avance_mois" type="number" required min="0" max="2" step="1"></label>
      </div>
      <p id="total-entree" aria-live="polite"></p>
      <p class="erreur-form" role="alert"></p>
      <button type="submit" class="btn large-btn">Créer le contrat</button>
    </form>`);
    const form = b.querySelector('#f-contrat');
    const total = () => {
      const k = Number(form.caution_mois.value);
      const a = Number(form.avance_mois.value);
      form.querySelector('.erreur-form').textContent = k > 2 || a > 2 ? 'La caution et l’avance sont limitées à deux mois de loyer chacune.' : '';
      b.querySelector('#total-entree').textContent = `À encaisser à l’entrée : ${fcfa((k + a) * Number(form.loyer.value))}`;
    };
    const remplir = () => {
      const m = maison(form.maison.value);
      form.loyer.value = m.loyer;
      form.caution_mois.value = m.caution_mois;
      form.avance_mois.value = m.avance_mois;
      total();
    };
    form.maison.addEventListener('change', remplir);
    form.addEventListener('input', total);
    remplir();
    surEnvoi(form, async (v) => {
      const loyer = Math.round(Number(v.loyer));
      const loc = await DB.insert('locataires', { proprietaire_id: moi.id, nom: v.nom.trim(), telephone: v.telephone.trim(), email: v.email.trim() });
      try {
        await DB.insert('contrats', { maison_id: v.maison, locataire_id: loc.id, debut: v.debut, fin: null, loyer, caution: loyer * Number(v.caution_mois), avance: loyer * Number(v.avance_mois), actif: true });
      } catch (err) {
        await DB.remove('locataires', loc.id).catch(() => {});
        throw err;
      }
      fermer();
      toast('Contrat créé : la maison est marquée louée');
      await rendre();
    });
  }

  function formulairePaiement(contratId) {
    const c = d.contrats.find((x) => x.id === contratId);
    const dus = echeances(c, c.actif ? 3 : 0).filter((e) => e.reste > 0);
    const b = ouvrir('Enregistrer un paiement', `<form id="f-paiement">
      <p><b>${esc(locataire(c.locataire_id).nom)}</b>, ${esc(maison(c.maison_id).titre)}</p>
      <label class="champ">Loyer du mois de<select name="mois">${dus.map((e) => option(e.mois, `${moisFr(e.mois)} : reste ${fcfa(e.reste)}`)).join('')}</select></label>
      <label class="champ">Montant reçu (FCFA)<input name="montant" type="number" inputmode="numeric" required min="1"></label>
      <label class="champ">Moyen de paiement<select name="moyen">${MOYENS.map((x) => option(x, x)).join('')}</select></label>
      <label class="champ">Payé le<input name="paye_le" type="date" required value="${DB.iso(new Date())}" max="${DB.iso(new Date())}"></label>
      <p class="erreur-form" role="alert"></p>
      <button type="submit" class="btn large-btn">Enregistrer le paiement</button>
    </form>`);
    const form = b.querySelector('#f-paiement');
    const remplir = () => {
      const reste = dus.find((e) => e.mois === form.mois.value).reste;
      form.montant.value = reste;
      form.montant.max = reste;
    };
    form.mois.addEventListener('change', remplir);
    remplir();
    surEnvoi(form, async (v) => {
      const p = await DB.insert('paiements', { contrat_id: c.id, mois: v.mois, montant: Math.round(Number(v.montant)), moyen: v.moyen, paye_le: v.paye_le });
      await rendre();
      recu(p.id);
      toast('Paiement enregistré');
    });
  }

  function recu(paiementId) {
    const p = d.paiements.find((x) => x.id === paiementId);
    const c = d.contrats.find((x) => x.id === p.contrat_id);
    const m = maison(c.maison_id);
    const e = echeances(c, 12).find((x) => x.mois === p.mois);
    const html = `<article class="recu">
      ${DB.demo ? '<p class="sans-valeur">Exemple de démonstration, sans valeur</p>' : ''}
      <h3>Reçu de loyer</h3>
      <p>N° ${esc(String(p.id).slice(0, 8).toUpperCase())}</p>
      <p>Reçu de <strong>${esc(locataire(c.locataire_id).nom)}</strong> la somme de <strong>${fcfa(p.montant)}</strong>,
      pour le loyer de ${esc(moisFr(p.mois))} du logement « ${esc(m.titre)} », ${esc(lieu(m))}.</p>
      <p>Payé le ${esc(dateFr(p.paye_le))} par ${esc(p.moyen)}. Reste dû pour ce mois : ${fcfa(e ? e.reste : 0)}.</p>
      <p class="signature">Signature du bailleur</p>
    </article>`;
    const b = ouvrir('Reçu', `${html}${encadre
      ? '<p class="sous">L’impression et le PDF fonctionnent sur le site mis en ligne.</p>'
      : '<button type="button" class="btn large-btn" id="imprimer">Imprimer ou enregistrer en PDF</button>'}`);
    b.querySelector('#imprimer')?.addEventListener('click', () => {
      document.getElementById('impression').innerHTML = html;
      window.print();
    });
  }

  async function afficher(ctx) {
    moi = ctx.moi;
    if (ctx.section === 'profil') { E.profil('proprio', moi); return; }
    await charger();
    if (ctx.section === 'annonces') {
      brancherAnnonces(page('annonces', { titre: 'Mes annonces', sous: pluriel(d.maisons.length, 'logement'), actions: publierBouton, corps: E.panneau('Toutes mes annonces', tableAnnonces(d.maisons, true)) }));
    } else if (ctx.section === 'publier') publier(ctx.arg);
    else if (ctx.section === 'reservations') reservations();
    else if (ctx.section === 'messages') await messages(ctx.arg);
    else if (ctx.section === 'loyers') loyers();
    else tableauDeBord();
  }

  window.Proprio = { afficher };
})();
