// Couche de données : même interface en mode démo et avec Supabase.
(function () {
  'use strict';
  const C = window.CONFIG;
  const demo = !C.SUPABASE_URL;
  const TABLES = ['profils', 'maisons', 'demandes', 'messages', 'favoris', 'signalements', 'locataires', 'contrats', 'paiements', 'zones'];

  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const uid = () => (crypto.randomUUID ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));
  const photo = (src, petite) => {
    const m = /^img:([a-z]+)$/.exec(src || '');
    return m ? `assets/img/${m[1]}${petite ? '-s' : ''}.webp` : (src || '');
  };
  // Les champs qui obligent à revalider une annonce déjà en ligne.
  const CHAMPS_RELUS = ['titre', 'description', 'photos', 'type', 'ville', 'commune', 'quartier', 'loyer'];

  /* ---------- Données d'exemple ---------- */
  function exemples() {
    const auj = new Date();
    const jour = (j) => iso(new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() + j));
    const instant = (j) => new Date(auj.getTime() + j * 86400000).toISOString();
    const mois = (k) => iso(new Date(auj.getFullYear(), auj.getMonth() + k, 1));

    const P = (id, nom, role, extra) => Object.assign({ id, nom, role, telephone: '+225 00 00 00 00 00', email: id + '@exemple.ci', verifie: true, actif: true, created_at: instant(-120) }, extra);
    const profils = [
      P('awa', 'Awa Koné', 'client'),
      P('traore', 'M. Traoré', 'proprietaire'),
      P('kouassi', 'Mme Kouassi', 'proprietaire'),
      P('konan', 'A. Konan', 'proprietaire', { verifie: false }),
      P('ouattara', 'S. Ouattara', 'proprietaire'),
      P('fatou', 'Fatou Diallo', 'admin')
    ];

    const M = (id, proprietaire_id, titre, type, commune, quartier, chambres, douches, garages, surface, loyer, photos, age, extra) => Object.assign({
      id, proprietaire_id, titre, type, ville: ['Bingerville', 'Grand-Bassam'].includes(commune) ? commune : 'Abidjan',
      commune, quartier, chambres, douches, garages, surface, loyer, avance_mois: 2, caution_mois: 2,
      statut: 'disponible', libre_le: null, equipements: ['Compteur individuel', 'Eau courante'], description: '',
      photos: photos.map((p) => 'img:' + p), validation: 'publiee', motif: '', en_ligne: true, created_at: instant(-age)
    }, extra);
    const maisons = [
      M('villa-cocody', 'traore', 'Villa moderne à Cocody', 'Villa', 'Cocody', 'Riviera Golf', 4, 3, 1, 260, 750000, ['pool', 'living', 'hero', 'family'], 1, {
        equipements: ['Piscine', 'Climatisation', 'Gardiennage', 'Cuisine équipée', 'Terrasse', 'Jardin', 'Forage', 'Portail électrique'],
        description: 'Villa duplex récente dans une rue calme de Cocody. Grand séjour ouvert sur la terrasse et la piscine, cuisine équipée, quatre chambres dont une suite parentale. Les compteurs d’eau et d’électricité sont individuels.' }),
      M('maison-marcory', 'kouassi', 'Maison familiale à Marcory', 'Maison', 'Marcory', 'Résidentiel', 3, 2, 1, 140, 450000, ['family', 'living'], 2, {
        equipements: ['Climatisation', 'Jardin', 'Compteur individuel', 'Eau courante'],
        description: 'Maison de plain-pied avec petit jardin et portail, dans une rue résidentielle proche des commerces.' }),
      M('appart-riviera', 'konan', 'Appartement à la Riviera 3', 'Appartement', 'Cocody', 'Riviera 3', 2, 2, 1, 80, 300000, ['building', 'living'], 3, {
        equipements: ['Balcon', 'Climatisation', 'Parking', 'Gardiennage'],
        description: 'Deux chambres et un séjour lumineux avec balcon, dans un immeuble gardienné.' }),
      M('villa-bingerville', 'traore', 'Villa avec piscine à Bingerville', 'Villa', 'Bingerville', 'Cité Feh Kessé', 4, 3, 2, 230, 600000, ['hero', 'pool', 'living'], 5, {
        equipements: ['Piscine', 'Jardin', 'Gardiennage', 'Forage'],
        description: 'Grande villa avec piscine et jardin, au calme, avec deux places de garage.' }),
      M('duplex-angre', 'traore', 'Duplex lumineux à Angré', 'Appartement', 'Cocody', 'Angré', 3, 2, 1, 120, 400000, ['living', 'building'], 7, {
        equipements: ['Climatisation', 'Terrasse', 'Parking', 'Cuisine équipée'],
        description: 'Duplex aux pièces claires, grande baie ouverte sur la végétation, cuisine équipée.' }),
      M('studio-yopougon', 'ouattara', 'Studio neuf à Yopougon', 'Studio', 'Yopougon', 'Niangon', 1, 1, 0, 26, 90000, ['building'], 9, {
        description: 'Studio neuf avec douche interne et compteur individuel, à quelques minutes des transports.' }),
      M('basse-bassam', 'traore', 'Villa basse à Grand-Bassam', 'Villa', 'Grand-Bassam', 'Mockeyville', 3, 2, 1, 110, 150000, ['family'], 40, {
        statut: 'louee', description: 'Maison aérée à dix minutes de la plage.' }),
      M('appart-palmeraie', 'traore', 'Appartement 3 pièces à la Palmeraie', 'Appartement', 'Cocody', 'Palmeraie', 2, 1, 1, 75, 250000, ['building'], 0, {
        validation: 'en_attente', description: 'Appartement au deuxième étage, séjour et deux chambres.' }),
      M('basse-portbouet', 'konan', 'Villa basse à Port-Bouët', 'Maison', 'Port-Bouët', 'Vridi', 3, 1, 0, 90, 180000, ['family'], 1, {
        validation: 'en_attente', description: 'Maison basse avec cour, proche de la route principale.' }),
      M('duplex-palmeraie', 'ouattara', 'Duplex à la Palmeraie', 'Villa', 'Cocody', 'Palmeraie', 4, 3, 1, 190, 500000, ['pool', 'living'], 1, {
        validation: 'en_attente', description: 'Duplex récent dans une cité fermée.' })
    ];

    const demandes = [
      { id: 'd-awa-1', maison_id: 'villa-cocody', client_id: 'awa', nom: 'Awa Koné', telephone: '+225 00 00 00 00 00', date_souhaitee: jour(3), message: 'Je souhaite visiter en fin de matinée.', statut: 'confirmee', created_at: instant(-2) },
      { id: 'd-awa-2', maison_id: 'maison-marcory', client_id: 'awa', nom: 'Awa Koné', telephone: '+225 00 00 00 00 00', date_souhaitee: jour(7), message: '', statut: 'nouvelle', created_at: instant(-1) },
      { id: 'd-new', maison_id: 'duplex-angre', client_id: null, nom: 'Visiteur (exemple)', telephone: '+225 00 00 00 00 00', date_souhaitee: jour(4), message: 'Le duplex est-il toujours libre ?', statut: 'nouvelle', created_at: instant(0) }
    ];
    // Historique des demandes sur les derniers mois, pour la courbe du propriétaire.
    [2, 3, 2, 4, 3].forEach((n, i) => {
      for (let k = 0; k < n; k++) {
        const d = new Date(auj.getFullYear(), auj.getMonth() - (5 - i), 5 + k * 4);
        demandes.push({ id: `h${i}-${k}`, maison_id: ['villa-cocody', 'duplex-angre', 'villa-bingerville'][k % 3], client_id: null, nom: 'Visiteur (exemple)', telephone: '+225 00 00 00 00 00', date_souhaitee: null, message: '', statut: k % 2 ? 'visitee' : 'annulee', created_at: d.toISOString() });
      }
    });

    const messages = [
      { id: 'msg1', demande_id: 'd-awa-1', auteur_id: 'awa', texte: 'Bonjour, la villa est-elle toujours disponible ?', created_at: instant(-2) },
      { id: 'msg2', demande_id: 'd-awa-1', auteur_id: 'traore', texte: 'Bonjour, oui. Je confirme la visite, à bientôt.', created_at: instant(-1) }
    ];
    const favoris = ['appart-riviera', 'duplex-angre', 'villa-bingerville'].map((m, i) => ({ id: 'f' + i, client_id: 'awa', maison_id: m }));
    const signalements = [
      { id: 's1', maison_id: 'studio-yopougon', auteur_id: null, motif: 'Argent demandé avant la visite', detail: 'Exemple de signalement.', statut: 'ouvert', created_at: instant(0) },
      { id: 's2', maison_id: 'appart-riviera', auteur_id: null, motif: 'Photos qui ne correspondent pas', detail: 'Exemple de signalement.', statut: 'ouvert', created_at: instant(-1) }
    ];
    const locataires = [{ id: 'l1', proprietaire_id: 'traore', nom: 'Locataire (exemple)', telephone: '+225 00 00 00 00 00', email: '' }];
    const contrats = [{ id: 'c1', maison_id: 'basse-bassam', locataire_id: 'l1', debut: mois(-4), fin: null, loyer: 150000, caution: 300000, avance: 300000, actif: true }];
    const paiements = [
      { id: 'p1', contrat_id: 'c1', mois: mois(-2), montant: 150000, moyen: 'Wave', paye_le: mois(-2) },
      { id: 'p2', contrat_id: 'c1', mois: mois(-1), montant: 100000, moyen: 'Orange Money', paye_le: mois(-1) }
    ];
    const zones = ['Abobo', 'Adjamé', 'Anyama', 'Attécoubé', 'Bingerville', 'Cocody', 'Grand-Bassam', 'Koumassi', 'Marcory', 'Plateau', 'Port-Bouët', 'Songon', 'Treichville', 'Yopougon']
      .map((nom) => ({ id: 'z-' + nom, nom }));
    return { profils, maisons, demandes, messages, favoris, signalements, locataires, contrats, paiements, zones };
  }

  /* ---------- Mode démo ---------- */
  function adaptateurDemo() {
    const CLE = 'akwaba-demo-v2';
    const CLE_SESSION = 'akwaba-demo-session';
    const lire = (c) => { try { return localStorage.getItem(c); } catch (e) { return null; } };
    const ecrire = (c, v) => { try { if (v === null) localStorage.removeItem(c); else localStorage.setItem(c, v); } catch (e) { /* mémoire seulement */ } };
    let base = null;
    try { base = JSON.parse(lire(CLE)); } catch (e) { base = null; }
    if (!base || !base.maisons || !base.zones) base = exemples();
    let session = lire(CLE_SESSION);
    const sauver = () => ecrire(CLE, JSON.stringify(base));
    const copie = (x) => JSON.parse(JSON.stringify(x));
    const trouver = (t, id) => base[t].find((x) => x.id === id);
    const statut = (id, s) => { const m = trouver('maisons', id); if (m) { m.statut = s; m.libre_le = null; } };
    const moi = () => base.profils.find((p) => p.id === session && p.actif) || null;
    const ouvrirSession = (id) => { session = id; ecrire(CLE_SESSION, id); };

    return {
      demo: true,
      async moi() { const p = moi(); return p ? copie(p) : null; },
      async connexionDemo(role) { ouvrirSession(base.profils.find((p) => p.role === role).id); },
      async connexion(email) {
        const p = base.profils.find((x) => x.email === email.toLowerCase() && x.actif);
        if (!p) throw new Error('Aucun compte de démonstration avec cette adresse. Utilisez les boutons de démonstration.');
        ouvrirSession(p.id);
      },
      async inscription({ nom, telephone, email, role }) {
        if (base.profils.some((x) => x.email === email.toLowerCase())) throw new Error('Un compte existe déjà avec cette adresse.');
        const p = { id: uid(), nom, telephone, email: email.toLowerCase(), role: role === 'proprietaire' ? 'proprietaire' : 'client', verifie: false, actif: true, created_at: new Date().toISOString() };
        base.profils.push(p);
        sauver();
        ouvrirSession(p.id);
        return {};
      },
      async deconnexion() { session = null; ecrire(CLE_SESSION, null); },
      async list(t) {
        if (t !== 'maisons') return copie(base[t]);
        // Comme avec la base en ligne : les annonces d'un compte suspendu sortent du site.
        const p = moi();
        return copie(base.maisons.filter((m) => (trouver('profils', m.proprietaire_id) || {}).actif !== false
          || (p && (p.role === 'admin' || p.id === m.proprietaire_id))));
      },
      async insert(t, ligne) {
        const l = Object.assign({ id: uid(), created_at: new Date().toISOString() }, ligne);
        if (t === 'contrats') {
          if (base.contrats.some((c) => c.actif && c.maison_id === l.maison_id)) throw new Error('Cette maison a déjà un contrat en cours.');
          statut(l.maison_id, 'louee');
        }
        if (t === 'favoris' && base.favoris.some((f) => f.client_id === l.client_id && f.maison_id === l.maison_id)) return copie(l);
        base[t].push(l);
        sauver();
        return copie(l);
      },
      async update(t, id, patch) {
        const l = trouver(t, id);
        if (!l) throw new Error('Élément introuvable.');
        if (t === 'contrats' && patch.actif === false && l.actif) statut(l.maison_id, 'disponible');
        if (t === 'maisons' && l.validation === 'publiee' && (moi() || {}).role !== 'admin'
          && CHAMPS_RELUS.some((k) => k in patch && JSON.stringify(patch[k]) !== JSON.stringify(l[k]))) {
          patch = Object.assign({}, patch, { validation: 'en_attente' });
        }
        Object.assign(l, patch);
        sauver();
        return copie(l);
      },
      async remove(t, id) {
        if (t === 'maisons') {
          if (base.contrats.some((c) => c.maison_id === id)) throw new Error('Cette maison a un contrat : retirez-la du site au lieu de la supprimer.');
          const ids = base.demandes.filter((d) => d.maison_id === id).map((d) => d.id);
          base.messages = base.messages.filter((m) => !ids.includes(m.demande_id));
          ['demandes', 'favoris', 'signalements'].forEach((k) => { base[k] = base[k].filter((x) => x.maison_id !== id); });
        }
        base[t] = base[t].filter((x) => x.id !== id);
        sauver();
      },
      async annonceur(maisonId) {
        const m = trouver('maisons', maisonId);
        const p = m && trouver('profils', m.proprietaire_id);
        return p ? { nom: p.nom, telephone: p.telephone, verifie: p.verifie } : null;
      },
      async upload(blob) {
        return new Promise((ok, ko) => {
          const r = new FileReader();
          r.onload = () => ok(r.result);
          r.onerror = () => ko(new Error('Lecture de la photo impossible.'));
          r.readAsDataURL(blob);
        });
      },
      reinitialiser() { base = exemples(); sauver(); }
    };
  }

  /* ---------- Supabase ---------- */
  function adaptateurSupabase() {
    let client = null;
    function sb() {
      if (client) return client;
      client = new Promise((ok, ko) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
        s.onload = () => ok(window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY));
        s.onerror = () => { client = null; ko(new Error('Connexion impossible. Vérifiez votre réseau.')); };
        document.head.appendChild(s);
      });
      return client;
    }
    const verifier = ({ data, error }) => {
      if (!error) return data;
      console.error(error);
      if (error.code === '23505') throw new Error('Cet enregistrement existe déjà.');
      if (error.code === '23503') throw new Error('Cette maison a un contrat : retirez-la du site au lieu de la supprimer.');
      if (error.code === '23514') throw new Error('Une valeur saisie dépasse les limites autorisées.');
      if (error.code === '42501') throw new Error('Votre compte n’a pas le droit de faire cette action.');
      throw new Error('L’enregistrement a échoué. Réessayez.');
    };
    return {
      demo: false,
      async moi() {
        const c = await sb();
        const { data } = await c.auth.getSession();
        if (!data.session) return null;
        const p = verifier(await c.from('profils').select('*').eq('id', data.session.user.id).maybeSingle());
        return p && p.actif ? Object.assign(p, { email: data.session.user.email }) : null;
      },
      async connexion(email, motDePasse) {
        const c = await sb();
        const { error } = await c.auth.signInWithPassword({ email, password: motDePasse });
        if (error) throw new Error('E-mail ou mot de passe incorrect.');
        if (!(await this.moi())) { await c.auth.signOut(); throw new Error('Ce compte est suspendu.'); }
      },
      async inscription({ nom, telephone, email, mdp, role }) {
        const c = await sb();
        const { data, error } = await c.auth.signUp({ email, password: mdp, options: { data: { nom, telephone, role } } });
        if (error) throw new Error('Inscription impossible. Vérifiez l’adresse et choisissez un mot de passe d’au moins 8 caractères.');
        return { attenteEmail: !data.session };
      },
      async deconnexion() { await (await sb()).auth.signOut(); },
      async list(t) {
        const colonne = t === 'favoris' || t === 'zones' || t === 'locataires' ? 'id' : 'created_at';
        const { data, error } = await (await sb()).from(t).select('*').order(colonne, { ascending: true });
        // Un visiteur non connecté n'a pas accès aux tables privées : liste vide.
        if (error && (error.code === '42501' || error.code === 'PGRST301')) return [];
        return verifier({ data, error });
      },
      // L'identifiant est choisi ici : un visiteur n'a pas le droit de relire ce qu'il envoie.
      async insert(t, ligne) {
        const l = Object.assign({ id: uid() }, ligne);
        verifier(await (await sb()).from(t).insert(l));
        return l;
      },
      async update(t, id, patch) { return verifier(await (await sb()).from(t).update(patch).eq('id', id).select().single()); },
      async remove(t, id) { verifier(await (await sb()).from(t).delete().eq('id', id)); },
      async annonceur(maisonId) {
        const r = verifier(await (await sb()).rpc('annonceur', { maison: maisonId }));
        return (r && r[0]) || null;
      },
      async upload(blob) {
        const c = await sb();
        const { data } = await c.auth.getSession();
        if (!data.session) throw new Error('Reconnectez-vous pour envoyer des photos.');
        const chemin = `${data.session.user.id}/${uid()}.jpg`;
        verifier(await c.storage.from('photos').upload(chemin, blob, { contentType: 'image/jpeg' }));
        return c.storage.from('photos').getPublicUrl(chemin).data.publicUrl;
      }
    };
  }

  window.DB = demo ? adaptateurDemo() : adaptateurSupabase();
  Object.assign(window.DB, { TABLES, iso, uid, photo });
})();
