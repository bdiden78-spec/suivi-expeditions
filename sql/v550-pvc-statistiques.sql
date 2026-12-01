-- LogiTrak 5.5.0 — options des cartes PVC. Depuis la base 5.4.0.
begin;
do $pvc_columns$
declare first_install boolean;
begin
 select not exists(select 1 from pg_attribute where attrelid='public.production'::regclass and attname='pvc_rfid' and not attisdropped) into first_install;
 alter table public.production add column if not exists pvc_rfid boolean not null default false;
 alter table public.production add column if not exists pvc_imprime boolean not null default false;
 if first_install then
  update public.production set
   pvc_rfid=(coalesce(btrim(inlay),'')<>'' or upper(reference)~'^PVC[A-Z]' or upper(reference)~'^PVC-[A-Z]'),
   pvc_imprime=(upper(coalesce(designation,'')) like '%IMPRIM%')
  where type_produit='CARTE_PVC' or upper(coalesce(categorie,'')) like '%PVC%';
 end if;
end;
$pvc_columns$;
create or replace function public.lt_pvc_features_guard() returns trigger language plpgsql set search_path='' as $pvc$
begin
 if new.type_produit='CARTE_PVC' or upper(coalesce(new.categorie,'')) like '%PVC%' then
  if new.pvc_rfid and coalesce(btrim(new.inlay),'')='' then raise exception 'Carte PVC RFID : la référence de l’inlay utilisé est obligatoire.';end if;
  if not new.pvc_rfid then new.inlay:='';end if;
 else
  new.pvc_rfid:=false;new.pvc_imprime:=false;
 end if;
 return new;
end;
$pvc$;
drop trigger if exists lt_pvc_features_guard on public.production;
create trigger lt_pvc_features_guard before insert or update on public.production for each row execute function public.lt_pvc_features_guard();

