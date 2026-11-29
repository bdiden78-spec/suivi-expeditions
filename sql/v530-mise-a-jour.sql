-- LogiTrak 5.3.0, migration unique depuis 5.2.1. Exécuter en entier comme postgres.
begin;

-- v530-lots-dates.sql
-- LogiTrak 5.2.0 : lots facultatifs, préfixe automatique et quatre chiffres manuels.

alter table public.production add column if not exists lots_tracabilite jsonb not null default '[]'::jsonb;

create or replace function public.lt_product_batches_guard()
returns trigger
language plpgsql
set search_path = ''
as $batches$
declare
  entry jsonb;
  assigned bigint := 0;
  batch_number text;
  numbers text[] := array[]::text[];
  q bigint;
  prefix text;
  category text;
begin
  category := upper(coalesce(new.categorie, ''));
  prefix := case
    when category like '%PVC%' or upper(coalesce(new.reference, '')) like 'PVC%' then 'CL'
    when category like '%RFID%' then 'RFL'
    when category like '%RUBAN%' or category like '%TTR%' then 'RL'
    when category like '%ETIQUET%' or category like '%ÉTIQUET%' then 'EL'
    else null
  end;
  if prefix is not null then
    prefix := prefix || to_char(coalesce(new.date_production, current_date), 'YY') || '-';
  end if;
  if jsonb_typeof(new.lots_tracabilite) is distinct from 'array' then
    raise exception 'La liste des lots doit être un tableau.';
  end if;
  if jsonb_array_length(new.lots_tracabilite) > 500 then
    raise exception 'Maximum 500 numéros de lot par production.';
  end if;
  for entry in select value from jsonb_array_elements(new.lots_tracabilite)
  loop
    if jsonb_typeof(entry) is distinct from 'object' then
      raise exception 'Chaque lot doit contenir un numéro et une quantité facultative.';
    end if;
    batch_number := upper(btrim(entry->>'numero'));
    if coalesce(length(batch_number), 0) = 0 or length(batch_number) > 100 then
      raise exception 'Numéro de lot obligatoire (100 caractères maximum).';
    end if;
    if prefix is not null then
      if batch_number !~ ('^' || left(prefix,length(prefix)-3) || to_char(coalesce(nullif(entry->>'date_production','')::date,new.date_production,current_date),'YY') || '-[0-9]{4}$') then
        raise exception 'Format attendu : % suivi de 4 chiffres saisis par l’opérateur.', prefix;
      end if;
    end if;
    if batch_number = any(numbers) then
      raise exception 'Numéro de lot en double : %', batch_number;
    end if;
    numbers := array_append(numbers, batch_number);
    if entry->>'quantite' is not null then
      if (entry->>'quantite') !~ '^[0-9]{1,10}$' then
        raise exception 'Quantité de lot invalide.';
      end if;
      q := (entry->>'quantite')::bigint;
      if q < 1 or q > 2147483647 then
        raise exception 'Quantité de lot hors limites.';
      end if;
      assigned := assigned + q;
    end if;
  end loop;
  if assigned > new.quantite_produite then
    raise exception 'La somme des quantités de lot dépasse la quantité produite.';
  end if;
  if cardinality(numbers) > 0 then
    new.numero_lot := array_to_string(numbers, ' · ');
  end if;
  return new;
end;
$batches$;

drop trigger if exists lt_product_batches_guard on public.production;
create trigger lt_product_batches_guard
before insert or update on public.production
for each row execute function public.lt_product_batches_guard();
notify pgrst, 'reload schema';


-- v530-stock-reprise-cartons.sql

