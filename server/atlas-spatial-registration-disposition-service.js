"use strict";

const { requiredUuid } = require("./atlas-activity-semantic-key-v2.js");
const { TERMINAL_STATES } = require("./atlas-spatial-fact-contract.js");

const AUTHORITY = "atlas_v2.spatial_registration_dispositions";
const RETIREMENT_ARCHIVE = "atlas_v2.polity_identity_retirement_spatial_dispositions";
const SAME_IDENTITY_REASON = "REVIEWED_SAME_IDENTITY_STATE_FORM_MERGE";

// Only explicit reviewed_hold retirement may archive a review. This is an
// immutable historical registration receipt, not a live spatial placement.
async function spatialRetirementArchiveReady(client) {
  const result = await client.query(
    "select to_regclass('atlas_v2.polity_identity_retirement_spatial_dispositions') is not null as archive_ready"
  );
  return result.rows[0]?.archive_ready === true;
}

async function ensureSpatialRetirementArchive(client) {
  if (await spatialRetirementArchiveReady(client)) return;
  // Called only inside the approved retirement serializable transaction.
  await client.query(`create table if not exists atlas_v2.polity_identity_retirement_spatial_dispositions (
    retired_polity_id uuid primary key references atlas_v2.polity_identity_retirements(retired_polity_id) on delete restrict,
    state text not null check (state = 'reviewed_hold'),
    evidence text not null check (length(btrim(evidence)) > 0),
    authoring_request_id text not null unique check (length(btrim(authoring_request_id)) > 0),
    materialized_at timestamptz not null
  )`);
  if (!(await spatialRetirementArchiveReady(client))) throw new Error("SPATIAL_RETIREMENT_ARCHIVE_SCHEMA_REQUIRED");
}

function matchesSpatialReview(live, expected) {
  return Boolean(live && expected && ["state","evidence","authoring_request_id"].every(key =>
    String(live[key]) === String(expected[key])));
}

async function archiveReviewedHoldForRetirement(client, polityId, expected) {
  const id = requiredUuid(polityId, "spatial_registration.polity_id");
  if (expected?.state !== "reviewed_hold") throw new Error("SPATIAL_RETIREMENT_REVIEW_STATE_UNSUPPORTED");
  const live = await currentSpatialRegistrationDisposition(client, id, { forUpdate:true });
  if (!matchesSpatialReview(live, expected)) throw new Error("SPATIAL_RETIREMENT_REVIEW_DRIFT");
  // Copy the original database timestamp directly, with no JS conversion.
  const inserted = await client.query(
    `insert into atlas_v2.polity_identity_retirement_spatial_dispositions
       (retired_polity_id,state,evidence,authoring_request_id,materialized_at)
     select d.polity_id,d.state,d.evidence,d.authoring_request_id,d.materialized_at
       from atlas_v2.spatial_registration_dispositions d
       join atlas_v2.polity_identity_retirements r on r.retired_polity_id=d.polity_id
      where d.polity_id=$1::uuid and d.state=$2 and d.evidence=$3 and d.authoring_request_id=$4
        and r.review_reason=$5 and r.survivor_polity_id is not null
     on conflict do nothing returning retired_polity_id`,
    [id,expected.state,expected.evidence,expected.authoring_request_id,SAME_IDENTITY_REASON]
  );
  if (inserted.rowCount !== 1) throw new Error("SPATIAL_RETIREMENT_ARCHIVE_CONFLICT");
  // Remove only a byte-for-byte archived receipt, including the timestamp.
  const deleted = await client.query(
    `delete from atlas_v2.spatial_registration_dispositions d
     using atlas_v2.polity_identity_retirement_spatial_dispositions a
     where d.polity_id=$1::uuid and a.retired_polity_id=d.polity_id
       and a.state=d.state and a.evidence=d.evidence
       and a.authoring_request_id=d.authoring_request_id and a.materialized_at=d.materialized_at
     returning d.polity_id`, [id]
  );
  if (deleted.rowCount !== 1) throw new Error("SPATIAL_RETIREMENT_ARCHIVE_DELETE_DRIFT");
  return live;
}

async function retiredSpatialRegistrationDisposition(client, polityId) {
  const id = requiredUuid(polityId, "spatial_registration.polity_id");
  if (!(await spatialRetirementArchiveReady(client))) return null;
  const result = await client.query(
    `select a.retired_polity_id::text as polity_id,a.state,a.evidence,a.authoring_request_id,a.materialized_at
       from atlas_v2.polity_identity_retirement_spatial_dispositions a
       join atlas_v2.polity_identity_retirements r on r.retired_polity_id=a.retired_polity_id
       join atlas_v2.polities survivor on survivor.id=r.survivor_polity_id
       left join atlas_v2.polities original on original.id=a.retired_polity_id
      where a.retired_polity_id=$1::uuid and original.id is null and r.review_reason=$2
      for update of a,r`, [id,SAME_IDENTITY_REASON]
  );
  if (result.rowCount !== 1) return null;
  const row = result.rows[0];
  return Object.freeze({
    required:true, polity_id:String(row.polity_id).toLowerCase(),
    state:String(row.state), evidence:String(row.evidence),
    authoring_request_id:String(row.authoring_request_id), authority:AUTHORITY,
    materialized:true, materialized_at:row.materialized_at
  });
}

