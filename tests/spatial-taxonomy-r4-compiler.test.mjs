import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  compileSpatialBindings,
  loadReviewedBindingShards,
  loadReviewedSpatialCorrections
} from '../scripts/compile-spatial-bindings.mjs';
import {
  compileSpatialBindingsR4,
  loadTaxonomyMigrationManifests
} from '../scripts/compile-spatial-bindings-r4.mjs';

const baselinePath = 'spatial/reviewed-bindings/0000-migrated-baseline.index.json';
const shardDir = 'spatial/reviewed-bindings/shards';
const correctionDir = 'spatial/reviewed-bindings/corrections';
const migrationDir = 'spatial/taxonomy-migrations';
const placeFunctions = JSON.parse(fs.readFileSync('spatial/projections/polity-place-functions.v1.json', 'utf8'));

const expected = new Map([
  ['00ec4b0c-6002-5791-825c-43465632102d', 'north-india-ganges'],
  ['031bdca0-d5e8-51e8-9f59-2db5ee51c55f', 'mainland-southeast-asia'],
  ['0d7a50f2-e6ea-4a02-aedc-67c9b1bd9bb3', 'western-siberia'],
  ['0eec74a4-a2a4-43f3-b347-54370b94da14', 'himalayas'],
  ['16add357-f450-515d-87d6-fc32835d0e13', 'caribbean'],
  ['18f27d4e-a522-59f3-92c3-09ca5202de0d', 'levant'],
  ['1fa78018-e3af-55c3-8b8e-1bf7ad1c4b08', 'north-america'],
  ['264b069b-994f-4a2c-8af1-7331c631a376', 'eastern-europe'],
  ['29a81993-13e5-4bca-bf9b-d7421913dcd2', 'western-siberia'],
  ['4c3e50cb-d76c-4b7c-b611-222849404142', 'eastern-central-asia-steppe'],
  ['46534f7e-9247-5644-b5ad-9525c3d4f5d6', 'japan'],
  ['4d4eee6d-389b-4ab6-8bca-fda9314ff796', 'eastern-europe'],
  ['5247c9c0-ca50-452b-9e5a-d7e5585f096d', 'western-europe'],
  ['54433b65-1eb1-5c41-b440-6c4de8e18417', 'japan'],
  ['5ee9928c-e6f4-4107-b078-1ae908db9beb', 'tibetan-plateau'],
  ['67ea837b-9ff6-4ade-ba49-00e73cf0b4b3', 'north-america'],
  ['73539591-8035-4f03-ab39-796ebea9276b', 'tibetan-plateau'],
  ['7518462f-9769-413f-a245-cc3825b45d17', 'himalayas'],
  ['769e6a5e-b49b-5fec-9a2b-fa78999763a1', 'australasia'],
  ['82203ec1-60b7-5f5c-bab2-9b8df1fd8040', 'north-india-ganges'],
  ['8382a731-65c6-4479-8fb1-553141313e2b', 'western-siberia'],
  ['84e6365e-cd43-42cd-874e-3c517cd8243a', 'western-siberia'],
  ['851be7b2-6364-42fd-ad45-ec89db553612', 'maritime-southeast-asia'],
  ['86e4798b-85fa-4a69-838f-7b75f87bc997', 'north-india-ganges'],
  ['8b335f26-bbc3-48db-9af7-66d29eaa8be5', 'eastern-siberia-far-east'],
  ['8d91aa0d-7a55-42d5-a2a8-919b91cfd9c3', 'central-europe'],
  ['8e0892b7-22f9-465c-b2c6-1f00191b7a7f', 'eastern-siberia-far-east'],
  ['8ed716e1-44b9-4cdd-8efd-ee19a4b63f40', 'western-siberia'],
  ['95fc9762-58e2-4045-aba4-d555ca0ebd66', 'tibetan-plateau'],
  ['9639b3f0-9b94-42d3-98b9-273c7a601def', 'tibetan-plateau'],
  ['a127a8aa-6e17-5045-9bd6-de4df7b53390', 'central-africa'],
  ['b0cc75d1-346a-45ac-9a8d-e7155fa3dbeb', 'iranian-plateau'],
  ['b787ca69-b1d0-4724-8fcb-40a45567380e', 'deccan-south-india'],
  ['b82ec632-5365-5f62-8aec-550548d63f83', 'arabia'],
  ['ba7a7e2d-3ba5-5a54-a98f-88294d3429f7', 'western-europe'],
  ['c3d1b6ad-742e-4abe-8ae4-5baa21a9fc05', 'central-europe'],
  ['cbe32fde-c91c-4071-b360-bdc77e27d47d', 'western-europe'],
  ['cc1a203a-c6bc-5011-a6d2-b3fd6a9b3c53', 'nile-valley'],
  ['cfe1faef-3a82-5b6c-b542-cff2bd667c6c', 'western-europe'],
  ['d16ef45f-9721-4eaf-809f-c2ccdc499fb4', 'manchuria'],
  ['d4c6c00a-5309-48b9-aaaf-80d43ca3700a', 'central-europe'],
  ['d8477ae3-f78a-4053-a1ac-778df48b113b', 'central-europe'],
  ['e07ee32e-e126-5511-9d3d-d29e4444bd9c', 'japan'],
  ['e146e6ef-15f0-4bca-9e5d-b26672c65018', 'eastern-siberia-far-east'],
  ['e1548cb1-f89d-538b-9fb2-bad02ad87f8e', 'japan'],
  ['e3ca4f3c-3504-4830-b141-f4cdd0157763', 'himalayas'],
  ['f67af5a4-a2f5-492d-9220-92fe401bc167', 'western-siberia'],
  ['fc5e9dc5-f431-530a-bb1e-15539190f13c', 'britain-ireland'],
  ['4c8e0efc-e5c8-44d2-8b44-02df8c794aac', 'east-africa'],
  ['4d56294b-c22d-4e54-9f55-fc7852765226', 'east-africa'],
  ['88688560-e9bf-4a0c-bb9c-1bfe13b63270', 'east-africa'],
  ['8f2899e1-9a31-4964-a5b1-e1cf8a5e3bf9', 'east-africa'],
  ['aab87366-4825-40ed-b0f9-78e293746c8d', 'east-africa'],
  ['4458776f-6c31-4b93-950e-f2cdd16c852c', 'east-africa'],
  ['b1bf3f84-bc3a-44cb-996b-98f006edba10', 'east-africa'],
  ['0efc70ac-2bb4-4c2c-a765-f6c3a0607d56', 'east-africa'],
  ['96709ba6-218a-4292-b1fa-bebcc6c18c2a', 'east-africa'],
  ['77dd0282-ccf0-406b-b261-32d1270a72e5', 'east-africa'],
  ['02799dee-d86d-4a11-8cae-0911ea72803b', 'east-africa'],
  ['54dd3191-c2b3-4a84-9ee2-5dd2191715ea', 'east-africa'],
  ['4b532503-a686-452b-ad71-ba776efe17cf', 'east-africa'],
  ['b5c8227b-b391-43f8-9168-ad9a05e62e1d', 'east-africa'],
  ['2e52f532-31c1-41e8-aca6-07c40d2a319a', 'east-africa'],
  ['6c370a25-09c3-5897-8516-9aa664abda91', 'horn-of-africa'],
  ['db21d06f-3505-4f1c-8cdf-e7810330c3be', 'horn-of-africa'],
  ['f2dcb5c8-08cb-4d46-995f-d3a5ca7f1808', 'horn-of-africa'],
  ['4e27e24d-f99f-4c04-bdfa-9f3ce53b6a91', 'horn-of-africa'],
  ['4f2dc07e-84ff-4704-bcc6-ac43114615bb', 'horn-of-africa'],
  ['9b44bca9-5696-4a2e-98eb-9f888e805634', 'horn-of-africa'],
  ['cf32afb7-e889-4ced-a3ee-a85554b0da0a', 'horn-of-africa'],
  ['ea57a5b8-8553-40bb-b530-5eae8ab33801', 'horn-of-africa'],
  ['31062c39-be42-400b-87f5-ee06c8c86ad3', 'horn-of-africa'],
  ['b8c3ef01-2492-46b3-8a5c-17a0a363296d', 'horn-of-africa'],
]);

