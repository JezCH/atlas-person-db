import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {requireManifest,createCorrectionPolityRegisterV2Service}=require("../server/atlas-correction-polity-register-v2-service.js");
const {createCorrectionManifestV2DispatchService}=require("../server/atlas-correction-manifest-v2-dispatch-service.js");
const id="f1959701-02e2-45d5-a527-8ea35c64cbcc",src="394594ed-fd98-412b-88c1-1d52dcb11ab8",url="https://example.org/history";
const clone=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const manifest={schema:"atlas-correction-manifest/v2",review_status:"approved",request_id:"test:reviewed-polity:1",operations:[{type:"register_missing_historical_polity",case_id:"test-case",review_reason:"REVIEWED_DISTINCT_HISTORICAL_NATIONAL_NAME",polity:{canonical_name_en:"Test historical kingdom",display_name_ko:"시험 왕국"},identity_evidence:"Test only: constitutional name",existing_sources:[{source_id:src,canonical_url:url}],spatial_disposition:{state:"reviewed_hold",evidence:"Test only: placement pending actual UUID"}}]};
 let state={polity:null,names:[],sources:[],spatial:null,ledger:null},before=null;
 const calls=[],client={async query(sql,p=[]){
   const q=sql.replace(/\s+/g," ").trim().toLowerCase();calls.push(q);
   const out=rows=>({rowCount:rows.length,rows});
   if(q.startsWith("begin")){before=clone(state);return out([]);}
   if(q==="rollback"){state=before;return out([]);}
   if(q==="commit")return out([]);
   if(q.includes("pg_advisory_xact_lock"))return out([]);
   if(q.includes("to_regclass('atlas_v2.correction_manifest_runs')"))return out([{correction_manifest_runs:"atlas_v2.correction_manifest_runs"}]);
   if(q.startsWith("select request_id,manifest_hash"))return out(state.ledger?[state.ledger]:[]);
   if(q.startsWith("select id::text,canonical_url from atlas_v2.sources"))return out([{id:src,canonical_url:client.sourceUrl||url}]);
   if(q.startsWith("select 1 from atlas_v2.polities"))return out(client.collision?[{one:1}]:[]);
   if(q.includes("from atlas_v2.polities p")&&q.includes("where p.canonical_key"))return out([]);
   if(q.includes("from atlas_v2.polity_names pn"))return out([]);
   if(q.includes("from atlas_v2.polity_designation_names pdn"))return out([]);
   if(q.includes("from atlas_v2.polity_identity_retirements r"))return out([]);
   if(q.includes("from atlas_v2.polity_names")&&q.includes("as owner_id"))return out([]);
   if(q.startsWith("insert into atlas_v2.polities")){state.polity={id,canonical_key:p[0],polity_type:p[1],historicity:p[2]};return out([{id}]);}
   if(q.startsWith("insert into atlas_v2.polity_names")){state.names=[{id:"7bbfe749-df2c-45d7-bbcf-c0f2e9740926",polity_id:id,locale:"en",name:p[1],name_type:"canonical",is_preferred:true},{id:"b4dd2500-9130-4e37-8601-2d3099cecbb7",polity_id:id,locale:"ko",name:p[2],name_type:"display",is_preferred:true}];return out([]);}
   if(q.startsWith("insert into atlas_v2.polity_sources")){if(client.failLink)throw Error("test link failure");state.sources.push(p[1]);return {rowCount:1,rows:[]};}
   if(q.startsWith("insert into atlas_v2.spatial_registration_dispositions")){state.spatial={polity_id:p[0],state:p[1],evidence:p[2],authoring_request_id:p[3],materialized_at:"2026-12-09T00:00:00.000Z"};return out([]);}
   if(q.includes("from atlas_v2.spatial_registration_dispositions"))return out(state.spatial?[state.spatial]:[]);
   if(q.startsWith("select id::text,canonical_key,polity_type,historicity"))return out(state.polity?[state.polity]:[]);
   if(q.startsWith("select id::text,polity_id::text,locale,name,name_type,is_preferred"))return out(state.names);
   if(q.startsWith("select source_id::text from atlas_v2.polity_sources"))return out(state.sources.map(source_id=>({source_id})));
   if(q.startsWith("insert into atlas_v2.correction_manifest_runs")){state.ledger={request_id:p[0],manifest_hash:p[1],manifest_schema:p[2],result_snapshot:JSON.parse(p[3])};return out([]);}
   throw Error("unexpected SQL: "+q);
 }};
 return {manifest,client,calls,state:()=>state};
}
test("strict reviewed missing-polity request, no arbitrary identity or spatial bypass",()=>{
 const {manifest}=fixture();assert.equal(requireManifest(manifest).polity.historicity,"historical");
 for(const edit of [m=>m.review_status="draft",m=>m.operations.push(clone(m.operations[0])),m=>m.operations[0].polity.id=id,m=>m.operations[0].polity.allow_display_name_collision=true,m=>m.operations[0].existing_sources=[],m=>m.operations[0].existing_sources[0].canonical_url="http://example.org",m=>m.operations[0].spatial_disposition.state="placed",m=>m.operations[0].identity_evidence="",m=>m.operations[0].review_reason="other"]){const m=clone(manifest);edit(m);assert.throws(()=>requireManifest(m),/CORRECTION_POLITY_REGISTER_/);}
});
test("actual canonical identity creator, source and spatial handshakes rollback or commit together; immutable replay",async()=>{
 const f=fixture(),service=createCorrectionPolityRegisterV2Service({client:f.client});
 const dry=await service.execute(f.manifest,{dryRun:true});assert.equal(dry.committed,false);assert.equal(f.state().polity,null);assert.equal(f.state().ledger,null);
 const live=await service.execute(f.manifest);assert.equal(live.committed,true);assert.equal(live.result.operations[0].registered_polity.id,id);assert.equal(f.state().names.length,2);assert.deepEqual(f.state().sources,[src]);assert.equal(f.state().spatial.state,"reviewed_hold");
 const again=await service.execute(f.manifest);assert.equal(again.replay,true);assert.equal(f.state().names.length,2);
 const changed=clone(f.manifest);changed.operations[0].identity_evidence="changed";await assert.rejects(()=>service.execute(changed),/REQUEST_ID_COLLISION/);
 assert.equal(f.calls.some(q=>/insert into atlas_v2\.(persons|person_politics_v2)/.test(q)),false);
});
test("fail closed on historical identity collision, wrong existing source, and failed provenance insertion",async()=>{
 for(const [flag,value,pattern] of [["collision",true,/IDENTITY_COLLISION/],["sourceUrl","https://example.org/wrong",/SOURCE_IDENTITY_DRIFT/],["failLink",true,/test link failure/]]){
  const f=fixture();f.client[flag]=value;const service=createCorrectionPolityRegisterV2Service({client:f.client});await assert.rejects(()=>service.execute(f.manifest),pattern);assert.equal(f.state().polity,null);assert.equal(f.state().ledger,null);
 }
});
test("dispatch rejects mixed registration and existing correction family before any query",()=>{
 const f=fixture(),service=createCorrectionManifestV2DispatchService({client:f.client});f.manifest.operations.push({type:"restore_retired_polity"});assert.throws(()=>service.execute(f.manifest),/MIXED_OPERATION_FAMILY_FORBIDDEN/);assert.equal(f.calls.length,0);
});
