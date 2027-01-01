import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url), M=require("../atlas-polity-chronograph-model.js");
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const refs=[{source_id:id(99999),locator:"synthetic fixture; not historical evidence"}];
const period=(n,s,e,extra={})=>({id:id(n+10000),basis:"polity_existence",review_status:"reviewed",source_refs:refs,start_year:s,end_year:e,start_certainty:"exact",end_certainty:"exact",end_status:"known",...extra});
const row=(n,periods)=>({id:id(n),display_name:"Fixture "+n,polity_existence_periods:periods});
const index=rows=>({polity_geography:Object.fromEntries(rows.map(r=>[r.id,"east-asia"])),polity_subregions:Object.fromEntries(rows.map(r=>[r.id,"korean-peninsula"]))});
test("Activity is never lifespan; all identities counted",()=>{const a=row(1,undefined),b={...row(2,undefined),first_activity_year:1,last_activity_year:30,has_ongoing_activity:true},c=row(3,[period(3,1,2)]);const r=M.build([a,b,c],index([a,b,c]));assert.equal(r.total,3);assert.equal(r.placed.size,1);assert.equal(r.unresolved.size,2)});
test("Conservative same-year overlap and no year zero",()=>{const a=row(1,[period(1,-1,1)]),b=row(2,[period(2,1,1)]),c=row(3,[period(3,2,5)]);const r=M.build([a,b,c],index([a,b,c]));assert.equal(M.ordinal(0),null);assert.equal(M.ordinal(1)-M.ordinal(-1),1);assert.equal(r.maxLanes,2);assert.equal(r.segments[0].end,1);assert.equal(r.segments[2].lane,0)});
test("106 concurrent identities without cap or loss, deterministic",()=>{const rows=Array.from({length:106},(_,i)=>row(i+1,[period(i+1,-100,200)]));const r=M.build(rows,index(rows)),s=M.build([...rows].reverse(),index(rows));assert.equal(r.placed.size,106);assert.equal(r.maxLanes,106);assert.deepEqual(r.segments,s.segments);assert.equal(new Set(r.segments.map(p=>p.lane)).size,106)});
test("Candidate, missing source, reversed or unknown boundaries and duplicate intervals fail closed",()=>{const rows=[row(1,[period(1,1,4,{review_status:"candidate"})]),row(2,[period(2,2,5,{source_refs:[]})]),row(3,[period(3,5,2)]),row(4,[period(4,1,null)]),row(5,[period(5,1,2),period(5,1,2)])];const r=M.build(rows,index(rows));assert.equal(r.placed.size,0);assert.equal(r.unresolved.size,5)});
test("Discontinuous existence not joined; ongoing reviewed as-of; invalid region unresolved",()=>{const a=row(1,[period(1,1,3),period(2,5,7)]),b=row(2,[period(3,10,null,{end_status:"ongoing",as_of_year:20})]),c=row(3,[period(4,1,2,{subregion_code:"china",region_code:"europe",placement_source_refs:refs})]);const r=M.build([a,b,c],index([a,b,c]));assert.equal(r.segments.length,3);assert.equal(r.placed.size,2);assert.equal(r.unresolved.size,1);assert.equal(r.segments.find(p=>p.id===b.id).endYear,20)});
test("Multi-region ID counted once; duplicate identity rejected; partial unresolved remains recoverable",()=>{const a=row(1,[period(1,1,10),period(2,1,10,{subregion_code:"china",region_code:"east-asia",placement_source_refs:refs}),period(3,0,1)]),b=row(2,[period(4,1,2)]);const r=M.build([a,b,b],index([a,b]));assert.equal(r.total,2);assert.equal(r.placed.size,1);assert.equal(r.segments.length,2);assert.equal(r.unresolved.size,2);assert.equal(r.duplicates.size,1)});

test("Century grid uses historical years, not ordinal-offset years",()=>{assert.deepEqual(M.ticksBetween(-201,201,100),[-200,-100,0,99,199]);assert.deepEqual(M.ticksBetween(-1,2,1),[-1,0,1,2]);assert.deepEqual(M.ticksBetween(50,120,100),[99]);});

const sharedIndex=rows=>({schema:"atlas-polity-spatial-index/v2",polity_geography:index(rows).polity_geography,polity_subregions:index(rows).polity_subregions,place_function_records:[],review_queue:[],activity_spatial_overrides:[]});
const activity=(n,p,s,e)=>({id:id(n),polity:{id:p.id},start:{year:s,certainty:"exact"},end:{year:e,certainty:"exact"}});
test("Shared Person Runtime enables chart; merge overlaps but retain gaps, orphans, invalid activities",()=>{
 const a=row(1),b=row(2),c=row(3),persons=[{id:id(200),activity_summaries:[activity(101,a,1,4),activity(102,a,3,6),activity(103,a,10,11),activity(104,b,0,1)]}];
 const r=M.build([a,b,c],sharedIndex([a,b,c]),{persons});assert.equal(r.placed.size,1);assert.equal(r.observed.size,1);assert.equal(r.verified.size,0);assert.equal(r.unresolved.size,2);assert.deepEqual(r.segments.map(s=>[s.startYear,s.endYear,s.basis]),[[1,6,"activity_observation"],[10,11,"activity_observation"]]);
});
test("Verified existence never converts uncovered observations into lifespan",()=>{
 const a=row(1,[period(1,4,6)]),persons=[{id:id(200),activity_summaries:[activity(101,a,1,9)]}];
 const r=M.build([a],sharedIndex([a]),{persons});assert.deepEqual(r.segments.map(s=>[s.startYear,s.endYear,s.basis]),[[1,3,"activity_observation"],[4,6,"verified_existence"],[7,9,"activity_observation"]]);
});
test("Shared activity duplicate and uncatalogued polity reported instead of silently promoted",()=>{
 const a=row(1),b=row(2),x=activity(101,a,1,2),persons=[{id:id(200),activity_summaries:[x,x,activity(102,b,1,2)]}];const r=M.build([a],sharedIndex([a,b]),{persons});assert.equal(r.placed.size,0);assert.equal(r.unresolved.get(a.id).has("duplicate_activity_identity"),true);assert.equal(r.missingCatalog.has(b.id),true);
});
