import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { validateCandidate, validateResponse } from "../scripts/validate-protected-polity-restore-preflight.mjs";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const clone=x=>JSON.parse(JSON.stringify(x));
function fixture(){
  const deployment="b".repeat(40),retirement={retired_polity_id:id(1),survivor_polity_id:id(2),canonical_key:"Former State",polity_type:"historical_polity",historicity:"historical",review_reason:"REVIEWED_SAME_IDENTITY_STATE_FORM_MERGE",source_request_id:"old-request",source_case_id:"old-case"};
  const names=[{id:id(3),polity_id:id(1),locale:"en",name:"Former State",name_type:"canonical",is_preferred:true},{id:id(4),polity_id:id(1),locale:"ko",name:"이전 국가",name_type:"display",is_preferred:true}];
  const op={type:"restore_retired_polity",case_id:"restore",expected_retirement:retirement,redirect_restore_review:"USER_CONFIRMED_DISTINCT_HISTORICAL_NATIONAL_NAME",restore_preferred_names:names,restore_source_ids:[id(5),id(6)]};
  const r={schema:"atlas-protected-polity-restore-preflight/v1",mode:"dry_run",pr_number:123,head_sha:"a".repeat(40),manifest_path:"corrections/requests/test.json",candidate_blob_sha:"c".repeat(40),request_id:"restore-test",polity_ids:[id(1)]};
  const p={schema:"atlas-correction-manifest/v2",review_status:"approved",request_id:r.request_id,operations:[op]};
  const x={ok:true,marker:"ATLAS_CORRECTION_MANIFEST_V2",schema:p.schema,request_id:r.request_id,source_path:r.manifest_path,deployment_sha:deployment,mode:"dry_run",dry_run:true,committed:false,replay:false,result:{version:1,schema:"atlas-correction-polity-restore/v1",marker:"ATLAS_CORRECTION_MANIFEST_V2",operation_type:op.type,operations:[{type:op.type,case_id:op.case_id,restored_polity:{id:id(1),canonical_key:retirement.canonical_key,polity_type:retirement.polity_type,historicity:retirement.historicity},preferred_names:clone(names),source_ids:[id(5),id(6)],prior_retirement:clone(retirement),prior_retirement_names:names.map(({locale,name,is_preferred})=>({locale,name,is_preferred}))}]}};
  return {r,p,x,deployment};
}
test("exact redirected restore receipt matches reviewed candidate",()=>{const {r,p,x,deployment}=fixture();assert.equal(validateCandidate(r,p).operations.length,1);assert.equal(validateResponse(r,p,x,deployment).committed,false);});
test("reject unsafe request, candidate and receipt drift",()=>{
 for(const change of [
  a=>a.r.mode="apply",a=>a.r.manifest_path="corrections/plans/test.json",a=>a.r.candidate_blob_sha="bad",a=>a.r.polity_ids=[id(2)],a=>a.r.extra=true,
  a=>a.p.operations[0].type="retire_polity_if_orphan",a=>a.p.operations[0].expected_retirement.survivor_polity_id=null,a=>a.p.operations[0].redirect_restore_review=null,a=>a.p.operations[0].restore_source_ids=[],
  a=>a.x.committed=true,a=>a.x.replay=true,a=>a.x.dry_run=false,a=>a.x.mode="apply",a=>a.x.request_id="other",a=>a.x.source_path="corrections/requests/other.json",a=>a.x.deployment_sha="d".repeat(40),
  a=>a.x.result.operations[0].restored_polity.id=id(2),a=>a.x.result.operations[0].preferred_names[0].id=id(7),a=>a.x.result.operations[0].source_ids.pop(),a=>a.x.result.operations[0].prior_retirement.source_case_id="other",a=>a.x.result.operations[0].prior_retirement_names.pop(),a=>a.x.result.operations.push({})
 ]){const a=fixture();change(a);assert.throws(()=>validateResponse(a.r,a.p,a.x,a.deployment));}
});
test("workflow uses immutable blob, protected exact head and literal dry_run for raw manifests",()=>{
 const w=fs.readFileSync(new URL("../.github/workflows/atlas-correction-apply.yml",import.meta.url),"utf8");
 assert.match(w,/git hash-object preflight-candidate\.json/);
 assert.match(w,/PREFLIGHT_RESTORE_BLOB_DRIFT/);
 assert.match(w,/manifest_path:\$path,mode:"dry_run",manifest:\$manifest\[0\]/);
 assert.match(w,/PREFLIGHT_CANDIDATE_HEAD_MOVED/);
 assert.match(w,/PREFLIGHT_MIXED_WITH_MUTATION_FORBIDDEN/);
});

test("explicit reviewed null-survivor restoration is rollback-only and exact",()=>{
 const a=fixture(), op=a.p.operations[0];
 op.expected_retirement.survivor_polity_id=null;
 delete op.redirect_restore_review;
 a.x.result.operations[0].prior_retirement.survivor_polity_id=null;
 assert.throws(()=>validateCandidate(a.r,a.p),/REDIRECT_SCOPE/);
 a.p.evidence={null_survivor_restore_review:"USER_CONFIRMED_DISTINCT_HISTORICAL_NATIONAL_NAME"};
 assert.equal(validateResponse(a.r,a.p,a.x,a.deployment).committed,false);
 for(const change of [
   b=>b.p.operations[0].expected_retirement.review_reason="REVIEWED_UNREFERENCED_ORPHAN_CLEANUP",
   b=>b.p.operations[0].redirect_restore_review="USER_CONFIRMED_DISTINCT_HISTORICAL_NATIONAL_NAME",
   b=>b.x.result.operations[0].prior_retirement.survivor_polity_id=id(2),
   b=>b.x.committed=true,
   b=>b.x.result.operations[0].prior_retirement_names[0].name="Other State"
 ]){const b=clone(a);change(b);assert.throws(()=>validateResponse(b.r,b.p,b.x,b.deployment));}
});