test('r4 stages retired-source migrations before strict compile and active-source migrations after shard merge', () => {
  const retainedBaseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  assert.throws(() => compileSpatialBindings({ baseline: retainedBaseline, shards: [] }), { code: 'INVALID_SPATIAL_BASELINE' });
  const migrations = loadTaxonomyMigrationManifests(migrationDir);
  const corrections = loadReviewedSpatialCorrections(correctionDir);
  const compiled = compileSpatialBindingsR4({ baseline: retainedBaseline, shards: loadReviewedBindingShards(shardDir), manifests: migrations, corrections, placeFunctions });
  assert.equal(compiled.migrated_polity_ids.length, expected.size);
  assert.deepEqual(new Set(compiled.migrated_polity_ids), new Set(expected.keys()));
  // Migration history retains these identities; reviewed retirement removes only their live bindings.
  const retired = new Set([
    '9b44bca9-5696-4a2e-98eb-9f888e805634',
    'cf32afb7-e889-4ced-a3ee-a85554b0da0a'
  ]);
  for (const [polityId, subregion] of expected) {
    if (retired.has(polityId)) {
      assert.equal(Object.hasOwn(compiled.index.polity_geography, polityId), false, polityId);
      assert.equal(Object.hasOwn(compiled.index.polity_subregions, polityId), false, polityId);
    } else {
      assert.equal(compiled.index.polity_subregions[polityId], subregion, polityId);
    }
  }
  assert.equal(Object.values(compiled.index.polity_subregions).includes('east-africa-horn'), false, 'strict compiled output must contain zero retired east-africa-horn assignments');
});

test('r4 canonical hierarchy exposes 9 macroregions and 45 active leaves through the compiler target contract', async () => {
  const axis = await import('../atlas-person-spacetime-space-axis.js');
  const hierarchy = axis.default?.DEFAULT_SPATIAL_HIERARCHY || axis.DEFAULT_SPATIAL_HIERARCHY;
  assert.equal(hierarchy.length, 9);
  assert.equal(hierarchy.reduce((sum, macro) => sum + macro.subregions.length, 0), 45);
});
