import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  OPERATION_TYPE,
  REVIEW_REASON,
  REVIEW_REASON_SAME_IDENTITY_STATE_FORM,
  REVIEW_REASON_UNREFERENCED_ORPHAN,
  requireManifest,
  createCorrectionPolityRetireV2Service
} = require("../server/atlas-correction-polity-retire-v2-service.js");
const {
  POLITY_RETIRE_OPERATION_TYPE,
  createCorrectionManifestV2DispatchService
} = require("../server/atlas-correction-manifest-v2-dispatch-service.js");

const { verifySpatialRegistrationDisposition } = require("../server/atlas-spatial-registration-disposition-service.js");
const SPATIAL_REVIEW = Object.freeze({state:"reviewed_hold", evidence:"Original geometry not asserted.", authoring_request_id:"authoring:original:hold:v1"});
const SPATIAL_TIME = "2026-12-03T00:00:00.123Z";
const POLITY_ID = "46534f7e-9247-5644-b5ad-9525c3d4f5d6";
const SURVIVOR_ID = "56534f7e-9247-5644-b5ad-9525c3d4f5d6";
const POLITY = Object.freeze({
  id: POLITY_ID,
  canonical_key: "Tokugawa Shogunate",
  polity_type: "historical_polity",
  historicity: "historical"
});
const SURVIVOR = Object.freeze({
  id: SURVIVOR_ID,
  canonical_key: "Japan",
  polity_type: "historical_polity",
  historicity: "historical"
});
const CONTEXT_REVIEW = Object.freeze({activity_id:"36534f7e-9247-5644-b5ad-9525c3d4f5d6",person_id:"26534f7e-9247-5644-b5ad-9525c3d4f5d6",relation_type_id:"16534f7e-9247-5644-b5ad-9525c3d4f5d6"});
const CONTEXT_ROW = Object.freeze({...CONTEXT_REVIEW,polity_id:POLITY_ID,primary_polity_id:SURVIVOR_ID,primary_relation_type_id:CONTEXT_REVIEW.relation_type_id,created_at:"2026-08-23 00:00:00.123456+00"});
const CONTEXT_FK = {source_schema:"atlas_v2",source_table:"person_politics_context_polities",source_column:"polity_id",constraint_name:"person_politics_context_polities_polity_fkey",target_column:"id",source_key_count:1,target_key_count:1};
const NAMES = Object.freeze([
  Object.freeze({ locale: "en", name: "Tokugawa Shogunate", is_preferred: true }),
  Object.freeze({ locale: "ko", name: "도쿠가와 막부", is_preferred: true })
]);

const ORIGINAL_NAME_ROWS = NAMES.map((row,index) => ({...row,polity_id:POLITY_ID,id:index===0?"76534f7e-9247-5644-b5ad-9525c3d4f5d6":"86534f7e-9247-5644-b5ad-9525c3d4f5d6",name_type:index===0?"canonical":"display"}));
const ORIGINAL_SOURCE_ROWS = [{polity_id:POLITY_ID,source_id:"96534f7e-9247-5644-b5ad-9525c3d4f5d6"}];

const FK_ROWS = [
  { source_schema: "atlas_v2", source_table: "person_politics_v2", source_column: "polity_id", constraint_name: "person_politics_v2_polity_id_fkey", target_column: "id", source_key_count: 1, target_key_count: 1 },
  { source_schema: "atlas_v2", source_table: "polity_descriptions", source_column: "polity_id", constraint_name: "polity_descriptions_polity_id_fkey", target_column: "id", source_key_count: 1, target_key_count: 1 },
  { source_schema: "atlas_v2", source_table: "polity_names", source_column: "polity_id", constraint_name: "polity_names_polity_id_fkey", target_column: "id", source_key_count: 1, target_key_count: 1 },
  { source_schema: "atlas_v2", source_table: "polity_sources", source_column: "polity_id", constraint_name: "polity_sources_polity_id_fkey", target_column: "id", source_key_count: 1, target_key_count: 1 }
];
const SEMANTIC_ROWS = FK_ROWS.map(({ source_schema, source_table, source_column }) => ({ source_schema, source_table, source_column }));