alter table public.ap_commandes drop constraint if exists ap_type_produit_chk;
alter table public.ap_commandes add constraint ap_type_produit_chk check(type_produit is null or (categorie='NATIONAL' and type_produit in ('N_RR','N_CP','N_GC')) or (categorie='INTERNATIONAL' and type_produit in ('I_RR','I_CP','I_2EX')));
alter table public.production add column if not exists jumbo_laize_mm numeric;
alter table public.production add column if not exists drop_mode text;
alter table public.production add column if not exists lots_historiques jsonb not null default '[]';
-- Cartons mixtes Algérie Poste : chaque élément est un tirage complet encore libre.
create table if not exists public.lt_ap_stock_boxes(
 id uuid primary key default gen_random_uuid(),client text not null,type_carton text not null check(type_carton in ('H1','H2')),
 contenu jsonb not null,net_kg numeric not null,gross_kg numeric not null,
 created_by text not null default public.get_username(),created_at timestamptz not null default now(),
 expedition_id uuid references public.expeditions(id) on delete set null
);
alter table public.lt_ap_stock_boxes enable row level security;
revoke all on public.lt_ap_stock_boxes from anon,authenticated;
grant select on public.lt_ap_stock_boxes to authenticated;
drop policy if exists lt_ap_boxes_read on public.lt_ap_stock_boxes;
create policy lt_ap_boxes_read on public.lt_ap_stock_boxes for select to authenticated using(public.is_operator() or exists(select 1 from public.operateurs where username=public.get_username() and role='visionnaire'));

create or replace function public.lt_expire_stock_boxes() returns integer
language plpgsql security definer set search_path='' as $expire$
declare n integer;total integer:=0;
begin
 delete from public.lt_ap_stock_boxes where expedition_id is null and created_at<=now()-interval '8 hours';
 get diagnostics n=row_count;total:=total+n;
 delete from public.cartons_stock where expedition_id is null and created_at<=now()-interval '8 hours';
 get diagnostics n=row_count;return total+n;
end;
$expire$;
revoke all on function public.lt_expire_stock_boxes() from public,anon;
grant execute on function public.lt_expire_stock_boxes() to authenticated;

create or replace function public.lt_create_ap_box(p_type text,p_runs uuid[]) returns uuid
language plpgsql security definer set search_path='' as $apbox$
declare actor text:=public.get_username();r record;customer text;weight numeric:=0;entries jsonb:='[]';result uuid;used numeric;
begin
 if not exists(select 1 from public.operateurs where username=public.get_username() and role in ('admin','operateur')) then raise exception 'Compte opérateur requis.';end if;
 if p_type not in ('H1','H2') or coalesce(cardinality(p_runs),0)=0 then raise exception 'Choisissez H1 ou H2 et au moins un paquet.';end if;
 perform pg_advisory_xact_lock(hashtextextended('lt-ap-boxes',0));
 perform public.lt_expire_stock_boxes();
 if cardinality(p_runs)<>(select count(distinct id) from unnest(p_runs) u(id)) then raise exception 'Paquet sélectionné deux fois.';end if;
 if (select count(*) from public.ap_productions where id=any(p_runs))<>cardinality(p_runs) then raise exception 'Tirage introuvable.';end if;
 perform p.id from public.ap_productions p where p.id=any(p_runs) order by p.id for update;
 for r in select p.*,c.client,c.ap_numero,c.type_produit from public.ap_productions p join public.ap_commandes c on c.id=p.commande_id where p.id=any(p_runs) order by p.id loop
  if r.statut<>'TERMINE' or r.quantite_imprimee<=0 then raise exception 'Seuls les paquets validés sont disponibles.';end if;
  if r.type_produit not in ('N_RR','N_CP','N_GC','I_RR','I_CP','I_2EX') then raise exception 'Type AP non reconnu.';end if;
  if customer is null then customer:=upper(regexp_replace(btrim(r.client),'\s+',' ','g'));end if;
  if coalesce(customer,'')='' then raise exception 'Client destinataire obligatoire.';end if;
  if upper(regexp_replace(btrim(r.client),'\s+',' ','g'))<>customer then raise exception 'Un carton mixte doit avoir un seul client destinataire.';end if;
  select coalesce(sum(public.lt_number(l.quantite)),0) into used from public.lignes_expedition l where l.ap_production_id=r.id;
  if used>0 or exists(select 1 from public.lt_ap_stock_boxes b where b.expedition_id is null and exists(select 1 from jsonb_array_elements(b.contenu) j where j->>'run_id'=r.id::text)) then raise exception 'Le tirage % est déjà affecté à un envoi ou un carton.',r.id;end if;
  weight:=weight+r.quantite_imprimee/1000.0*coalesce(r.poids_paquet_ap,case when r.type_produit in ('N_GC','I_2EX') then .500 else .750 end);
  entries:=entries||jsonb_build_array(jsonb_build_object('run_id',r.id,'order_id',r.commande_id,'ap_numero',r.ap_numero,'type',r.type_produit,'quantity',r.quantite_imprimee,'first',r.numero_debut,'last',r.numero_fin,'machine',r.imprimante,'operator',r.created_by,'packet_kg',coalesce(r.poids_paquet_ap,case when r.type_produit in ('N_GC','I_2EX') then .500 else .750 end)));
 end loop;
 if weight+(case when p_type='H1' then .420 else .465 end)>15 then raise exception 'Ce carton dépasserait 15 kg. Répartissez les paquets dans plusieurs cartons.';end if;
 insert into public.lt_ap_stock_boxes(client,type_carton,contenu,net_kg,gross_kg,created_by) values(customer,p_type,entries,weight,weight+case when p_type='H1' then .420 else .465 end,actor) returning id into result;
 return result;
