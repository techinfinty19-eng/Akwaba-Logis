-- Akwaba Logis : base de données Supabase (comptes client, propriétaire et admin)
-- À exécuter une seule fois, dans un projet vide : Supabase > SQL Editor.

/* ---------------- Tables ---------------- */

create table public.profils (
  id uuid primary key references auth.users (id) on delete cascade,
  nom text not null check (char_length(nom) between 1 and 80),
  role text not null default 'client' check (role in ('client', 'proprietaire', 'admin')),
  telephone text not null default '' check (char_length(telephone) <= 20),
  verifie boolean not null default false,
  actif boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.maisons (
  id uuid primary key default gen_random_uuid(),
  proprietaire_id uuid not null references public.profils (id) on delete cascade,
  titre text not null check (char_length(titre) between 3 and 120),
  type text not null check (type in ('Studio', 'Appartement', 'Maison', 'Villa', 'Duplex')),
  ville text not null default 'Abidjan' check (char_length(ville) <= 60),
  commune text not null check (char_length(commune) between 2 and 60),
  quartier text not null default '' check (char_length(quartier) <= 80),
  chambres int not null default 1 check (chambres between 0 and 20),
  douches int not null default 1 check (douches between 0 and 10),
  garages int not null default 0 check (garages between 0 and 10),
  surface int check (surface > 0),
  loyer int not null check (loyer > 0),
  avance_mois int not null default 2 check (avance_mois between 0 and 2),
  caution_mois int not null default 2 check (caution_mois between 0 and 2),
  statut text not null default 'disponible' check (statut in ('disponible', 'bientot', 'louee')),
  libre_le date,
  equipements text[] not null default '{}',
  description text not null default '' check (char_length(description) <= 2000),
  photos text[] not null default '{}' check (cardinality(photos) <= 12),
  validation text not null default 'brouillon' check (validation in ('brouillon', 'en_attente', 'publiee', 'a_corriger', 'refusee')),
  motif text not null default '' check (char_length(motif) <= 500),
  en_ligne boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.demandes (
  id uuid primary key default gen_random_uuid(),
  maison_id uuid not null references public.maisons (id) on delete cascade,
  client_id uuid references public.profils (id) on delete set null,
  nom text not null check (char_length(nom) between 2 and 80),
  telephone text not null check (telephone ~ '^[0-9+ ().-]{8,20}$'),
  date_souhaitee date,
  message text not null default '' check (char_length(message) <= 600),
  statut text not null default 'nouvelle' check (statut in ('nouvelle', 'confirmee', 'visitee', 'contrat', 'annulee')),
  created_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  demande_id uuid not null references public.demandes (id) on delete cascade,
  auteur_id uuid not null references public.profils (id) on delete cascade,
  texte text not null check (char_length(texte) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table public.favoris (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profils (id) on delete cascade,
  maison_id uuid not null references public.maisons (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (client_id, maison_id)
);

create table public.signalements (
  id uuid primary key default gen_random_uuid(),
  maison_id uuid not null references public.maisons (id) on delete cascade,
  auteur_id uuid references public.profils (id) on delete set null,
  motif text not null check (char_length(motif) between 3 and 80),
  detail text not null default '' check (char_length(detail) <= 600),
  statut text not null default 'ouvert' check (statut in ('ouvert', 'traite')),
  created_at timestamptz not null default now()
);

create table public.locataires (
  id uuid primary key default gen_random_uuid(),
  proprietaire_id uuid not null references public.profils (id) on delete cascade,
  nom text not null check (char_length(nom) between 2 and 80),
  telephone text not null default '',
  email text not null default '',
  created_at timestamptz not null default now()
);

create table public.contrats (
  id uuid primary key default gen_random_uuid(),
  maison_id uuid not null references public.maisons (id) on delete restrict,
  locataire_id uuid not null references public.locataires (id) on delete restrict,
  debut date not null,
  fin date,
  loyer int not null check (loyer > 0),
  caution int not null default 0 check (caution >= 0),
  avance int not null default 0 check (avance >= 0),
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  -- Plafonds légaux : deux mois de loyer chacun.
  constraint caution_max check (caution <= loyer * 2),
  constraint avance_max check (avance <= loyer * 2),
  constraint dates_coherentes check (fin is null or fin >= debut)
);

-- Un seul contrat en cours par maison.
create unique index un_contrat_actif_par_maison on public.contrats (maison_id) where actif;

create table public.paiements (
  id uuid primary key default gen_random_uuid(),
  contrat_id uuid not null references public.contrats (id) on delete cascade,
  mois date not null check (extract(day from mois) = 1),
  montant int not null check (montant > 0),
  moyen text not null check (moyen in ('Wave', 'Orange Money', 'MTN MoMo', 'Espèces', 'Virement')),
  paye_le date not null default current_date,
  created_at timestamptz not null default now()
);

create table public.zones (
  id uuid primary key default gen_random_uuid(),
  nom text not null unique check (char_length(nom) between 2 and 60),
  created_at timestamptz not null default now()
);

insert into public.zones (nom) values
  ('Abobo'), ('Adjamé'), ('Anyama'), ('Attécoubé'), ('Bingerville'), ('Cocody'), ('Grand-Bassam'),
  ('Koumassi'), ('Marcory'), ('Plateau'), ('Port-Bouët'), ('Songon'), ('Treichville'), ('Yopougon');

create index on public.maisons (proprietaire_id);
create index on public.demandes (maison_id);
create index on public.demandes (client_id);
create index on public.messages (demande_id);
create index on public.favoris (maison_id);
create index on public.signalements (maison_id);
create index on public.locataires (proprietaire_id);
create index on public.contrats (locataire_id);
create index on public.paiements (contrat_id);

/* ---------------- Fonctions de droits ---------------- */

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils where id = (select auth.uid()) and role = 'admin' and actif);
$$;

create function public.est_proprietaire() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils where id = (select auth.uid()) and role = 'proprietaire' and actif);
$$;

create function public.compte_actif(compte uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils where id = compte and actif);
$$;

-- Annonce ouverte au public : validée, en ligne, annonceur non suspendu.
create function public.est_visible(maison uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.maisons m join public.profils p on p.id = m.proprietaire_id
    where m.id = maison and m.validation = 'publiee' and m.en_ligne and p.actif);
$$;

create function public.est_mon_bien(maison uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.est_proprietaire()
    and exists (select 1 from public.maisons where id = maison and proprietaire_id = (select auth.uid()));
$$;

create function public.est_mon_contrat(contrat uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.contrats c where c.id = contrat and public.est_mon_bien(c.maison_id));
$$;

create function public.a_demande_sur(maison uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.demandes where maison_id = maison and client_id = (select auth.uid()));
$$;

-- Participant d'une demande : le client qui l'a envoyée ou le propriétaire du bien.
create function public.participe(demande uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.demandes d where d.id = demande and d.client_id is not null
    and ((d.client_id = (select auth.uid()) and public.compte_actif(d.client_id)) or public.est_mon_bien(d.maison_id)));
$$;

-- Nom et téléphone de l'annonceur, pour une annonce visible.
create function public.annonceur(maison uuid)
returns table (nom text, telephone text, verifie boolean)
language sql stable security definer set search_path = '' as $$
  select p.nom, p.telephone, p.verifie
  from public.maisons m join public.profils p on p.id = m.proprietaire_id
  where m.id = maison and (public.est_visible(m.id) or m.proprietaire_id = (select auth.uid()) or public.is_admin());
$$;

/* ---------------- Déclencheurs ---------------- */

-- Chaque inscription crée un profil. Le rôle admin ne peut jamais être choisi à l'inscription.
create function public.creer_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profils (id, nom, telephone, role) values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'nom'), ''), split_part(new.email, '@', 1), 'Compte'), 80),
    left(coalesce(new.raw_user_meta_data ->> 'telephone', ''), 20),
    case when new.raw_user_meta_data ->> 'role' = 'proprietaire' then 'proprietaire' else 'client' end
  );
  return new;
