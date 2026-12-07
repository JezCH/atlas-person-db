import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { requireManifest, createCorrectionPolityNameV2Service } = require("../server/atlas-correction-polity-name-v2-service.js");
const P="8785538e-ec07-4eba-bd05-5c7b3c7903c4", N="2c965f46-0000-4000-8000-000000000001", A="2c965f46-0000-4000-8000-000000000002", OTHER="2c965f46-0000-4000-8000-000000000003";
const polity={id:P,canonical_key:"Israel (modern state)",polity_type:"historical_polity",historicity:"historical"};
const oldName="이스라엘(현대 국가)", newName="이스라엘";
const old={id:N,polity_id:P,locale:"ko",name:oldName,name_type:"display",is_preferred:true};
const op={type:"replace_polity_preferred_name",case_id:"test-name",polity_id:P,locale:"ko",expected_name:oldName,replacement_name:newName,expected_preferred_name_id:N,preserve_previous_name_as_alias_id:A};
const manifest=(operations=[op])=>({schema:"atlas-correction-manifest/v2",review_status:"approved",request_id:"test-name-alias:v1",operations});
const clone=x=>structuredClone(x);
function fake(extra=[],failInsert=false,preferred=old){
  let names=clone([preferred,...extra]), ledger=null, backup;
  const result=rows=>({rowCount:rows.length,rows:clone(rows)});
  const client={async query(raw,args=[]){
    const q=raw.replace(/\s+/g," ").trim().toLowerCase();
    if(q.startsWith("begin ")){backup={names:clone(names),ledger:clone(ledger)};return result([]);}
    if(q==="rollback"){names=backup.names;ledger=backup.ledger;return result([]);}
    if(q==="commit"||q.includes("pg_advisory_xact_lock"))return result([]);
    if(q.includes("to_regclass"))return result([{correction_manifest_runs:"atlas_v2.correction_manifest_runs"}]);
    if(q.startsWith("select request_id,manifest_hash")){
      // Simulate jsonb key reordering on read-back, including nested polity objects.
      const ordered=x=>Array.isArray(x)?x.map(ordered):x&&typeof x==="object"?Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordered(x[k])])):x;
      return result(ledger?[ordered(ledger)]:[]);
    }
    if(q.startsWith("insert into atlas_v2.correction_manifest_runs")){ledger={request_id:args[0],manifest_hash:args[1],manifest_schema:args[2],result_snapshot:JSON.parse(args[3])};return result([ledger]);}
    if(q.includes("count(*)::bigint"))return result([{polities:"1",polity_names:String(names.length)}]);
    if(q.includes("from atlas_v2.polities where id="))return result(args[0]===P?[polity]:[]);
    if(q.startsWith("select")&&q.includes("from atlas_v2.polity_names")){
      if(q.includes("where id=$1::uuid"))return result(names.filter(n=>n.id===args[0]));
      if(q.includes("where polity_id=$1::uuid and locale=$2 and is_preferred=true"))return result(names.filter(n=>n.polity_id===args[0]&&n.locale===args[1]&&n.is_preferred));
      if(q.includes("where locale=$1 and name=$2"))return result(names.filter(n=>n.locale===args[0]&&n.name===args[1]&&(!q.includes("id<>")||n.id!==args[2])));
    }
    if(q.startsWith("update atlas_v2.polity_names")){const n=names.find(n=>n.id===args[1]&&n.polity_id===args[2]&&n.locale===args[3]&&n.is_preferred&&n.name===args[4]);if(!n)return result([]);n.name=args[0];return result([n]);}
    if(q.startsWith("insert into atlas_v2.polity_names")){if(failInsert)throw Error("injected insert failure");const n={id:args[0],polity_id:args[1],locale:args[2],name:args[3],name_type:"alias",is_preferred:false};names.push(n);return result([n]);}
    throw Error("Unhandled SQL: "+q);
  }};
  return {service:createCorrectionPolityNameV2Service({client}),names:()=>clone(names),ledger:()=>clone(ledger),removeAlias:()=>{names=names.filter(n=>n.id!==A);}};
}
test("reviewed rename preserves original preferred row UUID and searchable nonpreferred alias; replay verifies both",async()=>{
 const db=fake();const r=await db.service.execute(manifest());
 assert.equal(r.committed,true);assert.equal(r.result.operations[0].preferred_name_row_id,N);
 assert.deepEqual(db.names(),[{...old,name:newName},{id:A,polity_id:P,locale:"ko",name:oldName,name_type:"alias",is_preferred:false}]);
 assert.equal(r.result.counts_after.polity_names,"2");
 assert.equal((await db.service.execute(manifest())).replay,true);assert.equal(db.names().length,2);
 db.removeAlias();await assert.rejects(db.service.execute(manifest()),/PRESERVED_ALIAS_DRIFT/);
});
test("dry run rolls back preferred rename and alias together",async()=>{const db=fake();const r=await db.service.execute(manifest(),{dryRun:true});assert.equal(r.committed,false);assert.equal(r.result.counts_after.polity_names,"2");assert.deepEqual(db.names(),[old]);assert.equal(db.ledger(),null);});
test("old manifests retain exact previous cardinality and behavior",async()=>{const db=fake();const {preserve_previous_name_as_alias_id,expected_preferred_name_id,...legacy}=op;const m=manifest([legacy]);assert.equal("preserve_previous_name_as_alias_id" in requireManifest(m).operations[0],false);const r=await db.service.execute(m);assert.deepEqual(db.names(),[{...old,name:newName}]);assert.equal(r.result.counts_after.polity_names,"1");});
test("duplicate alias UUID, unrelated prior name or replacement collision fails closed",async()=>{
 assert.throws(()=>requireManifest(manifest([op,{...op,locale:"en",case_id:"second"}])),/ALIAS_ID_REUSED/);
 for(const [row,code] of [[{...old,id:A,name:"other",is_preferred:false},/ALIAS_ID_COLLISION/],[{...old,id:OTHER,polity_id:OTHER,is_preferred:false},/ALIAS_LABEL_COLLISION/],[{...old,id:OTHER,polity_id:OTHER,name:newName,is_preferred:false},/REPLACEMENT_COLLISION/]]){
  const db=fake([row]);const before=db.names();await assert.rejects(db.service.execute(manifest()),code);assert.deepEqual(db.names(),before);assert.equal(db.ledger(),null);
 }
});
test("alias insertion failure rolls back the preferred rename",async()=>{const db=fake([],true);await assert.rejects(db.service.execute(manifest()),/injected insert failure/);assert.deepEqual(db.names(),[old]);assert.equal(db.ledger(),null);});

