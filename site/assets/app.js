// Navigation entre les pages (adresses en #nom), en-tête et barre du bas.
(function () {
  'use strict';
  const U = window.UI;
  const DB = window.DB;
  const zone = document.getElementById('contenu');
  const menu = document.getElementById('menu');
  const boutonMenu = document.getElementById('btn-menu');

  const PAGES = {
    accueil: 'accueil', annonces: 'annonces', connexion: 'connexion', inscription: 'inscription', favoris: 'favoris',
    apropos: 'information', faq: 'information', contact: 'information', conditions: 'information', confidentialite: 'information'
  };
  const ESPACES = { client: ['client', window.Client], proprio: ['proprietaire', window.Proprio], admin: ['admin', window.Admin] };
  const espaceDe = (p) => (p.role === 'admin' ? 'admin' : p.role === 'proprietaire' ? 'proprio' : 'client');

  const App = { moi: null, retour: '', rendre: () => enFile(false) };
  window.App = App;

  // Les affichages passent un par un : le dernier demandé est toujours celui qui reste.
  let file = Promise.resolve();
  function enFile(changement) {
    file = file.then(() => afficher(changement));
    return file;
  }

  function habiller(vue, page) {
    const moi = App.moi;
    [...document.body.classList].filter((c) => c.startsWith('vue-')).forEach((c) => document.body.classList.remove(c));
    document.body.classList.add('vue-' + vue);
    const mon = moi ? '#' + espaceDe(moi) : '#connexion';
    document.getElementById('actions').innerHTML = moi
      ? `<a class="btn" href="${mon}">Mon espace</a>`
      : '<a class="btn btn-contour" href="#connexion">Se connecter</a><a class="btn" href="#inscription">S’inscrire</a>';
    menu.querySelectorAll('nav a').forEach((a) => {
      if (a.getAttribute('href') === '#' + page) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const favoris = moi && moi.role === 'client' ? '#client-favoris' : '#favoris';
    const compte = vue === 'espace' || vue === 'connexion' || vue === 'inscription';
    const onglets = [['#accueil', 'maison', 'Accueil', page === 'accueil'], ['#annonces', 'loupe', 'Rechercher', page === 'annonces'],
      [favoris, 'coeur', 'Favoris', page === 'favoris' || location.hash === '#client-favoris'], [mon, 'personne', 'Compte', compte && location.hash !== '#client-favoris']];
    document.getElementById('onglets').innerHTML = onglets.map(([h, i, t, on]) => `<a href="${h}"${on ? ' aria-current="page"' : ''}>${U.icone(i, 22)}<span>${t}</span></a>`).join('');
  }

  function reserve(moi, role) {
    const noms = { client: 'aux comptes client', proprietaire: 'aux comptes propriétaire', admin: 'à l’administration' };
    zone.innerHTML = `<div class="large page"><h1>Cette page est réservée ${noms[role]}</h1>
      <p>Vous êtes connecté avec le compte de ${U.esc(moi.nom)}.</p>
      <div class="actions"><a class="btn" href="#${espaceDe(moi)}">Aller à mon espace</a><button type="button" class="btn btn-contour" id="changer">Changer de compte</button></div></div>`;
    document.getElementById('changer').addEventListener('click', async () => { App.retour = location.hash.slice(1); await DB.deconnexion(); enFile(true); });
  }

  async function afficher(changement) {
    const adresse = location.hash.slice(1);
    const parties = adresse.split('-');
    const page = parties[0] || 'accueil';
    U.fermer();
    menu.classList.remove('ouvert');
    boutonMenu.setAttribute('aria-expanded', 'false');
    try {
      App.moi = await DB.moi();
      const ctx = { moi: App.moi, page, section: parties[1] || '', arg: parties.slice(2).join('-') };
      if (ESPACES[page]) {
        const [role, vue] = ESPACES[page];
        if (!ctx.moi) {
          // Connexion affichée à la place ; on revient ici ensuite.
          App.retour = adresse;
          const inscrire = ctx.section === 'publier';
          habiller(inscrire ? 'inscription' : 'connexion', page);
          await window.Public[inscrire ? 'inscription' : 'connexion'](ctx);
        } else if (ctx.moi.role !== role) {
          habiller('simple', page);
          reserve(ctx.moi, role);
        } else {
          habiller('espace', page);
          await vue.afficher(ctx);
        }
      } else if (page === 'maison') {
        ctx.arg = parties.slice(1).join('-');
        habiller('maison', 'annonces');
        await window.Public.fiche(ctx);
      } else {
        const nom = PAGES[page] || 'accueil';
        const connu = PAGES[page] ? page : 'accueil';
        habiller(nom === 'information' || nom === 'favoris' ? 'simple' : nom, connu);
        await window.Public[nom](ctx);
      }
    } catch (e) {
      console.error(e);
      zone.innerHTML = '<div class="large page"><h1>La page n’a pas pu s’afficher</h1><p>Vérifiez votre connexion, puis réessayez.</p><button type="button" class="btn" id="reessayer">Réessayer</button></div>';
      document.getElementById('reessayer').addEventListener('click', () => enFile(false));
    }
    if (changement) {
      window.scrollTo(0, 0);
      zone.focus({ preventScroll: true });
    }
  }

  const nom = window.CONFIG.NOM;
  document.querySelectorAll('[data-nom]').forEach((e) => { e.textContent = nom; });
  document.title = `${nom} : maisons à louer`;
  document.getElementById('bandeau-demo').hidden = !DB.demo;
  document.getElementById('logo-barre').innerHTML = U.logo(true);
  document.getElementById('logo-pied').innerHTML = U.logo(true);
  boutonMenu.innerHTML = U.icone('menu', 26);
  boutonMenu.addEventListener('click', () => boutonMenu.setAttribute('aria-expanded', menu.classList.toggle('ouvert')));
  document.getElementById('passer').addEventListener('click', (e) => { e.preventDefault(); zone.focus(); });
  document.querySelector('.pied').addEventListener('click', (e) => {
    const t = e.target.closest('[data-type]');
    if (t) { e.preventDefault(); window.Recherches.appliquer({ types: [t.dataset.type] }); }
  });
  window.addEventListener('hashchange', () => enFile(true));
  enFile(false);
})();
