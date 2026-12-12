"use strict";

const {createPolity,normalizeExact}=require("./atlas-identity-service.js");
const {normalizeSpatialRegistrationHandshake}=require("./atlas-spatial-fact-contract.js");
const {materializeSpatialRegistrationDisposition,verifySpatialRegistrationDisposition}=require("./atlas-spatial-registration-disposition-service.js");
const {loadPolity,loadPreferredNames,loadPolitySourceIds}=require("./atlas-correction-polity-restore-v2-service.js");
const {manifestHash,correctionLedgerExists,readLedger}=require("./atlas-correction-ledger-service.js");
const {MANIFEST_V2,MARKER_V2}=require("./atlas-correction-manifest-v2-service.js");

const OPERATION_TYPE="register_missing_historical_polity";
const SNAPSHOT_SCHEMA="atlas-correction-polity-registration/v1";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ensure=(ok,code)=>{if(!ok)throw Error("CORRECTION_POLITY_REGISTER_"+code);};
const object=x=>x&&typeof x==="object"&&!Array.isArray(x);
const exactKeys=(x,keys)=>object(x)&&Object.keys(x).sort().join("|")===[...keys].sort().join("|");
function text(x){ensure(typeof x==="string"&&normalizeExact(x)===x&&x.length>0&&x.length<=4000,"TEXT_INVALID");return x;}
function uuid(x){ensure(typeof x==="string"&&UUID.test(x),"UUID_INVALID");return x.toLowerCase();}
function requireManifest(raw){
  ensure(object(raw)&&raw.schema===MANIFEST_V2&&raw.review_status==="approved","APPROVAL_REQUIRED");
  const requestId=text(raw.request_id);
  ensure(Array.isArray(raw.operations)&&raw.operations.length===1,"ONE_OPERATION_REQUIRED");
  const o=raw.operations[0];
  ensure(exactKeys(o,["type","case_id","review_reason","polity","identity_evidence","existing_sources","spatial_disposition"]),"OPERATION_FIELDS_INVALID");
  ensure(o.type===OPERATION_TYPE&&o.review_reason==="REVIEWED_DISTINCT_HISTORICAL_NATIONAL_NAME","REVIEW_REQUIRED");
  ensure(exactKeys(o.polity,["canonical_name_en","display_name_ko"]),"POLITY_FIELDS_INVALID");
  const polity={canonical_name_en:text(o.polity.canonical_name_en),display_name_ko:text(o.polity.display_name_ko),polity_type:"historical_polity",historicity:"historical"};
  ensure(polity.canonical_name_en!==polity.display_name_ko,"BILINGUAL_NAMES_REQUIRED");
  ensure(Array.isArray(o.existing_sources)&&o.existing_sources.length>=1&&o.existing_sources.length<=10,"SOURCES_REQUIRED");
  const sources=o.existing_sources.map(s=>{
    ensure(exactKeys(s,["source_id","canonical_url"]),"SOURCE_FIELDS_INVALID");
    const url=text(s.canonical_url);
    ensure(/^https:\/\/[^\s]+$/.test(url),"SOURCE_URL_INVALID");
    return {source_id:uuid(s.source_id),canonical_url:url};
  }).sort((a,b)=>a.source_id.localeCompare(b.source_id));
  ensure(new Set(sources.map(s=>s.source_id)).size===sources.length,"SOURCE_DUPLICATE");
  ensure(exactKeys(o.spatial_disposition,["state","evidence"])&&o.spatial_disposition.state==="reviewed_hold","SPATIAL_REVIEW_HOLD_REQUIRED");
  const spatial=normalizeSpatialRegistrationHandshake({state:"reviewed_hold",evidence:text(o.spatial_disposition.evidence)},{polityDisposition:"created"});
  return {requestId,caseId:text(o.case_id),polity,identityEvidence:text(o.identity_evidence),sources,spatial};
}
async function verifySources(client,sources){
  for(const s of sources){
    const r=await client.query("select id::text,canonical_url from atlas_v2.sources where id=$1::uuid for share",[s.source_id]);
    ensure(r.rowCount===1&&r.rows[0].canonical_url===s.canonical_url,"SOURCE_IDENTITY_DRIFT");
  }
}
async function assertNoIdentityCollision(client,p){
  // The canonical resolver still runs inside createPolity. This conservative
  // additional check blocks case variants, temporal designations and tombstones,
  // including retired names in either language. Never create a replacement UUID.
  const r=await client.query(`select 1 from atlas_v2.polities where lower(canonical_key)=lower($1)
    union all select 1 from atlas_v2.polity_names where lower(name) in (lower($1),lower($2))
    union all select 1 from atlas_v2.polity_designation_names where lower(name) in (lower($1),lower($2))
    union all select 1 from atlas_v2.polity_identity_retirements where lower(canonical_key)=lower($1)
    union all select 1 from atlas_v2.polity_identity_retirement_names where lower(name) in (lower($1),lower($2))
    limit 1`,[p.canonical_name_en,p.display_name_ko]);
  ensure(r.rowCount===0,"IDENTITY_COLLISION_REVIEW_REQUIRED");
}
async function verifyRegistered(client,m,id,spatial){
  const polity=await loadPolity(client,id,{forUpdate:true});
  ensure(polity&&polity.id===id&&polity.canonical_key===m.polity.canonical_name_en&&polity.polity_type==="historical_polity"&&polity.historicity==="historical","POLITY_DRIFT");
  const names=await loadPreferredNames(client,id);
  ensure(names.length===2&&names.some(n=>n.polity_id===id&&n.locale==="en"&&n.name===m.polity.canonical_name_en&&n.name_type==="canonical"&&n.is_preferred===true)&&names.some(n=>n.polity_id===id&&n.locale==="ko"&&n.name===m.polity.display_name_ko&&n.name_type==="display"&&n.is_preferred===true),"NAME_DRIFT");
  const ids=await loadPolitySourceIds(client,id);
  ensure(JSON.stringify(ids)===JSON.stringify(m.sources.map(s=>s.source_id)),"SOURCE_LINK_DRIFT");
  await verifySources(client,m.sources);
  ensure(spatial?.polity_id===id&&spatial.state===m.spatial.state&&spatial.evidence===m.spatial.evidence&&spatial.authoring_request_id===m.requestId,"SPATIAL_DRIFT");
  await verifySpatialRegistrationDisposition(client,spatial);
  return {polity,preferred_names:names,source_ids:ids,spatial_disposition:spatial};
}
function createCorrectionPolityRegisterV2Service({client}={}){
  if(!client||typeof client.query!=="function")throw Error("PostgreSQL client is required");
  return Object.freeze({async execute(raw,{dryRun=false}={}){
    const m=requireManifest(raw),hash=manifestHash(raw);
    ensure(typeof dryRun==="boolean","MODE_INVALID");
    await client.query("begin isolation level serializable");
    try{
      await client.query("select pg_advisory_xact_lock(hashtext($1))",["atlas-correction-manifest:"+m.requestId]);
      ensure(await correctionLedgerExists(client),"LEDGER_SCHEMA_REQUIRED");
      const ledger=await readLedger(client,m.requestId);
      let snapshot,replay=false;
      if(ledger){
        ensure(ledger.manifest_hash===hash&&ledger.manifest_schema===MANIFEST_V2,"REQUEST_ID_COLLISION");
        snapshot=ledger.result_snapshot;
        const row=snapshot?.operations?.[0];
        ensure(snapshot?.schema===SNAPSHOT_SCHEMA&&snapshot.operation_type===OPERATION_TYPE&&snapshot.operations.length===1&&row?.type===OPERATION_TYPE&&row.case_id===m.caseId,"LEDGER_DRIFT");
        const actual=await verifyRegistered(client,m,uuid(row.registered_polity?.id),row.spatial_disposition);
        ensure(JSON.stringify(actual.preferred_names.map(n=>n.id))===JSON.stringify(row.preferred_names?.map(n=>n.id)),"NAME_ID_DRIFT");
        replay=true;
      }else{
        await verifySources(client,m.sources);
        await assertNoIdentityCollision(client,m.polity);
        const result=await createPolity(client,m.polity);
        ensure(result?.replay===false&&result?.resolution?.status==="created","EXISTING_IDENTITY_REVIEW_REQUIRED");
        const id=uuid(result.id);
        for(const s of m.sources){
          const inserted=await client.query("insert into atlas_v2.polity_sources(polity_id,source_id) values($1::uuid,$2::uuid)",[id,s.source_id]);
          ensure(inserted.rowCount===1,"SOURCE_LINK_INSERT_FAILED");
        }
        const spatial=await materializeSpatialRegistrationDisposition(client,{polityId:id,requestId:m.requestId,review:m.spatial});
        const actual=await verifyRegistered(client,m,id,spatial);
        snapshot={version:1,schema:SNAPSHOT_SCHEMA,marker:MARKER_V2,operation_type:OPERATION_TYPE,operations:[{type:OPERATION_TYPE,case_id:m.caseId,registered_polity:actual.polity,preferred_names:actual.preferred_names,source_ids:actual.source_ids,spatial_disposition:spatial}]};
        if(!dryRun)await client.query("insert into atlas_v2.correction_manifest_runs(request_id,manifest_hash,manifest_schema,result_snapshot) values($1,$2,$3,$4::jsonb)",[m.requestId,hash,MANIFEST_V2,JSON.stringify(snapshot)]);
      }
      await client.query(dryRun?"rollback":"commit");
      return {marker:MARKER_V2,request_id:m.requestId,dry_run:dryRun,committed:!dryRun,replay,result:snapshot};
    }catch(error){try{await client.query("rollback");}catch{}throw error;}
  }});
}
module.exports=Object.freeze({OPERATION_TYPE,SNAPSHOT_SCHEMA,requireManifest,createCorrectionPolityRegisterV2Service});
