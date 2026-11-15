-- Apply to the dedicated Foundry project after the portfolio base migration.
begin;
alter table public.portfolio_drafts add column if not exists revision bigint not null default 0;

create or replace function public.is_portfolio_owner()
returns boolean language sql stable security invoker set search_path = ''
as $$ select coalesce(auth.jwt()->>'aal' = 'aal2', false)
  and exists(select 1 from public.portfolio_owners where user_id = auth.uid()); $$;

revoke insert, update, delete on public.portfolio_public, public.portfolio_drafts, public.portfolio_versions from authenticated;
revoke execute on function public.publish_portfolio(jsonb,jsonb) from authenticated;
create or replace function public.foundry_policy_version()
returns integer language sql immutable set search_path = '' as $$ select 1; $$;
grant execute on function public.foundry_policy_version() to anon, authenticated;

-- Only the filtered content envelope can cross the publication boundary.
create or replace function public.foundry_public_layout(layout jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare entry jsonb; id text;
begin
  if layout is null or not (layout ? 'archives') then return layout; end if;
  for entry in select value from jsonb_array_elements(layout->'archives') where value->>'visible' is distinct from 'true' loop
    id := entry->>'id';
    layout := layout #- array['stations',id] #- array['waypoints',id] #- array['exhibits',id] #- array['paths','aisle-'||id];
  end loop;
  return jsonb_set(layout, '{archives}', coalesce((select jsonb_agg(value order by pos) from jsonb_array_elements(layout->'archives') with ordinality a(value,pos) where value->>'visible'='true'),'[]'::jsonb));
end; $$;
revoke all on function public.foundry_public_layout(jsonb) from public, anon, authenticated;

create or replace function public.foundry_public_view(doc jsonb)
returns jsonb language sql immutable set search_path = ''
as $$
with records as (
  select r, ord from jsonb_array_elements(doc->'records') with ordinality t(r, ord)
  where r->>'status' = 'published'
), nodes as (
  select n, ord from jsonb_array_elements(doc->'nodes') with ordinality t(n, ord)
  where n->>'visible' = 'true' and exists(select from records where r->>'id' = n->>'contentId')
), edges as (
  select e, ord from jsonb_array_elements(doc->'edges') with ordinality t(e, ord)
  where exists(select from nodes where n->>'id' = e->>'source')
    and exists(select from nodes where n->>'id' = e->>'target')
)
select jsonb_build_object(
  'schemaVersion', 3, 'profile', doc->'profile',
  'settings', jsonb_strip_nulls(jsonb_build_object('workshop', public.foundry_public_layout(doc->'settings'->'workshop'),'layouts','{}'::jsonb)),
  'records', coalesce((select jsonb_agg(r || jsonb_build_object('media',coalesce((select jsonb_agg(m order by pos) from jsonb_array_elements(r->'media') with ordinality x(m,pos) where m->>'visible' is distinct from 'false'),'[]'::jsonb),'relatedIds',
    coalesce((select jsonb_agg(rel order by pos) from jsonb_array_elements_text(r->'relatedIds') with ordinality x(rel,pos)
      where exists(select from records other where other.r->>'id' = rel)), '[]'::jsonb)) order by ord) from records),'[]'::jsonb),
  'nodes', coalesce((select jsonb_agg(n || jsonb_build_object('parentId',case when exists(select from nodes other where other.n->>'id' = nodes.n->>'parentId') then n->>'parentId' end) order by ord) from nodes),'[]'::jsonb),
  'edges', coalesce((select jsonb_agg(e order by ord) from edges),'[]'::jsonb))
$$;
revoke all on function public.foundry_public_view(jsonb) from public, anon, authenticated;

create or replace function public.write_foundry(document jsonb, expected_revision bigint, publish boolean)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare current_rev bigint; filtered jsonb;
begin
  if not public.is_portfolio_owner() then raise exception 'Owner MFA session required' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(91405217);
  select revision into current_rev from public.portfolio_drafts where id='portfolio';
  current_rev := coalesce(current_rev, 0);
  if expected_revision is distinct from current_rev then raise exception 'Draft changed in another session. Export your edits and reopen Studio before merging.' using errcode='40001'; end if;
  if not public.valid_portfolio_document(document) then raise exception 'Invalid draft'; end if;
  if exists(select from jsonb_array_elements(document->'records') r
    cross join lateral jsonb_array_elements(r->'media') m
    cross join lateral (values(m->>'url'),(m->>'poster')) as refs(url)
    cross join lateral (select split_part(refs.url,'/storage/v1/object/authenticated/foundry-assets/',2) as path) paths
    where paths.path <> '' and (split_part(paths.path,'/',1) <> auth.uid()::text or not exists(
      select from storage.objects o where o.bucket_id='foundry-assets' and o.name=paths.path))) then
    raise exception 'Media does not belong to this owner or has not been uploaded';
  end if;
  if exists(select 1 from jsonb_each(coalesce(document#>'{settings,workshop,exhibits}','{}'::jsonb)) entry
    cross join lateral (select split_part(entry.value->>'url','/storage/v1/object/authenticated/foundry-assets/',2) as path) paths
    where split_part(paths.path,'/',1) is distinct from auth.uid()::text or not exists(
      select from storage.objects o where o.bucket_id='foundry-assets' and o.name=paths.path and right(o.name,4)='.glb')) then
    raise exception 'Exhibit must reference an uploaded model owned by this account';
  end if;
  if document::text like '%"local-media:%' then raise exception 'Browser-only media must be uploaded first'; end if;
  insert into public.portfolio_drafts(id,snapshot,updated_at,revision) values('portfolio',document,now(),current_rev+1)
    on conflict(id) do update set snapshot=excluded.snapshot,updated_at=excluded.updated_at,revision=excluded.revision;
  if publish then
    filtered := public.foundry_public_view(document);
    if not public.valid_portfolio_document(filtered,true) then raise exception 'Invalid publication'; end if;
    insert into public.portfolio_versions(snapshot,label) values(document,'Publication '||(current_rev+1));
    insert into public.portfolio_public(id,snapshot,updated_at) values('portfolio',filtered,now())
      on conflict(id) do update set snapshot=excluded.snapshot,updated_at=excluded.updated_at;
  end if;
  return current_rev+1;
end;
$$;
revoke all on function public.write_foundry(jsonb,bigint,boolean) from public, anon;
grant execute on function public.write_foundry(jsonb,bigint,boolean) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('foundry-assets','foundry-assets',false,20971520,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','application/pdf','model/gltf-binary'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy foundry_owner_upload on storage.objects for insert to authenticated
 with check(bucket_id='foundry-assets' and split_part(name,'/',1)=auth.uid()::text and public.is_portfolio_owner());
create policy foundry_owner_read on storage.objects for select to authenticated
 using(bucket_id='foundry-assets' and split_part(name,'/',1)=auth.uid()::text and public.is_portfolio_owner());
create policy foundry_published_read on storage.objects for select to anon, authenticated
 using(bucket_id='foundry-assets' and exists(select 1 from public.portfolio_public p
 cross join lateral jsonb_array_elements(p.snapshot->'records') r
 cross join lateral jsonb_array_elements(r->'media') m
 where m->>'visible' is distinct from 'false' and (
 split_part(m->>'url','/storage/v1/object/authenticated/foundry-assets/',2)=storage.objects.name or
 split_part(m->>'poster','/storage/v1/object/authenticated/foundry-assets/',2)=storage.objects.name)));
create policy foundry_published_exhibit on storage.objects for select to anon, authenticated
 using(bucket_id='foundry-assets' and exists(select 1 from public.portfolio_public p
 cross join lateral jsonb_each(coalesce(p.snapshot#>'{settings,workshop,exhibits}','{}'::jsonb)) entry
 where split_part(entry.value->>'url','/storage/v1/object/authenticated/foundry-assets/',2)=storage.objects.name));
commit;