function manifest(overrides = {}) {
  const operation = {
    type: OPERATION_TYPE,
    case_id: "polity-retire:tokugawa-shogunate",
    review_reason: REVIEW_REASON,
    expected_polity: { ...POLITY },
    expected_preferred_names: NAMES.map((row) => ({ ...row })),
    expected_owned_reference_total: 3,
    expected_external_reference_total: 0,
    ...(overrides.operation || {})
  };
  return {
    schema: "atlas-correction-manifest/v2",
    review_status: "approved",
    request_id: "polity-retirement:test:v1",
    operations: [operation],
    ...overrides,
    operations: overrides.operations || [operation]
  };
}

function fakeClient({ externalReferences = 0, registryReady = true, spatialReview = null, contextRows = [], archiveSourceRows = ORIGINAL_SOURCE_ROWS } = {}) {
  const state = {
    deleted: false,
    ledger: null,
    externalReferences,
    registryReady,
    retirement: null,
    retirementNames: [],
    liveSpatial: spatialReview ? {polity_id:POLITY_ID, ...spatialReview, materialized_at:SPATIAL_TIME} : null,
    archivedSpatial:null, archiveReady:false, contextRows:structuredClone(contextRows), txSnapshot: null
  };
  const statements = [];

  const countsFor = (table) => {
    if (state.deleted) return 0;
    if (table === "person_politics_v2") return state.externalReferences;
    if (table === "person_politics_context_polities") return state.contextRows.filter(row=>row.polity_id===POLITY_ID).length;
    if (table === "spatial_registration_dispositions") return state.liveSpatial ? 1 : 0;
    if (table === "polity_names") return 2;
    if (table === "polity_sources") return 1;
    if (table === "polity_descriptions") return 0;
    return 0;
  };

  return {
    state,
    statements,
    async query(sql, params = []) {
      const text = String(sql);
      const lower = text.trim().toLowerCase().replace(/\s+/g, " ");
      statements.push({ sql: text, params });

      if (lower === "begin isolation level serializable") {
        state.txSnapshot = {
          deleted: state.deleted,
          ledger: state.ledger,
          registryReady: state.registryReady,
          retirement: state.retirement ? { ...state.retirement } : null,
          retirementNames: state.retirementNames.map((row) => ({ ...row })),
          liveSpatial: state.liveSpatial ? {...state.liveSpatial} : null,
          archivedSpatial: state.archivedSpatial ? {...state.archivedSpatial} : null,
          archiveReady:state.archiveReady,
          contextRows:structuredClone(state.contextRows)
        };
        return { rows: [] };
      }
      if (lower === "rollback") {
        if (state.txSnapshot) {
          state.deleted = state.txSnapshot.deleted;
          state.ledger = state.txSnapshot.ledger;
          state.registryReady = state.txSnapshot.registryReady;
          state.retirement = state.txSnapshot.retirement;
          state.retirementNames = state.txSnapshot.retirementNames;
          state.liveSpatial = state.txSnapshot.liveSpatial;
          state.archivedSpatial = state.txSnapshot.archivedSpatial;
          state.archiveReady = state.txSnapshot.archiveReady;
          state.contextRows = state.txSnapshot.contextRows;
        }
        state.txSnapshot = null;
        return { rows: [] };
      }
      if (lower === "commit") {
        state.txSnapshot = null;
        return { rows: [] };
      }
      if (lower.includes("pg_advisory_xact_lock")) return { rows: [] };
      if (lower.includes("to_regclass('atlas_v2.polity_identity_retirements')")) {
        return { rows: [{ registry_ready: state.registryReady }] };
      }
      if (lower.includes("create table if not exists atlas_v2.polity_identity_retirements")) {
        state.registryReady = true;
        return { rows: [] };
      }

      if (lower.includes("to_regclass('atlas_v2.polity_identity_retirement_spatial_dispositions')")) return {rows:[{archive_ready:state.archiveReady}]};
      if (lower.startsWith("create table if not exists atlas_v2.polity_identity_retirement_spatial_dispositions")) {
        state.archiveReady=true; return {rows:[]};
      }
      if (lower.startsWith("insert into atlas_v2.polity_identity_retirement_spatial_dispositions")) {
        if (!state.liveSpatial || state.archivedSpatial || !state.retirement?.survivor_polity_id ||
            state.retirement.review_reason !== params[4] || params[0] !== POLITY_ID ||
            state.liveSpatial.state !== params[1] || state.liveSpatial.evidence !== params[2] ||
            state.liveSpatial.authoring_request_id !== params[3]) return {rows:[],rowCount:0};
        state.archivedSpatial={...state.liveSpatial};
        return {rows:[{retired_polity_id:POLITY_ID}],rowCount:1};
      }
      if (lower.startsWith("delete from atlas_v2.spatial_registration_dispositions")) {
        if (!state.liveSpatial || !state.archivedSpatial ||
            JSON.stringify(state.liveSpatial)!==JSON.stringify(state.archivedSpatial)) return {rows:[],rowCount:0};
        state.liveSpatial=null; return {rows:[{polity_id:POLITY_ID}],rowCount:1};
      }
      if (lower.includes("from atlas_v2.polity_identity_retirement_spatial_dispositions a")) {
        const row=state.deleted && state.retirement?.survivor_polity_id===SURVIVOR_ID &&
          state.retirement.review_reason===params[1] && params[0]===POLITY_ID ? state.archivedSpatial : null;
        return {rows:row?[{...row}]:[],rowCount:row?1:0};
      }
      if (lower.includes("from atlas_v2.spatial_registration_dispositions") && lower.includes("where polity_id=$1::uuid")) {
        const row=params[0]===POLITY_ID ? state.liveSpatial : null;
        return {rows:row?[{...row}]:[],rowCount:row?1:0};
      }
      if (lower.includes("to_regclass('atlas_v2.correction_manifest_runs')")) {
        return { rows: [{ correction_manifest_runs: "atlas_v2.correction_manifest_runs" }] };
      }
      if (lower.includes("from atlas_v2.correction_manifest_runs") && lower.includes("where request_id=$1")) {
        return { rows: state.ledger ? [state.ledger] : [] };
      }
      if (lower.startsWith("insert into atlas_v2.correction_manifest_runs")) {
        state.ledger = {
          request_id: params[0],
          manifest_hash: params[1],
          manifest_schema: params[2],
          result_snapshot: JSON.parse(params[3]),
          applied_at: "2026-08-21T00:00:00Z"
        };
        return { rows: [], rowCount: 1 };
      }
      if (lower.includes("from atlas_v2.person_politics_context_polities c") && lower.includes("for update of c,a")) {
        return {rows:state.contextRows.filter(row=>row.activity_id===params[0] && row.polity_id===params[1] && row.relation_type_id===params[2]).map(row=>({...row}))};
      }
      if (lower.startsWith("update atlas_v2.person_politics_context_polities")) {
        const rows=state.contextRows.filter(row=>row.activity_id===params[0] && row.polity_id===params[2] && row.relation_type_id===params[3]);
        for(const row of rows) row.polity_id=params[1];
        return {rows:rows.map(row=>({person_politics_id:row.activity_id})),rowCount:rows.length};
      }
      if (lower.startsWith("delete from atlas_v2.polities")) {
        if (state.deleted || state.liveSpatial || state.contextRows.some(row=>row.polity_id===POLITY_ID)) return { rows: [], rowCount: 0 };
        state.deleted = true;
        return { rows: [{ ...POLITY }], rowCount: 1 };
      }
      if (lower.includes("from atlas_v2.polities") && lower.includes("where id=$1::uuid")) {
        const id = String(params[0] || "").toLowerCase();
        if (id === SURVIVOR_ID) return { rows: [{ ...SURVIVOR }] };
        if (id === POLITY_ID) return { rows: state.deleted ? [] : [{ ...POLITY }] };
        return { rows: [] };
      }
      if (lower.startsWith("insert into atlas_v2.polity_identity_retirements")) {
        if (state.retirement) return { rows: [], rowCount: 0 };
        state.retirement = {
          retired_polity_id: String(params[0]).toLowerCase(),
          survivor_polity_id: params[1] == null ? null : String(params[1]).toLowerCase(),
          canonical_key: String(params[2]),
          polity_type: String(params[3]),
          historicity: String(params[4]),
          review_reason: String(params[5]),
          source_request_id: String(params[6]),
          source_case_id: String(params[7])
        };
        return { rows: [{ retired_polity_id: state.retirement.retired_polity_id }], rowCount: 1 };
      }
      if (lower.includes("from atlas_v2.polity_identity_retirements") && lower.includes("where retired_polity_id=$1::uuid")) {
        return { rows: state.retirement ? [{ ...state.retirement }] : [] };
      }
      if (lower.startsWith("insert into atlas_v2.polity_identity_retirement_names")) {
        state.retirementNames.push({
          retired_polity_id: String(params[0]).toLowerCase(),
          locale: String(params[1]),
          name: String(params[2]),
          is_preferred: Boolean(params[3])
        });
        return { rows: [], rowCount: 1 };
      }
      if (lower.includes("from atlas_v2.polity_identity_retirement_names") && lower.includes("where retired_polity_id=$1::uuid")) {
        return { rows: state.retirementNames.map(({ locale, name, is_preferred }) => ({ locale, name, is_preferred })) };
      }
      if (lower.startsWith("select id::text,polity_id::text,locale,name,name_type,is_preferred from atlas_v2.polity_names")) {
        return {rows:state.deleted?[]:structuredClone(ORIGINAL_NAME_ROWS)};
      }
      if (lower.startsWith("select id::text,polity_id::text,locale,content from atlas_v2.polity_descriptions")) return {rows:[]};
      if (lower.startsWith("select polity_id::text,source_id::text from atlas_v2.polity_sources")) {
        return {rows:state.deleted?[]:structuredClone(archiveSourceRows)};
      }
      if (lower.includes("from atlas_v2.polity_names") && lower.includes("where polity_id=$1::uuid") && lower.includes("is_preferred=true")) {
        return { rows: state.deleted ? [] : NAMES.map((row) => ({ ...row })) };
      }
      if (lower.includes("from atlas_v2.polity_names") && lower.includes("where polity_id=$1::uuid")) {
        return { rows: state.deleted ? [] : NAMES.map((row) => ({ ...row })) };
      }
      if (lower.includes("from pg_constraint con")) return { rows: structuredClone([...FK_ROWS,...(spatialReview ? [
        {source_schema:"atlas_v2",source_table:"spatial_registration_dispositions",source_column:"polity_id",constraint_name:"spatial_registration_dispositions_polity_id_fkey",target_column:"id",source_key_count:1,target_key_count:1}] : []),...(contextRows.length ? [CONTEXT_FK] : [])]) };
      if (lower.includes("from information_schema.columns c")) return { rows: structuredClone([...SEMANTIC_ROWS,...(spatialReview ? [
        {source_schema:"atlas_v2",source_table:"spatial_registration_dispositions",source_column:"polity_id"}] : []),...(contextRows.length ? [{source_schema:CONTEXT_FK.source_schema,source_table:CONTEXT_FK.source_table,source_column:CONTEXT_FK.source_column}] : [])]) };
      if (lower.startsWith("select count(*)::int as reference_count from \"")) {
        const match = text.match(/from\s+"atlas_v2"\."([^"]+)"/i);
        const table = match?.[1] || "";
        return { rows: [{ reference_count: countsFor(table) }] };
      }
      if (lower.startsWith("select (select count(*)::int from atlas_v2.polities) as polities")) {
        return { rows: [{
          polities: state.deleted ? 9 : 10,
          polity_names: state.deleted ? 18 : 20,
          polity_descriptions: 4,
          polity_sources: state.deleted ? 6 : 7
        }] };
      }
      throw new Error(`unexpected SQL: ${text}`);
    }
  };
}

