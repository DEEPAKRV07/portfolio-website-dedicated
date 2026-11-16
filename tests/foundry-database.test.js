import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { createSeed } from "../src/content/data.js";

// Runs the actual migrations and PostgreSQL grants, policies and transactions.
// The session claims and Storage catalogue substitute for hosted Auth and Storage.
test("Foundry private media, MFA, stale revisions and atomic publication in PostgreSQL", async () => {
  const db = new PGlite();
  const owner = "8c8df68c-428d-4ccc-9d2f-90e67fe76d6d";
  const other = "cabf39c0-b04b-4636-bf88-cfbed13d587e";
  const mediaPath = owner+"/proof.jpg";
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create schema storage;
      create table auth.users(id uuid primary key);
      create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
      create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
      create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant usage on schema auth,storage to anon,authenticated;
      grant select on storage.objects to anon,authenticated; grant insert on storage.objects to authenticated;
    `);
    for (const file of ["migrations/202610200001_portfolio.sql","foundry-owner.sql"])
      await db.exec((await readFile(new URL("../supabase/"+file,import.meta.url),"utf8")).replace(/^\uFEFF/,""));
    await db.query("insert into auth.users values($1),($2)",[owner,other]);
    await db.query("insert into public.portfolio_owners values($1)",[owner]);
    async function session(role, sub, aal) {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub,aal})]);
      await db.exec("set role "+role);
    }
    const doc = createSeed();
    const project = doc.records.find(r=>r.id==="kaatchi");
    doc.records.push({...structuredClone(project),id:"private-entry",slug:"private-entry",title:"Private draft",status:"draft"});
    project.relatedIds.push("private-entry");
    const media = {id:"attachment",type:"image",url:"https://example.test/storage/v1/object/authenticated/foundry-assets/"+mediaPath};
    project.media.push(media);
    const write = (revision,publish) => db.query("select public.write_foundry($1::jsonb,$2,$3) as revision",[JSON.stringify(doc),revision,publish]);
    const assets = () => db.query("select name from storage.objects");
    const count = async table => (await db.query("select count(*)::int as n from public."+table)).rows[0].n;

    await session("anon",null,null);
    await assert.rejects(write(0,false),/permission denied/);
    await assert.rejects(db.query("select * from public.portfolio_drafts"),/permission denied/);
    for (const [sub,aal] of [[other,"aal2"],[owner,"aal1"]]) {
      await session("authenticated",sub,aal);
      await assert.rejects(write(0,false),/Owner MFA/);
      await assert.rejects(db.query("insert into storage.objects values('foundry-assets',$1)",[mediaPath]),/row-level security/);
    }
    await session("authenticated",owner,"aal2");
    await assert.rejects(write(0,false),/not been uploaded/);
    await db.query("insert into storage.objects values('foundry-assets',$1)",[mediaPath]);
    assert.equal((await write(0,false)).rows[0].revision,1);
    await assert.rejects(write(0,true),/another session/);
    assert.equal(await count("portfolio_versions"),0);
    await session("anon",null,null);
    assert.equal((await assets()).rows.length,0);
    assert.equal(await count("portfolio_public"),0);
    await session("authenticated",owner,"aal2");
    await assert.rejects(db.query("update public.portfolio_public set snapshot='{}'"),/permission denied/);
    assert.equal((await write(1,true)).rows[0].revision,2);
    assert.equal(await count("portfolio_versions"),1);
    await session("anon",null,null);
    const publicDoc=(await db.query("select snapshot from public.portfolio_public")).rows[0].snapshot;
    assert.ok(publicDoc.records.some(r=>r.id==="kaatchi"));
    assert.ok(!publicDoc.records.some(r=>r.id==="private-entry"));
    assert.ok(!publicDoc.records.find(r=>r.id==="kaatchi").relatedIds.includes("private-entry"));
    assert.equal((await assets()).rows[0].name,mediaPath);
    await session("authenticated",other,"aal2");
    assert.equal(await count("portfolio_drafts"),0);
    assert.equal(await count("portfolio_versions"),0);
    await session("authenticated",owner,"aal2");
    media.visible=false;
    await write(2,true);
    await session("anon",null,null);
    assert.equal((await assets()).rows.length,0);
    assert.equal((await db.query("select snapshot from public.portfolio_public")).rows[0].snapshot.records.find(r=>r.id==="kaatchi").media.length,0);
  } finally { await db.close(); }
});
