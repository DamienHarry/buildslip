"use strict";
const test=require("node:test"),a=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {spawnSync}=require("node:child_process");
const src=require("./src/input.js"),core=require("./src/core.js"),render=require("./src/report.js");
const read=name=>src.parse(fs.readFileSync(path.join(__dirname,"examples",name+".json")));
const example=()=>read("lag");
const group=v=>src.group([src.project(v)]);
const policy=core.limits(read("lag-limits"));
const review=(v,limits=policy)=>core.assess(group(v),limits);
function invalid(update,code="invalid"){
  const v=example();update(v);
  a.throws(()=>src.project(v),e=>e instanceof src.SlipError&&e.code===code);
}

test("one shared-delay miss is distinct from the two misses now and the two-row proof",()=>{
  const v=example(),data=review(v),r=data.rows[0];
  a.equal(data.verdict,"over");
  a.deepEqual([r.kind,r.value,r.limit,r.margin],["lag",1,0,-1]);
  a.deepEqual(r.facts,{events:6,matched:4,best:5,possible:6,gridMs:60000,byValue:false,decimal:true});
  a.equal(review(v,{lag:1}).verdict,"passed");
  a.equal(review(v,{}).verdict,"unset");
  a.equal(core.assess({},policy).rows[0].state,"missing");
  a.deepEqual(core.exportLimits(core.observed(group(v))),{format:core.format,maxUnreproducibleRows:1});
  a.deepEqual(core.observed(group(v),policy),policy);
  a.throws(()=>core.fromText("lag","0.1"),{code:"policy"});
  a.throws(()=>core.fromText("lag","100001"),{code:"policy"});
  a.equal(core.fromText("lag","100000"),100000);
  v.saved.matched=5;v.delayMs=5400000;
  a.equal(review(v).rows[0].value,1);
  v.saved.maximumMatched=6;v.saved.common=true;v.saved.conflictRows=0;v.saved.bestWindows=1;
  a.equal(review(v).verdict,"passed");
  a.equal(review(v).rows[0].value,0);
});

test("saved amounts can repeat and require three conflicting rows",()=>{
  const v=example();
  Object.assign(v,{events:3,revisions:7,mode:"value",decimal:false,gridMs:1});
  Object.assign(v.saved,{matched:2,individuallyPossible:3,maximumMatched:2,bestWindows:1,conflictRows:3});
  v.hindsight.revisionOnly=1;
  const row=review(v).rows[0];
  a.equal(row.value,1);
  a.match(render.make().explanation(row),/text values/);
  v.decimal=true;
  a.match(render.make(true).explanation(review(v).rows[0]),/金额/);
  v.mode="revision";
  a.throws(()=>src.project(v),{code:"invalid"});
});

test("a replay without a saved log cannot satisfy even the most permissive limit",()=>{
  const v=example();v.mode="none";v.saved=null;
  const row=review(v,{lag:100000}).rows[0];
  a.equal(row.value,null);a.equal(row.state,"review");a.equal(row.margin,null);
  a.deepEqual(row.reasons,["lagLog"]);
  a.deepEqual(core.observed(group(v)),{});
  a.match(render.make().explanation(row),/Re-export counts/);
  a.match(render.make(true).explanation(row),/原来保存/);
});

test("reports may have no available history and no feasible row",()=>{
  const v=example();
  v.revisions=0;
  Object.assign(v.hindsight,{missingAtReplay:6,missingAtBoth:6,valueChanged:0,revisionOnly:0,stable:true});
  Object.assign(v.saved,{matched:0,individuallyPossible:0,maximumMatched:0,bestWindows:1,conflictRows:1});
  a.equal(review(v).rows[0].value,6);
  Object.assign(v.saved,{matched:3,individuallyPossible:3,maximumMatched:3});
  a.equal(review(v).rows[0].value,3);
  v.saved.matched=2;
  a.throws(()=>src.project(v),{code:"invalid"});
});

