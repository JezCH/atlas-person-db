((root,factory)=>{const node=typeof module==="object"&&module.exports;const api=factory(node?require("./atlas-person-spacetime-model.js"):root.ATLAS_PERSON_SPACETIME_MODEL,node?require("./atlas-person-spacetime-space-axis.js"):root.ATLAS_PERSON_SPACETIME_SPACE_AXIS);if(node)module.exports=api;if(root)root.ATLAS_POLITY_CHRONOGRAPH_MODEL=api;})(typeof globalThis!=="undefined"?globalThis:this,function makeModel(time,space){
  "use strict";
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const continuum=space.createSpatialContinuum(space.DEFAULT_SPATIAL_HIERARCHY);
  const leaves=continuum.subregions, leafByCode=new Map(leaves.map((b,i)=>[b.code,{...b,index:i}]));
  const ordinal=y=>Number.isSafeInteger(y)?time.historicalYearToOrdinal(y):null;
  const refs=r=>Array.isArray(r)&&r.length>0&&r.every(x=>uuid.test(String(x?.source_id||""))&&typeof x?.locator==="string"&&x.locator.trim());
  const compare=(a,b)=>a.start-b.start||a.end-b.end||a.key.localeCompare(b.key,"en");
  function pack(rows){
    const ends=[];
    return [...rows].sort(compare).map(row=>{
      let lane=ends.findIndex(end=>end<=row.start);
      if(lane<0)lane=ends.length;
      ends[lane]=row.end;
      return {...row,lane};
    });
  }
  function build(polities,index){
    const unique=new Map(),duplicates=new Set(),rejected=[],unresolved=new Map(),placed=new Set(),groups=new Map();
    for(const row of polities||[]){
      const id=String(row?.id||"").toLowerCase();
      if(!uuid.test(id)){rejected.push(row);continue}
      if(unique.has(id))duplicates.add(id);else unique.set(id,row);
    }
    const reject=(id,reason)=>{if(!unresolved.has(id))unresolved.set(id,new Set());unresolved.get(id).add(reason)};
    for(const [id,row] of unique){
      if(duplicates.has(id)){reject(id,"duplicate_identity");continue}
      const periods=row.polity_existence_periods;
      if(!Array.isArray(periods)||!periods.length){reject(id,"existence_not_reviewed");continue}
      const candidates=[],keys=new Set();let conflicting=false;
      for(const p of periods){
        const sid=String(p?.id||"").toLowerCase();
        if(!uuid.test(sid)||keys.has(sid)){conflicting=true;continue}
        keys.add(sid);
        const start=ordinal(p.start_year),ongoing=p.end_status==="ongoing",end=ordinal(ongoing?p.as_of_year:p.end_year);
        if(p.basis!=="polity_existence"||p.review_status!=="reviewed"||!refs(p.source_refs)||
          start===null||end===null||start>end||!["known","ongoing"].includes(p.end_status)||
          !["exact","approximate"].includes(p.start_certainty)||
          (!ongoing&&!["exact","approximate"].includes(p.end_certainty))||
          (ongoing&&p.end_year!=null)){reject(id,"unverified_or_partial_boundary");continue}
        let leaf,placement="representative";
        if(p.subregion_code!=null){
          leaf=leafByCode.get(p.subregion_code);
          if(!leaf||leaf.parent_code!==p.region_code||!refs(p.placement_source_refs)){reject(id,"unverified_period_placement");continue}
          placement="period";
        }else{
          leaf=leafByCode.get(index?.polity_subregions?.[id]);
          if(!leaf||leaf.parent_code!==index?.polity_geography?.[id]){reject(id,"unplaced");continue}
        }
        candidates.push({id,key:id+":"+sid,name:String(row.preferred_name_ko||row.display_name||row.canonical_name_en||id),
          leaf:leaf.index,leafCode:leaf.code,region:leaf.parent_code,start,end:end+1,startYear:p.start_year,endYear:ongoing?p.as_of_year:p.end_year,
          ongoing,approximate:p.start_certainty==="approximate"||p.end_certainty==="approximate",placement});
      }
      const byLeaf=new Map();
      for(const p of candidates){if(!byLeaf.has(p.leaf))byLeaf.set(p.leaf,[]);byLeaf.get(p.leaf).push(p)}
      for(const values of byLeaf.values()){values.sort(compare);let end=-Infinity;for(const p of values){if(end>p.start)conflicting=true;end=Math.max(end,p.end)}}
      if(conflicting){reject(id,"conflicting_existence_segments");continue}
      for(const p of candidates){if(!groups.has(p.leaf))groups.set(p.leaf,[]);groups.get(p.leaf).push(p);placed.add(id)}
      if(!placed.has(id)&&!unresolved.has(id))reject(id,"existence_not_reviewed");
    }
    const segments=[];let maxLanes=1,min=Infinity,max=-Infinity;
    for(const [,rows] of [...groups].sort((a,b)=>a[0]-b[0])){
      const packed=pack(rows),lanes=Math.max(...packed.map(x=>x.lane))+1;maxLanes=Math.max(maxLanes,lanes);
      for(const p of packed){segments.push({...p,lanes});min=Math.min(min,p.start);max=Math.max(max,p.end)}
    }
    return {segments,placed,unresolved,rejected,duplicates,total:unique.size,leaves,macroregions:continuum.macroregions,min:segments.length?min:null,max:segments.length?max:null,maxLanes};
  }
  // Historical year numbers, not astronomical ordinals, anchor decade/century ticks.
  function ticksBetween(start,end,step){
    if(!Number.isFinite(start)||!Number.isFinite(end)||start>end||!Number.isSafeInteger(step)||step<1)return [];
    const out=[];
    for(let year=Math.ceil(start/step)*step;year<=Math.min(-1,end);year+=step)out.push(year);
    if(start<=0&&end>=0)out.push(0);
    for(let year=Math.max(step,Math.ceil((Math.max(start,0)+1)/step)*step);year-1<=end;year+=step)if(year!==1)out.push(year-1);
    return out;
  }
  return Object.freeze({build,pack,ordinal,ticksBetween,yearFromOrdinal:time.ordinalToHistoricalYear,yearLabel:time.yearLabel});
});
