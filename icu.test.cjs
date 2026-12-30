"use strict";
const test=require("node:test");
const a=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {spawnSync}=require("node:child_process");
const input=require("./src/input.js"),core=require("./src/core.js"),render=require("./src/report.js");
const read=(name="original")=>input.parse(fs.readFileSync(path.join(__dirname,"examples","pluraldeck-"+name+".json")));
const config=require("./examples/icu-limits.json"),limits=core.limits(config);
const reports=v=>input.group([input.project(v)]);
const check=(v,options=limits)=>core.assess(reports(v),options);
const bad=(fn,code="invalid")=>a.throws(fn,e=>e instanceof input.SlipError&&e.code===code);
const cases=[
  ["original",1,33,"over","passed"],
  ["narrow",0,32,"passed","over"],
  ["fixed",0,33,"passed","passed"]
];

test("the numerator and denominator are gated independently, including at equality",()=>{
  for(const [name,missed,reachable,first,second] of cases){
    const v=read(name),data=check(v);
    a.deepEqual(data.rows.map(r=>[r.kind,r.rule,r.value,r.state,r.margin]),[
      ["icu","max",missed,first,0-missed],["reach","min",reachable,second,reachable-33]
    ]);
    a.equal(data.verdict,name==="fixed"?"passed":"over");
    a.deepEqual(core.exportLimits(core.observed(reports(v),limits)),config);
    a.deepEqual(core.observed(reports(v)),{icu:missed,reach:reachable});
    a.equal(check(v,{icu:1}).verdict,"unset");
    a.equal(check(v,{reach:33}).counts.unset,1);
    a.equal(check(v,{}).counts.unset,2);
    const md=render.make().markdown(data);
    a.match(md,/Missed ICU branches/);
    a.match(md,/Reachable branches/);
    a.doesNotMatch(md,/33%|32%| pp\b/);
    a.match(render.make(true).html(data),/可达文案分支/);
    for(const out of [md,render.make(true).html(data),JSON.stringify(data)])
      a.doesNotMatch(out,/permitted|combinations|patterns|locker|książ|books|collect|pluraldeck-counts/);
  }
  const data=core.assess({},limits);
  a.equal(data.counts.missing,2);
  a.equal(data.verdict,"review");
  a.equal(check(read("fixed"),{icu:0,reach:34}).rows[1].margin,-1);
  bad(()=>input.group(cases.map(([n])=>input.project(read(n)))),"duplicate");
});

test("the scope floor is a count and both thresholds require exact integer tokens",()=>{
  for(const [kind,key] of [["icu","maxMissedBranches"],["reach","minReachableBranches"]]){
    for(const text of ["1.00","-1","1e0","1E0","+10","3,0","385","32.9999999999999999999",""]){
      bad(()=>core.fromText(kind,text),"policy");
    }
    for(const n of [0,33,101,384]){
      a.equal(core.fromText(kind,String(n)),n);
      a.equal(core.limits({...config,[key]:n})[kind],n);
    }
    for(const n of [0.01,-1,385,NaN,"1",null,undefined])bad(()=>core.limits({...config,[key]:n}),"policy");
    for(const n of ["33.000000000000001","33e0","3.3e1"]){
      const text='{"format":"buildslip-limits/1","'+key+'" : '+n+'}';
      bad(()=>input.parse(Buffer.from(text),true),"policy");
    }
  }
  for(const n of ["1.00000000000000000001","1e0","1E0"]){
    const text=JSON.stringify(read()).replace('"missed":1','"missed":'+n);
    bad(()=>input.parse(Buffer.from(text)));
  }
});

test("no saved cases, all pinned cases, large exact volumes and unproven plan sizes",()=>{
  const empty=read();
  Object.assign(empty,{saved:0,covered:0,missed:33});
  for(const row of Object.values(empty.plans))Object.assign(row,{cases:6,added:6,kept:0,lower:5,minimal:false,reuseProven:false});
  const data=check(empty);
  a.equal(data.rows[0].value,33);
  a.match(render.make().markdown(data),/5–6/);
  const pinned=read();
  pinned.pinned=6;pinned.plans.compact={...pinned.plans.append};
  a.equal(check(pinned).rows[0].facts.compact,7);
  const big=read();
  big.variables=12;big.combinations=big.permitted=(5001n**12n).toString();
  a.deepEqual(check(big),check(read()));
  big.combinations=(5001n**12n+1n).toString();
  bad(()=>check(big));
});

