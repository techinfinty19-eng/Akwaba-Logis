// Outils d'affichage partagés : textes, icônes, logo, cartes, boîtes de dialogue.
(function () {
  'use strict';
  const DB = window.DB;
  const nombre = new Intl.NumberFormat('fr-FR');

  // Toute donnée saisie passe par esc() avant d'être insérée dans la page.
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fcfa = (n) => nombre.format(n || 0) + ' FCFA';
  const enDate = (s) => { const t = String(s); if (t.length > 10) return new Date(t); const [a, m, j] = t.split('-').map(Number); return new Date(a, m - 1, j); };
  const dateFr = (s, o) => (s ? enDate(s).toLocaleDateString('fr-FR', o || { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 (?=\D)/, '1er ') : '');
  const dateCourte = (s) => (s ? enDate(s).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
  const moisFr = (s) => dateFr(s, { month: 'long', year: 'numeric' });
  const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? (plusieurs || un + 's') : un}`;
  const initiales = (nom) => String(nom || '?').replace(/^(M|Mme|Mlle)\.? /, '').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();

  const numeroInternational = (tel) => {
    let n = String(tel || '').replace(/\D/g, '');
    if (n.startsWith('00')) n = n.slice(2);
    if (n.length === 10 && n.startsWith('0')) n = '225' + n; // numéro ivoirien à 10 chiffres
    return n;
  };
  const lienWhatsApp = (tel, texte) => `https://wa.me/${numeroInternational(tel)}?text=${encodeURIComponent(texte)}`;

  const TRACES = {
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    lit: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
    douche: '<path d="M9 6 6.5 3.5a1.5 1.5 0 0 0-1-.5C4.7 3 4 3.7 4 4.5V17a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M10 5 8 7M2 12h20M7 19v2M17 19v2"/>',
    auto: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2M9 17h6"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
    surface: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 3v5H3M16 21v-5h5"/>',
    coeur: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.500c0 2.3 1.5 4.05 3 5.500l7 7Z"/>',
    loupe: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    droite: '<path d="m9 18 6-6-6-6"/>',
    gauche: '<path d="m12 19-7-7 7-7M19 12H5"/>',
    bouclier: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    casque: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    valide: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    ruban: '<circle cx="12" cy="8" r="6"/><path d="M15.5 12.900 17 22l-5-3-5 3 1.5-9.100"/>',
    personne: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    personnes: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.870M16 3.130a4 4 0 0 1 0 7.750"/>',
    cloche: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.300 21a1.940 1.940 0 0 0 3.400 0"/>',
    agenda: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    maison: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    grille: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    sortie: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    reglages: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    photo: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
    drapeau: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
    coche: '<path d="M20 6 9 17l-5-5"/>',
    croix: '<path d="M18 6 6 18M6 6l12 12"/>',
    argent: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>'
  };
  const icone = (nom, taille) => `<svg class="ic" width="${taille || 20}" height="${taille || 20}" viewBox="0 0 24 24" aria-hidden="true">${TRACES[nom] || ''}</svg>`;

  const symbole = (clair) => `<svg class="symbole" viewBox="8 8 104 100" aria-hidden="true"><path d="M26.7 60 60 33.75 93.3 60v44H26.7z" fill="${clair ? '#fff' : '#0B1F46'}"/><path d="M11.25 50.6 60 12.2l48.75 38.4-8.4 10.8L60 29.5 19.7 61.4z" fill="#F7870F"/><path d="M49.7 67h8.9v9h-8.9zm11.7 0h8.9v9h-8.9zM49.7 78.8h8.9v8.9h-8.9zm11.7 0h8.9v8.9h-8.9z" fill="${clair ? '#0A1B3D' : '#fff'}"/></svg>`;
  const logo = (clair) => `<a class="logo${clair ? ' logo-clair' : ''}" href="#accueil">${symbole(clair)}<span><b>${esc(window.CONFIG.NOM)}</b><small>Maisons à louer</small></span></a>`;

  const BADGE = {
    disponible: ['vert', 'À louer'], bientot: ['orange', 'Bientôt libre'], louee: ['gris', 'Louée'],
    publiee: ['vert-pale', 'En ligne'], en_attente: ['orange', 'En validation'], brouillon: ['gris', 'Brouillon'], a_corriger: ['orange', 'À corriger'], refusee: ['rouge', 'Refusée'],
    nouvelle: ['orange', 'En attente'], confirmee: ['vert', 'Confirmée'], visitee: ['vert-pale', 'Visite faite'], contrat: ['vert', 'Contrat signé'], annulee: ['gris', 'Annulée']
  };
  const badge = (cle, texte) => { const [ton, t] = BADGE[cle] || ['gris', cle]; return `<span class="badge badge-${ton}">${esc(texte || t)}</span>`; };

  const lieu = (m) => [m.commune, m.ville !== m.commune ? m.ville : m.quartier].filter(Boolean).join(', ');
  const image = (m, i, petite, alt) => (m.photos[i]
    ? `<img src="${esc(DB.photo(m.photos[i], petite))}" alt="${esc(alt || '')}" loading="lazy">`
    : '<span class="sans-photo">Photo à venir</span>');
  const specs = (m) => `<p class="specs"><span>${icone('lit', 16)}${m.chambres} ch.</span><span>${icone('douche', 16)}${m.douches} sdb</span><span>${icone('auto', 16)}${m.garages ? pluriel(m.garages, 'garage') : 'sans garage'}</span></p>`;

  function carte(m, favori) {
    const libre = m.statut === 'bientot' && m.libre_le ? `Libre le ${dateFr(m.libre_le, { day: 'numeric', month: 'long' })}` : '';
    return `<article class="carte">
      <div class="carte-photo">${image(m, 0, true)}${badge(m.statut, libre)}
        <button type="button" class="favori" data-favori="${esc(m.id)}" aria-pressed="${!!favori}" aria-label="Favori : ${esc(m.titre)}">${icone('coeur', 18)}</button></div>
      <div class="carte-corps">
        <h3><a href="#maison-${esc(m.id)}">${esc(m.titre)}</a></h3>
        <p class="lieu">${icone('pin', 14)}${esc(lieu(m))}</p>
        <p class="prix"><strong>${fcfa(m.loyer)}</strong> /mois</p>
        ${specs(m)}
      </div></article>`;
  }

  let minuterie;
  function toast(message, erreur) {
    const t = document.getElementById('toast');
    t.textContent = message;
    t.className = 'visible' + (erreur ? ' erreur' : '');
    clearTimeout(minuterie);
    minuterie = setTimeout(() => { t.className = ''; }, 4500);
    // Une boîte ouverte passe au-dessus de tout : on y place le message.
    const boite = document.getElementById('boite');
    (boite.open ? boite : document.body).appendChild(t);
  }
  function ouvrir(titre, contenu) {
    const b = document.getElementById('boite');
    b.innerHTML = `<div class="boite-tete"><h2 id="boite-titre">${esc(titre)}</h2>
      <button type="button" class="btn-icone" data-fermer aria-label="Fermer">${icone('croix', 18)}</button></div>${contenu}`;
    b.querySelectorAll('[data-fermer]').forEach((x) => x.addEventListener('click', fermer));
    if (!b.open) b.showModal();
    return b;
  }
  function fermer() {
    const b = document.getElementById('boite');
    const t = document.getElementById('toast');
    if (t.parentNode === b) document.body.appendChild(t);
    if (b.open) b.close();
  }
  function confirmer(titre, message, action) {
    return new Promise((ok) => {
      const b = ouvrir(titre, `<p>${esc(message)}</p><div class="actions droite">
        <button type="button" class="btn btn-contour" data-non>Annuler</button>
        <button type="button" class="btn btn-danger" data-oui>${esc(action)}</button></div>`);
      let reponse = false;
      b.querySelector('[data-oui]').addEventListener('click', () => { reponse = true; fermer(); });
      b.querySelector('[data-non]').addEventListener('click', fermer);
      b.addEventListener('close', () => ok(reponse), { once: true });
    });
  }

  // Envoi d'un formulaire : bloque le bouton et affiche l'erreur sous les champs.
  function surEnvoi(form, action) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const bouton = e.submitter || form.querySelector('[type=submit]');
      const erreur = form.querySelector('.erreur-form');
      if (erreur) erreur.textContent = '';
      if (bouton) bouton.disabled = true;
      try { await action(Object.fromEntries(new FormData(form)), bouton); }
      catch (err) { if (erreur) erreur.textContent = err.message; else toast(err.message, true); }
      finally { if (bouton) bouton.disabled = false; }
    });
  }

  const encadre = window.self !== window.top;

  window.UI = { encadre, esc, fcfa, enDate, dateFr, dateCourte, moisFr, pluriel, initiales, lienWhatsApp, icone, symbole, logo, badge, lieu, image, specs, carte, toast, ouvrir, fermer, confirmer, surEnvoi };
})();
