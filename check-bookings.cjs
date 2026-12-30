"use strict";
// Optional integration check. Supply only a trusted local RowTrail checkout.
// The expected loss comes from literal edits to the CSV rows, independently
// of the merge solver, its graph, its choice of minimum and its prices.
const assert=require("node:assert/strict");
const {readFileSync,mkdtempSync,writeFileSync,rmSync}=require("node:fs");
const {tmpdir}=require("node:os");
const {join,resolve}=require("node:path");
const {spawnSync}=require("node:child_process");
const core=require("./src/core.js"),input=require("./src/input.js");

function enumerate([raw,...versions]){
  const records=table=>table.rows.map(row=>Object.fromEntries(table.header.map((key,i)=>[key,row[i]])));
  const base=records(raw);
  const edits=[];
  for(const version of versions){
    const other=records(version);
    assert.equal(other.length,base.length);
    for(const [i,before] of base.entries()){
      const after=other.find(row=>row.booking===before.booking);
      assert.ok(after);
      for(const key of raw.header){
        if(before[key]!==after[key])edits.push({i,key,value:after[key]});
      }
    }
  }
  edits.sort((a,b)=>a.i-b.i||raw.header.indexOf(a.key)-raw.header.indexOf(b.key));
  // IDs in the seven-edit sample follow the base rows, then the original columns.
  assert.deepEqual(edits.map(e=>base[e.i].booking+"."+e.key),
    ["B1.hour","B2.hour","B2.program","B3.hour","B4.hour","B4.lead","B5.hour"]);
  const legal=[];
  for(let mask=0;mask<128;mask++){
    const revised=base.map(row=>({...row}));
    let cost=0;
    for(const [n,{i,key,value}]of edits.entries()){
      if(mask&(1<<n))revised[i][key]=value;
      else cost++;
    }
    const rooms=new Set(revised.map(row=>JSON.stringify([row.studio,row.hour])));
    if(rooms.size===base.length)legal.push({mask,cost});
  }
  assert.equal(legal.length,24);
  return legal;
}

function verify(trail){
  const rt=require(join(trail,"src/core.js"));
  const merge=require(join(trail,"src/merge.js"));
  const tables=["base","left","right"].map(name=>
    rt.parse(readFileSync(join(trail,"examples/merge",name+".csv"),"utf8"),"comma"));
  const legal=enumerate(tables);
  const model=merge.prepare(tables,["booking"],["studio","hour"]);
  let blocked=0,checked=0;
  for(let code=0;code<3**7;code++){
    const keep=[],hold=[];
    for(let n=0;n<7;n++){
      const choice=Math.floor(code/(3**n))%3;
      if(choice===1)keep.push(n+1);
      if(choice===2)hold.push(n+1);
    }
    const candidates=legal.filter(({mask})=>
      keep.every(id=>mask&(1<<(id-1))) && hold.every(id=>!(mask&(1<<(id-1)))));
    const loss=candidates.length?Math.min(...candidates.map(r=>r.cost)):null;
    if(loss===null)blocked++;
    const plan=merge.analyze(model,{keep,hold});
    const proof=merge.proof(model,plan);
    const signal=input.project(input.parse(Buffer.from(JSON.stringify(proof))));
    assert.equal(signal.value,loss);
    const reports=input.group([signal]);
    for(let cap=0;cap<=7;cap++){
      const verdict=core.assess(reports,{merge:cap}).verdict;
      assert.equal(verdict,loss===null?"review":loss<=cap?"passed":"over");
      checked++;
    }
  }
  assert.equal(checked,17496);
  console.log("128 schedules, 24 feasible. 2,187 choice sets, "+blocked+" infeasible. "+checked+" limit checks agree.");
}

function bundled(trail){
  const cwd=mkdtempSync(join(tmpdir(),"booking-cli-"));
  try{
    const run=(app,args,bytes)=>spawnSync(process.execPath,[app,...args],{cwd,input:bytes,timeout:15000});
    writeFileSync(join(cwd,"rowtrail.cjs"),require(join(trail,"build-cli.cjs"))());
    writeFileSync(join(cwd,"buildslip.cjs"),require("./build-cli.cjs")());
    for(const [ids,result]of [[[],"passed"],[[5],"over"],[[2,5],"review"]]){
      const producer=run("rowtrail.cjs",["--merge","--example","--format","proof",...ids.flatMap(id=>["--keep",String(id)])]);
      assert.equal(producer.status,0);
      const consumer=run("buildslip.cjs",["--stdin","--max-held","2","--format","json","--check"],producer.stdout);
      assert.equal(consumer.status,result==="passed"?0:1);
      assert.equal(JSON.parse(consumer.stdout).verdict,result);
      assert.doesNotMatch(consumer.stdout.toString(),/Pine|Mira|B4|14:00|units|prices|choice/);
    }
    console.log("Isolated CLI handoff passed for all three outcomes.");
  }finally{rmSync(cwd,{recursive:true,force:true});}
}

if(process.argv.length!==4||process.argv[2]!=="--rowtrail"){
  console.error("Usage: node check-bookings.cjs --rowtrail PATH_TO_TRUSTED_ROWTRAIL_CHECKOUT");
  process.exitCode=2;
}else{
  const trail=resolve(process.argv[3]);
  verify(trail);
  bundled(trail);
}