test("actual public catalog query finds the same renamed polity by both old and new labels",async()=>{
 const {readPolities}=require("../server/atlas-polity-read-service.js");
 const db=fake();await db.service.execute(manifest());
 const client={async query(){return {rows:[{...polity,canonical_name_en:"State of Israel",preferred_name_ko:newName,names:db.names(),activities:[],historical_search_names:[]}]};}};
 for(const q of [oldName,newName]){
  const r=await readPolities({client,query:q});
  assert.equal(r.polities.length,1);assert.equal(r.polities[0].id,P);assert.equal(r.polities[0].display_name,newName);
 }
 assert.equal((await readPolities({client,query:"unrelated name"})).polities.length,0);
});

test("alias requests require the exact reviewed preferred UUID; same label on a replacement row is rejected",async()=>{
 const {expected_preferred_name_id,...missing}=op;
 assert.throws(()=>requireManifest(manifest([missing])),/ALIAS_EXPECTED_NAME_ID_REQUIRED/);
 assert.throws(()=>requireManifest(manifest([{...op,preserve_previous_name_as_alias_id:N}])),/ALIAS_ID_EQUALS_PREFERRED/);
 assert.throws(()=>requireManifest(manifest([{...op,expected_preferred_name_id:"invalid"}])),/EXPECTED_NAME_ID_INVALID/);
 const replacement={...old,id:OTHER};const db=fake([],false,replacement);
 await assert.rejects(db.service.execute(manifest()),/EXPECTED_ROW_ID_DRIFT/);
 assert.deepEqual(db.names(),[replacement]);assert.equal(db.ledger(),null);
});
