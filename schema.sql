/*
 * SLAH Academy — schéma complet de la base de données
 * ----------------------------------------------------
 * But : rendre la base reconstructible si le projet Supabase est perdu,
 *       et servir de référence unique au lieu des 3 documents divergents
 *       (slah-academy-spec.md, README.md, et le réel en production).
 *
 * Où l'exécuter : Supabase Dashboard → SQL Editor → New query → Run.
 * Idempotent : peut être relancé sans erreur sur une base existante.
 *
 * Niveau de vérification, colonne par colonne :
 *   [VÉRIFIÉ]   testé en direct sur la base de production (clé anon, lecture seule)
 *   [PAR COMPORTEMENT] déduit du code applicatif qui fonctionne en production
 *   [README]    repris du README.md, non vérifiés indépendamment
 *
 * Dernière vérification : 16 décembre 2026
 */

/* =====================================================================
 * 1. students — les élèves
 * =====================================================================
 * [VÉRIFIÉ]   existence de TOUTES les colonnes listées ci-dessous
 * [PAR COMPORTEMENT] default gen_random_uuid() : addStudent() n'envoie pas d'id
 * [README]    types, NOT NULL et defaults
 * ===================================================================== */

create table if not exists students (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz default now(),
  nom_complet     text not null,
  contact_parent  text,
  note            text,                        -- [VÉRIFIÉ] absent du DDL du README !
  niveau          text not null,
  classe          text not null,
  annee_scolaire  text not null default '2024-2025',
  numero          integer,
  deleted_at      timestamptz,                 -- suppression douce (Corbeille)
  user_id         uuid references auth.users(id) on delete cascade
);

alter table students enable row level security;

/* [VÉRIFIÉ] politique réellement en production sur students.
 * Le README documente à tort « auth.role() = 'authenticated' » (données
 * partagées entre comptes) — ce n'est PAS ce qui tourne. Voir §5. */
drop policy if exists "Users can only access their own students" on students;
create policy "Users can only access their own students"
  on students for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


/* =====================================================================
 * 2. paiements — un état par élève et par mois
 * =====================================================================
 * [VÉRIFIÉ]   existence de TOUTES les colonnes listées ci-dessous
 * [PAR COMPORTEMENT] unique(student_id, mois) : db.js upsert avec
 *                    { onConflict: 'student_id,mois' } — sans cette
 *                    contrainte, chaque enregistrement échouerait.
 * [PAR COMPORTEMENT] les 10 valeurs du CHECK correspondent exactement
 *                    à MOIS_ORDER dans js/compute.js
 * ===================================================================== */

create table if not exists paiements (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz default now(),
  student_id  uuid references students(id) on delete cascade,
  mois        text not null check (mois in (
                'aout','septembre','octobre','novembre','decembre',
                'janvier','fevrier','mars','avril','mai'
              )),
  statut      text not null check (statut in ('paye','impaye','partiel')),
  user_id     uuid references auth.users(id) on delete cascade,
  unique (student_id, mois)
);

alter table paiements enable row level security;

/* [VÉRIFIÉ] politique réellement en production sur paiements. */
drop policy if exists "Users can only access their own paiements" on paiements;
create policy "Users can only access their own paiements"
  on paiements for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


/* =====================================================================
 * 3. sessions — les séances du calendrier
 * =====================================================================
 * [VÉRIFIÉ]   existence de TOUTES les colonnes listées ci-dessous
 * [README]    types et defaults
 * ⚠ NON VÉRIFIÉ : la politique RLS de cette table (voir §5)
 * ===================================================================== */

create table if not exists sessions (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz default now(),
  titre       text not null,
  debut       timestamptz not null,
  fin         timestamptz,
  couleur     text,
  user_id     uuid references auth.users(id) on delete cascade
);

alter table sessions enable row level security;

/* ⚠ À CONFIRMER — politique alignée sur students/paiements, mais la
 *   politique réellement active sur « sessions » n'a pas été lue.
 *   Exécuter la requête de §5 avant de considérer ceci comme l'état réel. */
drop policy if exists "Users can only access their own sessions" on sessions;
create policy "Users can only access their own sessions"
  on sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


/* =====================================================================
 * 4. Compte enseignant
 * =====================================================================
 * Non géré par le SQL : Authentication → Users → Add user (Dashboard).
 * Voir README.md §3.
 */


/* =====================================================================
 * 5. Vérification — à exécuter pour confirmer l'état réel
 * =====================================================================
 * Requête READ-ONLY, sans danger, à coller dans le SQL Editor :
 *
 *   select tablename, policyname, cmd, qual, with_check
 *   from pg_policies
 *   where schemaname = 'public'
 *   order by tablename, policyname;
 *
 * Ce qu'il faut regarder, dans l'ordre de priorité :
 *
 * (a) POLICIES EN TROP — le vrai risque.
 *     Postgres combine les politiques PERMISSIVE par OU. Si l'ancienne
 *     politique du README, « Shared access for authenticated users »
 *     (auth.role() = 'authenticated'), existe encore à côté de la bonne,
 *     elle seule suffit : tout compte authentifié lit ET écrit TOUTES
 *     les lignes, et la politique par utilisateur devient inopérante.
 *     Dans ce cas, purger (les 3 tables portaient le MÊME nom) :
 *
 *       drop policy if exists "Shared access for authenticated users" on students;
 *       drop policy if exists "Shared access for authenticated users" on paiements;
 *       drop policy if exists "Shared access for authenticated users" on sessions;
 *
 * (b) Nombre de lignes attendu : 3 (une par table).
 *     Chacune doit être en « using (auth.uid() = user_id) » et
 *     « with check (auth.uid() = user_id) ».
 *
 * (c) Table « sessions » : c'est l'unique politique jamais relue
 *     directement. Si elle affiche auth.role() = 'authenticated', la
 *     table des séances est lisible par n'importe quel compte
 *     authentifié — corriger avec le script (a).
 * ===================================================================== */


/* =====================================================================
 * 6. Écarts documentés avec les autres documents du dépôt
 * =====================================================================
 * slah-academy-spec.md :
 *   - ne documente QUE students et paiements (sessions absent)
 *   - students sans la colonne « note » ni « deleted_at »
 *
 * README.md §2 :
 *   - students sans la colonne « note »
 *   - documente la politique « auth.role() = 'authenticated' » (données
 *     partagées) alors que la production utilise « auth.uid() = user_id »
 *   - §Sécurité dit « RLS activé sur les deux tables » — il y en a trois
 *
 * Ce fichier est la référence à préférer.
 */