test("retirement manifest accepts the reviewed same-identity state-form reason without relabeling it", () => {
  const parsed = requireManifest(manifest({
    operation: { review_reason: REVIEW_REASON_SAME_IDENTITY_STATE_FORM }
  }));
  assert.equal(parsed.operations[0].review_reason, REVIEW_REASON_SAME_IDENTITY_STATE_FORM);
});

test("retirement manifest accepts the explicitly reviewed unreferenced-orphan cleanup reason", () => {
  const parsed = requireManifest(manifest({
    operation: { review_reason: REVIEW_REASON_UNREFERENCED_ORPHAN }
  }));
  assert.equal(parsed.operations[0].review_reason, REVIEW_REASON_UNREFERENCED_ORPHAN);
});

test("retirement manifest rejects unreviewed or unknown review reasons", () => {
  assert.throws(
    () => requireManifest(manifest({ operation: { review_reason: "UNREVIEWED_ALIAS" } })),
    /CORRECTION_POLITY_RETIRE_REVIEW_REASON_REQUIRED/
  );
});

test("new same-identity retirement requires an explicit survivor redirect", async () => {
  const client = fakeClient();
  const service = createCorrectionPolityRetireV2Service({ client });
  await assert.rejects(
    () => service.execute(manifest({
      operation: { review_reason: REVIEW_REASON_SAME_IDENTITY_STATE_FORM }
    }), { dryRun: true }),
    /CORRECTION_POLITY_RETIRE_SURVIVOR_REQUIRED/
  );
  assert.equal(client.state.deleted, false);
  assert.equal(client.state.retirement, null);
  assert.equal(client.statements.at(-1).sql.trim().toLowerCase(), "rollback");
});

