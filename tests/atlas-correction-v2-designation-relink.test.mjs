import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";
const require=createRequire(import.meta.url);
const a=require("../server/atlas-correction-v2-stage2-assertions.js");
const u=require("../server/atlas-correction-manifest-v2-unified-service.js");
const { requireExecutionPlan }=require("../server/atlas-correction-apply-handler.js");
const { synthesizeUnifiedCorrectionV2Manifest }=require("../server/atlas-correction-v2-unified-plan-synthesizer.js");
const uuid=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const OLD=uuid(1), NEW=uuid(2), ID=uuid(3), NAME=uuid(4), SOURCE=uuid(5);
function raw(){
  const exact_before={designation:{id:ID,polity_id:OLD,designation_type:"state_form",
    valid_from_year:1830,valid_from_month:null,valid_from_day:null,valid_from_granularity:"year",valid_from_certainty:"exact",valid_from_calendar:"unspecified_historical",
    valid_to_year:1834,valid_to_month:null,valid_to_day:null,valid_to_granularity:"year",valid_to_certainty:"exact",valid_to_calendar:"unspecified_historical",
    confidence:"reviewed",notes:"Original historical note."},
    names:[{id:NAME,polity_designation_id:ID,locale:"en",name:"Historical state name",is_preferred:true}],
    source_links:[{polity_designation_id:ID,source_id:SOURCE,source_locator_key:"https://example.org/exact-citation"}]};
  const exact_after=structuredClone(exact_before);exact_after.designation.polity_id=NEW;
  return {type:"relink_polity_designation",decision_id:"reviewed-state-name-relink",exact_before,exact_after};
}
function op(){return a.normalizeStage2AssertionOperation(raw(),1)}
function fake({missingOwner=false,overlap=false,drift=false,updatedCount=1,alreadyMoved=false}={}){
  const bundle=structuredClone(alreadyMoved?raw().exact_after:raw().exact_before),calls=[];
  if(drift)bundle.names[0].name="Changed historic name";
  const client={async query(sql,params){
    calls.push({sql,params});
    if(/from atlas_v2\.polities where id=any/.test(sql))return {rows:missingOwner?[{id:OLD}]:[{id:OLD},{id:NEW}],rowCount:missingOwner?1:2};
    if(/from atlas_v2\.polity_designations where id=/.test(sql))return {rows:[bundle.designation],rowCount:1};
    if(/from atlas_v2\.polity_designation_names/.test(sql))return {rows:bundle.names,rowCount:bundle.names.length};
    if(/from atlas_v2\.polity_designation_sources/.test(sql))return {rows:bundle.source_links,rowCount:bundle.source_links.length};
    if(/from atlas_v2\.polity_designations\s+where polity_id=/.test(sql))return {rows:overlap?[{id:uuid(8)}]:[],rowCount:overlap?1:0};
    if(/^update atlas_v2\.polity_designations/.test(sql)){
      assert.deepEqual(params,[NEW,ID,OLD]);
      if(updatedCount===1)bundle.designation.polity_id=NEW;
      return {rows:[],rowCount:updatedCount};
    }
    throw Error("Unexpected SQL "+sql);
  }};
  return {client,bundle,calls};
}
test("designation relink changes only existing owner and preserves every child/source",async()=>{
  const operation=op(),f=fake();
  await a.assertStage2AssertionAbsent(f.client,operation);
  await a.insertStage2AssertionBundle(f.client,operation);
  await a.verifyStage2AssertionApplied(f.client,operation);
  assert.deepEqual(f.bundle,raw().exact_after);
  assert.equal(f.calls.filter(c=>/^update /.test(c.sql)).length,1);
  assert.equal(f.calls.filter(c=>/^\s*(insert|delete)\s/i.test(c.sql)).length,0);
  assert.ok(Object.values(a.stage2AssertionCountDelta(operation)).every(x=>x===0));
  assert.ok(Object.values(u.unifiedCountDeltas([operation])).every(x=>x===0));
  assert.equal(a.stage2AssertionIdentity(operation).id,ID);
});
test("reject non-owner edits, changed exact live bundle, missing owner, overlap, zero update and replay drift",async()=>{
  for(const change of [x=>{x.exact_after.designation.notes="wrong"},x=>{x.exact_after.designation.valid_to_year=1835},x=>{x.exact_after.names[0].name="wrong"},x=>{x.exact_after.source_links[0].source_locator_key="wrong"},x=>{x.exact_after.designation.polity_id=OLD}]){
    const x=raw();change(x);assert.throws(()=>a.normalizeStage2AssertionOperation(x,1),/DESIGNATION_OWNER_ONLY_REQUIRED/);
  }
  for(const [opts,pattern] of [[{missingOwner:true},/OWNER_NOT_FOUND/],[{overlap:true},/DESTINATION_OVERLAP/],[{drift:true},/EXACT_BEFORE_DRIFT/]]){
    const f=fake(opts);await assert.rejects(()=>a.assertStage2AssertionAbsent(f.client,op()),pattern);
    assert.equal(f.calls.some(c=>/^update /.test(c.sql)),false);
  }
  await assert.rejects(()=>a.insertStage2AssertionBundle(fake({overlap:true}).client,op()),/DESTINATION_OVERLAP/);
  await assert.rejects(()=>a.insertStage2AssertionBundle(fake({updatedCount:0}).client,op()),/RELINK_COUNT_DRIFT/);
  await assert.rejects(()=>a.verifyStage2AssertionApplied(fake().client,op()),/REPLAY_DESIGNATION_RELINK_DRIFT/);
  await a.verifyStage2AssertionApplied(fake({alreadyMoved:true}).client,op());
});
test("existing protected correction gate and synthesis admit exact activity-free relink",()=>{
  const plan={schema:"atlas-stage2-correction-v2-execution-plan/v1",batch_id:"test_designation_relink",execution_rules:{production_executable:false,production_mutation_authorized:false},operations:[],stage2_assertions:[raw()]};
  assert.equal(requireExecutionPlan(plan),plan);
  const snapshot={schema:"atlas-correction-v2-target-snapshot/v1",activity_ids:[],activities:[],normalized_activity_source_links:[],chronology_claims:[],relationship_descriptions:[],snapshot_digest:"sha256:"+"a".repeat(64)};
  const manifest=synthesizeUnifiedCorrectionV2Manifest(plan,snapshot);
  assert.equal(u.requireUnifiedV2Manifest(manifest).operations[0].type,"relink_polity_designation");
  const yaml=fs.readFileSync(new URL("../.github/workflows/atlas-correction-apply.yml",import.meta.url),"utf8");
  assert.match(yaml,/all\(. == "assert_source"[^\n]*"relink_polity_designation"/);
  assert.match(yaml,/any\(. == "assert_governance_context"[^\n]*"relink_polity_designation"/);
});
