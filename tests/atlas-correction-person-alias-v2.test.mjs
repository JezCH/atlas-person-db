import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { requireManifest, createCorrectionPersonAliasV2Service } = require("../server/atlas-correction-person-alias-v2-service.js");
const { createCorrectionManifestV2DispatchService } = require("../server/atlas-correction-manifest-v2-dispatch-service.js");

const ID="8e6aefc7-3ba4-5419-a64a-5f73479c52b4", OTHER="53e756b2-5623-5f83-ab0f-985609decf2c";
const person={id:ID,canonical_key:"Emperor Xuanzhao of Former Qin",person_type:"historical",historicity:"historical"};
const names=[
  {id:"1",person_id:ID,locale:"en",name:person.canonical_key,name_type:"canonical",is_preferred:true},
  {id:"2",person_id:ID,locale:"ko",name:"전진 선소제",name_type:"display",is_preferred:true}
];
function operation(overrides={}) { return {type:"add_person_alias",case_id:"fu-en",person_id:ID,locale:"en",alias:"Fu Jian",expected_canonical_key:person.canonical_key,expected_name_en:person.canonical_key,expected_name_ko:"전진 선소제",evidence_url:"https://example.org/source",...overrides}; }
function manifest(operations=[operation(),operation({case_id:"fu-ko",locale:"ko",alias:"부견"})]) { return {schema:"atlas-correction-manifest/v2",review_status:"approved",request_id:"test:alias",operations}; }
function mock({collision=false, drift=false, corrupt=false}={}) {
  let rows=structuredClone(names), ledger=null, before=null, next=3;
  if(collision) rows.push({id:"9",person_id:OTHER,locale:"en",name:"FU JIAN",name_type:"alias",is_preferred:false});
  const calls=[];
  const result=rows=>({rows:structuredClone(rows),rowCount:rows.length});
  const client={async query(sql, params=[]) {
    calls.push(sql);
    if(sql.startsWith("begin")){before={rows:structuredClone(rows),ledger:structuredClone(ledger)};return result([]);}
    if(sql==="rollback"){rows=before.rows;ledger=before.ledger;return result([]);}
    if(sql==="commit"||sql.includes("pg_advisory_xact_lock"))return result([]);
    if(sql.includes("to_regclass"))return result([{correction_manifest_runs:"atlas_v2.correction_manifest_runs"}]);
    if(sql.includes("from atlas_v2.correction_manifest_runs"))return result(ledger?[ledger]:[]);
    if(sql.startsWith("insert into atlas_v2.correction_manifest_runs")){ledger={manifest_hash:params[1],manifest_schema:params[2],result_snapshot:JSON.parse(params[3])};return result([]);}
    if(sql.includes("from atlas_v2.persons"))return result(params[0]===ID?[{...person,...(drift?{canonical_key:"wrong"}:{})}]:[]);
    if(sql.includes("from atlas_v2.person_names where person_id="))return result(rows.filter(r=>r.person_id===params[0]).sort((a,b)=>a.id.localeCompare(b.id)));
    if(sql.includes("from atlas_v2.person_names where lower(name)"))return result(rows.filter(r=>r.name.toLowerCase()===params[0].toLowerCase()));
    if(sql.startsWith("insert into atlas_v2.person_names")){
      const row={id:String(next++),person_id:params[0],locale:params[1],name:params[2],name_type:"alias",is_preferred:false};
      rows.push(row);
      if(corrupt) rows[0].name="wrong";
      return result([row]);
    }
    throw new Error("Unexpected SQL: "+sql);
  }};
  return {client,calls,rows:()=>structuredClone(rows),ledger:()=>ledger};
}

test("rejects unapproved, duplicate, preferred-name and malformed alias requests",()=>{
  assert.throws(()=>requireManifest({...manifest(),review_status:"draft"}),/APPROVED/);
  assert.throws(()=>requireManifest(manifest([operation(),operation({case_id:"other",alias:"FU JIAN"})])),/DUPLICATE/);
  assert.throws(()=>requireManifest(manifest([operation({alias:person.canonical_key})])),/ALREADY_PREFERRED/);
  assert.throws(()=>requireManifest(manifest([operation({evidence_url:""})])),/EVIDENCE/);
  assert.throws(()=>requireManifest(manifest([operation({locale:""})])),/INVALID/);
});

test("dry run rolls back both aliases; actual apply and replay preserve preferred rows",async()=>{
  const db=mock(),service=createCorrectionPersonAliasV2Service({client:db.client});
  const dry=await service.execute(manifest(),{dryRun:true});
  assert.equal(dry.committed,false);assert.equal(dry.result.alias_count_delta,2);assert.deepEqual(db.rows(),names);assert.equal(db.ledger(),null);
  const applied=await service.execute(manifest());
  assert.equal(applied.committed,true);assert.deepEqual(db.rows().slice(0,2),names);
  assert.deepEqual(db.rows().slice(2).map(r=>[r.name,r.name_type,r.is_preferred]),[["Fu Jian","alias",false],["부견","alias",false]]);
  assert.equal((await service.execute(manifest())).replay,true);
  assert.equal(db.rows().length,4);
  await assert.rejects(service.execute(manifest([operation({alias:"Changed name"})])),/REQUEST_ID_COLLISION/);
});

test("collision, stale canonical key and unrelated name drift fail closed and rollback",async()=>{
  for(const [options,error] of [[{collision:true},/NAME_COLLISION/],[{drift:true},/CANONICAL_KEY_DRIFT/],[{corrupt:true},/UNRELATED_NAME_OR_IDENTITY_DRIFT/]]){
    const db=mock(options), before=db.rows();
    await assert.rejects(createCorrectionPersonAliasV2Service({client:db.client}).execute(manifest()),error);
    assert.deepEqual(db.rows(),before);assert.equal(db.ledger(),null);
  }
});

test("existing correction dispatcher routes alias-only requests and rejects mixed operations",async()=>{
  const db=mock(), service=createCorrectionManifestV2DispatchService({client:db.client});
  assert.throws(()=>service.execute(manifest([operation(),{type:"rewrite_activity"}])),/MIXED_OPERATION_FAMILY/);
  assert.equal((await service.execute(manifest(),{dryRun:true})).result.alias_count_delta,2);
});
