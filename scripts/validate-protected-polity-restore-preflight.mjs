import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const { requireManifest, OPERATION_TYPE, SNAPSHOT_SCHEMA } = createRequire(import.meta.url)("../server/atlas-correction-polity-restore-v2-service.js");

// Transport-only validator: the canonical restore writer remains authoritative.
const schema="atlas-protected-polity-restore-preflight/v1";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const sha=/^[0-9a-f]{40}$/;
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):object(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const sorted=a=>[...a].sort();
const unique=a=>new Set(a).size===a.length;
const ensure=(ok,code)=>{if(!ok)throw Error("PREFLIGHT_RESTORE_"+code);};
export function validateRequest(r){
  ensure(object(r)&&r.schema===schema&&r.mode==="dry_run","REQUEST");
  ensure(equal(sorted(Object.keys(r)),sorted(["schema","mode","pr_number","head_sha","manifest_path","candidate_blob_sha","request_id","polity_ids"])),"REQUEST_FIELDS");
  ensure(Number.isSafeInteger(r.pr_number)&&r.pr_number>0&&typeof r.head_sha==="string"&&sha.test(r.head_sha)&&typeof r.candidate_blob_sha==="string"&&sha.test(r.candidate_blob_sha),"IDENTITY");
  ensure(typeof r.manifest_path==="string"&&/^corrections\/requests\/[A-Za-z0-9._-]+\.json$/.test(r.manifest_path),"PATH");
  ensure(typeof r.request_id==="string"&&r.request_id.length>0&&r.request_id.length<=256,"REQUEST_ID");
  ensure(Array.isArray(r.polity_ids)&&r.polity_ids.length>=1&&r.polity_ids.length<=10&&unique(r.polity_ids)&&r.polity_ids.every(id=>typeof id==="string"&&uuid.test(id)),"TARGETS");
  return r;
}
export function validateCandidate(r,p){
  validateRequest(r);
  ensure(object(p)&&p.schema==="atlas-correction-manifest/v2"&&p.review_status==="approved"&&p.request_id===r.request_id&&Array.isArray(p.operations),"MANIFEST");
  ensure(p.operations.length===r.polity_ids.length&&p.operations.every(o=>o?.type===OPERATION_TYPE),"SCOPE");
  const m=requireManifest(p);
  ensure(m.requestId===r.request_id&&equal(sorted(m.operations.map(o=>o.expected_retirement.retired_polity_id)),sorted(r.polity_ids)),"TARGETS_DRIFT");
  ensure(unique(m.operations.map(o=>o.case_id)),"CASE_REUSED");
  // Both legacy null-survivor retirements and reviewed redirects can represent
  // the same mistaken historical-name merge. Null-survivor review is explicit,
  // rollback-only, and never expands the canonical writer's apply authority.
  ensure(m.operations.every(o=>o.expected_retirement.review_reason==="REVIEWED_SAME_IDENTITY_STATE_FORM_MERGE"&&(
    o.expected_retirement.survivor_polity_id===null
      ? o.redirect_restore_review==null&&p.evidence?.null_survivor_restore_review==="USER_CONFIRMED_DISTINCT_HISTORICAL_NATIONAL_NAME"
      : o.redirect_restore_review==="USER_CONFIRMED_DISTINCT_HISTORICAL_NATIONAL_NAME"
  )),"REDIRECT_SCOPE");
  ensure(unique(m.operations.flatMap(o=>o.restore_preferred_names.map(n=>n.id))),"NAME_ID_REUSED");
  return m;
}
export function validateResponse(r,p,x,deploymentSha){
  const m=validateCandidate(r,p);
  ensure(typeof deploymentSha==="string"&&sha.test(deploymentSha)&&object(x)&&x.ok===true&&x.marker==="ATLAS_CORRECTION_MANIFEST_V2"&&x.schema==="atlas-correction-manifest/v2"&&x.request_id===m.requestId&&x.source_path===r.manifest_path&&x.deployment_sha===deploymentSha&&x.mode==="dry_run"&&x.dry_run===true&&x.committed===false&&x.replay===false,"RESPONSE");
  const expected=m.operations.map(o=>{
    const t=o.expected_retirement;
    return {type:o.type,case_id:o.case_id,restored_polity:{id:t.retired_polity_id,canonical_key:t.canonical_key,polity_type:t.polity_type,historicity:t.historicity},preferred_names:o.restore_preferred_names,source_ids:o.restore_source_ids,prior_retirement:t,prior_retirement_names:o.restore_preferred_names.map(({locale,name,is_preferred})=>({locale,name,is_preferred}))};
  });
  ensure(equal(x.result,{version:1,schema:SNAPSHOT_SCHEMA,marker:"ATLAS_CORRECTION_MANIFEST_V2",operation_type:OPERATION_TYPE,operations:expected}),"RECEIPT_DRIFT");
  return {marker:x.marker,dry_run:true,committed:false,replay:false,deployment_sha:x.deployment_sha,candidate_head:r.head_sha,candidate_blob_sha:r.candidate_blob_sha,candidate_path:r.manifest_path,request_id:m.requestId,targets:x.result.operations};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [mode,request,candidate,response,deployment]=process.argv.slice(2);
  const read=f=>JSON.parse(fs.readFileSync(f,"utf8"));
  const r=read(request);
  if(mode==="request")validateRequest(r);
  else if(mode==="candidate")validateCandidate(r,read(candidate));
  else if(mode==="response")console.log(JSON.stringify(validateResponse(r,read(candidate),read(response),deployment),null,2));
  else throw Error("PREFLIGHT_RESTORE_MODE");
}
