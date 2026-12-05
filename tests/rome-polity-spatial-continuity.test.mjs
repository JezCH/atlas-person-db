import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import model from '../atlas-person-spacetime-model.js';
import spatialCompile from '../atlas-person-spacetime-spatial-compile.js';
import axis from '../atlas-person-spacetime-space-axis.js';
const load = p => JSON.parse(readFileSync(new URL('../'+p, import.meta.url), 'utf8'));
const before = load('spatial/reviewed-bindings/0000-migrated-baseline.index.json');
const after = load('atlas-polity-spatial-index.json');
const ops = [...load('corrections/plans/polity-roman-republic-empire-continuity-20261205.v1.json').operations, ...load('corrections/plans/polity-roman-republic-empire-continuity-part2-20261205.v1.json').operations];
const retired = 'ea997325-953a-5c95-b5ea-3c34b47ceb56';
const survivor = '5d9a6186-bbe6-5d1a-ba93-02190ae4c417';
test('Rome normalization retains all 16 previously placed republican Activities across full original intervals', () => {
  assert.equal(ops.length,16);
  assert.equal(new Set(ops.map(x=>x.activity_id)).size,16);
  assert.equal(before.polity_geography[retired],'europe');
  assert.equal(before.polity_subregions[retired],'italy');
  assert.equal(after.polity_geography[retired],undefined);
  assert.equal(after.polity_subregions[retired],undefined);
  const lookup=model.createSpatialLookup(after);
  const continuum=axis.createSpatialContinuum();
  for(const op of ops){
    const a=op.after;
    assert.equal(a.polity_id,survivor);
    assert.equal(op.baseline_before.polity_id,retired);
    const placement=model.resolveActivityPlacement({id:op.activity_id,polity:{id:survivor},start:{year:a.activity_start},end:{year:a.activity_end}},lookup);
    assert.equal(placement.status,'placed',op.activity_id);
    assert.equal(placement.segments.length,1);
    const seg=placement.segments[0];
    assert.equal(seg.region_code,'europe');assert.equal(seg.subregion_code,'italy');
    assert.equal(seg.start_year,a.activity_start);assert.equal(seg.end_year,a.activity_end);
    assert.equal(spatialCompile.compileActivityPlacement(placement,continuum).status,'placed',op.activity_id);
  }
  const imperial=after.place_function_records.find(x=>x.polity_id===survivor);
  assert.deepEqual(imperial.functions.map(f=>[f.place_name,f.start_year,f.end_year]),[['Rome',-27,329],['Constantinople',330,395]]);
});

test('all eleven additional production census residuals resolve and compile with full interval coverage', () => {
  const lookup=model.createSpatialLookup(after);
  const continuum=axis.createSpatialContinuum();
  const shard=load('spatial/reviewed-bindings/shards/zz-country-first-rome-republic-preserve-20261205.bindings.json');
  const republicIds=new Set(ops.map(x=>x.activity_id));
  const extra=shard.activity_overrides.filter(x=>!republicIds.has(x.activity_id));
  assert.equal(extra.length,10);
  const oman=after.activity_spatial_overrides.find(x=>x.activity_id==='747c2472-b051-4412-8f7b-51f551a1ec17');
  assert.equal(oman.expected_polity_id,'ac7279b2-da5c-42df-a217-ac60f16106ff');
  assert.equal(oman.location_label,'Rustaq');
  assert.equal(oman.expected_start_year,1692);
  assert.equal(oman.expected_end_year,1711);
  for(const o of [...extra,oman]){
    const a={id:o.activity_id,polity:{id:o.expected_polity_id},start:{year:o.expected_start_year},end:{year:o.expected_end_year}};
    const placed=model.resolveActivityPlacement(a,lookup);
    assert.equal(placed.status,'placed',o.activity_id);
    assert.equal(placed.segments.length,1);
    assert.equal(placed.segments[0].region_code,o.region_code);
    assert.equal(placed.segments[0].subregion_code,o.subregion_code);
    assert.equal(placed.segments[0].start_year,o.expected_start_year);
    assert.equal(placed.segments[0].end_year,o.expected_end_year);
    assert.equal(spatialCompile.compileActivityPlacement(placed,continuum).status,'placed',o.activity_id);
  }
});