end;
$apbox$;
create or replace function public.lt_delete_ap_box(p_id uuid) returns void
language plpgsql security definer set search_path='' as $unpack$
begin
 if not exists(select 1 from public.operateurs where username=public.get_username() and role in ('admin','operateur')) then raise exception 'Compte opérateur requis.';end if;
 delete from public.lt_ap_stock_boxes where id=p_id and expedition_id is null;
 if not found then raise exception 'Carton introuvable ou déjà rattaché à un envoi.';end if;
end;
$unpack$;
revoke all on function public.lt_create_ap_box(text,uuid[]) from public;
revoke all on function public.lt_delete_ap_box(uuid) from public;
grant execute on function public.lt_create_ap_box(text,uuid[]) to authenticated;
grant execute on function public.lt_delete_ap_box(uuid) to authenticated;


create or replace function public.cartons_stock_production_guard() returns trigger
language plpgsql security definer set search_path='' as $reserved$
declare allocated numeric;sent numeric;
begin
 if tg_op='UPDATE' and (new.reference,new.unite,new.poids_bobine) is not distinct from (old.reference,old.unite,old.poids_bobine) then
  select coalesce(sum((b.contenu->>old.id::text)::numeric),0) into allocated from public.cartons_stock b where b.expedition_id is null and b.contenu ? old.id::text;
  select coalesce(sum(public.lt_number(l.quantite)),0) into sent from public.lignes_expedition l where l.production_id=old.id;
  if new.quantite_produite>=allocated+sent then return new;end if;
 end if;
 if exists(select 1 from public.cartons_stock where contenu ? old.id::text) then raise exception 'La modification ne doit pas changer le contenu déjà affecté à un carton.';end if;
 if tg_op='DELETE' then return old;end if;return new;
end;
$reserved$;
drop trigger if exists cartons_stock_production_guard on public.production;
create trigger cartons_stock_production_guard before update or delete on public.production for each row execute function public.cartons_stock_production_guard();

-- Reprise atomique : le cumul ne se fusionne que s’il n’a aucune affectation.
create table if not exists public.lt_production_additions(
 id uuid primary key default gen_random_uuid(),production_id uuid not null references public.production(id) on delete cascade,
 quantity integer not null check(quantity>0),date_production date not null,created_by text not null,created_at timestamptz not null default now());