test("inconsistent tallies, impossible plans, extra fields and detailed formats are refused",()=>{
  for(const change of [
    v=>v.languages=13,v=>v.messages=0,v=>v.variables=0,v=>v.combinations=96,v=>v.permitted="97",
    v=>v.permitted="00",v=>v.permitted=" 96",v=>v.permitted="1e2",v=>v.permitted="9".repeat(46),
    v=>v.patterns=13,v=>v.groups=97,v=>v.permitted="5",v=>v.groups=0,v=>v.saved=0,
    v=>v.pinned=7,v=>v.pinned=6,v=>v.covered=33,v=>v.missed=0,v=>v.reachable=32,
    v=>v.outside.parent=-1,v=>v.outside.domain=2,v=>v.outside.label="PRIVATE",
    v=>Object.assign(v.outside,{domain:2,excluded:1}),v=>v.tests=[],v=>v.plans.other=[],
    v=>v.plans.append.kept=5,v=>v.plans.compact.kept=6,v=>v.plans.compact.lower=7,
    v=>v.plans.compact.minimal=false,v=>v.plans.append.lower=6,v=>v.plans.compact.added=0,
    v=>v.plans.compact.reuseProven=1,v=>v.plans.append.input="PRIVATE",
    v=>Object.assign(v.plans.compact,{added:0,kept:6}),
    v=>Object.assign(v.plans.append,{cases:8,added:2,lower:8}),
    v=>Object.assign(v.plans.compact,{cases:8,added:3,lower:8}),
    v=>Object.assign(v.plans.compact,{minimal:false,lower:5})
  ]){
    const v=read();change(v);bad(()=>check(v));
  }
  for(const fmt of ["pluraldeck/1","pluraldeck-report/1","pluraldeck-fixtures/1","pluraldeck-counts/2"])
    bad(()=>check({format:fmt,private:"PRIVATE"}),"icuDetails");
});

test("CLI, Action and local summaries agree across all three runs and reject sensitive input",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"buildslip-icu-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const run=(args,env=process.env)=>spawnSync(process.execPath,args,{cwd:__dirname,encoding:"utf8",env});
  for(const [name] of cases)for(const zh of [false,true]){
    const file="examples/pluraldeck-"+name+".json",policy="examples/icu-limits.json";
    const data=check(read(name)),status=data.verdict==="passed"?0:1;
    const cli=run(["buildslip.cjs",file,"--limits",policy,"--check",...(zh?["--zh"]:[])]);
    a.equal(cli.status,status);
    a.equal(cli.stdout.trim(),render.make(zh).markdown(data).trim());
    const summary=path.join(dir,name+zh+".md"),out=summary+".txt";
    const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith("INPUT_")));
    Object.assign(env,{GITHUB_WORKSPACE:__dirname,GITHUB_STEP_SUMMARY:summary,GITHUB_OUTPUT:out,
      INPUT_REPORTS:file,INPUT_LIMITS:policy,INPUT_LANGUAGE:zh?"zh-CN":"en",INPUT_CHECK:"true"});
    const step=run(["action.cjs"],env);
    a.equal(step.status,status);
    a.equal(fs.readFileSync(summary,"utf8").trim(),cli.stdout.trim());
    a.match(fs.readFileSync(out,"utf8"),new RegExp("verdict="+data.verdict+"\\npassed="+data.counts.passed+"\\nover="+status));
  }
  const privateFile=path.join(dir,"PRIVATE.json");
  fs.writeFileSync(privateFile,JSON.stringify({format:"pluraldeck/1",messages:{en:{title:"PRIVATE"}}}));
  const cli=run(["buildslip.cjs",privateFile]);
  a.equal(cli.status,2);
  a.match(cli.stderr,/PluralDeck Counts/);
  a.doesNotMatch(cli.stderr+cli.stdout,/PRIVATE/);
});