end;
$$;
create trigger nouveau_compte after insert on auth.users for each row execute function public.creer_profil();
revoke execute on function public.creer_profil() from public, anon, authenticated;

-- Personne ne change son propre rôle, sa vérification ou sa suspension.
create function public.proteger_profil() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not public.is_admin()
     and (new.id, new.role, new.verifie, new.actif) is distinct from (old.id, old.role, old.verifie, old.actif) then
    raise exception 'Modification réservée à l''administration' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger profil_protege before update on public.profils for each row execute function public.proteger_profil();

-- Seul l'admin met une annonce en ligne. Modifier une annonce validée la renvoie en validation.
create function public.proteger_annonce() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is null or public.is_admin() then return new; end if;
  if new.proprietaire_id <> old.proprietaire_id or new.motif <> old.motif
     or (new.validation <> old.validation and new.validation not in ('brouillon', 'en_attente')) then
    raise exception 'Modification réservée à l''administration' using errcode = '42501';
  end if;
  if new.validation = 'publiee'
     and (new.titre, new.description, new.photos, new.type, new.ville, new.commune, new.quartier, new.loyer)
         is distinct from (old.titre, old.description, old.photos, old.type, old.ville, old.commune, old.quartier, old.loyer) then
    new.validation := 'en_attente';
  end if;
  return new;
