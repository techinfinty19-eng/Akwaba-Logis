// Site public : accueil, annonces, fiche d'un bien, compte et pages d'information.
(function () {
  'use strict';
  const U = window.UI;
  const { esc, fcfa, dateFr, icone, badge, carte, image, lieu, initiales, pluriel, toast, ouvrir, lienWhatsApp, surEnvoi } = U;
  const DB = window.DB;
  const C = window.CONFIG;
  const zone = () => document.getElementById('contenu');
  const aller = (h) => { if (location.hash === '#' + h) window.App.rendre(); else location.hash = h; };

  const TYPES = ['Studio', 'Appartement', 'Maison', 'Villa'];
  const VIDES = { q: '', ville: '', commune: '', types: [], max: '', chambres: '', louees: false, tri: 'recent' };
  const filtres = Object.assign({}, VIDES, { types: [] });
  let affichees = 9;
  const filtrer = (patch) => { Object.assign(filtres, VIDES, { types: [] }, patch); affichees = 9; };

  const visible = (m) => m.validation === 'publiee' && m.en_ligne;
  const publiees = async () => (await DB.list('maisons')).filter(visible);
  const parCommune = (liste) => {
    const n = {};
    liste.forEach((m) => { n[m.commune] = (n[m.commune] || 0) + 1; });
    return Object.entries(n).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };

  /* ---------- Favoris : sur le compte si connecté, sinon sur l'appareil ---------- */
  const CLE_FAV = 'akwaba-favoris';
  const favLocaux = () => { try { return JSON.parse(localStorage.getItem(CLE_FAV)) || []; } catch (e) { return memoire; } };
  let memoire = [];
  const garder = (l) => { memoire = l; try { localStorage.setItem(CLE_FAV, JSON.stringify(l)); } catch (e) { /* mémoire seulement */ } };
  async function favoris(moi) {
    if (!moi) return new Set(favLocaux());
    return new Set((await DB.list('favoris')).filter((f) => f.client_id === moi.id).map((f) => f.maison_id));
  }
  async function basculer(id, moi) {
    if (!moi) {
      const l = favLocaux();
      const actif = !l.includes(id);
      garder(actif ? l.concat(id) : l.filter((x) => x !== id));
      return actif;
    }
    const f = (await DB.list('favoris')).find((x) => x.client_id === moi.id && x.maison_id === id);
    if (f) { await DB.remove('favoris', f.id); return false; }
    await DB.insert('favoris', { client_id: moi.id, maison_id: id });
    return true;
  }
  // Un seul écouteur pour tous les cœurs de la page.
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-favori]');
    if (!b) return;
    e.preventDefault();
    try {
      const actif = await basculer(b.dataset.favori, window.App.moi);
      document.querySelectorAll(`[data-favori="${CSS.escape(b.dataset.favori)}"]`).forEach((x) => x.setAttribute('aria-pressed', actif));
      toast(actif ? 'Ajouté à vos favoris' : 'Retiré de vos favoris');
      if (b.closest('[data-liste-favoris]')) window.App.rendre();
    } catch (err) { toast(err.message, true); }
  });

  const grille = (liste, fav, classe) => `<div class="grille ${classe || ''}">${liste.map((m) => carte(m, fav.has(m.id))).join('')}</div>`;

  /* ---------- Accueil ---------- */
  const BUDGETS = [100000, 200000, 300000, 500000, 750000, 1000000];
  const option = (v, t, choisi) => `<option value="${esc(v)}"${String(choisi) === String(v) ? ' selected' : ''}>${esc(t)}</option>`;

  async function accueil(ctx) {
    const [liste, fav] = await Promise.all([publiees(), favoris(ctx.moi)]);
    const libres = liste.filter((m) => m.statut !== 'louee').sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const communes = parCommune(libres);
    // Tant qu'aucune maison n'est publiée, la recherche propose toutes les communes.
    const choix = communes.length ? communes.map(([c]) => c) : (await DB.list('zones')).map((z) => z.nom).sort((a, b) => a.localeCompare(b));
    const seg = (nom, label, ic, options) => `<label class="segment">${icone(ic, 20)}<span><small>${label}</small><select name="${nom}">${options}</select></span></label>`;

    zone().innerHTML = `
    <section class="hero">
      <div class="hero-contenu large">
        <h1>Trouvez votre<br><em>maison idéale</em><br>à <em>louer</em> <span class="bureau">en Côte d’Ivoire</span></h1>
        <p class="bureau">Des logements de qualité, pour tous vos besoins, en toute confiance.</p>
        <form class="recherche" id="recherche" role="search">
          ${seg('commune', 'Ville ou commune', 'pin', option('', 'Toutes les villes', '') + choix.map((c) => option(c, c)).join(''))}
          ${seg('type', 'Type de bien', 'maison', option('', 'Tous les types', '') + TYPES.map((t) => option(t, t)).join(''))}
          <span class="bureau-seg">${seg('max', 'Budget maximum', 'reglages', option('', 'Votre budget', '') + BUDGETS.map((v) => option(v, fcfa(v))).join(''))}</span>
          <button type="submit" class="btn btn-grand">Rechercher</button>
        </form>
        ${communes.length ? `<div class="puces bureau"><span>Recherches fréquentes :</span>${communes.slice(0, 5).map(([c]) => `<button type="button" data-commune="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
      </div>
    </section>
    <section class="garanties"><div class="large">${C.GARANTIES.map(([ic, t, s]) => `<div><span class="rond">${icone(ic, 24)}</span><p><b>${esc(t)}</b><small>${esc(s)}</small></p></div>`).join('')}</div></section>
    <section class="large section">
      <div class="titre-section"><div><h2><span class="bureau">Les dernières maisons à louer</span><span class="mobile">Dernières annonces</span></h2><p>Les annonces les plus récentes, vérifiées avant publication.</p></div>
        ${libres.length ? '<a class="btn btn-contour" href="#annonces"><span class="bureau">Voir toutes les annonces</span><span class="mobile">Tout voir</span></a>' : ''}</div>
      ${libres.length ? grille(libres.slice(0, 3), fav) : '<div class="vide"><p>Aucune maison publiée pour le moment. Les premières annonces apparaîtront ici après relecture.</p></div>'}
    </section>
    ${communes.length ? `<section class="large section">
      <h2>Explorez par commune</h2>
      <div class="communes">${communes.slice(0, 4).map(([c, n]) => {
        const m = libres.find((x) => x.commune === c);
        return `<button type="button" data-commune="${esc(c)}">${image(m, 0, true)}<span><b>${esc(c)}</b><small>${pluriel(n, 'logement')}</small></span></button>`;
      }).join('')}</div>
    </section>` : ''}
    <section class="large section dernier">
      <div class="encart">
        <div><h2>Vous avez une maison à louer ?</h2><p>Publiez votre annonce, recevez les demandes de visite et suivez vos locations au même endroit.</p>
          <a class="btn" href="#proprio-publier">Publier une annonce</a></div>
        <img src="assets/img/living.webp" alt="" loading="lazy">
      </div>
    </section>`;

    document.getElementById('recherche').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      filtrer({ commune: v.commune, types: v.type ? [v.type] : [], max: v.max });
      aller('annonces');
    });
    zone().querySelectorAll('[data-commune]').forEach((b) => b.addEventListener('click', () => { filtrer({ commune: b.dataset.commune }); aller('annonces'); }));
  }

  /* ---------- Annonces ---------- */
  const MAX_PRIX = 1500000;
  const sansAccent = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function selection(liste) {
    const q = sansAccent(filtres.q.trim());
    return liste.filter((m) =>
      (filtres.louees || m.statut !== 'louee') &&
      (!q || sansAccent([m.titre, m.commune, m.quartier, m.ville, m.type].join(' ')).includes(q)) &&
      (!filtres.ville || m.ville === filtres.ville) &&
      (!filtres.commune || m.commune === filtres.commune) &&
      (!filtres.types.length || filtres.types.includes(m.type)) &&
      (!filtres.max || m.loyer <= Number(filtres.max)) &&
      (!filtres.chambres || (filtres.chambres === '4' ? m.chambres >= 4 : m.chambres === Number(filtres.chambres))))
      .sort((a, b) => (filtres.tri === 'prix' ? a.loyer - b.loyer : filtres.tri === 'prix-desc' ? b.loyer - a.loyer : String(b.created_at).localeCompare(String(a.created_at))));
  }
  function resume() {
    const r = [];
    if (filtres.q) r.push(['q', `« ${filtres.q} »`]);
    if (filtres.ville) r.push(['ville', filtres.ville]);
    if (filtres.commune) r.push(['commune', filtres.commune]);
    filtres.types.forEach((t) => r.push(['type:' + t, t]));
    if (filtres.max) r.push(['max', 'Jusqu’à ' + fcfa(Number(filtres.max))]);
    if (filtres.chambres) r.push(['chambres', filtres.chambres === '4' ? '4 chambres et plus' : pluriel(Number(filtres.chambres), 'chambre')]);
    return r;
  }

  const CLE_REC = 'akwaba-recherches';
  const recherches = () => { try { return JSON.parse(localStorage.getItem(CLE_REC)) || []; } catch (e) { return []; } };
  const garderRecherches = (l) => { try { localStorage.setItem(CLE_REC, JSON.stringify(l)); } catch (e) { /* ignore */ } };

  async function annonces(ctx) {
    const [liste, fav] = await Promise.all([publiees(), favoris(ctx.moi)]);
    const uniques = (k, l) => [...new Set(l.map((m) => m[k]))].sort((a, b) => a.localeCompare(b));
    const villes = uniques('ville', liste);

    zone().innerHTML = `<div class="large liste-page">
      <div class="liste-tete">
        <div><h1>Nos maisons à louer</h1><p>Découvrez notre sélection de logements</p></div>
        <label class="champ tri">Trier par<select id="tri">${option('recent', 'Plus récent', filtres.tri)}${option('prix', 'Loyer croissant', filtres.tri)}${option('prix-desc', 'Loyer décroissant', filtres.tri)}</select></label>
      </div>
      <div class="barre-mobile">
        <label class="saisie">${icone('loupe', 18)}<input type="search" id="q-mobile" placeholder="Commune, quartier…" value="${esc(filtres.q)}" aria-label="Rechercher"></label>
        <button type="button" class="btn-filtres" id="ouvrir-filtres" aria-controls="filtres" aria-expanded="false" aria-label="Filtres">${icone('reglages', 20)}</button>
      </div>
      <div class="liste-corps">
        <form class="filtres" id="filtres" aria-label="Filtres">
          <div class="filtres-tete"><h2>Filtres</h2><button type="button" class="lien" id="effacer">Réinitialiser</button></div>
          <label class="champ filtre-q">Mot clé<input type="search" name="q" placeholder="Quartier, titre…" value="${esc(filtres.q)}"></label>
          <label class="champ">Ville<select name="ville">${option('', 'Toutes les villes', filtres.ville)}${villes.map((v) => option(v, v, filtres.ville)).join('')}</select></label>
          <label class="champ">Commune<select name="commune">${option('', 'Toutes les communes', filtres.commune)}${uniques('commune', liste).map((v) => option(v, v, filtres.commune)).join('')}</select></label>
          <fieldset><legend>Type de bien</legend>${TYPES.map((t) => `<label class="coche"><input type="checkbox" name="types" value="${t}"${filtres.types.includes(t) ? ' checked' : ''}>${t}</label>`).join('')}</fieldset>
          <label class="champ">Prix maximum par mois<input type="range" name="max" min="50000" max="${MAX_PRIX}" step="25000" value="${filtres.max || MAX_PRIX}"><output id="max-lu"></output></label>
          <fieldset><legend>Chambres</legend><div class="choix">${[['', 'Toutes'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4+']].map(([v, t]) => `<label><input type="radio" name="chambres" value="${v}"${filtres.chambres === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
          <label class="coche"><input type="checkbox" name="louees"${filtres.louees ? ' checked' : ''}>Voir aussi les maisons louées</label>
          <button type="button" class="btn voir-resultats" id="voir-resultats">Voir les résultats</button>
        </form>
        <div>
          <div class="resultats-tete"><h2 id="compte" aria-live="polite"></h2><div class="etiquettes" id="etiquettes"></div></div>
          <div id="resultats"></div>
        </div>
      </div></div>`;

    const form = document.getElementById('filtres');
    const lu = () => { document.getElementById('max-lu').textContent = filtres.max ? '0 à ' + fcfa(Number(filtres.max)) : 'Sans limite'; };
    function peindre() {
      const r = selection(liste);
      lu();
      document.getElementById('compte').textContent = r.length ? pluriel(r.length, 'logement disponible', 'logements disponibles') : liste.length ? 'Aucun logement ne correspond' : 'Aucune maison publiée pour le moment';
      const et = resume();
      document.getElementById('etiquettes').innerHTML = et.map(([k, t]) => `<button type="button" data-oter="${esc(k)}">${esc(t)} ${icone('croix', 12)}</button>`).join('')
        + (et.length && ctx.moi ? '<button type="button" class="lien" id="garder">Enregistrer la recherche</button>' : '');
      document.getElementById('resultats').innerHTML = r.length
        ? grille(r.slice(0, affichees), fav, 'grille-serree') + (r.length > affichees ? '<p class="centre"><button type="button" class="btn btn-contour" id="plus">Afficher plus</button></p>' : '')
        : liste.length ? '<div class="vide"><p>Élargissez votre recherche : une autre commune ou un loyer plus élevé.</p></div>'
          : '<div class="vide"><p>Vous avez une maison à louer ? Publiez la première annonce.</p><a class="btn" href="#proprio-publier">Publier une annonce</a></div>';
    }
    const relire = () => {
      const d = new FormData(form);
      Object.assign(filtres, {
        q: d.get('q'), ville: d.get('ville'), commune: d.get('commune'), types: d.getAll('types'),
        max: Number(d.get('max')) >= MAX_PRIX ? '' : d.get('max'), chambres: d.get('chambres') || '', louees: d.has('louees')
      });
      affichees = 9;
      peindre();
    };
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('input', relire);
    document.getElementById('q-mobile').addEventListener('input', (e) => { form.q.value = e.target.value; relire(); });
    document.getElementById('tri').addEventListener('change', (e) => { filtres.tri = e.target.value; peindre(); });
    document.getElementById('effacer').addEventListener('click', () => { filtrer({}); window.App.rendre(); });
    const bascule = document.getElementById('ouvrir-filtres');
    const montrer = (oui) => { form.classList.toggle('ouverts', oui); bascule.setAttribute('aria-expanded', oui); };
    bascule.addEventListener('click', () => montrer(!form.classList.contains('ouverts')));
    document.getElementById('voir-resultats').addEventListener('click', () => { montrer(false); document.getElementById('compte').scrollIntoView({ block: 'center' }); });
    zone().querySelector('.liste-corps').addEventListener('click', (e) => {
      const o = e.target.closest('[data-oter]');
      if (o) {
        const [cle, val] = o.dataset.oter.split(':');
        filtrer(Object.assign({}, filtres, cle === 'type' ? { types: filtres.types.filter((t) => t !== val) } : { [cle]: '' }));
        window.App.rendre();
      } else if (e.target.id === 'plus') { affichees += 9; peindre(); }
      else if (e.target.id === 'garder') {
        const { q, ville, commune, types, max, chambres } = filtres;
        const l = recherches().filter((x) => x.client !== ctx.moi.id || JSON.stringify(x.filtres) !== JSON.stringify({ q, ville, commune, types, max, chambres }));
        garderRecherches(l.concat({ id: DB.uid(), client: ctx.moi.id, nom: resume().map((x) => x[1]).join(', '), filtres: { q, ville, commune, types, max, chambres } }));
        toast('Recherche enregistrée dans « Mes recherches »');
      }
    });
    peindre();
  }

  /* ---------- Fiche d'un bien ---------- */
  function demanderVisite(m, moi) {
    const auj = DB.iso(new Date());
    const b = ouvrir('Demander une visite', `<form id="visite" novalidate>
      <p class="sous">${esc(m.titre)}, ${esc(lieu(m))}</p>
      <label class="champ">Votre nom<input name="nom" autocomplete="name" maxlength="80" value="${esc(moi ? moi.nom : '')}"></label>
      <label class="champ">Votre téléphone<input name="telephone" type="tel" autocomplete="tel" placeholder="07 00 00 00 00" maxlength="20" value="${esc(moi ? moi.telephone : '')}"></label>
      <label class="champ">Date souhaitée (facultatif)<input name="date" type="date" min="${auj}"></label>
      <label class="champ">Message (facultatif)<textarea name="message" rows="3" maxlength="600"></textarea></label>
      <label class="piege" aria-hidden="true">Ne pas remplir<input name="site_web" tabindex="-1" autocomplete="off"></label>
      <p class="erreur-form" role="alert"></p>
      <button type="submit" class="btn large-btn">Envoyer la demande</button>
    </form>`);
    const form = b.querySelector('#visite');
    surEnvoi(form, async (v) => {
      const nom = v.nom.trim();
      const tel = v.telephone.trim();
      if (nom.length < 2) throw new Error('Indiquez votre nom.');
      if (!/^[0-9+ ().-]{8,20}$/.test(tel)) throw new Error('Indiquez un numéro de téléphone valide, par exemple 07 00 00 00 00.');
      if (v.date && v.date < auj) throw new Error('Choisissez une date à partir d’aujourd’hui.');
      if (!v.site_web) await DB.insert('demandes', { maison_id: m.id, client_id: moi ? moi.id : null, nom, telephone: tel, date_souhaitee: v.date || null, message: v.message.trim(), statut: 'nouvelle' });
      form.innerHTML = `<p><b>Demande envoyée.</b> Le propriétaire vous appellera au ${esc(tel)} pour fixer la visite.</p>
        ${moi && moi.role === 'client' ? '<a class="btn large-btn" href="#client-reservations">Suivre ma demande</a>'
          : moi ? '' : '<p class="sous">Créez un compte pour suivre vos prochaines demandes.</p><a class="btn large-btn" href="#inscription">Créer un compte</a>'}`;
    });
  }

  function signaler(m, moi) {
    const b = ouvrir('Signaler cette annonce', `<form id="signal">
      <label class="champ">Problème<select name="motif">${['Argent demandé avant la visite', 'Photos qui ne correspondent pas', 'Logement déjà loué', 'Annonce publiée en double', 'Autre'].map((x) => option(x, x)).join('')}</select></label>
      <label class="champ">Précisions (facultatif)<textarea name="detail" rows="3" maxlength="600"></textarea></label>
      <p class="erreur-form" role="alert"></p>
      <button type="submit" class="btn large-btn">Envoyer le signalement</button></form>`);
    const form = b.querySelector('#signal');
    surEnvoi(form, async (v) => {
      await DB.insert('signalements', { maison_id: m.id, auteur_id: moi ? moi.id : null, motif: v.motif, detail: v.detail.trim(), statut: 'ouvert' });
      U.fermer();
      toast('Signalement envoyé à l’équipe');
    });
  }

  function galerie(m, depart) {
    let i = depart;
    const b = ouvrir('Photos', '<div class="visionneuse"><img alt=""><div class="actions"><button type="button" class="btn btn-contour" data-pas="-1">Précédente</button><span></span><button type="button" class="btn btn-contour" data-pas="1">Suivante</button></div></div>');
    const voir = () => {
      const img = b.querySelector('img');
      img.src = DB.photo(m.photos[i]);
      img.alt = `Photo ${i + 1} : ${m.titre}`;
      b.querySelector('.visionneuse span').textContent = `${i + 1} sur ${m.photos.length}`;
    };
    b.querySelectorAll('[data-pas]').forEach((x) => x.addEventListener('click', () => { i = (i + Number(x.dataset.pas) + m.photos.length) % m.photos.length; voir(); }));
    voir();
  }

  async function fiche(ctx) {
    const [toutes, fav] = await Promise.all([DB.list('maisons'), favoris(ctx.moi)]);
    const m = toutes.find((x) => x.id === ctx.arg);
    const autorise = m && (visible(m) || (ctx.moi && (ctx.moi.role === 'admin' || ctx.moi.id === m.proprietaire_id)));
    if (!autorise) {
      zone().innerHTML = '<div class="large page"><h1>Annonce introuvable</h1><p>Elle n’est plus proposée.</p><a class="btn" href="#annonces">Voir les maisons</a></div>';
      return;
    }
    const a = (await DB.annonceur(m.id)) || { nom: 'Propriétaire', telephone: '', verifie: false };
    const similaires = toutes.filter((x) => visible(x) && x.id !== m.id && x.statut !== 'louee')
      .sort((x, y) => (y.commune === m.commune) - (x.commune === m.commune) || Math.abs(x.loyer - m.loyer) - Math.abs(y.loyer - m.loyer)).slice(0, 3);
    const avance = m.loyer * m.avance_mois;
    const caution = m.loyer * m.caution_mois;
    const louee = m.statut === 'louee';
    const dispo = louee ? 'Actuellement louée' : m.libre_le && m.libre_le > DB.iso(new Date()) ? `Disponible à partir du ${dateFr(m.libre_le)}` : 'Disponible maintenant';
    const texte = `Bonjour, je suis intéressé(e) par « ${m.titre} » (${lieu(m)}), ${fcfa(m.loyer)} par mois. Est-elle toujours libre ?`;
    const chiffre = (ic, v, t) => `<div>${icone(ic, 24)}<p><b>${v}</b><small>${t}</small></p></div>`;
    const reste = m.photos.length - 4;
    const miniatures = m.photos.slice(1, 4);

    zone().innerHTML = `<div class="large fiche-page">
      <a class="retour-mobile" href="#annonces" aria-label="Retour aux annonces">${icone('gauche', 20)}</a>
      <div class="fil">
        <nav aria-label="Fil d’Ariane"><a href="#accueil">Accueil</a>${icone('droite', 12)}<a href="#annonces">Annonces</a>${icone('droite', 12)}<span>${esc(m.titre)}</span></nav>
        <button type="button" class="lien discret" id="signaler">${icone('drapeau', 14)}Signaler cette annonce</button>
      </div>
      <div class="galerie ${miniatures.length ? '' : 'seule'} n${miniatures.length}">
        <button type="button" class="principale" data-voir="0">${image(m, 0, false, 'Photo 1 : ' + m.titre)}${m.photos.length ? `<span class="compteur">${icone('photo', 16)}1 sur ${m.photos.length} photos</span>` : ''}</button>
        ${miniatures.length ? `<div class="miniatures">${miniatures.map((p, i) => `<button type="button" data-voir="${i + 1}" aria-label="Photo ${i + 2}">${image(m, i + 1, true)}${i === 2 && reste > 0 ? `<span class="plus-photos">+ ${reste} photos</span>` : ''}</button>`).join('')}</div>` : ''}
        <button type="button" class="favori favori-mobile" data-favori="${esc(m.id)}" aria-pressed="${fav.has(m.id)}" aria-label="Favori">${icone('coeur', 18)}</button>
      </div>
      <div class="fiche-colonnes">
        <div class="fiche-infos">
          <div>
            <div class="badges">${badge(m.statut)}${m.validation === 'publiee' ? badge('publiee', 'Annonce vérifiée') : badge(m.validation)}</div>
            <h1>${esc(m.titre)}</h1>
            <p class="lieu">${icone('pin', 16)}${esc(lieu(m))}</p>
          </div>
          <div class="chiffres">
            ${chiffre('lit', m.chambres, m.chambres > 1 ? 'Chambres' : 'Chambre')}
            ${chiffre('douche', m.douches, m.douches > 1 ? 'Salles de bain' : 'Salle de bain')}
            ${chiffre('auto', m.garages, m.garages > 1 ? 'Garages' : 'Garage')}
            ${m.surface ? chiffre('surface', m.surface + ' m²', 'Surface') : ''}
          </div>
          ${m.description ? `<section><h2>Description</h2><p>${esc(m.description)}</p></section>` : ''}
          ${m.equipements.length ? `<section><h2>Équipements</h2><ul class="equipements">${m.equipements.map((e) => `<li>${icone('coche', 16)}${esc(e)}</li>`).join('')}</ul></section>` : ''}
          <section><h2>Le quartier</h2><p>${esc([m.quartier, m.commune].filter(Boolean).join(', '))}. L’adresse exacte vous est communiquée dès que la visite est confirmée.</p></section>
        </div>
        <aside>
          <div class="carte-prix">
            <p class="prix-grand"><strong>${fcfa(m.loyer)}</strong> / mois</p>
            <p class="dispo${louee ? ' non' : ''}">${icone('agenda', 16)}${esc(dispo)}</p>
            <div class="entree"><h3>À prévoir à l’entrée</h3>
              <dl><div><dt>Avance (${m.avance_mois} mois)</dt><dd>${fcfa(avance)}</dd></div>
              <div><dt>Caution (${m.caution_mois} mois)</dt><dd>${fcfa(caution)}</dd></div>
              <div class="total"><dt>Total à l’entrée</dt><dd>${fcfa(avance + caution)}</dd></div></dl></div>
            ${louee ? '<a class="btn large-btn" href="#annonces">Voir les maisons libres</a>' : '<button type="button" class="btn large-btn" data-visite>Demander une visite</button>'}
            ${a.telephone && a.telephone.replace(/\D/g, '').replace(/^225/, '').replace(/0/g, '')
              ? `<a class="btn btn-contour large-btn" target="_blank" rel="noopener" href="${esc(lienWhatsApp(a.telephone, texte))}">Contacter le propriétaire</a>`
              : '<button type="button" class="btn btn-contour large-btn" data-contacter>Contacter le propriétaire</button>'}
            <button type="button" class="lien favori-texte" data-favori="${esc(m.id)}" aria-pressed="${fav.has(m.id)}">${icone('coeur', 16)}<span class="f-non">Ajouter aux favoris</span><span class="f-oui">Dans vos favoris</span></button>
          </div>
          <div class="proprietaire"><span class="avatar">${esc(initiales(a.nom))}</span>
            <p><b>${esc(a.nom)}</b><small>${a.verifie ? 'Propriétaire, identité vérifiée' : 'Propriétaire'}</small></p></div>
          <p class="conseil">${icone('bouclier', 22)}Ne versez aucun argent avant d’avoir visité le logement et signé le contrat.</p>
        </aside>
      </div>
      ${similaires.length ? `<section class="similaires"><h2>Annonces similaires</h2>${grille(similaires, fav)}</section>` : ''}
      ${louee ? '' : `<div class="barre-achat"><p><b>${fcfa(m.loyer)}</b><small>par mois</small></p><button type="button" class="btn" data-visite>Demander une visite</button></div>`}
    </div>`;

    zone().querySelectorAll('[data-visite]').forEach((x) => x.addEventListener('click', () => demanderVisite(m, ctx.moi)));
    zone().querySelectorAll('[data-voir]').forEach((x) => x.addEventListener('click', () => m.photos.length && galerie(m, Number(x.dataset.voir))));
    document.getElementById('signaler').addEventListener('click', () => signaler(m, ctx.moi));
    zone().querySelector('[data-contacter]')?.addEventListener('click', () => {
      ouvrir('Contacter le propriétaire', `<p>Envoyez une demande de visite avec votre message : le propriétaire vous rappelle.</p><button type="button" class="btn large-btn" id="vers-visite">Écrire ma demande</button>`);
      document.getElementById('vers-visite').addEventListener('click', () => demanderVisite(m, ctx.moi));
    });
  }

  /* ---------- Connexion et inscription ---------- */
  const espaceDe = (p) => (p.role === 'admin' ? 'admin' : p.role === 'proprietaire' ? 'proprio' : 'client');
  async function apresConnexion() {
    const moi = await DB.moi();
    if (!moi) return;
    // Les favoris choisis avant la connexion suivent le compte.
    const locaux = favLocaux();
    if (locaux.length && moi.role === 'client') {
      const deja = await favoris(moi);
      for (const id of locaux) if (!deja.has(id)) await DB.insert('favoris', { client_id: moi.id, maison_id: id }).catch(() => {});
      garder([]);
    }
    const suite = window.App.retour;
    window.App.retour = '';
    aller(suite && suite.startsWith(espaceDe(moi)) ? suite : espaceDe(moi));
  }

  function compte(ctx, inscription) {
    if (ctx.moi) { aller(espaceDe(ctx.moi)); return; }
    const role = (v, ic, t, s, on) => `<label class="role"><input type="radio" name="role" value="${v}"${on ? ' checked' : ''}><span>${icone(ic, 24)}<b>${t}</b><small>${s}</small></span></label>`;
    const proprio = String(window.App.retour || '').startsWith('proprio');
    zone().innerHTML = `<div class="compte">
      <div class="compte-visuel"><p><b>${esc(C.NOM)}, plus qu’un logement, un chez-vous !</b><span>Trouvez votre chez-vous, en toute confiance !</span></p></div>
      <div class="compte-form">
        <div>
          ${U.logo(false)}
          <h1>${inscription ? 'Créez votre compte' : 'Content de vous revoir'}</h1>
          <nav class="bascule" aria-label="Compte"><a href="#inscription"${inscription ? ' aria-current="page"' : ''}>S’inscrire</a><a href="#connexion"${inscription ? '' : ' aria-current="page"'}>Se connecter</a></nav>
          ${DB.demo ? `<div class="demo-acces"><p>Démonstration : entrez sans mot de passe.</p><div>
            <button type="button" class="btn btn-contour" data-demo="client">Client</button>
            <button type="button" class="btn btn-contour" data-demo="proprietaire">Propriétaire</button>
            <button type="button" class="btn btn-contour" data-demo="admin">Admin</button></div></div>` : ''}
          <form id="compte" novalidate>
            ${inscription ? `<fieldset class="roles"><legend class="sr">Je suis</legend>
              ${role('client', 'loupe', 'Je cherche un logement', 'Favoris et visites', !proprio)}
              ${role('proprietaire', 'maison', 'Je suis propriétaire', 'Publier mes annonces', proprio)}</fieldset>
              <label class="champ">Nom complet<input name="nom" autocomplete="name" maxlength="80"></label>
              <label class="champ">Numéro de téléphone<input name="telephone" type="tel" autocomplete="tel" placeholder="07 00 00 00 00" maxlength="20"></label>` : ''}
            <label class="champ">Adresse e-mail<input name="email" type="email" autocomplete="${inscription ? 'email' : 'username'}" maxlength="120"></label>
            ${DB.demo ? '' : `<label class="champ">Mot de passe<input name="mdp" type="password" autocomplete="${inscription ? 'new-password' : 'current-password'}" placeholder="${inscription ? '8 caractères minimum' : ''}"></label>`}
            ${inscription ? '<label class="coche"><input type="checkbox" name="accord"><span>J’accepte les <a href="#conditions">conditions</a> et la <a href="#confidentialite">politique de confidentialité</a></span></label>' : ''}
            <p class="erreur-form" role="alert"></p>
            <button type="submit" class="btn large-btn">${inscription ? 'Créer mon compte' : 'Se connecter'}</button>
          </form>
        </div>
      </div></div>`;
    zone().querySelectorAll('[data-demo]').forEach((b) => b.addEventListener('click', async () => { await DB.connexionDemo(b.dataset.demo); await apresConnexion(); }));
    const form = document.getElementById('compte');
    surEnvoi(form, async (v) => {
      const email = v.email.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Indiquez une adresse e-mail valide.');
      if (!inscription) { await DB.connexion(email, v.mdp); await apresConnexion(); return; }
      if (v.nom.trim().length < 2) throw new Error('Indiquez votre nom complet.');
      if (!/^[0-9+ ().-]{8,20}$/.test(v.telephone.trim())) throw new Error('Indiquez un numéro de téléphone valide.');
      if (!DB.demo && String(v.mdp).length < 8) throw new Error('Le mot de passe doit avoir au moins 8 caractères.');
      if (!v.accord) throw new Error('Acceptez les conditions pour créer le compte.');
      const r = await DB.inscription({ nom: v.nom.trim(), telephone: v.telephone.trim(), email, mdp: v.mdp, role: v.role });
      if (r.attenteEmail) form.innerHTML = `<p><b>Vérifiez votre boîte e-mail.</b> Ouvrez le lien envoyé à ${esc(email)}, puis connectez-vous.</p>`;
      else await apresConnexion();
    });
  }

  /* ---------- Favoris (visiteur) ---------- */
  async function pageFavoris(ctx) {
    const [liste, fav] = await Promise.all([publiees(), favoris(ctx.moi)]);
    const l = liste.filter((m) => fav.has(m.id));
    zone().innerHTML = `<div class="large page" data-liste-favoris><h1>Vos favoris</h1>
      ${l.length ? grille(l, fav) : '<div class="vide"><p>Touchez le cœur d’une maison pour la retrouver ici.</p><a class="btn" href="#annonces">Voir les maisons</a></div>'}</div>`;
  }

  /* ---------- Pages d'information ---------- */
  function information(ctx) {
    const faq = [
      ['Combien faut-il payer à l’entrée ?', 'Au plus deux mois de loyer d’avance et deux mois de caution. La fiche de chaque logement affiche le total.'],
      ['Faut-il un compte pour demander une visite ?', 'Non. Un compte permet seulement de suivre vos demandes et de garder vos favoris.'],
      ['Comment publier une annonce ?', 'Créez un compte propriétaire, remplissez le formulaire puis envoyez l’annonce. Elle est mise en ligne après relecture.'],
      ['Que faire si on me demande de l’argent avant la visite ?', 'Ne payez pas, et utilisez « Signaler cette annonce » sur la fiche.']
    ];
    const contacts = [C.TELEPHONE && `<p><b>Téléphone</b> ${esc(C.TELEPHONE)}</p>`, C.WHATSAPP && `<p><a class="btn" target="_blank" rel="noopener" href="${esc(lienWhatsApp(C.WHATSAPP, 'Bonjour'))}">Écrire sur WhatsApp</a></p>`, C.EMAIL && `<p><b>E-mail</b> ${esc(C.EMAIL)}</p>`].filter(Boolean).join('');
    const pages = {
      apropos: ['À propos', `<p>${esc(C.NOM)} réunit les personnes qui cherchent un logement et les propriétaires qui en louent, en Côte d’Ivoire. Chaque annonce est relue avant d’être mise en ligne, et le montant à payer à l’entrée est affiché.</p>`],
      faq: ['Questions fréquentes', faq.map(([q, r]) => `<details><summary>${q}</summary><p>${r}</p></details>`).join('')],
      contact: ['Contact', contacts || '<p>Les coordonnées de l’équipe seront affichées ici avant la mise en ligne.</p>'],
      conditions: ['Conditions d’utilisation', '<p class="brouillon">Texte provisoire, en cours de validation.</p><p>Les annonceurs garantissent l’exactitude de leurs annonces et leur droit de louer le bien. Les annonces fausses ou trompeuses sont retirées et le compte peut être suspendu. Aucun paiement ne doit être demandé avant la visite.</p>'],
      confidentialite: ['Politique de confidentialité', '<p class="brouillon">Texte provisoire, en cours de validation.</p><p>Le site enregistre votre nom, votre téléphone, votre e-mail et vos demandes pour organiser les visites. Ces informations sont partagées avec le propriétaire concerné et ne sont pas vendues. La base de données est hébergée à Paris. Vous pouvez demander leur correction ou leur suppression.</p>']
    };
    const [titre, corps] = pages[ctx.page] || pages.apropos;
    zone().innerHTML = `<article class="large page texte"><h1>${titre}</h1>${corps}</article>`;
  }

  window.Public = {
    accueil, annonces, fiche, favoris: pageFavoris, information,
    connexion: (ctx) => compte(ctx, false), inscription: (ctx) => compte(ctx, true)
  };
  window.Favoris = { lire: favoris, grille };
  window.Recherches = { lire: recherches, garder: garderRecherches, appliquer: (f) => { filtrer(f); aller('annonces'); } };
  window.aller = aller;
})();
