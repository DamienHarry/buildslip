"use strict";
const {test}=require("node:test");
const a=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {spawnSync}=require("node:child_process");
const input=require("./src/input.js"),core=require("./src/core.js"),report=require("./src/report.js");
const read=name=>fs.readFileSync(path.join(__dirname,"examples",name+".proof.json"),"utf8");
const example=(name="booking")=>JSON.parse(read(name));
const processBytes=text=>input.project(input.parse(Buffer.from(text)));
const processProof=value=>processBytes(JSON.stringify(value));
const review=(v,cap)=>core.assess(input.group([processProof(v)]),cap===undefined?{}:{merge:cap});
const privateGraph=/"(choice|prices|units|shortage|width|slots)"\s*:|\[\[\[|Pine|booking|studio|\bB[24]\b|14:00/i;

test("one optimum, one pinned alternative, one shortage and an independent source of loss",()=>{
  const expectations=[
    ["booking",2,8,0,2,"passed"],["pinned",3,8,0,3,"over"],["desk",3,9,3,0,"over"]
  ];
  for(const [name,cost,decisions,independent,competition,verdict] of expectations){
    const v=example(name),signal=processProof(v);
    a.deepEqual(signal,{kind:"merge",value:cost,reasons:[],facts:{decisions,independent,competition,lowerBound:cost}});
    const reports=input.group([signal]);
    a.deepEqual(core.observed(reports),{merge:cost});
    a.deepEqual(core.observed(reports,{merge:1}),{merge:1});
    a.equal(review(v).verdict,"unset");
    a.equal(review(v,2).verdict,verdict);
    for(const delta of [-1,0,1]){
      const data=review(v,cost+delta);
      a.equal(data.rows[0].margin,delta);a.equal(data.verdict,delta<0?"over":"passed");
      for(const zh of [false,true]){
        const render=report.make(zh);
        for(const body of [render.html(data),render.markdown(data),JSON.stringify(data)])
          a.doesNotMatch(body,privateGraph);
      }
    }
  }
  const v=example("blocked");
  a.deepEqual(processProof(v),{kind:"merge",value:null,reasons:["incompatible"],facts:{decisions:8,required:2,available:1}});
  a.deepEqual(core.observed({merge:processProof(v)}),{});
  for(const n of [undefined,0,2,100000]){
    const data=review(v,n);
    a.equal(data.verdict,"review");
    a.equal(data.rows[0].margin,null);
    a.doesNotMatch(JSON.stringify(data),privateGraph);
  }
});

test("multiple optimal choices are legitimate, duplicate targets and false lower bounds fail",()=>{
  const v={format:"rowtrail-assignment/1",status:"optimal",width:3,units:[[[0,0],[1,1]],[[0,0],[2,1]]],
    choice:[0,1],loss:1,prices:[1,0,0]};
  a.deepEqual(processProof(v),processProof({...v,choice:[1,0]}));
  // The all-expensive assignment fits, but is not optimal. The zero-cost
  // assignment spends the same target twice. Neither proves the claim.
  for(const delta of [{choice:[1,1],loss:2},{choice:[0,0],loss:0,prices:[0,0,0]},
    {prices:[0,0,0]},{prices:[2,0,0]},{prices:[1,1,0]},{loss:0},{loss:2},{choice:[0,2]},
    {prices:[1,0,-1]},{prices:[1,true,0]},{choice:[0]},{prices:[1,0,0,0]},{choice:[0,0.5]},
    {choice:[0,"1"]},{width:2},{status:"possible"},{width:360001},{units:[[],[]]},
    {units:[[[0,0],[1,3]],[[0,0],[2,1]]]},{units:[[[0,0],[1,1],[-1,1]],[[0,0],[2,1]]]},
    {units:[[[0,0],[1,1],[1,1],[1,1]],[[0,0],[2,1]]]},{units:[[[0,0,9]],[[2,1]]]},
    {maxHeldEdits:1},{schema:"custom"},{id:"PRIVATE"}]){
    a.throws(()=>processProof({...v,...delta}),{code:"proof"});
  }
  const empty={...v,choice:[],width:0,units:[],loss:0,prices:[]};
  a.equal(review(empty,0).verdict,"passed");
  a.equal(review({...v,choice:[0],units:[[[0,0],[0,1]]],loss:0,prices:[1000000,0,0]},0).verdict,"passed");
  a.throws(()=>processProof({...v,prices:[1000001,0,0]}),{code:"proof"});
});

test("a blocked witness names a strict shortage and the entire neighborhood",()=>{
  const v=example("blocked");
  for(const shortage of [null,{},[],{units:[1],slots:[]},{units:[],slots:[]},{units:[1,4],slots:[0]},
    {units:[1,4],slots:[2,2]},{units:[1,1],slots:[2]},{units:[1,4],slots:[2,3]},
    {units:[1,4],slots:[2],extra:true},{units:[1,99],slots:[2]},{units:[false,4],slots:[2]},
    {units:[1,4,3],slots:[2,4]}]){
    a.throws(()=>processProof({...v,shortage}),{code:"proof"});
  }
  const single={...v,width:0,units:[[]],shortage:{units:[0],slots:[]}};
  a.equal(review(single,100000).verdict,"review");
  a.throws(()=>processProof({...single,choice:[]}),{code:"proof"});
  a.throws(()=>processProof({...single,units:[[],[[9,1]]]}),{code:"proof"});
  // A shortage need not include the whole graph or be minimal.
  const extra={...single,width:2,units:[[],[[0,0]],[[1,0]]],shortage:{units:[0,1],slots:[0]}};
  a.deepEqual(processProof(extra).facts,{decisions:3,required:2,available:1});
});

test("counts, private exports, escaped duplicates and rounded non-integers never become proof",()=>{
  for(const format of ["rowtrail-merge-counts/1","rowtrail-merge/1","rowtrail-decisions/1","rowtrail-probe/1"])
    a.throws(()=>processProof({format,loss:0,rows:["LOCAL"]}),{code:"needProof"});
  const text=read("booking");
  for(const v of ["2.0","2.0000000000000000001","2e0","0.2E1","2.0000000000000000001e0"])
    a.throws(()=>processBytes(text.replace('"loss":2','"loss":'+v)),{code:"proof"});
  a.throws(()=>processBytes(text.replace('"loss":2','"loss":2,"lo\\u0073s":2')),{code:"repeated"});
  a.throws(()=>processBytes(text.replace('"loss":2','"loss":'+('['.repeat(100)+'2'+']'.repeat(100)))),{code:"depth"});
  a.deepEqual(processBytes(text.replace('assignm','assign\\u006d')),processProof(example()));
  a.equal(processBytes('{"lighthouseVersion":"test","categories":{"performance":{"score":9.3e-1}}}').value,93);
  a.throws(()=>processProof({...example(),units:Array(120001).fill([])}),{code:"proof"});
});

test("two-table and three-way reports are independent checks and both can be required",()=>{
  const limits=core.limits({format:core.format,maxChangedRows:7,maxHeldEdits:2});
  a.deepEqual(limits,{rows:7,merge:2});
  const rows=processBytes(fs.readFileSync(path.join(__dirname,"examples/rows.json"),"utf8"));
  const merge=processProof(example());
  a.equal(core.assess(input.group([rows,merge]),limits).verdict,"passed");
  a.equal(core.assess(input.group([rows]),limits).counts.missing,1);
  a.throws(()=>input.group([merge,processProof(example("blocked"))]),{code:"duplicate"});
  for(const n of [-1,0.5,100001,"1",false,null])a.throws(()=>core.limits({format:core.format,maxHeldEdits:n}),{code:"policy"});
  a.equal(core.fromText("merge","100000"),100000);
  a.deepEqual(core.exportLimits({merge:0}),{format:core.format,maxHeldEdits:0});
});

test("CLI verifies each example before applying its limit, including exit codes",()=>{
  for(const name of ["booking","blocked","pinned","desk"]){
    const args=["buildslip.cjs","examples/"+name+".proof.json","--limits","examples/merge-limits.json","--check","--format","json"];
    const run=spawnSync(process.execPath,args,{cwd:__dirname,encoding:"utf8"});
    a.equal(run.status,name==="booking"?0:1);
    a.deepEqual(JSON.parse(run.stdout),review(example(name),2));
    a.doesNotMatch(run.stdout+run.stderr,privateGraph);
  }
});

test("a 100k chain is checked by scanning the certificate without re-solving the assignment",()=>{
  const n=100000;
  // The last unit has no alternative. This forces every earlier unit
  // onto its expensive target and makes the lower bound telescope.
  const v={format:"rowtrail-assignment/1",status:"optimal",width:n,
    units:Array.from({length:n},(_,i)=>i===n-1?[[i,0]]:[[i+1,0],[i,1]]),
    prices:Array.from({length:n},(_,i)=>i),choice:Array.from({length:n},(_,i)=>i===n-1?0:1),loss:n-1};
  const signal=processProof(v);
  a.deepEqual(signal.facts,{decisions:n,competition:n-1,independent:0,lowerBound:n-1});
  v.prices[12345]--;
  a.throws(()=>processProof(v),{code:"proof"});
});
