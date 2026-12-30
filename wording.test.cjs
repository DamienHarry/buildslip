"use strict";
const test=require("node:test");
const a=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const input=require("./src/input.js"),core=require("./src/core.js"),print=require("./src/report.js");
const bytes=x=>Buffer.from(typeof x==="string"?x:JSON.stringify(x));
const read=(name="original")=>input.parse(fs.readFileSync(path.join(__dirname,"examples","wording-"+name+".json")));
const group=v=>input.group([input.project(input.parse(bytes(v)))]);
const config=core.limits(read("limits"));
const run=(v,limits=config)=>core.assess(group(v),limits);

test("full coverage can leave three changes undetected, then two new tests reveal them",()=>{
  a.deepEqual(config,{wording:0});
  for(const [name,value,changed,seen,proposed,result] of [
    ["original",3,3,0,2,"over"],["reviewed",0,3,3,0,"passed"],["fixed",0,0,0,0,"passed"]
  ]){
    const data=run(read(name)),[r]=data.rows,f=r.facts;
    a.equal(data.verdict,result);
    a.deepEqual([r.kind,r.value,r.limit,r.margin],["wording",value,0,0-value]);
    a.deepEqual([f.beforeCovered,f.beforeReachable,f.afterCovered,f.afterReachable],[18,18,18,18]);
    a.deepEqual([f.changed,f.seen,f.add],[changed,seen,proposed]);
    a.deepEqual(core.observed(group(read(name))),{wording:value});
    for(const zh of [false,true]){
      const out=print.make(zh);
      for(const render of [out.markdown(data),out.html(data),JSON.stringify(data)]){
        a.doesNotMatch(render,/pluraldeck-delta|delivery|receipts|shippingStatus|邮件|短信|occurrences|groups|onlyBefore/);
      }
    }
  }
  a.equal(run(read(),{wording:3}).verdict,"passed");
  a.equal(run(read(),{wording:2}).verdict,"over");
  a.equal(run(read(),{}).verdict,"unset");
  a.equal(core.assess({},config).verdict,"review");
});

test("a lost input or message forces a review even when all shared words agree",()=>{
  const cases=[read("scope"),{...read("fixed"),scopeChanged:true,different:true,
    messages:{...read("fixed").messages,removed:3}}];
  for(const v of cases){
    const review=run(v,{wording:384});
    a.equal(review.verdict,"review");
    a.equal(review.rows[0].margin,null);
    a.deepEqual(review.rows[0].reasons,["wordingScope"]);
    a.deepEqual(core.observed(group(v)),{});
    a.match(print.make().markdown(review),/changed.*scope/i);
    a.match(print.make(true).markdown(review),/核对范围/);
  }
});

test("big counts stay exact, including more than 45 digits of changed occurrences",()=>{
  const n=5001n**12n;
  const v=read("original");
  v.states={shared:String(n),affected:String(n),onlyBefore:"0",onlyAfter:"0",groups:1};
  for(const side of [v.before,v.after])Object.assign(side,{states:String(n),saved:0,covered:0,reachable:0});
  Object.assign(v.messages,{shared:384,changed:384,unseen:384,occurrences:String(n*384n)});
  v.tests={shared:0,showing:0};
  v.plan={lower:1,add:1,minimal:true,widest:384};
  const data=run(v);
  a.equal(data.rows[0].value,384);
  a.ok(!JSON.stringify(data).includes(String(n)));
  v.messages.occurrences=String(n*384n+1n);
  a.throws(()=>run(v),{code:"invalid"});
});

test("a bounded plan may be presented without promoting its upper bound to a minimum",()=>{
  const v=read();
  v.plan={add:3,lower:2,minimal:false,widest:2};
  a.match(print.make().markdown(run(v)),/2–3/);
  v.plan.minimal=true;
  a.throws(()=>run(v),{code:"invalid"});
});

test("do not import an impossible denominator, visibility count, plan or unrecognized field",()=>{
  for(const edit of [
    v=>v.scopeChanged=true,v=>v.different=false,v=>v.before.states="7",v=>v.after.states="9",
    v=>v.before.covered=19,v=>v.before.extra=1,v=>v.before.saved=9,v=>v.after.saved=0,
    v=>v.after.reachable=385,v=>v.states.groups=2,v=>v.states.groups=9,v=>v.states.affected="0",
    v=>v.states.shared="08",v=>v.states.onlyBefore="1",v=>v.states.onlyAfter="000",
    v=>v.states.affected="8",v=>v.states.shared=8,v=>v.states.shared="9".repeat(4000),
    v=>v.messages.occurrences="13",v=>v.messages.occurrences="3",v=>v.messages.occurrences="010",
    v=>v.messages.unseen=0,v=>v.messages.unseen=4,v=>v.messages.shared=2,v=>v.messages.shared=385,
    v=>v.messages.changed=4,v=>v.messages.added=1,v=>v.messages.removed=5,
    v=>v.tests.shared=3,v=>v.tests.shared=0,v=>v.tests.showing=1,v=>v.plan.widest=1,
    v=>v.plan.lower=1,v=>v.plan.add=1,v=>v.plan.lower=3,v=>v.plan.widest=0,v=>v.plan.minimal=1,
    v=>v.data="PRIVATE",v=>v.messages.secret="PRIVATE",v=>v.plan.proposal="PRIVATE",
    v=>v.states.field="PRIVATE",v=>v.tests.paths="PRIVATE",v=>delete v.before
  ]){
    const v=read();edit(v);
    a.throws(()=>run(v),{code:"invalid"},String(edit));
  }
  for(const fmt of ["pluraldeck-changes/1","pluraldeck-delta/2","pluraldeck-fixtures/1","pluraldeck/1"])
    a.throws(()=>run({format:fmt,private:"PRIVATE"}),{code:"icuDetails"});
});

test("integer budgets and integer counts must also be integers before JSON.parse rounding",()=>{
  const policy=JSON.stringify(read("limits"));
  const v=JSON.stringify(read());
  for(const token of ["-0","3.0","3e0","3.0000000000000000001"]){
    a.throws(()=>input.parse(bytes(policy.replace(":0",":"+token)),true),{code:"policy"});
    a.throws(()=>input.parse(bytes(v.replace('"unseen":3','"unseen":'+token))),{code:"invalid"});
  }
  for(const value of [0,1,384])a.equal(core.fromText("wording",String(value)),value);
  for(const value of ["385","0.1","1e2","-1"])a.throws(()=>core.fromText("wording",value),{code:"policy"});
  a.throws(()=>input.parse(bytes(v.replace('"unseen":3','"unseen":3,"\\u0075nseen":2'))),{code:"repeated"});
});