test("retirement manifest requires a zero external-reference expectation", () => {
  assert.throws(
    () => requireManifest(manifest({ operation: { expected_external_reference_total: 1 } })),
    /CORRECTION_POLITY_RETIRE_EXPECTED_EXTERNAL_REFERENCE_TOTAL_MUST_BE_ZERO/
  );
});

test("dry-run deletes only inside the serializable transaction and rolls back", async () => {
  const client = fakeClient();
  const service = createCorrectionPolityRetireV2Service({ client });
  const outcome = await service.execute(manifest(), { dryRun: true });

  assert.equal(outcome.marker, "ATLAS_CORRECTION_MANIFEST_V2");
  assert.equal(outcome.dry_run, true);
  assert.equal(outcome.committed, false);
  assert.equal(outcome.replay, false);
  assert.equal(outcome.result.polities_removed, 1);
  assert.deepEqual(outcome.result.operations[0].owned_row_archive, {polity_names:ORIGINAL_NAME_ROWS,polity_descriptions:[],polity_sources:ORIGINAL_SOURCE_ROWS});
  assert.deepEqual(outcome.result.owned_rows_removed, { polity_names: 2, polity_descriptions: 0, polity_sources: 1 });
  assert.equal(client.state.deleted, false);
  assert.equal(client.state.ledger, null);
  assert.equal(client.statements.some(({ sql }) => /^\s*delete from atlas_v2\.polities/i.test(sql)), true);
  assert.equal(client.statements.at(-1).sql.trim().toLowerCase(), "rollback");
});