alter table public.lt_production_additions enable row level security;
revoke all on public.lt_production_additions from anon,authenticated;
grant select on public.lt_production_additions to authenticated;
drop policy if exists lt_additions_read on public.lt_production_additions;
create policy lt_additions_read on public.lt_production_additions for select to authenticated using(exists(select 1 from public.operateurs where username=public.get_username() and role in ('admin','operateur','visionnaire')));
create or replace function public.lt_resume_production(p_source uuid,p_quantity integer,p_date date,p_batches jsonb default '[]',p_details jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $resume$
declare original public.production%rowtype;ids uuid[];total bigint;shipped bigint;reserved boolean;result uuid;payload jsonb;cols text;expr text;batch_list jsonb;legacy_list jsonb;merged boolean;box record;new_content jsonb;box_qty bigint;
begin
 if not exists(select 1 from public.operateurs where username=public.get_username() and role in ('admin','operateur')) or p_quantity is null or p_quantity<1 or p_date is null then raise exception 'Quantité et date de reprise obligatoires.';end if;
 perform pg_advisory_xact_lock(hashtextextended('lt-production-reprise',0));
 perform pg_advisory_xact_lock(hashtext('logitrak_stock_v23'));
 select * into original from public.production where id=p_source for update;
 if not found then raise exception 'Production introuvable.';end if;
 perform p.id from public.production p where p.of_numero=original.of_numero and p.reference=original.reference and coalesce(p.client,'STOCK')=coalesce(original.client,'STOCK') and p.unite=original.unite order by p.id for update;
 select array_agg(id),sum(quantite_produite) into ids,total from public.production p where p.of_numero=original.of_numero and p.reference=original.reference and coalesce(p.client,'STOCK')=coalesce(original.client,'STOCK') and p.unite=original.unite;
 select coalesce(sum(public.lt_number(l.quantite)),0) into shipped from public.lignes_expedition l where l.production_id=any(ids);
 select exists(select 1 from public.cartons_stock b where b.expedition_id is not null and exists(select 1 from unnest(ids) u(id) where b.contenu ? u.id::text)) into reserved;

 merged:=shipped=0 and not reserved;
 if jsonb_typeof(p_batches) is distinct from 'array' then raise exception 'Lots de production invalides.';end if;
 if (select coalesce(sum((j->>'quantite')::numeric),0) from jsonb_array_elements(p_batches) j)>p_quantity then raise exception 'Les lots dépassent la quantité ajoutée.';end if;
 if merged then
  select coalesce(jsonb_agg(j),'[]') into legacy_list from public.production p cross join lateral jsonb_array_elements(
   coalesce(p.lots_historiques,'[]') || case when coalesce(p.numero_lot,'')<>'' and jsonb_array_length(coalesce(p.lots_tracabilite,'[]'))=0 and jsonb_array_length(coalesce(p.lots_historiques,'[]'))=0 then jsonb_build_array(jsonb_build_object('numero',p.numero_lot,'date_production',p.date_production,'origine','historique')) else '[]'::jsonb end
  ) j where p.id=any(ids);
  select coalesce(jsonb_agg(j||jsonb_build_object('date_production',coalesce(j->>'date_production',p.date_production::text))),'[]') into batch_list from public.production p cross join lateral jsonb_array_elements(coalesce(p.lots_tracabilite,'[]')) j where p.id=any(ids);
  batch_list:=batch_list||p_batches;
  -- Les identifiants identiques sont regroupés ; une quantité non précisée reste non précisée.
  select coalesce(jsonb_agg(jsonb_build_object('numero',n,'quantite',q,'date_production',d)),'[]') into batch_list from (
    select upper(j->>'numero') n,min(j->>'date_production') d,case when bool_or(j->>'quantite' is null) then null else sum((j->>'quantite')::bigint) end q from jsonb_array_elements(batch_list) j group by upper(j->>'numero')) b;
  insert into public.lt_production_additions(production_id,quantity,date_production,created_by,created_at)
   select p_source,p.quantite_produite-coalesce((select sum(a.quantity) from public.lt_production_additions a where a.production_id=p.id),0),p.date_production,p.created_by,p.created_at
   from public.production p where p.id=any(ids) and p.id<>p_source and p.quantite_produite>coalesce((select sum(a.quantity) from public.lt_production_additions a where a.production_id=p.id),0);
  for box in select * from public.cartons_stock b where b.expedition_id is null and exists(select 1 from unnest(ids) u(id) where b.contenu ? u.id::text) for update loop
   select coalesce(sum((box.contenu->>u.id::text)::bigint),0) into box_qty from unnest(ids) u(id);
   select coalesce(jsonb_object_agg(key,value),'{}') into new_content from jsonb_each(box.contenu) where not(key=any(select u.id::text from unnest(ids) u(id)));
   new_content:=new_content||jsonb_build_object(p_source::text,box_qty);
   update public.cartons_stock set contenu=new_content,revision=gen_random_uuid() where id=box.id;
  end loop;
  -- Ne pas supprimer les sessions des anciennes lignes avant de les rattacher au cumul.
  update public.lt_production_additions set production_id=p_source where production_id=any(ids) and production_id<>p_source;
  delete from public.production where id=any(ids) and id<>p_source;
  update public.production set quantite_produite=total+p_quantity,lots_tracabilite=batch_list,lots_historiques=legacy_list,objectif_of=coalesce((p_details->>'objectif_of')::integer,objectif_of),drop_mode=p_details->>'drop_mode',jumbo_laize_mm=(p_details->>'jumbo_laize_mm')::numeric,nb_poses_front=(p_details->>'nb_poses_front')::integer,bobines_par_drop=(p_details->>'bobines_par_drop')::integer,nb_drops=case when (p_details->>'bobines_par_drop')::numeric>0 then ceil((total+p_quantity)::numeric/(p_details->>'bobines_par_drop')::numeric) else null end,nb_cartons_total=0,qte_carton_partiel=0,qte_reliquat=0,reliquat_mode='',reliquat_carton='' where id=p_source;
  result:=p_source;
  insert into public.lt_production_additions(production_id,quantity,date_production,created_by) values(result,p_quantity,p_date,public.get_username());
 else
  payload:=to_jsonb(original)||(select coalesce(jsonb_object_agg(key,value),'{}') from jsonb_each(p_details) where key in ('plaque_id','objectif_of','nb_poses_front','bobines_par_drop','nb_drops','jumbo_laize_mm','drop_mode'))||jsonb_build_object('quantite_produite',p_quantity,'date_production',p_date,'lots_tracabilite',p_batches,'lots_historiques','[]'::jsonb,'numero_lot','','created_by',public.get_username(),'nb_cartons_total',0,'qte_carton_partiel',0,'qte_reliquat',0,'reliquat_mode','','reliquat_carton','');
  select string_agg(format('%I',attname),',' order by attnum),string_agg(format('r.%I',attname),',' order by attnum) into cols,expr from pg_attribute where attrelid='public.production'::regclass and attnum>0 and not attisdropped and attgenerated='' and attidentity='' and attname not in ('id','created_at','updated_at','revision');
  execute format('insert into public.production(%s) select %s from jsonb_populate_record(null::public.production,$1) r returning id',cols,expr) into result using payload;
 end if;
 return jsonb_build_object('id',result,'merged',merged,'previous',total,'shipped',shipped,'stock_before',total-shipped,'added',p_quantity,'total',total+p_quantity);
end;
$resume$;
revoke all on function public.lt_resume_production(uuid,integer,date,jsonb,jsonb) from public;
grant execute on function public.lt_resume_production(uuid,integer,date,jsonb,jsonb) to authenticated;

-- Suppression d’un tirage : empêcher la perte du contenu d’un carton AP.
create or replace function public.lt_ap_box_run_guard() returns trigger language plpgsql set search_path='' as $protect$
begin
 if exists(select 1 from public.lt_ap_stock_boxes b where exists(select 1 from jsonb_array_elements(b.contenu) j where j->>'run_id'=old.id::text)) then raise exception 'Défaites le carton AP associé avant de modifier ou supprimer ce tirage.';end if;
 if tg_op='DELETE' then return old;end if;return new;
end;
$protect$;
drop trigger if exists lt_ap_box_run_guard on public.ap_productions;
create trigger lt_ap_box_run_guard before delete or update of quantite_imprimee,numero_debut,numero_fin,commande_id on public.ap_productions for each row execute function public.lt_ap_box_run_guard();

create or replace function public.lt_ap_box_order_guard() returns trigger language plpgsql set search_path='' as $orderbox$
begin
 if (new.client,new.categorie,new.type_produit) is distinct from (old.client,old.categorie,old.type_produit)
 and exists(select 1 from public.lt_ap_stock_boxes b where exists(select 1 from jsonb_array_elements(b.contenu) j where j->>'order_id'=old.id::text)) then
 raise exception 'Des paquets de cette commande sont dans un carton mixte. Défaites son colisage avant de changer le client ou le type.';end if;
 return new;
end;
$orderbox$;
drop trigger if exists lt_ap_box_order_guard on public.ap_commandes;
create trigger lt_ap_box_order_guard before update on public.ap_commandes for each row execute function public.lt_ap_box_order_guard();

do $audit$
begin
 if to_regprocedure('public.lt_audit_change()') is not null then
  drop trigger if exists lt_audit_change on public.lt_ap_stock_boxes;
  create trigger lt_audit_change after insert or update or delete on public.lt_ap_stock_boxes for each row execute function public.lt_audit_change();
 end if;
end;
$audit$;
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('logitrak-expire-stock-boxes-8h','* * * * *','select public.lt_expire_stock_boxes();');


-- v530-envois.sql

-- Garder les contrôles et la numérotation du RPC existant, enlever uniquement le colisage obligatoire AVANT l’envoi.
do $install$
declare definition text;pos_start integer;pos_end integer;
begin
 if to_regprocedure('public.lt_save_expedition_base(uuid,date,text,text,text,jsonb)') is null then
  alter function public.save_expedition(uuid,date,text,text,text,jsonb) rename to lt_save_expedition_base;
 end if;
 select pg_get_functiondef('public.lt_save_expedition_base(uuid,date,text,text,text,jsonb)'::regprocedure) into definition;
 pos_start:=strpos(definition,'-- Vérification du colisage pour les lots de production');
 pos_end:=strpos(definition,'-- Contrôle strict des quantités demandées');
 if pos_start>0 and pos_end>pos_start then definition:=substr(definition,1,pos_start-1)||substr(definition,pos_end);end if;
 if strpos(definition,'Colisage non validé :')>0 then raise exception 'Version du RPC de base différente. Ne pas poursuivre : le colisage obligatoire doit être retiré de cette version.';end if;
 execute definition;
end;
$install$;
revoke all on function public.lt_save_expedition_base(uuid,date,text,text,text,jsonb) from public,anon,authenticated;

create or replace function public.save_expedition(p_id uuid,p_date_envoi date,p_numero_bl text,p_transporteur text,p_observations text,p_items jsonb)
returns uuid language plpgsql security definer set search_path='' as $dispatch$
declare b public.lt_ap_stock_boxes%rowtype;box_id uuid;ids uuid[]:=array[]::uuid[];source record;qty numeric;used numeric;reserved numeric;result uuid;
begin
 if not exists(select 1 from public.operateurs where username=public.get_username() and role in ('admin','operateur')) then raise exception 'Connexion opérateur requise.';end if;
 if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Articles invalides.';end if;
 perform pg_advisory_xact_lock(hashtextextended('lt-ap-boxes',0));
 perform public.lt_expire_stock_boxes();
 for box_id in select distinct (j->'colisage_detail'->>'ap_stock_box_id')::uuid from jsonb_array_elements(p_items) j where nullif(j->'colisage_detail'->>'ap_stock_box_id','') is not null loop
  select * into b from public.lt_ap_stock_boxes where id=box_id for update;
  if not found or (b.expedition_id is not null and b.expedition_id is distinct from p_id) then raise exception 'Carton AP indisponible ou défait après 8 heures.';end if;
  if exists(select 1 from jsonb_array_elements(b.contenu) part where
    (select coalesce(sum(public.lt_number(j->>'quantite')),0) from jsonb_array_elements(p_items) j
      where j->'colisage_detail'->>'ap_stock_box_id'=b.id::text and j->'colisage_detail'->>'ap_production_id'=part->>'run_id')<>(part->>'quantity')::numeric) then raise exception 'Importez le carton AP complet, sans changer les quantités de ses paquets.';end if;
  if exists(select 1 from jsonb_array_elements(p_items) j where j->'colisage_detail'->>'ap_stock_box_id'=b.id::text
    and (upper(regexp_replace(btrim(j->>'destinataire'),'\s+',' ','g'))<>b.client or not exists(select 1 from jsonb_array_elements(b.contenu) part where part->>'run_id'=j->'colisage_detail'->>'ap_production_id'))) then raise exception 'Contenu ou client du carton AP incohérent.';end if;
  ids:=array_append(ids,b.id);
 end loop;
 -- Les réservations des cartons AP sont prises en compte pour toutes les sorties AP.
 perform p.id from public.ap_productions p where p.id in(select (j->'colisage_detail'->>'ap_production_id')::uuid from jsonb_array_elements(p_items) j where nullif(j->'colisage_detail'->>'ap_production_id','') is not null) order by p.id for update;
 for source in select p.id,p.quantite_imprimee,p.statut from public.ap_productions p where p.id in(select (j->'colisage_detail'->>'ap_production_id')::uuid from jsonb_array_elements(p_items) j where nullif(j->'colisage_detail'->>'ap_production_id','') is not null) loop
  select coalesce(sum(public.lt_number(j->>'quantite')),0) into qty from jsonb_array_elements(p_items) j where j->'colisage_detail'->>'ap_production_id'=source.id::text;
  select coalesce(sum(public.lt_number(l.quantite)),0) into used from public.lignes_expedition l where l.ap_production_id=source.id and l.expedition_id is distinct from p_id;
  select coalesce(sum((part->>'quantity')::numeric),0) into reserved from public.lt_ap_stock_boxes x cross join lateral jsonb_array_elements(x.contenu) part where x.expedition_id is null and not(x.id=any(ids)) and part->>'run_id'=source.id::text;
  if source.statut<>'TERMINE' or qty+used+reserved>source.quantite_imprimee then raise exception 'Paquets AP déjà réservés ou quantité supérieure au stock.';end if;
 end loop;
 result:=public.lt_save_expedition_base(p_id,p_date_envoi,p_numero_bl,p_transporteur,p_observations,p_items);
 update public.lt_ap_stock_boxes set expedition_id=null where expedition_id=result and not(id=any(ids));
 update public.lt_ap_stock_boxes set expedition_id=result where id=any(ids);
 return result;
end;
$dispatch$;
revoke all on function public.save_expedition(uuid,date,text,text,text,jsonb) from public,anon;
grant execute on function public.save_expedition(uuid,date,text,text,text,jsonb) to authenticated;
notify pgrst,'reload schema';


-- v530-cartons-generaux.sql

create or replace function public.save_carton_stock(
  p_id uuid, p_type text, p_contenu jsonb, p_revision uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_box public.cartons_stock%rowtype;
  v_lot public.production%rowtype;
  v_item record;
  v_other bigint;
  v_normal bigint;
  v_mixte bigint;
  v_reste int;
  v_poids numeric;
begin
  if not exists(select 1 from public.operateurs where username=public.get_username() and role in ('admin','operateur')) then raise exception 'Accès opérateur requis.'; end if;
  perform public.lt_expire_stock_boxes();
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('logitrak_stock_v23'));
  if p_id is not null then
    select * into v_box from public.cartons_stock where id = p_id for update;
    if not found or v_box.expedition_id is not null or v_box.revision is distinct from p_revision then
      raise exception 'Ce carton a changé ou a été expédié. Rechargez le stock.';
    end if;
    if p_contenu is null then
      delete from public.cartons_stock where id = p_id;
      return p_id;
    end if;
  end if;
  if p_type is null or p_type not in ('H1', 'H2') or
     jsonb_typeof(p_contenu) is distinct from 'object' or p_contenu = '{}'::jsonb then
    raise exception 'Choisissez un carton et au moins un reliquat.';
  end if;
  v_poids := case p_type when 'H1' then 0.420 else 0.465 end;
  for v_item in select key, value from jsonb_each_text(p_contenu) order by key loop
    if v_item.value is null or v_item.value !~ '^[1-9][0-9]{0,8}$' then raise exception 'Quantité invalide.'; end if;
    select * into v_lot from public.production where id = v_item.key::uuid for update;
    if not found then raise exception 'Production introuvable.'; end if;
    select coalesce(sum((b.contenu->>v_item.key)::int), 0) into v_other
      from public.cartons_stock b where b.expedition_id is null and b.id is distinct from p_id and b.contenu ? v_item.key;
    if v_item.key <> v_lot.id::text then raise exception 'Identifiant de lot invalide.'; end if;
    select coalesce(sum(q) filter (where not mixte), 0), coalesce(sum(q) filter (where mixte), 0)
      into v_normal, v_mixte
      from (select coalesce(nullif(regexp_replace(quantite, '[^0-9]', '', 'g'), '')::bigint, 0) q,
                   colisage_detail->>'mixte' is not distinct from 'true' as mixte
              from public.lignes_expedition where production_id = v_lot.id) l;
    v_reste := v_lot.quantite_produite - v_normal - v_mixte;
    if v_item.value::int + v_other > v_reste then
      raise exception 'Stock disponible insuffisant pour % (%).', v_lot.reference, v_lot.of_numero;
    end if;
    v_poids := v_poids + v_item.value::int * coalesce(nullif(v_lot.poids_bobine, 0),
      greatest(0, v_lot.poids_carton - coalesce(nullif(v_lot.poids_carton_vide, 0),
        case v_lot.type_carton when 'H1' then 0.420 when 'H2' then 0.465 else 0 end)) / greatest(1, v_lot.qte_par_carton));
  end loop;
  if v_poids > 15 and not public.is_admin() then raise exception 'Le poids du carton dépasse 15 kg.'; end if;
  if p_id is null then
    insert into public.cartons_stock (type_carton, contenu) values (p_type, p_contenu) returning id into p_id;
  else
    update public.cartons_stock set type_carton = p_type, contenu = p_contenu, revision = gen_random_uuid() where id = p_id;
  end if;
  return p_id;
end $$;

revoke all on function public.save_carton_stock(uuid,text,jsonb,uuid) from public,anon;
grant execute on function public.save_carton_stock(uuid,text,jsonb,uuid) to authenticated;


-- v530-types-ap.sql

do $types$
declare def text;
begin
 if to_regprocedure('public.ap_regrouper_fractions(uuid,uuid)') is not null then
  select pg_get_functiondef('public.ap_regrouper_fractions(uuid,uuid)'::regprocedure) into def;
  def:=replace(def,'first_order.type_produit=''N_GC''','first_order.type_produit in (''N_GC'',''I_2EX'')');execute def;
 end if;
 if to_regprocedure('public.lt_audit_change()') is not null then
  select pg_get_functiondef('public.lt_audit_change()'::regprocedure) into def;
  def:=replace(def,'c.type_produit=''N_GC''','c.type_produit in (''N_GC'',''I_2EX'')');execute def;
 end if;
end;
$types$;

notify pgrst,'reload schema';
commit;
select jobname,schedule,active from cron.job where jobname='logitrak-expire-stock-boxes-8h';
