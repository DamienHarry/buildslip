"use strict";
const BuildSlip=(function(input){
  const format="buildslip-limits/1";
  const metrics={
    tests:{key:"maxLostTests",source:"SuiteDelta",max:50000},
    timing:{key:"maxSpanIncreaseMs",source:"HAR Silhouette",max:86400000},
    pixels:{key:"maxChangedPixels",source:"MaskPair",max:8388608},
    rows:{key:"maxChangedRows",source:"RowTrail",max:200000},
    performance:{key:"minPerformance",source:"Lighthouse",min:true,max:100},
    coverage:{key:"minLineCoverage",source:"Istanbul",min:true,max:100},
    patch:{key:"minPatchCoverage",source:"BuildSlip",min:true,max:100},
    npm:{key:"maxNpmArrivals",source:"OmitMap",max:25000},
    lag:{key:"maxUnreproducibleRows",source:"LagProof",max:100000},
    merge:{key:"maxHeldEdits",source:"RowTrail",max:100000},
    icu:{key:"maxMissedBranches",source:"PluralDeck",max:384},
    reach:{key:"minReachableBranches",source:"PluralDeck",max:384,min:true,integer:true},
    wording:{key:"maxUnseenMessages",source:"PluralDeck",max:384}
  };
  const kinds=Object.freeze(Object.keys(metrics));
  for(const m of Object.values(metrics))Object.freeze(m);
  Object.freeze(metrics);
  const has=(o,k)=>Object.hasOwn(o,k);
  const {need,object}=input;

  function validate(kind,n){
    const m=metrics[kind];
    need(typeof n==="number"&&n>=0&&n<=m.max&&
      (m.min&&!m.integer?Math.round(n*100)/100===n:Number.isSafeInteger(n)),"policy");
    return n;
  }
  function fromText(kind,text){
    need(typeof text==="string"&&text.length<=20&&
      (metrics[kind].min&&!metrics[kind].integer?/^\d+(?:\.\d{1,2})?$/:/^\d+$/).test(text),"policy");
    return validate(kind,Number(text));
  }
  function limits(raw){
    need(object(raw)&&raw.format===format,"policy");
    const values={};
    for(const kind of kinds){
      const {key}=metrics[kind];
      if(has(raw,key))values[kind]=validate(kind,raw[key]);
    }
    const size=Object.keys(values).length;
    need(size>0&&size+1===Object.keys(raw).length,"policy");
    return values;
  }
  function exportLimits(thresholds){
    const data={format};
    for(const kind of kinds){
      if(has(thresholds,kind))data[metrics[kind].key]=validate(kind,thresholds[kind]);
    }
    need(Object.keys(data).length>1,"noLimits");
    return data;
  }
  function observed(reports,thresholds={}){
    const next={...thresholds};
    for(const kind of kinds){
      const r=reports[kind];
      if(kind==="patch"&&r?.facts.unreported)continue;
      if(r&&r.value!==null&&!r.reasons.length&&!has(next,kind))next[kind]=Math.max(0,r.value);
    }
    return next;
  }
  // A report may be informative and still not be good evidence. A larger
  // allowance cannot turn an incomplete capture or a missing report green.
  function assess(reports,thresholds={}){
    const rows=[];
    const counts={passed:0,over:0,review:0,missing:0,unset:0};
    for(const kind of kinds){
      const signal=reports[kind];
      const limit=has(thresholds,kind)?validate(kind,thresholds[kind]):null;
      if(!signal&&limit===null)continue;
      const value=signal?.value??null;
      const minimum=!!metrics[kind].min;
      const reasons=signal?.reasons.slice()||[];
      let margin=limit===null||value===null?null:Math.round((minimum?value-limit:limit-value)*100)/100;
      if(kind==="wording"&&reasons.length)margin=null;
      if(kind==="patch"&&signal){
        const {low,high}=signal.facts;
        if(!reasons.length&&limit!==null&&limit>low&&limit<=high)reasons.push("interval");
        // For a pass use guaranteed room. For a failure use the best-case
        // shortfall. Neither a draft nor a positive number resolves a gap.
        margin=reasons.length||limit===null?null:Math.round(((limit<=low?low:high)-limit)*100)/100;
      }
      const state=!signal?"missing":reasons.length||value===null?"review":
        limit===null?"unset":margin<0?"over":"passed";
      counts[state]++;
      rows.push({kind,state,value,rule:minimum?"min":"max",limit,margin,
        facts:signal?.facts||{},reasons});
    }
    need(rows.length,"empty");
    const verdict=counts.missing||counts.review?"review":counts.over?"over":counts.unset?"unset":"passed";
    return {format:"buildslip/1",verdict,counts,rows};
  }
  return Object.freeze({format,metrics,kinds,fromText,limits,exportLimits,observed,assess});
})(typeof module!=="undefined"&&module.exports?require("./input.js"):SlipInput);
if(typeof module!=="undefined"&&module.exports)module.exports=BuildSlip;