test("dry-run can stage the Unit 4 registry inside its transaction without persisting schema", async () => {
  const client = fakeClient({ registryReady: false });
  const service = createCorrectionPolityRetireV2Service({ client });
  const outcome = await service.execute(manifest(), { dryRun: true });

  assert.equal(outcome.dry_run, true);
  assert.equal(outcome.committed, false);
  assert.equal(client.state.registryReady, false);
  assert.equal(client.state.deleted, false);
  assert.equal(
    client.statements.some(({ sql }) => /create table if not exists atlas_v2\.polity_identity_retirements/i.test(sql)),
    true
  );
  assert.equal(client.statements.at(-1).sql.trim().toLowerCase(), "rollback");
});

test("any live external reference blocks retirement and rolls back before delete", async () => {
  const client = fakeClient({ externalReferences: 1 });
  const service = createCorrectionPolityRetireV2Service({ client });
  await assert.rejects(
    () => service.execute(manifest(), { dryRun: false }),
    error => {
      assert.equal(error.message, `CORRECTION_POLITY_RETIRE_EXTERNAL_REFERENCES_PRESENT:${POLITY_ID}`);
      assert.deepEqual(error.polity_retirement_reference_diagnostics, {
        polity_id:POLITY_ID, external_reference_total:1,
        references:[{reference_key:"atlas_v2.person_politics_v2.polity_id",count:1}]
      });
      return true;
    }
  );
  assert.equal(client.state.deleted, false);
  assert.equal(client.statements.some(({ sql }) => /^\s*delete from atlas_v2\.polities/i.test(sql)), false);
  assert.equal(client.statements.at(-1).sql.trim().toLowerCase(), "rollback");
});