end;
$$;
create trigger annonce_protegee before update on public.maisons for each row execute function public.proteger_annonce();

-- Sur une demande, seul le suivi change ; le client peut seulement annuler.
create function public.proteger_demande() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is null or public.is_admin() then return new; end if;
  -- client_id passe à vide quand un compte est supprimé.
  if (new.maison_id, new.nom, new.telephone, new.date_souhaitee, new.message, new.created_at)
       is distinct from (old.maison_id, old.nom, old.telephone, old.date_souhaitee, old.message, old.created_at)
     or (new.client_id is not null and new.client_id is distinct from old.client_id)
     or (new.statut <> old.statut and new.statut <> 'annulee' and not public.est_mon_bien(old.maison_id)) then
    raise exception 'Modification non autorisée' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger demande_protegee before update on public.demandes for each row execute function public.proteger_demande();

-- La disponibilité de la maison suit le contrat.
create function public.suivre_contrat() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.actif then
    update public.maisons set statut = 'louee', libre_le = null where id = new.maison_id;
  elsif tg_op = 'UPDATE' and old.actif then
    update public.maisons set statut = 'disponible', libre_le = null where id = new.maison_id;
  end if;
  return new;
end;
$$;
create trigger contrat_statut after insert or update of actif on public.contrats
for each row execute function public.suivre_contrat();

/* ---------------- Droits d'accès ---------------- */

alter table public.profils enable row level security;
alter table public.maisons enable row level security;
alter table public.demandes enable row level security;
alter table public.messages enable row level security;
alter table public.favoris enable row level security;
alter table public.signalements enable row level security;
alter table public.locataires enable row level security;
alter table public.contrats enable row level security;
alter table public.paiements enable row level security;
alter table public.zones enable row level security;

revoke all on public.profils, public.maisons, public.demandes, public.messages, public.favoris,
  public.signalements, public.locataires, public.contrats, public.paiements, public.zones from anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on public.maisons, public.zones to anon;
grant insert on public.demandes, public.signalements to anon;
grant select, update on public.profils to authenticated;
grant select, insert, update, delete on public.maisons, public.demandes, public.messages, public.favoris,
  public.signalements, public.locataires, public.contrats, public.paiements, public.zones to authenticated;
grant execute on function public.is_admin(), public.est_proprietaire(), public.compte_actif(uuid),
  public.est_visible(uuid), public.est_mon_bien(uuid), public.est_mon_contrat(uuid), public.a_demande_sur(uuid),
  public.participe(uuid), public.annonceur(uuid) to anon, authenticated;