function text(value) {
  return value == null ? "" : String(value).trim();
}

function normalizeReview(review) {
  if (!review || review.required !== true) throw new Error("SPATIAL_REGISTRATION_REVIEW_REQUIRED");
  const state = text(review.state);
  if (!TERMINAL_STATES.has(state)) throw new Error("SPATIAL_REGISTRATION_STATE_INVALID");
  const evidence = text(review.evidence);
  if (!evidence) throw new Error("SPATIAL_REGISTRATION_EVIDENCE_REQUIRED");
  return Object.freeze({ state, evidence });
}

async function currentSpatialRegistrationDisposition(client, polityId, { forUpdate = false } = {}) {
  const id = requiredUuid(polityId, "spatial_registration.polity_id");
  const result = await client.query(
    `select polity_id::text,state,evidence,authoring_request_id,materialized_at
       from atlas_v2.spatial_registration_dispositions
      where polity_id=$1::uuid${forUpdate ? " for update" : ""}`,
    [id]
  );
  if (result.rowCount !== 1) return null;
  const row = result.rows[0];
  return Object.freeze({
    required:true,
    polity_id:String(row.polity_id).toLowerCase(),
    state:String(row.state),
    evidence:String(row.evidence),
    authoring_request_id:String(row.authoring_request_id),
    authority:AUTHORITY,
    materialized:true,
    materialized_at:row.materialized_at
  });
}

async function materializeSpatialRegistrationDisposition(client, { polityId, requestId, review } = {}) {
  if (!client || typeof client.query !== "function") throw new Error("PostgreSQL client is required");
  const id = requiredUuid(polityId, "spatial_registration.polity_id");
  const authoringRequestId = text(requestId);
  if (!authoringRequestId) throw new Error("SPATIAL_REGISTRATION_REQUEST_ID_REQUIRED");
  const normalized = normalizeReview(review);

  await client.query("select pg_advisory_xact_lock(hashtext($1))", [`atlas-spatial-registration:${id}`]);
  await client.query(
    `insert into atlas_v2.spatial_registration_dispositions(polity_id,state,evidence,authoring_request_id)
     values($1::uuid,$2,$3,$4)
     on conflict(polity_id) do nothing`,
    [id, normalized.state, normalized.evidence, authoringRequestId]
  );

  const live = await currentSpatialRegistrationDisposition(client, id, { forUpdate:true });
  if (!live) throw new Error("SPATIAL_REGISTRATION_MATERIALIZATION_MISSING");
  if (live.state !== normalized.state
    || live.evidence !== normalized.evidence
    || live.authoring_request_id !== authoringRequestId) {
    throw new Error("SPATIAL_REGISTRATION_MATERIALIZATION_CONFLICT");
  }
  return live;
}

async function verifySpatialRegistrationDisposition(client, snapshot) {
  if (!snapshot || snapshot.authority !== AUTHORITY || snapshot.materialized !== true) {
    throw new Error("SPATIAL_REGISTRATION_SNAPSHOT_INVALID");
  }
  const current = await currentSpatialRegistrationDisposition(client, snapshot.polity_id, { forUpdate:true });
  // An original immutable authoring snapshot may survive the retirement of its
  // polity. Only the exact archived receipt on a verified retirement redirect
  // is acceptable, never a replacement receipt from the survivor.
  const live = current || await retiredSpatialRegistrationDisposition(client, snapshot.polity_id);
  if (!live) throw new Error("SPATIAL_REGISTRATION_READBACK_MISSING");
  if (!current && snapshot.materialized_at != null &&
      new Date(live.materialized_at).toISOString() !== new Date(snapshot.materialized_at).toISOString()) {
    throw new Error("SPATIAL_REGISTRATION_READBACK_DRIFT");
  }
  for (const key of ["polity_id","state","evidence","authoring_request_id","authority"]) {
    if (String(live[key]) !== String(snapshot[key])) throw new Error("SPATIAL_REGISTRATION_READBACK_DRIFT");
  }
  return live;
}

module.exports = Object.freeze({
  AUTHORITY,
  RETIREMENT_ARCHIVE,
  ensureSpatialRetirementArchive,
  matchesSpatialReview,
  archiveReviewedHoldForRetirement,
  retiredSpatialRegistrationDisposition,
  currentSpatialRegistrationDisposition,
  materializeSpatialRegistrationDisposition,
  verifySpatialRegistrationDisposition
});
