/* BuildSlip · MIT. Parse locally and keep only the measurements used in the review. */
"use strict";
const SlipInput=(()=>{
  const maxBytes=12*1024*1024;
  const maxFiles=7;
  const messages={
    size:["Use up to seven reports, 12 MiB each. A limits file may be up to 64 KiB.","最多七份报告，每份不超过 12 MiB。规则文件上限 64 KiB。"],
    mapSize:["Local line map is too large. Export patch counts instead.","本地逐行明细过大，请改用新增行统计。"],
    patchInput:["Check the unified Git patch, coverage report and path prefix.","请核对 Git 差异、覆盖率报告和路径前缀。"],
    file:["Choose readable local files.","请选择可读的本地文件。"],
    json:["Choose a valid UTF-8 JSON file.","请选择有效的 UTF-8 JSON 文件。"],
    depth:["This JSON exceeds the nesting or field limit.","JSON 超过嵌套或字段数量限制。"],
    repeated:["Repeated JSON keys can change a result. Use an unambiguous export.","JSON 中的重复键可能改变结果，请重新导出。"],
    unknown:["Unsupported report. Use Lighthouse, Istanbul or a supported aggregate export.","未识别的报告。请使用 Lighthouse、Istanbul 或支持的汇总导出。"],
    invalid:["The measurements or totals disagree. Check the original report.","测量值或总数不一致，请核对原报告。"],
    duplicate:["Only one report per tool can represent a run.","一次运行中每个工具只能提供一份报告。"],
    policy:["Use a BuildSlip limits file with supported numeric thresholds.","请选择 BuildSlip 规则文件，使用支持的数值阈值。"],
    separate:["Load trusted limits separately from the reports.","请将可信的规则文件与报告分开载入。"],
    empty:["Choose at least one report or a limits file.","请至少选择一份报告或载入规则。"],
    noLimits:["Set a valid limit for at least one measurement.","请至少设置一项有效阈值。"]
  };
  class SlipError extends Error{
    constructor(code){super(messages[code][0]);this.code=code;}
    local(zh){return messages[this.code][+!!zh];}
  }
  function need(ok,code="invalid"){if(!ok)throw new SlipError(code);}
  const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
  const integer=(v,max=100_000_000)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
  const has=(v,key)=>Object.hasOwn(v,key);
  const integers=(v,keys,max)=>object(v)&&keys.split(" ").every(k=>integer(v[k],max));
  const total=array=>array.reduce((a,b)=>a+b,0);

  // JSON.parse accepts duplicate names. Check each object independently,
  // including escaped spellings, before using the normalized values.
  // Syntax was already validated, so a string followed by a colon is a key.
  function uniqueKeys(text){
    const stack=[];
    let count=0;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==="{"||c==="["){
        need(stack.length<100,"depth");
        stack.push(c==="["?null:new Set());
      }else if(c==="}"||c==="]")stack.pop();
      else if(c==='"'){
        const start=i;
        while(text[++i]!=='"')if(text[i]==="\\")i++;
        const end=i+1;
        while(i+1<text.length&&text.charCodeAt(i+1)<=32)i++;
        if(text[i+1]!==":")continue;
        need(++count<=500_000&&end-start<=65536,"depth");
        const key=JSON.parse(text.slice(start,end)),keys=stack.at(-1);
        need(!keys.has(key),"repeated");
        keys.add(key);
      }
    }
  }
  function parse(bytes,policy=false){
    need(bytes.byteLength<=(policy?65536:maxBytes),"size");
    let text,value;
    try{
      text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
      value=JSON.parse(text);
    }catch{throw new SlipError("json");}
    uniqueKeys(text);
    return value;
  }

  const testStates=["pass","flaky","unexpected","known","skip","unclear","absent"];
  function tests(v){
    const a=v.before,b=v.current,z=v.ambiguous;
    need(integers(v,"retained lost gained matched added removed")&&
      integers(z,"groups before current beforePass currentPass")&&typeof v.projectsChanged==="boolean");
    for(const side of [a,b]){
      need(integers(side,"total pass known skip flaky unexpected unclear projects errors")&&
        side.total<=50000&&side.total===total(testStates.slice(0,-1).map(k=>side[k]))&&
        typeof side.sharded==="boolean"&&typeof side.mismatch==="boolean");
    }
    need(z.beforePass<=Math.min(z.before,a.pass)&&z.currentPass<=Math.min(z.current,b.pass)&&
      2*z.groups<=z.before+z.current&&(!z.groups)===(z.before+z.current===0));
    need(a.total===v.matched+v.removed+z.before&&b.total===v.matched+v.added+z.current&&
      a.pass===v.retained+v.lost+z.beforePass&&b.pass===v.retained+v.gained+z.currentPass);
    const m=v.matrix;
    need(Array.isArray(v.states)&&v.states.length===7&&v.states.every((s,i)=>s===testStates[i])&&
      Array.isArray(m)&&m.length===7&&m.every(row=>Array.isArray(row)&&row.length===7&&row.every(n=>integer(n))));
    const column=i=>total(m.map(row=>row[i]));
    need(!m[6][6]&&m[0][0]===v.retained&&total(m[0])===v.retained+v.lost&&
      column(0)===v.retained+v.gained&&total(m[6])===v.added&&column(6)===v.removed&&
      total(m.map(total))===v.added+v.removed+v.matched);
    for(let i=0;i<6;i++)need(total(m[i])<=a[testStates[i]]&&column(i)<=b[testStates[i]]);
    const uncertain=!!(z.groups||a.sharded||b.sharded||a.errors||b.errors||a.mismatch||b.mismatch||
      a.unclear||b.unclear||!a.pass||!b.total);
    const guard=uncertain?"review":v.lost?"lost":b.unexpected?"unexpected":"kept";
    need(v.guard===guard);
    const reasons=[];
    if(uncertain)reasons.push("testInput");
    if(v.projectsChanged)reasons.push("scope");
    if(b.unexpected)reasons.push("unexpected");
    const facts={retained:v.retained,gained:v.gained,unexpected:b.unexpected};
    if(has(v,"possibleMoves")){
      need(integer(v.possibleMoves,Math.min(v.added,v.removed))&&v.possibleMoves>0);
      facts.possibleMoves=v.possibleMoves;
    }
    if(has(v,"source")||has(v,"files")){
      need(v.source==="junit"&&integers(v.files,"before current",512)&&v.files.before&&v.files.current);
      for(const side of [a,b])
        need(!side.known&&!side.sharded&&side.projects===Number(side.total>0));
      need(v.projectsChanged===(a.projects!==b.projects));
      facts.junitBefore=v.files.before;
      facts.junitCurrent=v.files.current;
    }
    return {kind:"tests",value:v.lost,facts,reasons};
  }
  function timing(v){
    const a=v.baseline,b=v.current,d=v.delta;
    need(v.unit==="ms"&&object(d));
    const fields="requests skipped span peak idle alone overlap errors unknownStatus partial inconsistent measuredWaits soloWait soloOther soloUncertain";
    for(const t of [a,b]){
      need(integers(t,fields,86400000)&&t.requests>=1&&t.requests+t.skipped<=10000&&
        t.span===t.idle+t.alone+t.overlap&&t.alone===t.soloWait+t.soloOther+t.soloUncertain&&
        t.errors+t.unknownStatus<=t.requests&&t.partial<=t.requests&&t.inconsistent<=t.requests&&
        t.peak<=t.requests&&t.measuredWaits<=t.requests);
    }
    for(const key of fields.split(" "))need(d[key]===b[key]-a[key]);
    const reasons=[];
    if([a,b].some(t=>t.partial||t.inconsistent||t.skipped||t.unknownStatus))reasons.push("capture");
    if(d.errors>0)reasons.push("errors");
    return {kind:"timing",value:d.span,facts:{baseline:a.span,current:b.span,idle:d.idle,wait:d.soloWait},reasons};
  }
  function pixels(v){
    need(integers(v,"width height hidden visible changed regions rectangles")&&
      v.width>=1&&v.height>=1&&v.width<=8192&&v.height<=8192&&v.width*v.height<=8388608&&
      v.width*v.height===v.visible+v.hidden&&v.changed<=v.visible&&v.regions<=v.changed&&
      v.rectangles<=128&&v.fraction===(v.visible?v.changed/v.visible:null));
    return {kind:"pixels",value:v.visible?v.changed:null,
      facts:{visible:v.visible,hidden:v.hidden},reasons:v.visible?[]:["covered"]};
  }
  function rows(v){
    need(integers(v,"before after same changed added removed changedCells addedColumns removedColumns unresolvedGroups unresolvedBefore unresolvedAfter")&&
      v.before<=100000&&v.after<=100000&&v.before===v.same+v.changed+v.removed+v.unresolvedBefore&&
      v.after===v.same+v.changed+v.added+v.unresolvedAfter&&v.changedCells>=v.changed&&
      v.changedCells<=v.changed*256&&v.unresolvedGroups<=v.unresolvedBefore+v.unresolvedAfter&&
      (!v.unresolvedGroups)===(v.unresolvedBefore+v.unresolvedAfter===0));
    const reasons=[];
    if(v.unresolvedGroups)reasons.push("rowKeys");
    if(v.addedColumns||v.removedColumns)reasons.push("columns");
    return {kind:"rows",value:v.changed+v.added+v.removed,
      facts:{changed:v.changed,added:v.added,removed:v.removed,cells:v.changedCells},reasons};
  }
  function performance(v){
    const category=v.categories?.performance,score=category?.score;
    need(typeof v.lighthouseVersion==="string"&&v.lighthouseVersion.length>0&&
      (category?.id===undefined||category.id==="performance"));
    if(v.runtimeError||score===null||category===undefined)
      return {kind:"performance",value:null,facts:{},reasons:["noScore"]};
    need(typeof score==="number"&&score>=0&&score<=1);
    // Truncate to a hundredth of a point, avoiding a binary rounding penalty
    // when the reported score is exactly representable at the chosen scale.
    const scaled=Math.round(score*10000);
    const points=(scaled/10000===score?scaled:Math.floor(score*10000))/100;
    return {kind:"performance",value:points,facts:{},reasons:[]};
  }
  function coverage(v){
    const lines=v.total.lines;
    need(integers(lines,"total covered skipped")&&lines.covered<=lines.total&&lines.skipped<=lines.total);
    const value=lines.total?Math.floor(lines.covered*10000/lines.total)/100:null;
    const reasons=[];
    if(!lines.total)reasons.push("noLines");
    if(lines.skipped)reasons.push("skippedLines");
    return {kind:"coverage",value,facts:{covered:lines.covered,total:lines.total},reasons};
  }
  function patch(v){
    const fields="files binary added covered missed excluded unreported unmatched unmatchedFiles";
    need(integers(v,fields,100000)&&Object.keys(v).length===10&&
      v.binary<=10000&&v.files<=10000&&v.files<=v.added&&
      (!!v.files===!!v.added)&&v.unmatchedFiles<=v.files&&v.unmatchedFiles<=v.unmatched&&
      (!!v.unmatchedFiles===!!v.unmatched)&&
      v.added===v.covered+v.missed+v.excluded+v.unreported+v.unmatched);
    const mapped=v.added-v.unmatched,matched=v.files-v.unmatchedFiles;
    need(matched<=mapped&&!!mapped===!!matched);
    const measured=v.covered+v.missed;
    const possible=measured+v.unreported+v.unmatched;
    const pct=(hits,total)=>total?Math.floor(hits*10000/total)/100:null;
    // All unreported lines missed, or all hit. If a line is non-executable,
    // removing it puts the result between these extrema.
    const low=pct(v.covered,possible),high=pct(possible-v.missed,possible);
    const facts={};
    for(const k of fields.split(" "))facts[k]=v[k];
    facts.low=low;facts.high=high;
    const reasons=[];
    if(!measured)reasons.push("noPatch");
    if(v.binary)reasons.push("binaryPatch");
    if(v.unmatchedFiles)reasons.push("fileGap");
    return {kind:"patch",value:pct(v.covered,measured),facts,reasons};
  }
  function project(v){
    need(object(v),"unknown");
    if(has(v,"format")){
      switch(v.format){
        case "suite-delta/1":return tests(v);
        case "har-silhouette-compare/1":return timing(v);
        case "maskpair-counts/1":return pixels(v);
        case "rowtrail-counts/1":return rows(v);
        case "buildslip-patch/1":return patch(v);
        case "buildslip-limits/1":throw new SlipError("separate");
        default:throw new SlipError("unknown");
      }
    }
    const lhr=has(v,"lighthouseVersion"),nyc=object(v.total)&&has(v.total,"lines");
    need(lhr!==nyc,"unknown");
    return lhr?performance(v):coverage(v);
  }
  function group(items){
    need(items.length<=maxFiles,"size");
    const reports={};
    for(const item of items){
      need(!has(reports,item.kind),"duplicate");
      reports[item.kind]=item;
    }
    return reports;
  }
  return Object.freeze({maxBytes,maxFiles,SlipError,object,need,parse,project,group});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=SlipInput;
