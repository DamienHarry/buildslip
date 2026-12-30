"use strict";

const test=require("node:test"),a=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {spawnSync}=require("node:child_process");
const src=require("./src/input.js"),core=require("./src/core.js"),render=require("./src/report.js");
const read=name=>src.parse(fs.readFileSync(path.join(__dirname,"examples",name+".json")));
const example=()=>read("npm");
function review(v=example(),max=0){
  return core.assess(src.group([src.project(v)]),core.limits({format:core.format,maxNpmArrivals:max}));
}
const invalid=(change,code="invalid")=>{
  const v=example();change(v);
  a.throws(()=>src.project(v),e=>e instanceof src.SlipError&&e.code===code);
};

test("npm arrivals count real scope entries even with zero growth and a simulated cut",()=>{
  const v=example();
  a.equal(v.comparison.before,19);a.equal(v.comparison.after,19);
  a.equal(v.removal.remaining.count,9);
  const result=review(v),[row]=result.rows;
  a.equal(result.verdict,"over");
  a.equal(row.kind,"npm");a.equal(row.value,2);a.equal(row.margin,-2);
  a.deepEqual(row.facts,{current:19,locked:21,baseline:19,entered:2,left:2,promoted:2,changed:0});
  a.equal(review(v,2).verdict,"passed");
  a.equal(review(v,1).verdict,"over");
  a.deepEqual(core.exportLimits(core.observed({npm:src.project(v)})),{format:core.format,maxNpmArrivals:2});
  a.match(render.make().markdown(result),/19 → 19 reachable, 2 arrivals \(2 from dev\), 2 departures/);
  a.match(render.make(true).html(result),/进入 2 个/);
  a.doesNotMatch(JSON.stringify(result),/best|selected|owner|fileBytes|remaining|target|gate/);
});

test("missing baselines and custom scopes cannot pass or silently determine a limit",()=>{
  for(const override of [{comparison:null},{scope:"local"},{target:"darwin-arm64"},
    {omitOptional:true},{ignorePeers:true},{includeDev:true,comparison:{...example().comparison,promoted:0}}]){
    const v=Object.assign(example(),override);
    const data=review(v,25000);
    a.equal(data.verdict,"review");
    a.deepEqual(core.observed({npm:src.project(v)}),{});
    a.equal(data.rows[0].value,v.comparison?2:null);
    a.match(render.make().markdown(data),/default root scope|Compare two lockfiles/);
  }
  const data=core.assess({},core.limits(read("npm-limits")));
  a.equal(data.rows[0].state,"missing");
  a.equal(core.assess({npm:src.project(example())}).verdict,"unset");
  for(const n of [-1,0.1,"11",25001,Infinity])
    a.throws(()=>core.limits({format:core.format,maxNpmArrivals:n}),{code:"policy"});
});

test("report limits cannot loosen or override a separately supplied policy",()=>{
  const v=example();
  v.gate={pass:true,tests:[{id:"growth",value:0,cap:0,pass:true}]};
  a.equal(review(v,0).verdict,"over");
  v.gate={pass:false,tests:[{id:"promoted",value:2,cap:0,pass:false}]};
  a.equal(review(v,2).verdict,"passed");
  a.deepEqual(core.observed({npm:src.project(v)},{npm:1}),{npm:1});
});

test("private OmitMap reports, impossible totals and altered schema fields fail closed",()=>{
  invalid(v=>{v.schema="omitmap.details.v1";v.project="SECRET";},"npmDetails");
  for(const change of [
    v=>{v.reporter="SECRET";},v=>{v.comparison.secret="SECRET";},v=>{v.scope="SECRET";},
    v=>{v.target="SECRET";},v=>{v.lockfileVersion=1;},v=>{v.ignorePeers="false";},
    v=>{v.notes.platformSkipped=-1;},v=>{v.reachable.count=18;},v=>{v.direct=0;},
    v=>{v.comparison.before=18;},v=>{v.comparison.entered=1;},v=>{v.comparison.promoted=3;},
    v=>{v.comparison.redirected=17;v.comparison.changed=1;},v=>{v.comparison.lockedBefore=20;},
    v=>{v.comparison.left=1;},v=>{v.comparison.retained=16;},v=>{v.includeDev=true;},
    v=>{v.removal.gone.count=1;},v=>{v.removal.selected=1;},v=>{v.removal.other.count=-1;},
    v=>{v.removal.kept=5;},v=>{v.best.rows[0].joint=1;},v=>{v.best.metric="bytes";},
    v=>{v.best.rows[1].count=1;},v=>{v.best.rows[1].removals=3;},
    v=>{v.gate={pass:true,tests:[{id:"promoted",value:0,cap:0,pass:true}]};},
    v=>{v.gate={pass:true,tests:[{id:"growth",value:0,cap:0,pass:false}]};},
  ])invalid(change);
});

test("partial measurements are validated and never used as the arrival count",()=>{
  const v=example();
  for(const row of [v.reachable,v.removal.gone,v.removal.solo,v.removal.joint,
    v.removal.remaining,v.removal.held,v.removal.other])Object.assign(row,{measured:0,fileBytes:0});
  a.equal(review(v,2).verdict,"passed");
  v.removal.other.fileBytes=15;
  a.throws(()=>src.project(v),{code:"invalid"});
});

test("twelve reports are stable in either order, duplicates and thirteenth inputs are rejected",()=>{
  const names=["tests","timing","pixels","rows","lighthouse","coverage","change/counts","npm","lag","booking.proof","pluraldeck-original","wording-original"];
  const items=names.map(name=>src.project(read(name)));
  const rules=core.limits(read("all-limits"));
  a.equal(src.maxFiles,12);
  const result=core.assess(src.group(items),rules);
  a.deepEqual(result.counts,{passed:6,over:6,review:1,missing:0,unset:0});
  a.deepEqual(result,core.assess(src.group([...items].reverse()),rules));
  a.throws(()=>src.group([...items,items.at(-1)]),{code:"size"});
  a.throws(()=>src.group([items.at(-1),items.at(-1)]),{code:"duplicate"});
});

test("CLI and GitHub Action report the same aggregate finding in both languages",t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"buildslip-npm-"));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  for(const zh of [false,true]){
    const args=["buildslip.cjs","examples/npm.json","--limits","examples/npm-limits.json","--check"];
    if(zh)args.push("--zh");
    const cli=spawnSync(process.execPath,args,{encoding:"utf8",cwd:__dirname});
    a.equal(cli.status,1);a.equal(cli.stdout.trim(),render.make(zh).markdown(review()).trim());
    const summary=path.join(tmp,String(zh)+".md"),outputs=path.join(tmp,String(zh)+".txt");
    const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith("INPUT_")));
    Object.assign(env,{GITHUB_WORKSPACE:__dirname,GITHUB_OUTPUT:outputs,GITHUB_STEP_SUMMARY:summary,
      INPUT_CHECK:"true",INPUT_LANGUAGE:zh?"zh-CN":"en",INPUT_REPORTS:"examples/npm.json",
      INPUT_LIMITS:"examples/npm-limits.json"});
    const action=spawnSync(process.execPath,["action.cjs"],{encoding:"utf8",cwd:__dirname,env});
    a.equal(action.status,1);a.equal(fs.readFileSync(summary,"utf8").trim(),cli.stdout.trim());
    a.match(fs.readFileSync(outputs,"utf8"),/verdict=over\npassed=0\nover=1/);
  }
});