test("contradictory totals, flags, unsupported grids and detailed inputs fail closed",()=>{
  for(const change of [
    v=>v.revisions=1,v=>v.events=0,v=>v.events=100001,v=>v.mode="none",v=>v.mode="private",
    v=>v.gridMs=120,v=>v.delayMs=1,v=>v.delayMs=316000000020000,v=>v.decimal=0,v=>v.saved=null,
    v=>v.saved.maximumMatched=3,v=>v.saved.matched=6,v=>v.saved.individuallyPossible=5,
    v=>v.saved.common=true,v=>v.saved.bestWindows=0,v=>v.saved.bestWindows=3,v=>v.saved.conflictRows=1,
    v=>v.saved.conflictRows=0,v=>v.saved.conflictRows=3,v=>v.saved.matched=0.5,v=>v.saved.notes=["secret"],
    v=>v.hindsight.missingAtReplay=1,v=>v.hindsight.lateFirstMatch=1,v=>v.hindsight.valueChanged=5,
    v=>v.hindsight.stable=true,v=>v.hindsight.revisionOnly={toString:"secret"},v=>v.extra="secret"
  ])invalid(change);
  invalid(v=>v.schema="lagproof.report.v1","lagDetails");
  invalid(v=>v.schema="lagproof.counts.v2","lagDetails");
});

test("all twelve inputs agree across CLI and action, with no amounts, record numbers or current delay",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"buildslip-lag-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const files=["tests","timing","pixels","rows","lighthouse","coverage","npm","lag","booking.proof","pluraldeck-original","wording-original"].map(n=>"examples/"+n+".json");
  const limits="examples/all-limits.json",patch="examples/change/shipping.diff",lines="examples/change/current.info";
  const args=["buildslip.cjs",...files,"--limits",limits,"--patch",patch,"--line-report",lines,"--check"];
  for(const zh of [false,true]){
    const cli=spawnSync(process.execPath,[...args,...(zh?["--zh"]:[])],{cwd:__dirname,encoding:"utf8"});
    a.equal(cli.status,1);
    const add=path.join(dir,zh?"zh":"en"),summary=add+".md",outputs=add+".txt";
    const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith("INPUT_")));
    Object.assign(env,{GITHUB_WORKSPACE:__dirname,GITHUB_OUTPUT:outputs,GITHUB_STEP_SUMMARY:summary,INPUT_CHECK:"false",
      INPUT_LANGUAGE:zh?"zh-CN":"en",INPUT_REPORTS:files.join("\n"),INPUT_LIMITS:limits,INPUT_PATCH:patch,INPUT_LINE_REPORT:lines});
    const action=spawnSync(process.execPath,["action.cjs"],{cwd:__dirname,encoding:"utf8",env});
    a.equal(action.status,0);
    a.equal(fs.readFileSync(summary,"utf8").trim(),cli.stdout.trim());
    a.match(fs.readFileSync(outputs,"utf8"),/verdict=review\npassed=6\nover=6\nreview=1\nmissing=0\nunset=0/);
  }
  const v=example();v.delayMs=43260000;
  const data=review(v);
  for(const dataText of [JSON.stringify(data),render.make().html(data),render.make(true).markdown(data)])
    a.doesNotMatch(dataText,/43260000|delayMs|amounts|eventRecord|Q-104|Q-218|shipping\.xlsx/);
  const name=path.join(dir,"private.json");
  fs.writeFileSync(name,JSON.stringify({schema:"lagproof.report.v1",records:[{key:"SHOULD_STAY_PRIVATE"}]}));
  const cli=spawnSync(process.execPath,["buildslip.cjs",name],{cwd:__dirname,encoding:"utf8"});
  a.equal(cli.status,2);
  a.match(cli.stderr,/LagProof counts/);
  a.doesNotMatch(cli.stdout+cli.stderr,/SHOULD_STAY_PRIVATE|private\.json/);
});