test("apply writes one correction ledger and replay requires the polity to remain absent", async () => {
  const client = fakeClient();
  const service = createCorrectionPolityRetireV2Service({ client });
  const first = await service.execute(manifest(), { dryRun: false });
  assert.equal(first.committed, true);
  assert.equal(first.replay, false);
  assert.equal(client.state.deleted, true);
  assert.equal(client.state.ledger.manifest_schema, "atlas-correction-manifest/v2");
  assert.equal(client.state.retirement.retired_polity_id, POLITY_ID);
  assert.equal(client.state.retirement.survivor_polity_id, null);
  assert.deepEqual(
    client.state.retirementNames.map(({locale,name,is_preferred})=>({locale,name,is_preferred})),
    NAMES
  );

  const second = await service.execute(manifest(), { dryRun: false });
  assert.equal(second.committed, true);
  assert.equal(second.replay, true);
  assert.deepEqual(second.result.operations[0].owned_row_archive,first.result.operations[0].owned_row_archive);
  assert.equal(client.state.deleted, true);
});

test("reviewed same-identity retirement persists an explicit canonical survivor redirect", async () => {
  const client = fakeClient();
  const service = createCorrectionPolityRetireV2Service({ client });
  const input = manifest({
    operation: {
      review_reason: REVIEW_REASON_SAME_IDENTITY_STATE_FORM,
      survivor_polity_id: SURVIVOR_ID
    }
  });
  const outcome = await service.execute(input, { dryRun: false });
  assert.equal(outcome.committed, true);
  assert.equal(client.state.deleted, true);
  assert.equal(client.state.retirement.retired_polity_id, POLITY_ID);
  assert.equal(client.state.retirement.survivor_polity_id, SURVIVOR_ID);
  assert.equal(outcome.result.operations[0].survivor_polity_id, SURVIVOR_ID);
});

test("v2 dispatch isolates Polity retirement from every other correction family", async () => {
  assert.equal(POLITY_RETIRE_OPERATION_TYPE, OPERATION_TYPE);
  const client = fakeClient();
  const dispatch = createCorrectionManifestV2DispatchService({ client });
  assert.throws(
    () => dispatch.execute(manifest({ operations: [manifest().operations[0], { type: "rewrite_activity" }] }), { dryRun: true }),
    /CORRECTION_V2_POLITY_RETIRE_MIXED_OPERATION_FAMILY_FORBIDDEN/
  );
  const outcome = await dispatch.execute(manifest(), { dryRun: true });
  assert.equal(outcome.dry_run, true);
  assert.equal(client.state.deleted, false);
});

function spatialManifest(review = SPATIAL_REVIEW) {
  return manifest({operation:{review_reason:REVIEW_REASON_SAME_IDENTITY_STATE_FORM,survivor_polity_id:SURVIVOR_ID,expected_spatial_registration_disposition:review}});
}

