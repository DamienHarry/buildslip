/* BuildSlip · MIT. Parse locally and keep only the measurements used in the review. */
"use strict";
const SlipInput=(()=>{
  const maxBytes=12*1024*1024;
  const maxFiles=12;
  const messages={
    size:["Use up to twelve reports, 12 MiB each. A limits file may be up to 64 KiB.","最多十二份报告，每份不超过 12 MiB。规则文件上限 64 KiB。"],
    mapSize:["Local line map is too large. Export patch counts instead.","本地逐行明细过大，请改用新增行统计。"],
    patchInput:["Check the unified Git patch, coverage report and path prefix.","请核对 Git 差异、覆盖率报告和路径前缀。"],
    file:["Choose readable local files.","请选择可读的本地文件。"],
    json:["Choose a valid UTF-8 JSON file.","请选择有效的 UTF-8 JSON 文件。"],
    depth:["This JSON exceeds the nesting or field limit.","JSON 超过嵌套或字段数量限制。"],
    repeated:["Repeated JSON keys can change a result. Use an unambiguous export.","JSON 中的重复键可能改变结果，请重新导出。"],
    unknown:["Unsupported report. Use Lighthouse, Istanbul or a supported aggregate export.","未识别的报告。请使用 Lighthouse、Istanbul 或支持的汇总导出。"],
    proof:["The assignment or its numerical proof does not verify. Export it again from RowTrail.",
      "分配或数值证明无法通过验证，请从 RowTrail 重新导出。"],
    needProof:["Choose Numerical proof in RowTrail’s 3-way merge. Leave review, decisions and source data local.",
      "请在 RowTrail 三方合并中导出数值证明，明细、决定文件及原表留在本机。"],
    icuDetails:["Use PluralDeck Counts only. Keep translations, fixtures and detailed reports local.",
      "请只使用 PluralDeck 统计。文案、回放用例和明细报告请留在本机。"],
    lagDetails:["Use the LagProof counts export. Leave the detailed report and source tables local.",
      "请使用 LagProof 的统计 JSON。将逐行报告和原始表格留在本机。"],
    npmDetails:["Export counts from OmitMap without --details. Keep private package paths local.",
      "请使用 OmitMap 的统计 JSON，命令行导出时去掉 --details，保留私有路径在本机。"],
    invalid:["The measurements or totals disagree. Check the original report.","测量值或总数不一致，请核对原报告。"],
    duplicate:["Use one report per check.","同一检查项只能提供一份报告。"],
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
  function uniqueKeys(text,integerProof,counts,limits){
    const stack=[];
    let count=0;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      // A decimal very close to an integer can round to it in JSON.parse.
      // Match the independent Python verifier's integer tokens. Strings
      // (including escapes in the format name) are skipped below.
      if(integerProof&&(c==="."||c==="e"||c==="E"))throw new SlipError("proof");
      if(counts&&(c==="-"||c==="."||(c==="e"||c==="E")&&/[0-9]/.test(text[i-1])))throw new SlipError("invalid");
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
        if(limits&&stack.length===1&&["maxMissedBranches","minReachableBranches","maxUnseenMessages"].includes(key)){
          // Preserve the integer token even when JSON.parse rounds a decimal.
          const token=/:\s*[0-9]+\s*[,}]/y;
          token.lastIndex=i+1;need(token.test(text),"policy");
        }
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
    uniqueKeys(text,value?.format==="rowtrail-assignment/1",["pluraldeck-counts/1","pluraldeck-delta/1"].includes(value?.format),policy);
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
  function exact(obj,names){
    const keys=names.split(" ");
    need(object(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>has(obj,k)));
  }

  // At most one common delay is allowed. A missing log is not evidence that
  // no rows were missed. Drop actual delays, timestamps, IDs and amounts.
  function lag(v){
    exact(v,"schema mode decimal gridMs delayMs events revisions saved hindsight");
    const {events:n,revisions,mode,gridMs,delayMs,saved:s,hindsight:h}=v;
    need(["none","value","revision"].includes(mode)&&typeof v.decimal==="boolean"&&
      integer(n,100000)&&n>0&&integer(revisions,100000)&&[1,1000,60000,3600000].includes(gridMs)&&
      integer(delayMs,316000000000000)&&delayMs%gridMs===0);
    const fields="missingAtReplay missingAtBoth lateFirstMatch valueChanged revisionOnly";
    exact(h,fields+" stable");
    need(integers(h,fields,n));
    const changed=h.valueChanged+h.revisionOnly;
    need(h.missingAtReplay===h.missingAtBoth+h.lateFirstMatch&&
      h.missingAtReplay+changed<=n&&h.stable===(changed+h.lateFirstMatch===0)&&
      (revisions||h.missingAtBoth===n)&&(revisions>1||!changed));
    if(mode==="none"){
      need(s===null);
      return {kind:"lag",value:null,facts:{events:n},reasons:["lagLog"]};
    }
    exact(s,"matched individuallyPossible maximumMatched bestWindows common conflictRows");
    const {matched,individuallyPossible:possible,maximumMatched:best,bestWindows,conflictRows}=s;
    need(integers(s,"matched individuallyPossible maximumMatched conflictRows",n)&&
      matched<=best&&best<=possible&&!!best===!!possible&&s.common===(best===n)&&
      integer(bestWindows,350000)&&bestWindows>=1&&(best||bestWindows===1));
    // An impossible row proves the contradiction alone. Otherwise each
    // member of a minimal conflict has a witness matching all its peers.
    need(s.common?conflictRows===0:possible<n?conflictRows===1:
      conflictRows>=2&&conflictRows<=best+1);
    if(mode==="revision"){
      // Revision IDs give single intervals. A contradiction needs at most
      // two, and the intersection of a compatible set has only one piece.
      need(conflictRows<=2&&bestWindows<=Math.max(1,possible-best+1));
    }
    need(possible-matched<=n-h.missingAtBoth);
    if(h.missingAtBoth===n)need(bestWindows===1);
    const facts={events:n,matched,best,possible,gridMs,byValue:mode==="value",decimal:v.decimal};
    return {kind:"lag",value:n-best,facts,reasons:[]};
  }

  // OmitMap reports contain a real comparison and a hypothetical cut.
  // Keep the two ledgers separate. Only newly reachable locations in
  // the real comparison can satisfy maxNpmArrivals.
  function npm(v){
    exact(v,"schema lockfileVersion target scope includeDev omitOptional ignorePeers locked direct reachable notes comparison gate removal best");
    const targets=["all","linux-x64-glibc","linux-x64-musl","linux-arm64-glibc","linux-arm64-musl",
      "darwin-arm64","darwin-x64","win32-x64","win32-arm64","win32-ia32","freebsd-x64"];
    need([2,3].includes(v.lockfileVersion)&&["root","local"].includes(v.scope)&&targets.includes(v.target)&&
      [v.includeDev,v.omitOptional,v.ignorePeers].every(x=>typeof x==="boolean")&&
      integer(v.locked,25000)&&integer(v.direct,800)&&object(v.reachable));
    const noteKeys="platformSkipped absentOptional optionalPeers omittedOptional ignoredPeers conditional bundled linked overlapping";
    exact(v.notes,noteKeys);
    need(integers(v.notes,noteKeys,160000));
    const measured=has(v.reachable,"measured");
    function weight(item){
      exact(item,measured?"count measured fileBytes":"count");
      need(integer(item.count,v.locked));
      if(measured)need(integer(item.measured,item.count)&&integer(item.fileBytes,Number.MAX_SAFE_INTEGER)&&
        (item.measured||!item.fileBytes));
    }
    weight(v.reachable);
    const current=v.reachable.count;
    need((v.direct||!current)&&v.notes.conditional<=current&&v.notes.bundled<=current);
    const delta=v.comparison;
    if(delta!==null){
      const fields="before after lockedBefore lockedAfter entered promoted left retained changed redirected";
      exact(delta,fields);
      need(integers(delta,fields,25000)&&delta.lockedAfter===v.locked&&delta.after===current&&
        delta.before===delta.left+delta.retained&&delta.after===delta.entered+delta.retained&&
        delta.promoted<=delta.entered&&delta.before+delta.promoted<=delta.lockedBefore&&
        delta.changed+delta.redirected<=delta.retained&&(!v.includeDev||!delta.promoted));
    }
    const rem=v.removal;
    exact(rem,"kept selected gone solo joint held other remaining");
    need(integers(rem,"kept selected",v.direct)&&rem.kept+rem.selected<=v.direct);
    for(const key of ["gone","solo","joint","held","other","remaining"])weight(rem[key]);
    for(const key of Object.keys(v.reachable)){
      need(rem.gone[key]===rem.solo[key]+rem.joint[key]&&
        rem.remaining[key]===rem.held[key]+rem.other[key]&&
        v.reachable[key]===rem.gone[key]+rem.remaining[key]);
    }
    need((rem.selected||!rem.gone.count&&!rem.held.count)&&(rem.selected>=2||!rem.joint.count)&&
      (rem.selected!==v.direct||!rem.remaining.count));
    const plan=v.best;
    exact(plan,"metric capped rows");
    const bytes=plan.metric==="bytes",free=v.direct-rem.kept;
    need((plan.metric==="count"||bytes&&v.reachable.measured===current)&&typeof plan.capped==="boolean"&&
      Array.isArray(plan.rows)&&plan.rows.length<=Math.min(free,6)&&!!plan.rows.length===!!free&&
      (!plan.capped||plan.rows.length<Math.min(free,6)));
    let last=0;
    plan.rows.forEach((row,index)=>{
      exact(row,bytes?"removals count joint fileBytes":"removals count joint");
      const score=bytes?row.fileBytes:row.count;
      need(row.removals===index+1&&integer(row.count,current)&&integer(row.joint,row.count)&&
        (index||row.joint===0)&&(!bytes||integer(row.fileBytes,v.reachable.fileBytes))&&score>=last);
      last=score;
    });
    // OmitMap's local limits never replace the separate BuildSlip policy.
    if(v.gate!==null){
      exact(v.gate,"pass tests");
      const gate=v.gate,ids=new Set();
      need(Array.isArray(gate.tests)&&gate.tests.length>0&&gate.tests.length<=3);
      for(const test of gate.tests){
        exact(test,"id value cap pass");
        need(!ids.has(test.id)&&integer(test.cap,999999999));
        ids.add(test.id);
        const actual=test.id==="records"?current:delta&&test.id==="growth"?current-delta.before:
          delta&&!v.includeDev&&test.id==="promoted"?delta.promoted:undefined;
        need(actual!==undefined&&test.value===actual&&test.pass===(actual<=test.cap));
      }
      need(gate.pass===gate.tests.every(x=>x.pass));
    }
    const facts={current,locked:v.locked};
    const reasons=[];
    if(!delta)reasons.push("npmBaseline");
    else Object.assign(facts,{baseline:delta.before,entered:delta.entered,left:delta.left,
      ...(!v.includeDev?{promoted:delta.promoted}:{}),changed:delta.changed});
    if(v.includeDev||v.omitOptional||v.ignorePeers||v.scope!=="root"||v.target!=="all")
      reasons.push("npmScope");
    return {kind:"npm",value:delta?.entered??null,facts,reasons};
  }
  // Recheck the numerical assignment without importing the spreadsheet
  // solver. Discard the graph and every edit/target index after verification.
  function assignment(v){
    const proof=(ok)=>need(ok,"proof");
    const exact=(value,keys)=>object(value)&&Object.keys(value).length===keys.length&&keys.every(k=>has(value,k));
    const vector=(value,n,upper)=>Array.isArray(value)&&value.length===n&&value.every(i=>integer(i,upper));
    const unique=(a,upper)=>Array.isArray(a)&&a.length<=upper&&vector(a,a.length,upper-1)&&new Set(a).size===a.length;
    const {units,width}=v;
    proof(Array.isArray(units)&&units.length<=120000&&integer(width,360000));
    for(const options of units){
      proof(Array.isArray(options)&&options.length<=3);
      for(const pair of options)
        proof(Array.isArray(pair)&&pair.length===2&&integer(pair[0],width-1)&&integer(pair[1],2));
    }
    const keys=["format","status","units","width"];
    if(v.status==="blocked"){
      proof(exact(v,keys.concat("shortage"))&&exact(v.shortage,["units","slots"]));
      const ids=v.shortage.units,targets=v.shortage.slots;
      proof(unique(ids,units.length)&&unique(targets,width)&&targets.length<ids.length);
      const union=new Set();
      for(const id of ids)for(const [j] of units[id])union.add(j);
      proof(union.size===targets.length&&targets.every(j=>union.has(j)));
      // Hall shortage. Raising the threshold cannot create a feasible result.
      return {kind:"merge",value:null,reasons:["incompatible"],
        facts:{decisions:units.length,required:ids.length,available:targets.length}};
    }
    proof(v.status==="optimal"&&exact(v,keys.concat("choice","loss","prices")));
    const {choice,loss,prices}=v;
    proof(vector(choice,units.length,2)&&integer(loss,100000)&&vector(prices,width,1000000));
    const occupied=new Uint8Array(width);
    let cost=0,base=0,bound=-total(prices);
    for(let i=0;i<units.length;i++){
      const options=units[i];
      proof(choice[i]<options.length);
      const [slot,penalty]=options[choice[i]];
      proof(!occupied[slot]);occupied[slot]=1;
      cost+=penalty;
      // Without capacity constraints each decision can take its cheapest
      // option. With nonnegative target prices, the sum of the cheapest
      // adjusted costs less all prices is a lower bound on any assignment.
      base+=Math.min(...options.map(o=>o[1]));
      bound+=Math.min(...options.map(([j,c])=>prices[j]+c));
    }
    proof(cost===loss&&bound===cost&&cost>=base);
    return {kind:"merge",value:cost,reasons:[],
      facts:{decisions:units.length,independent:base,competition:cost-base,lowerBound:bound}};
  }
  // One PluralDeck counts export drives two independent checks. A test
  // suite can lose reachability while still displaying 100% coverage.
  function localization(v){
    exact(v,"format languages messages variables combinations permitted groups patterns branches reachable outside saved pinned covered missed plans");
    const positive=(x,max)=>integer(x,max)&&x>0;
    const units=x=>{
      need(typeof x==="string"&&/^[1-9][0-9]{0,44}$/.test(x));
      return BigInt(x);
    };
    const {languages,messages,variables,patterns,groups,branches,reachable,covered,missed,outside,saved,pinned,plans}=v;
    need(positive(languages,12)&&positive(messages,32)&&positive(variables,12)&&
      positive(groups,50000)&&positive(patterns,4096)&&patterns<=groups&&
      positive(branches,384)&&positive(reachable,branches)&&integer(covered,reachable)&&
      integer(missed,reachable)&&covered+missed===reachable&&integer(saved,512)&&integer(pinned,saved)&&
      (saved===0)===(covered===0));
    const permitted=units(v.permitted),combinations=units(v.combinations);
    need(combinations<=5001n**BigInt(variables)&&permitted<=combinations&&
      BigInt(groups)<=combinations&&BigInt(Math.max(patterns,saved))<=permitted);
    exact(outside,"domain parent excluded");
    const {domain,parent,excluded}=outside;
    need(integers(outside,"domain parent excluded",branches)&&
      reachable+domain+parent+excluded===branches&&(!excluded||permitted<combinations));
    exact(plans,"compact append");
    for(const type of ["compact","append"]){
      const p=plans[type],fixed=type==="compact"?pinned:saved;
      exact(p,"cases kept added lower minimal reuseProven");
      need(integers(p,"cases kept added lower",896)&&p.cases>0&&p.lower>0&&
        p.lower>=fixed&&p.lower<=p.cases&&BigInt(p.cases)<=permitted&&p.added<=reachable&&
        p.kept>=fixed&&p.kept<=saved&&p.kept+p.added===p.cases&&
        (!missed||p.added>0)&&p.minimal===(p.lower===p.cases)&&
        typeof p.reuseProven==="boolean"&&(!p.reuseProven||p.minimal));
    }
    const {compact,append}=plans;
    need(append.added<=missed&&(!missed||append.lower>saved)&&
      compact.cases<=append.cases&&compact.added>=append.lower-saved&&
      append.added<=patterns&&compact.added<=patterns&&compact.lower<=pinned+patterns);
    // Keep neither original argument names nor exact domain volumes.
    return {kind:"icu",value:missed,reasons:[],
      facts:{languages,messages,saved,covered,reachable,branches,domain,parent,excluded,
        keep:append.added,keepMin:append.lower-saved,compact:compact.cases,compactMin:compact.lower}};
  }
  // Check aggregate identities only. Verifying the rendered text itself
  // requires both original catalogs. Do not retain exact input volumes.
  function wording(v){
    exact(v,"format different scopeChanged before after states messages tests plan");
    const {before,after,states:s,messages:m,tests:t,plan:p}=v;
    const cap=5001n**12n;
    function volume(value,max=cap){
      need(typeof value==="string"&&/^(?:0|[1-9][0-9]{0,47})$/.test(value));
      const n=BigInt(value);
      need(n<=max);return n;
    }
    for(const side of [before,after]){
      exact(side,"states covered reachable saved");
      const n=volume(side.states);
      need(n>0n&&integer(side.saved,512)&&BigInt(side.saved)<=n&&
        integer(side.reachable,384)&&integer(side.covered,side.reachable)&&
        (side.covered>0)===(side.saved>0&&side.reachable>0));
      if(BigInt(side.saved)===n)need(side.covered===side.reachable);
    }
    exact(s,"shared onlyBefore onlyAfter affected groups");
    const both=volume(s.shared),old=volume(s.onlyBefore),now=volume(s.onlyAfter),diff=volume(s.affected);
    need(both+old===volume(before.states)&&both+now===volume(after.states)&&diff<=both&&
      integer(s.groups,50000)&&s.groups>0&&BigInt(s.groups)<=both+old+now&&
      s.groups>=[old,now,diff,both-diff].filter(Boolean).length);
    exact(m,"shared removed added changed unseen occurrences");
    const {shared,removed,added,changed,unseen}=m;
    need(integers(m,"shared removed added changed unseen",384)&&unseen<=changed&&changed<=shared&&
      shared+removed>0&&shared+added>0&&shared+removed<=384&&shared+added<=384);
    const scoped=!!(old||now||removed||added);
    need(v.scopeChanged===scoped&&v.different===(scoped||changed>0)&&(changed>0)===(diff>0n));
    const occurrences=volume(m.occurrences,cap*384n);
    need(occurrences>=diff&&occurrences>=BigInt(changed)&&occurrences<=diff*BigInt(changed));
    exact(t,"shared showing");
    const seen=changed-unseen;
    need(integer(t.shared,after.saved)&&integer(t.showing,t.shared)&&
      BigInt(t.shared)<=both&&BigInt(after.saved-t.shared)<=now&&
      BigInt(t.showing)<=diff&&BigInt(t.shared-t.showing)<=both-diff&&
      (t.showing>0)===(seen>0));
    exact(p,"add lower minimal widest");
    const {add,lower,minimal,widest}=p;
    const untested=diff-BigInt(t.showing);
    need(integers(p,"add lower widest",unseen)&&lower<=add&&minimal===(lower===add)&&
      BigInt(add)<=untested&&add<=s.groups&&
      (unseen===0||widest>0&&lower>=Math.ceil(unseen/widest)&&lower<=1+unseen-widest));
    // An input in the saved suite can show only already-seen changes.
    // Other inputs expose at most 'widest' of the hidden messages.
    need(occurrences<=diff*BigInt(seen)+untested*BigInt(widest)&&
      occurrences>=BigInt(Math.max(seen,t.showing)+unseen)&&
      BigInt(s.groups)>=BigInt(lower)+BigInt([old,now,both-diff,t.showing].filter(Boolean).length));
    return {kind:"wording",value:unseen,reasons:scoped?["wordingScope"]:[],
      facts:{messages:shared,changed,seen,tests:t.shared,showing:t.showing,add,lower,
        beforeCovered:before.covered,beforeReachable:before.reachable,afterCovered:after.covered,
        afterReachable:after.reachable,inputsAdded:!!now,inputsRemoved:!!old,added,removed}};
  }
  function project(v){
    need(object(v),"unknown");
    if(typeof v.schema==="string"&&v.schema.startsWith("lagproof.")){
      need(v.schema==="lagproof.counts.v1","lagDetails");
      return lag(v);
    }
    if(typeof v.schema==="string"&&v.schema.startsWith("omitmap.")){
      need(v.schema==="omitmap.counts.v1","npmDetails");
      return npm(v);
    }
    if(has(v,"format")){
      if(typeof v.format==="string"&&v.format.startsWith("pluraldeck")){
        if(v.format==="pluraldeck-delta/1")return wording(v);
        need(v.format==="pluraldeck-counts/1","icuDetails");
        return localization(v);
      }
      switch(v.format){
        case "suite-delta/1":return tests(v);
        case "har-silhouette-compare/1":return timing(v);
        case "maskpair-counts/1":return pixels(v);
        case "rowtrail-counts/1":return rows(v);
        case "rowtrail-assignment/1":return assignment(v);
        case "rowtrail-merge-counts/1":
        case "rowtrail-merge/1":
        case "rowtrail-decisions/1":
        case "rowtrail-probe/1":throw new SlipError("needProof");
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
      if(item.kind==="icu"){
        const {branches,reachable,domain,parent,excluded}=item.facts;
        reports.reach={kind:"reach",value:reachable,reasons:[],facts:{branches,domain,parent,excluded}};
      }
    }
    return reports;
  }
  return Object.freeze({maxBytes,maxFiles,SlipError,object,need,parse,project,group});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=SlipInput;
