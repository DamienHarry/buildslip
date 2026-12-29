"use strict";
const PatchCover=((diff,reports)=>{
  // Only lines with an actual non-empty label participate. Blank contexts
  // often represent import-time or un-attributed execution.
  function select(rows){
    const labeled=rows.filter(r=>r.state==="covered"&&r.labels.length);
    const names=[...new Set(labeled.flatMap(r=>r.labels))];
    const n=names.length, result={labeled:labeled.length,labels:n,mode:"none",chosen:[]};
    if(!n)return result;
    if(n>4096)return {...result,mode:"many"};
    names.sort();
    const index=new Map(names.map((s,i)=>[s,i]));
    const lines=Array.from({length:n},()=>[]);
    const byLine=labeled.map((r,j)=>r.labels.map(s=>{
      const k=index.get(s);
      lines[k].push(j);return k;
    }));
    if(n<=16){
      // For each line, its mask is the set of labels that reached it.
      // A proposed selection fails iff its complement contains a whole
      // line mask. Propagate these failures once over the subset lattice.
      const limit=1<<n,contains=new Uint8Array(limit);
      for(const group of byLine){
        let mask=0;
        for(const k of group)mask|=1<<k;
        contains[mask]=1;
      }
      for(let bit=1;bit<limit;bit<<=1)
        for(let m=0;m<limit;m++)if(m&bit)contains[m]|=contains[m^bit];
      let best=limit-1,size=n;
      for(let m=1;m<limit;m++){
        if(contains[(limit-1)^m])continue;
        let v=m,num=0;
        while(v){v&=v-1;num++;}
        if(num<size){best=m;size=num;}
      }
      result.mode="exact";
      result.chosen=names.filter((_,k)=>best&(1<<k));
    }else{
      // For large inputs use a deterministic greedy cover with lexical ties.
      // Each label-line relation is decremented at most once.
      result.mode="greedy";
      const seen=new Uint8Array(labeled.length);
      const gain=lines.map(ids=>ids.length);
      for(;;){
        let winner=-1,score=0;
        for(let i=0;i<n;i++)if(gain[i]>score){winner=i;score=gain[i];}
        if(!score)break;
        result.chosen.push(names[winner]);
        for(const j of lines[winner])if(!seen[j]){
          seen[j]=1;
          for(const k of byLine[j])gain[k]--;
        }
      }
    }
    return result;
  }

  function compare(patch,coverage){
    const counts={format:"buildslip-patch/1",files:patch.files.size,binary:patch.binaryFiles,
      added:patch.added,covered:0,missed:0,excluded:0,unreported:0,unmatched:0,unmatchedFiles:0};
    const rows=[];
    for(const [name,changes] of patch.files){
      const source=coverage.files.get(name);
      if(!source)counts.unmatchedFiles++;
      for(const {line,text} of changes){
        const item=source?.get(line);
        const state=item?.state||(source?"unreported":"unmatched");
        counts[state]++;
        rows.push({name,line,text,state,labels:item?.labels?[...item.labels].sort():[]});
      }
    }
    return {counts,rows,context:select(rows),kind:coverage.kind};
  }
  // A hint is never a match. Offer a prefix locally only if every changed
  // path exists beneath a single common root. Applying it re-runs validation.
  function hint(names,entries){
    const first=names[0];
    if(!first)return null;
    let chosen=null,candidates=0;
    for(const key of entries.keys()){
      if(!key.endsWith("/"+first))continue;
      if(++candidates>32)return null;
      const prefix=key.slice(0,-first.length);
      if(!names.every(p=>entries.has(prefix+p)))continue;
      if(chosen!==null)return null;
      chosen=prefix;
    }
    return chosen;
  }
  function inspect(patchBytes,reportBytes,root=""){
    const patch=diff.parse(patchBytes),source=reports.parse(reportBytes,root);
    const result=compare(patch,source);
    result.prefix=!root&&result.counts.files===result.counts.unmatchedFiles?
      hint([...patch.files.keys()],source.files):null;
    return result;
  }
  return Object.freeze({select,compare,inspect});
})(typeof module!=="undefined"&&module.exports?require("./diff.js"):PatchDiff,
   typeof module!=="undefined"&&module.exports?require("./reports.js"):PatchReports);
if(typeof module!=="undefined"&&module.exports)module.exports=PatchCover;