create or replace function public.lt_resume_production(p_source uuid,p_quantity integer,p_date date,p_batches jsonb default '[]',p_details jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $resume$
declare original public.production%rowtype;ids uuid[];total bigint;shipped bigint;reserved boolean;result uuid;payload jsonb;cols text;expr text;batch_list jsonb;legacy_list jsonb;merged boolean;box record;new_content jsonb;box_qty bigint;
begin
 if not exists(select 1 from public.operateurs where username=public.get_username() and role in ('admin','operateur')) or p_quantity is null or p_quantity<1 or p_date is null then raise exception 'Quantité et date de reprise obligatoires.';end if;
 perform pg_advisory_xact_lock(hashtextextended('lt-production-reprise',0));
 perform pg_advisory_xact_lock(hashtext('logitrak_stock_v23'));
 select * into original from public.production where id=p_source for update;
 if not found then raise exception 'Production introuvable.';end if;
 perform p.id from public.production p where p.of_numero=original.of_numero and p.reference=original.reference and coalesce(p.client,'STOCK')=coalesce(original.client,'STOCK') and p.unite=original.unite and p.pvc_rfid=original.pvc_rfid and p.pvc_imprime=original.pvc_imprime and coalesce(p.inlay,'')=coalesce(original.inlay,'') order by p.id for update;
 select array_agg(id),sum(quantite_produite) into ids,total from public.production p where p.of_numero=original.of_numero and p.reference=original.reference and coalesce(p.client,'STOCK')=coalesce(original.client,'STOCK') and p.unite=original.unite and p.pvc_rfid=original.pvc_rfid and p.pvc_imprime=original.pvc_imprime and coalesce(p.inlay,'')=coalesce(original.inlay,'');
 select coalesce(sum(public.lt_number(l.quantite)),0) into shipped from public.lignes_expedition l where l.production_id=any(ids);
 select exists(select 1 from public.cartons_stock b where b.expedition_id is not null and exists(select 1 from unnest(ids) u(id) where b.contenu ? u.id::text)) into reserved;

 if original.plaque_id is not null and nullif(p_details->>'plaque_id','') is not null and original.plaque_id<>(p_details->>'plaque_id')::uuid then raise exception 'La reprise doit conserver la plaque du lot précédent. Utilisez la correction administrateur pour la changer.';end if;
 if (original.type_produit='CARTE_PVC' or upper(coalesce(original.categorie,'')) like '%PVC%') and (
  (p_details ? 'pvc_rfid' and (p_details->>'pvc_rfid')::boolean is distinct from original.pvc_rfid) or
  (p_details ? 'pvc_imprime' and (p_details->>'pvc_imprime')::boolean is distinct from original.pvc_imprime) or
  (original.pvc_rfid and coalesce(btrim(original.inlay),'')<>'' and p_details ? 'inlay' and p_details->>'inlay' is distinct from original.inlay)
 ) then raise exception 'La reprise doit conserver les caractéristiques PVC et l’inlay du lot précédent. Utilisez la modification du lot pour les corriger.';end if;
 merged:=shipped=0 and not reserved;
 if jsonb_typeof(p_batches) is distinct from 'array' then raise exception 'Lots de production invalides.';end if;
 if (select coalesce(sum((j->>'quantite')::numeric),0) from jsonb_array_elements(p_batches) j)>p_quantity then raise exception 'Les lots dépassent la quantité ajoutée.';end if;
 -- La date de chaque nouveau lot est celle de la reprise, même si la production initiale date d’une autre année.
 select coalesce(jsonb_agg(j||jsonb_build_object('date_production',p_date)),'[]'::jsonb) into p_batches from jsonb_array_elements(p_batches) j;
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
  update public.production set pvc_rfid=coalesce((p_details->>'pvc_rfid')::boolean,pvc_rfid),pvc_imprime=coalesce((p_details->>'pvc_imprime')::boolean,pvc_imprime),inlay=coalesce(p_details->>'inlay',inlay),plaque_id=coalesce((p_details->>'plaque_id')::uuid,plaque_id),etq_par_bobine=coalesce((p_details->>'etq_par_bobine')::integer,etq_par_bobine),cartes_par_paquet=coalesce((p_details->>'cartes_par_paquet')::integer,cartes_par_paquet),lineaire_par_bobine_m=coalesce((p_details->>'lineaire_par_bobine_m')::numeric,lineaire_par_bobine_m),quantite_produite=total+p_quantity,lots_tracabilite=batch_list,lots_historiques=legacy_list,objectif_of=coalesce((p_details->>'objectif_of')::integer,objectif_of),drop_mode=p_details->>'drop_mode',jumbo_laize_mm=(p_details->>'jumbo_laize_mm')::numeric,nb_poses_front=(p_details->>'nb_poses_front')::integer,bobines_par_drop=(p_details->>'bobines_par_drop')::integer,nb_drops=case when (p_details->>'bobines_par_drop')::numeric>0 then ceil((total+p_quantity)::numeric/(p_details->>'bobines_par_drop')::numeric) else null end,nb_cartons_total=0,qte_carton_partiel=0,qte_reliquat=0,reliquat_mode='',reliquat_carton='' where id=p_source;
  result:=p_source;
  insert into public.lt_production_additions(production_id,quantity,date_production,created_by) values(result,p_quantity,p_date,public.get_username());
 else
  payload:=to_jsonb(original)||(select coalesce(jsonb_object_agg(key,value),'{}') from jsonb_each(p_details) where key in ('pvc_rfid','pvc_imprime','inlay','etq_par_bobine','cartes_par_paquet','lineaire_par_bobine_m','plaque_id','objectif_of','nb_poses_front','bobines_par_drop','nb_drops','jumbo_laize_mm','drop_mode'))||jsonb_build_object('quantite_produite',p_quantity,'date_production',p_date,'lots_tracabilite',p_batches,'lots_historiques','[]'::jsonb,'numero_lot','','created_by',public.get_username(),'nb_cartons_total',0,'qte_carton_partiel',0,'qte_reliquat',0,'reliquat_mode','','reliquat_carton','');
  select string_agg(format('%I',attname),',' order by attnum),string_agg(format('r.%I',attname),',' order by attnum) into cols,expr from pg_attribute where attrelid='public.production'::regclass and attnum>0 and not attisdropped and attgenerated='' and attidentity='' and attname not in ('id','created_at','updated_at','revision');
  execute format('insert into public.production(%s) select %s from jsonb_populate_record(null::public.production,$1) r returning id',cols,expr) into result using payload;
 end if;
 return jsonb_build_object('id',result,'merged',merged,'previous',total,'shipped',shipped,'stock_before',total-shipped,'added',p_quantity,'total',total+p_quantity);
end;
$resume$;
revoke all on function public.lt_resume_production(uuid,integer,date,jsonb,jsonb) from public;
grant execute on function public.lt_resume_production(uuid,integer,date,jsonb,jsonb) to authenticated;


notify pgrst,'reload schema';
commit;