test("reviewed hold retirement archives original receipt and replays; dry run restores original", async () => {
  const client=fakeClient({spatialReview:SPATIAL_REVIEW});
  const original={required:true,polity_id:POLITY_ID,...SPATIAL_REVIEW,authority:"atlas_v2.spatial_registration_dispositions",materialized:true,materialized_at:SPATIAL_TIME};
  const service=createCorrectionPolityRetireV2Service({client});
  const preview=await service.execute(spatialManifest(),{dryRun:true});
  assert.equal(preview.committed,false);
  assert.equal(client.state.deleted,false);
  assert.equal(client.state.archiveReady,false);
  assert.equal(client.state.archivedSpatial,null);
  assert.equal(client.state.liveSpatial.authoring_request_id,SPATIAL_REVIEW.authoring_request_id);
  const result=await service.execute(spatialManifest());
  assert.equal(result.committed,true);
  assert.equal(client.state.deleted,true);
  assert.equal(client.state.liveSpatial,null);
  assert.deepEqual(result.result.operations[0].archived_spatial_registration_disposition,original);
  assert.deepEqual(await verifySpatialRegistrationDisposition(client,original),original);
  assert.equal((await service.execute(spatialManifest())).replay,true);
  client.state.archivedSpatial.evidence="tampered";
  await assert.rejects(()=>verifySpatialRegistrationDisposition(client,original),/SPATIAL_REGISTRATION_READBACK_DRIFT/);
  await assert.rejects(()=>service.execute(spatialManifest()),/CORRECTION_POLITY_RETIRE_SPATIAL_ARCHIVE_DRIFT/);
});

test("unapproved hold, changed receipt, additional dependencies and non-hold state all fail closed", async () => {
  const ordinary=manifest({operation:{review_reason:REVIEW_REASON_SAME_IDENTITY_STATE_FORM,survivor_polity_id:SURVIVOR_ID}});
  for (const [options,input,error] of [
    [{spatialReview:SPATIAL_REVIEW},ordinary,/EXTERNAL_REFERENCES_PRESENT/],
    [{spatialReview:{...SPATIAL_REVIEW,evidence:"different"}},spatialManifest(),/SPATIAL_REVIEW_DRIFT/],
    [{spatialReview:SPATIAL_REVIEW,externalReferences:1},spatialManifest(),/EXTERNAL_REFERENCES_PRESENT/],
    [{spatialReview:SPATIAL_REVIEW},spatialManifest({...SPATIAL_REVIEW,state:"reviewed_static"}),/SPATIAL_REVIEW_INVALID/]
  ]) {
    const client=fakeClient(options);
    await assert.rejects(()=>createCorrectionPolityRetireV2Service({client}).execute(input),error);
    assert.equal(client.state.deleted,false);
    assert.equal(client.state.archivedSpatial,null);
    assert.notEqual(client.state.liveSpatial,null);
  }
});

test("archived original receipt cannot justify replay against a restored polity or a changed timestamp", async () => {
  const client=fakeClient({spatialReview:SPATIAL_REVIEW});
  const result=await createCorrectionPolityRetireV2Service({client}).execute(spatialManifest());
  const snapshot=result.result.operations[0].archived_spatial_registration_disposition;
  client.state.archivedSpatial.materialized_at="2026-12-04T00:00:00.123Z";
  await assert.rejects(()=>verifySpatialRegistrationDisposition(client,snapshot),/SPATIAL_REGISTRATION_READBACK_DRIFT/);
  client.state.archivedSpatial.materialized_at=SPATIAL_TIME;
  client.state.deleted=false;
  await assert.rejects(()=>verifySpatialRegistrationDisposition(client,snapshot),/SPATIAL_REGISTRATION_READBACK_MISSING/);
});

