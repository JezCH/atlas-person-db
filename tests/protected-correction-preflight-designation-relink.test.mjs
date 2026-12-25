import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {validateCandidate,validateResponse} from "../scripts/validate-protected-correction-preflight.mjs";
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),"utf8"));
function fixture(){
 const previous=read("../corrections/plans/polity-joseon-korean-empire-continuity-20261206.v1.json");
 const request=read("../corrections/evidence/preflight-requests/restore-joseon-korean-empire-20261207.v1.json");
 const old=previous.operations[1], from=old.after.polity_id,to=old.baseline_before.polity_id;
 const before=previous.stage2_assertions.find(o=>o.decision_id==="joseon-phase-20").exact_after;
 const after=JSON.parse(JSON.stringify(before));after.designation.polity_id=to;
 const op={type:"rewrite_activity",activity_id:old.activity_id,baseline_before:{...old.baseline_before,polity_id:from},after:{...old.after,polity_id:to}};delete op.after.add_source_links;
 request.activity_ids=[old.activity_id];
 const plan={schema:previous.schema,batch_id:request.batch_id,execution_rules:previous.execution_rules,operations:[op],stage2_assertions:[{type:"relink_polity_designation",decision_id:"restore-original-owner",exact_before:before,exact_after:after}],polity_relation_assertions:[]};
 const delta=request.expected_count_delta;
 const response={ok:true,marker:"ATLAS_CORRECTION_MANIFEST_V2",schema:"atlas-correction-manifest/v2",dry_run:true,committed:false,replay:false,exact_live_snapshot_digest:"sha256:"+"1".repeat(64),manifest_sha256:"sha256:"+"2".repeat(64),result:{operations:[{type:"rewrite_activity",activity_id:old.activity_id,exact_before:{activity:{id:old.activity_id},normalized_source_links:[]},exact_after:{activity:{id:old.activity_id},normalized_source_links:[]}},JSON.parse(JSON.stringify(plan.stage2_assertions[0]))],before_counts:delta,after_counts:delta,expected_count_delta:delta}};
 return {request,plan,response};
}
test("protected preflight accepts only exact designation relink on matching Activity owner move",()=>{
 const {request,plan,response}=fixture();
 assert.equal(validateCandidate(request,plan).length,2);
 assert.equal(validateResponse(request,plan,response).committed,false);
 const wrong=JSON.parse(JSON.stringify(plan));wrong.stage2_assertions[0].exact_after.designation.polity_id="e029b047-544a-52c7-8897-4e494ac72af4";
 assert.throws(()=>validateCandidate(request,wrong),/DESIGNATION_RELINK_TARGETS/);
 const changed=JSON.parse(JSON.stringify(plan));changed.stage2_assertions[0].exact_after.designation.notes="incorrect";
 assert.throws(()=>validateCandidate(request,changed),/DESIGNATION_OWNER_ONLY_REQUIRED/);
 const lost=JSON.parse(JSON.stringify(response));lost.result.operations[1].exact_before.source_links.pop();lost.result.operations[1].exact_after.source_links.pop();
 assert.throws(()=>validateResponse(request,plan,lost),/RESPONSE_DESIGNATION_RELINK_DRIFT/);
});
