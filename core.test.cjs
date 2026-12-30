"use strict";
const test=require("node:test"),a=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const src=require("./src/input.js"),core=require("./src/core.js"),render=require("./src/report.js");
const names=["tests","timing","pixels","rows","lighthouse","coverage"];
const read=n=>src.parse(fs.readFileSync(path.join(__dirname,"examples",n+".json")));
const signal=(n,fn)=>{const item=read(n);if(fn)fn(item);return src.project(item);};
const all=()=>src.group(names.map(n=>signal(n)));
const conf=()=>core.limits(read("limits"));
const invalid=(fn,code="invalid")=>a.throws(fn,e=>e instanceof src.SlipError&&e.code===code);
const checked=(name,fn)=>{
  const s=signal(name,fn);
  return core.assess(src.group([s]),{[s.kind]:core.metrics[s.kind].min?0:core.metrics[s.kind].max});
};

test("six independent sources produce four passes and two failures, with shortfalls",()=>{
  const data=core.assess(all(),conf());
  a.deepEqual(data.counts,{passed:4,over:2,review:0,missing:0,unset:0});
  a.equal(data.verdict,"over");
  a.deepEqual(data.rows.map(v=>v.kind),core.kinds.filter(k=>!["patch","npm","lag","merge","icu","reach","wording"].includes(k)));
  a.deepEqual(data.rows.map(v=>v.value),[4,430,540,7,93,93.33]);
  a.deepEqual(data.rows.map(v=>v.margin),[-4,-180,60,3,3,3.33]);
  a.match(render.make().markdown(data),/2,410 → 2,840 ms/);
  a.match(render.make(true).markdown(data),/可见像素变化/);
  a.match(render.make(true).html(data),/达标 4 · 未达标 2/);
});
test("compact Markdown keeps every check, status, measurement and caveat in two columns",()=>{
  const data=core.assess(all(),conf());
  const states=[data,core.assess({},conf()),core.assess(all(),{})];
  for(const zh of [false,true]){
    const r=render.make(zh);
    const file=path.join(__dirname,"docs",zh?"sample.zh-CN.md":"sample.md");
    a.equal(r.markdown(data),fs.readFileSync(file,"utf8").replaceAll("\r\n","\n"));
    for(const summary of states){
      const body=r.markdown(summary);
      const rows=body.split("\n").filter(row=>row.startsWith("|"));
      a.equal(rows.length,summary.rows.length+2);
      a.equal(rows[0],"| "+r.t("metric")+" | "+[r.t("reading"),r.t("limit"),r.t("margin")].join(" · ")+" |");
      a.equal(rows[1],"| --- | --- |");
      for(const [i,s] of summary.rows.entries()){
        const row=rows[i+2].split("|");
        a.equal(row.length,4);
        a.equal(row[1].trim(),r.metric(s)+"<br>**"+r.t(s.state)+"**");
        a.equal(row[2].trim(),"**"+r.observed(s)+"** · "+r.rule(s)+" · "+r.delta(s)+"<br>"+r.explanation(s));
      }
      a.ok(body.includes(r.t("caveat"))&&body.includes(r.t("calendar")));
    }
  }
});
test("no reports cannot look like a pass even with no configured limits",()=>{
  invalid(()=>core.assess({},{}),"empty");
  const empty=core.assess({},conf());
  a.equal(empty.counts.missing,6);a.equal(empty.verdict,"review");
  const reports=all();
  a.equal(core.assess(reports).verdict,"unset");
  delete reports.tests;
  const data=core.assess(reports,conf());
  a.equal(data.verdict,"review");a.equal(data.counts.over,1);
  a.equal(data.rows[0].state,"missing");a.equal(data.rows[0].value,null);
});
test("draft limits never loosen a saved rule, include observed zero and ignore inconclusive reports",()=>{
  const collection=all();
  const initial={timing:250};
  const proposed=core.observed(collection,initial);
  a.deepEqual(proposed,{tests:4,timing:250,pixels:540,rows:7,performance:93,coverage:93.33});
  a.deepEqual(initial,{timing:250});
  a.deepEqual(core.limits(core.exportLimits(proposed)),proposed);
  const clean=core.observed(collection);
  a.equal(core.assess(collection,clean).verdict,"passed");
  a.ok(core.assess(collection,clean).rows.every(m=>m.margin===0));
  const failed=signal("lighthouse",r=>r.runtimeError={message:"offline"});
  a.deepEqual(core.observed(src.group([failed])),{});
  const zero=signal("lighthouse",r=>r.categories.performance.score=0);
  a.deepEqual(core.observed(src.group([zero])),{performance:0});
  invalid(()=>core.exportLimits({}),"noLimits");
});
test("valid limits have an unambiguous version, fixed names and numeric units",()=>{
  const limits=read("limits");
  a.deepEqual(core.exportLimits(core.limits(limits)),limits);
  for(const v of [{},null,[],{...limits,format:"v2"},{...limits,unexpected:1},{format:core.format},
    {...limits,maxChangedRows:null},{...limits,maxLostTests:0.5},{...limits,maxSpanIncreaseMs:-1},
    {...limits,minLineCoverage:90.235},{...limits,minPerformance:"90"},{...limits,minPerformance:101},
    JSON.parse('{"format":"buildslip-limits/1","__proto__":10}')])invalid(()=>core.limits(v),"policy");
  for(const bad of ["","-1","-0","0.1"," 0","NaN","1e1","0x1","3/2","50001","1,000"])invalid(()=>core.fromText("tests",bad),"policy");
  for(const good of ["100","0","0.29","03.50","93.33"])a.equal(core.fromText("coverage",good),Number(good));
  for(const bad of ["1.","0.011","1,2","1e2","100.01"])invalid(()=>core.fromText("coverage",bad),"policy");
});
test("policy inside an evidence batch, mixed formats, arbitrary JSON and duplicate tools are rejected",()=>{
  invalid(()=>src.project(read("limits")),"separate");
  for(const item of [[],null,{},123,{format:"rowtrail-diff/1"},{format:"maskpair-map/1"},
    {format:"har-silhouette/1"},{...read("lighthouse"),...read("coverage")}])
    invalid(()=>src.project(item),"unknown");
  invalid(()=>src.group([signal("rows"),signal("rows")]),"duplicate");
  invalid(()=>src.group(Array(src.maxFiles+1).fill(signal("rows"))),"size");
});
test("BOM, UTF-8, repeated and escaped names, nested arrays and size checks",()=>{
  const parse=s=>src.parse(Buffer.from(s));
  a.deepEqual(parse('\ufeff{"x":[{"x":{"q":"a\\\"b"}},{"x":" } ] [ "}]}'),{x:[{x:{q:'a"b'}},{x:" } ] [ "}]});
  for(const raw of ['{"x":0,"x":2}','{"x":0,"\\u0078":1}', '[{"z":{"a":1,"a":2}}]','{"__proto__":0,"__proto__":1}'])
    invalid(()=>parse(raw),"repeated");
  invalid(()=>parse("[".repeat(101)+"]".repeat(101)),"depth");
  invalid(()=>parse('{"'+ "x".repeat(65600)+'":5}'),"depth");
  invalid(()=>parse('{"x":'),"json");
  invalid(()=>src.parse(Buffer.of(0xff,0x00)),"json");
  invalid(()=>src.parse({byteLength:src.maxBytes+1}),"size");
  invalid(()=>src.parse({byteLength:65537},true),"size");
});
test("SuiteDelta totals, matrix, status and pass equations must agree",()=>{
  for(const mutate of [
    v=>v.guard="kept",v=>v.lost--,v=>v.before.pass++,v=>v.current.total++,
    v=>v.ambiguous.beforePass++,v=>v.matrix[0][0]++,v=>v.matrix[6][6]=1,
    v=>v.matrix[0][1]=-1,v=>v.matrix.pop(),v=>v.states.reverse(),
    v=>v.matrix[3][3]="1",v=>v.projectsChanged="no",v=>v.current.sharded=true
  ])invalid(()=>signal("tests",mutate));
  const testReview=checked("tests",v=>{v.guard="review";v.current.mismatch=true;});
  a.equal(testReview.verdict,"review");
  const scope=checked("tests",v=>v.projectsChanged=true);
  a.deepEqual(scope.rows[0].reasons,["scope"]);
});
test("HAR span uses only elapsed time. Missing timing data and additional errors remain visible",()=>{
  invalid(()=>signal("timing",v=>v.current.span++));
  invalid(()=>signal("timing",v=>v.delta.span--));
  invalid(()=>signal("timing",v=>v.baseline.soloOther--));
  const incomplete=checked("timing",v=>{v.current.skipped++;v.delta.skipped++;});
  a.deepEqual(incomplete.rows[0].reasons,["capture"]);
  const added=checked("timing",v=>{v.current.errors++;v.delta.errors++;});
  a.equal(added.verdict,"review");a.deepEqual(added.rows[0].reasons,["errors"]);
  const faster=signal("timing",v=>{
    [v.baseline,v.current]=[v.current,v.baseline];
    for(const k of Object.keys(v.delta))v.delta[k]=-v.delta[k];
  });
  a.equal(faster.value,-430);
  const group=src.group([faster]);
  a.equal(core.observed(group).timing,0);
  a.equal(core.assess(group,{timing:0}).rows[0].margin,430);
});
test("visible pixels, masks, denominator and counts are validated",()=>{
  for(const change of [v=>v.width++,v=>v.visible--,v=>v.changed=v.visible+1,
    v=>v.fraction=null,v=>v.changed=9.3,v=>v.regions=900000,v=>v.hidden=-2])
    invalid(()=>signal("pixels",change));
  const data=checked("pixels",v=>Object.assign(v,{hidden:v.width*v.height,visible:0,changed:0,fraction:null,regions:0}));
  a.equal(data.verdict,"review");a.equal(data.rows[0].value,null);
});
test("row changes include additions and removals. Unresolved groups and schema changes require review",()=>{
  invalid(()=>signal("rows",v=>v.after--));
  invalid(()=>signal("rows",v=>v.changedCells=0));
  invalid(()=>signal("rows",v=>v.unresolvedGroups=1));
  const pending=checked("rows",v=>Object.assign(v,{before:v.before+2,unresolvedGroups:1,unresolvedBefore:2}));
  a.deepEqual(pending.rows[0].reasons,["rowKeys"]);
  a.equal(checked("rows",v=>v.removedColumns++).verdict,"review");
  a.equal(signal("rows").value,7);
});
test("coverage is recomputed using the integer line counts. Empty or skipped input needs review",()=>{
  const value=signal("coverage",v=>Object.assign(v.total.lines,{covered:2,total:3,pct:100})).value;
  a.equal(value,66.66);
  a.equal(checked("coverage",v=>Object.assign(v.total.lines,{covered:0,total:0})).verdict,"review");
  a.equal(checked("coverage",v=>v.total.lines.skipped++).verdict,"review");
  invalid(()=>signal("coverage",v=>v.total.lines.covered=301));
  invalid(()=>signal("coverage",v=>v.total.lines.total=3.1));
});
test("Lighthouse missing categories, null score and runtime errors never count as 0 or 100",()=>{
  for(const mutate of [r=>delete r.categories.performance,r=>r.categories.performance.score=null,
    r=>r.runtimeError={message:"bad"}]){
    const v=checked("lighthouse",mutate);
    a.equal(v.verdict,"review");a.equal(v.rows[0].value,null);
  }
  for(const v of [1.1,-1,false,"0.3",Infinity])invalid(()=>signal("lighthouse",r=>r.categories.performance.score=v));
  for(const n of [0,1,29,58,76,2342,8211,9999,10000])
    a.equal(signal("lighthouse",r=>r.categories.performance.score=n/10000).value,n/100);
});
test("only aggregate values survive source projection in both languages",()=>{
  const secret="PRIVATE_REPORT_\n::warning::echo\n<img src=x> [tag](https://example.invalid)";
  const projected=names.map(n=>{
    const data=read(n);
    data[secret]=secret;data.path=secret;data.audits={hidden:secret};
    if(n==="lighthouse")data.requestedUrl=secret;
    if(n==="tests")data.cautions=[secret];
    if(n==="timing")data.resources=[{kind:secret}];
    return src.project(data);
  });
  const group=src.group(projected);
  a.deepEqual(group,all());
  const data=core.assess(group,conf());
  for(const r of [render.make(),render.make(true)]){
    for(const text of [JSON.stringify(data),r.markdown(data),r.html(data),JSON.stringify(core.exportLimits(core.observed(group)))])
      a.doesNotMatch(text,/PRIVATE_REPORT_|::warning::|<img|<script|https?:\/\//);
  }
});
test("1,200 deterministic subsets verify direction, precedence, exact counts and missing/unrated outcomes",()=>{
  let seed=97113;
  const rng=max=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%max;
  const examples=all();
  for(let i=0;i<1200;i++){
    const group={},limits={};
    const outcomes=[];
    for(const [kind,s] of Object.entries(examples)){
      const use=rng(4)>0;
      const set=rng(4)>0;
      if(!use&&!set)continue;
      if(use)group[kind]=s;
      const higher=["coverage","performance"].includes(kind);
      const value=higher?rng(10001)/100:rng(s.value*2+1);
      if(set)limits[kind]=value;
      outcomes.push(!use?"missing":!set?"unset":(higher?s.value>=value:s.value<=value)?"passed":"over");
    }
    if(!outcomes.length)continue;
    const data=core.assess(group,limits);
    a.deepEqual(data.rows.map(r=>r.state),outcomes);
    a.equal(data.verdict,outcomes.includes("missing")?"review":outcomes.includes("over")?"over":outcomes.includes("unset")?"unset":"passed");
    for(const key of render.statuses)a.equal(data.counts[key],outcomes.filter(v=>v===key).length);
    a.deepEqual(core.assess(Object.fromEntries(Object.entries(group).reverse()),limits),data);
  }
});

test("JUnit uses reported passes, preserves possible move counts and never overrides an input warning",()=>{
  const s=signal("tests-junit",v=>{v.private="PRIVATE_CASE";v.files.filename="PRIVATE_XML";});
  const data=core.assess(src.group([s]),{tests:2});
  a.equal(data.verdict,"over");
  a.equal(s.value,3);
  a.deepEqual(s.facts,{retained:3,gained:4,unexpected:0,possibleMoves:1,junitBefore:1,junitCurrent:1});
  a.equal(core.assess(src.group([s]),{tests:3}).verdict,"passed");
  const md=render.make().markdown(data),zh=render.make(true).html(data);
  a.match(md,/Lost JUnit passes/);a.match(md,/Retries may be omitted/);
  a.match(zh,/同名移动候选 1 对/);
  a.doesNotMatch(md+zh+JSON.stringify(data),/PRIVATE_|clean tests|稳定测试/);
  const uncertain=checked("tests-junit",v=>{v.current.mismatch=true;v.guard="review";});
  a.equal(uncertain.verdict,"review");
  a.deepEqual(uncertain.rows[0].reasons,["testInput"]);
});
test("reject invalid XML provenance, impossible overlaps and invalid file counts",()=>{
  for(const fn of [v=>v.source="PRIVATE_XML",v=>delete v.files,v=>delete v.source,
    v=>v.files.before=0,v=>v.files.current=513,v=>v.files.before="1",v=>v.possibleMoves=-1,
    v=>v.possibleMoves=2,v=>v.current.projects=3,v=>v.projectsChanged=true])
    invalid(()=>signal("tests-junit",fn));
  const moved=signal("tests",v=>v.possibleMoves=1);
  a.equal(moved.facts.possibleMoves,1);
  a.ok(!Object.hasOwn(moved.facts,"junitBefore"));
});