function contextManifest(review=CONTEXT_REVIEW) {
  return manifest({operation:{review_reason:REVIEW_REASON_SAME_IDENTITY_STATE_FORM,survivor_polity_id:SURVIVOR_ID,expected_context_relink:review}});
}
test("exact historic context row is moved without deletion, timestamp loss or primary relation change", async()=>{
  const client=fakeClient({contextRows:[CONTEXT_ROW]});
  const service=createCorrectionPolityRetireV2Service({client});
  const preview=await service.execute(contextManifest(),{dryRun:true});
  assert.equal(preview.committed,false);
  assert.equal(client.state.deleted,false);
  assert.deepEqual(client.state.contextRows,[CONTEXT_ROW]);
  const outcome=await service.execute(contextManifest());
  assert.equal(outcome.committed,true);
  assert.equal(client.state.deleted,true);
  const expected={...CONTEXT_ROW,polity_id:SURVIVOR_ID};
  assert.deepEqual(client.state.contextRows,[expected]);
  assert.deepEqual(outcome.result.operations[0].context_relink,{before:CONTEXT_ROW,after:expected});
  assert.equal((await service.execute(contextManifest())).replay,true);
  client.state.contextRows[0].created_at="2026-08-24 00:00:00+00";
  await assert.rejects(()=>service.execute(contextManifest()),/CONTEXT_LEDGER_DRIFT/);
});
test("context move requires explicit same-identity opt-in, exact row and absent destination", async()=>{
  const ordinary=manifest({operation:{review_reason:REVIEW_REASON_SAME_IDENTITY_STATE_FORM,survivor_polity_id:SURVIVOR_ID}});
  for(const [options,input,error] of [
    [{contextRows:[CONTEXT_ROW]},ordinary,/EXTERNAL_REFERENCES_PRESENT/],
    [{contextRows:[CONTEXT_ROW]},manifest({operation:{expected_context_relink:CONTEXT_REVIEW,survivor_polity_id:SURVIVOR_ID}}),/CONTEXT_REVIEW_INVALID/],
    [{contextRows:[CONTEXT_ROW]},contextManifest({...CONTEXT_REVIEW,person_id:SURVIVOR_ID}),/CONTEXT_REFERENCE_DRIFT/],
    [{contextRows:[{...CONTEXT_ROW,primary_relation_type_id:POLITY_ID}]},contextManifest(),/CONTEXT_REFERENCE_DRIFT/],
    [{contextRows:[CONTEXT_ROW,{...CONTEXT_ROW,polity_id:SURVIVOR_ID}]},contextManifest(),/CONTEXT_DESTINATION_COLLISION/],
    [{contextRows:[CONTEXT_ROW],externalReferences:1},contextManifest(),/EXTERNAL_REFERENCES_PRESENT/],
    [{contextRows:[CONTEXT_ROW,{...CONTEXT_ROW,activity_id:SURVIVOR_ID}]},contextManifest(),/EXTERNAL_REFERENCES_PRESENT/],
    [{contextRows:[]},contextManifest(),/CONTEXT_REFERENCE_DRIFT/]
  ]) {
    const client=fakeClient(options);
    await assert.rejects(()=>createCorrectionPolityRetireV2Service({client}).execute(input),error);
    assert.equal(client.state.deleted,false);
    assert.deepEqual(client.state.contextRows,options.contextRows);
    assert.equal(client.state.retirement,null);
  }
});


test("retirement refuses to delete if owned source archive disagrees with audited counts", async()=>{
  const client=fakeClient({archiveSourceRows:[]});
  await assert.rejects(()=>createCorrectionPolityRetireV2Service({client}).execute(manifest()),/OWNED_ARCHIVE_DRIFT:polity_sources/);
  assert.equal(client.state.deleted,false);
  assert.equal(client.state.ledger,null);
  assert.equal(client.statements.some(({sql})=>/^\s*delete from atlas_v2\.polities/i.test(sql)),false);
});
test("legacy retirement receipt without an owned archive still replays without fabricated provenance",async()=>{
  const client=fakeClient();
  const service=createCorrectionPolityRetireV2Service({client});
  await service.execute(manifest());
  delete client.state.ledger.result_snapshot.operations[0].owned_row_archive;
  const replay=await service.execute(manifest());
  assert.equal(replay.replay,true);
  assert.equal(Object.hasOwn(replay.result.operations[0],"owned_row_archive"),false);
});
