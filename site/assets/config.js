// Réglages du site. Tant que SUPABASE_URL est vide, le site tourne en mode démo :
// les données sont des exemples gardés dans le navigateur.
window.CONFIG = {
  NOM: 'Akwaba Logis',
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '', // clé publique "anon" / "publishable", jamais la clé service_role

  // Vos coordonnées (page Contact). Laisser vide tant qu'elles ne sont pas connues.
  TELEPHONE: '',
  WHATSAPP: '', // avec l'indicatif, ex. 2250700000000
  EMAIL: '',

  // Bandeau sous la photo d'accueil. Ne gardez que les engagements que vous tenez vraiment.
  GARANTIES: [
    ['bouclier', 'Transactions sécurisées', 'Un reçu pour chaque loyer'],
    ['casque', 'Assistance 24/7', 'Par téléphone et WhatsApp'],
    ['valide', 'Annonces vérifiées', 'Relues avant publication'],
    ['ruban', 'Confiance garantie', 'Visitez avant de payer']
  ],

  JOUR_ECHEANCE: 5, // le loyer du mois est en retard après ce jour
  AVANCE_COUVRE_PREMIERS_MOIS: true // l'avance paie les premiers mois du contrat
};