-- Fonctions inutiles aux visiteurs non connectés (et le déclencheur n'est jamais appelé à la main).
revoke execute on function public.est_proprietaire(), public.est_mon_bien(uuid),
  public.est_mon_contrat(uuid), public.participe(uuid) from public, anon;

create policy "profil : voir" on public.profils for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy "profil : modifier" on public.profils for update to authenticated
  using ((id = (select auth.uid()) and actif) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

create policy "maisons : voir" on public.maisons for select to anon, authenticated using (
  (validation = 'publiee' and en_ligne and public.compte_actif(proprietaire_id))
  or proprietaire_id = (select auth.uid())
  or public.a_demande_sur(id)
  or public.is_admin());
create policy "maisons : ajouter" on public.maisons for insert to authenticated with check (
  public.is_admin()
  or (proprietaire_id = (select auth.uid()) and public.est_proprietaire() and validation in ('brouillon', 'en_attente')));
create policy "maisons : modifier" on public.maisons for update to authenticated
  using (public.is_admin() or (proprietaire_id = (select auth.uid()) and public.est_proprietaire()))
  with check (public.is_admin() or (proprietaire_id = (select auth.uid()) and public.est_proprietaire()));
create policy "maisons : supprimer" on public.maisons for delete to authenticated
  using (public.is_admin() or (proprietaire_id = (select auth.uid()) and public.est_proprietaire()));

-- Un visiteur peut envoyer une demande, jamais lire celles des autres.
create policy "demandes : envoyer" on public.demandes for insert to anon, authenticated with check (
  statut = 'nouvelle' and (client_id is null or client_id = (select auth.uid())) and public.est_visible(maison_id));
create policy "demandes : voir" on public.demandes for select to authenticated using (
  client_id = (select auth.uid()) or public.est_mon_bien(maison_id) or public.is_admin());
create policy "demandes : suivre" on public.demandes for update to authenticated
  using (client_id = (select auth.uid()) or public.est_mon_bien(maison_id) or public.is_admin())
  with check (client_id = (select auth.uid()) or public.est_mon_bien(maison_id) or public.is_admin());
create policy "demandes : supprimer" on public.demandes for delete to authenticated using (public.is_admin());

-- Les messages restent entre le client et le propriétaire.
create policy "messages : voir" on public.messages for select to authenticated using (public.participe(demande_id));
create policy "messages : envoyer" on public.messages for insert to authenticated with check (
  auteur_id = (select auth.uid()) and public.participe(demande_id));

create policy "favoris : les miens" on public.favoris for all to authenticated
  using (client_id = (select auth.uid())) with check (client_id = (select auth.uid()));

create policy "signalements : envoyer" on public.signalements for insert to anon, authenticated with check (
  statut = 'ouvert' and (auteur_id is null or auteur_id = (select auth.uid())) and public.est_visible(maison_id));
create policy "signalements : traiter" on public.signalements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "locataires : les miens" on public.locataires for all to authenticated
  using (public.is_admin() or (proprietaire_id = (select auth.uid()) and public.est_proprietaire()))
  with check (public.is_admin() or (proprietaire_id = (select auth.uid()) and public.est_proprietaire()));

create policy "contrats : les miens" on public.contrats for all to authenticated
  using (public.is_admin() or public.est_mon_bien(maison_id))
  with check (public.is_admin() or (public.est_mon_bien(maison_id)
    and exists (select 1 from public.locataires l where l.id = locataire_id and l.proprietaire_id = (select auth.uid()))));

create policy "paiements : les miens" on public.paiements for all to authenticated
  using (public.is_admin() or public.est_mon_contrat(contrat_id))
  with check (public.is_admin() or public.est_mon_contrat(contrat_id));

create policy "zones : voir" on public.zones for select to anon, authenticated using (true);
create policy "zones : gerer" on public.zones for all to authenticated using (public.is_admin()) with check (public.is_admin());

/* ---------------- Photos ---------------- */

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Chaque propriétaire envoie ses photos dans un dossier à son nom.
create policy "photos : ajouter" on storage.objects for insert to authenticated with check (
  bucket_id = 'photos' and public.est_proprietaire() and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos : supprimer" on storage.objects for delete to authenticated using (
  bucket_id = 'photos' and (public.is_admin() or (storage.foldername(name))[1] = (select auth.uid())::text));

/* ---------------- Dernière étape ----------------
   1. Créez votre compte depuis le site (ou dans Authentication > Users).
   2. Remplacez l'adresse ci-dessous et exécutez la ligne pour devenir administrateur :

   update public.profils set role = 'admin' where id = (select id from auth.users where email = 'vous@exemple.com');
*/
