"use strict";
// Optional. Runs the source code in seven explicitly supplied local checkouts.
// Use only a directory containing checkouts you reviewed and trust.
const fs=require("node:fs"),path=require("node:path");
const assert=require("node:assert/strict");
const input=require("./src/input.js"),core=require("./src/core.js"),render=require("./src/report.js");
if(process.argv.length!==4||process.argv[2]!=="--sources"){
  console.error("Usage: node integration.cjs --sources PARENT_OF_TRUSTED_CHECKOUTS");
  process.exit(2);
}
const file=(repo,name)=>path.resolve(process.argv[3],repo,name);
const source=(repo,name="src/core.js")=>require(file(repo,name));
const table=source("rowtrail"),har=source("har-silhouette"),suite=source("suite-delta");
const pixels=source("maskpair","src/core.mjs");
const fixture=source("suite-delta","examples/create.cjs");
const read=(repo,name)=>fs.readFileSync(file(repo,"examples/"+name),"utf8");
const expected=name=>JSON.parse(fs.readFileSync(path.join(__dirname,"examples",name+".json"),"utf8"));
const original=[
  table.summary(table.compare(...["before","after"].map(n=>table.parse(read("rowtrail",n+".csv"))),table.recipe(["sku"]))),
  har.compare(har.parse(read("har-silhouette","baseline.json")),har.parse(read("har-silhouette","demo.har"))),
  suite.compare(...[0,1].map(i=>suite.project(fixture(i)))).summary
];
for(const [i,name] of ["rows","timing","tests"].entries())
  assert.deepEqual(original[i],expected(name),name+" example drift");
console.log("Three original reports match. Pixel checks below use in-memory rasters.");

let seed=451026;
const rnd=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
function sheet(){
  const ids=rnd(20)+1;
  const rows=Array.from({length:rnd(26)},()=>[rnd(5)?rnd(ids):"",rnd(10)].join(","));
  return table.parse(["id,price",...rows].join("\n")+"\n","comma");
}
function trace(){
  const entries=Array.from({length:rnd(15)+1},()=>{
    const time=rnd(140);
    return {startedDateTime:new Date(1_760_000_000_000+rnd(800)).toISOString(),time,
      request:{url:"https://private.example.invalid/"+rnd(100)},
      response:{status:rnd(8)?200:404},timings:{blocked:0,dns:0,connect:0,send:0,wait:time,receive:0}};
  });
  return har.fromHAR({log:{entries}});
}
function tests(){
  const v=fixture(rnd(2));
  const section=v.suites[0].suites[0].specs;
  if(rnd(3)===0){
    const spec=section[rnd(section.length)];
    v.stats[spec.tests[0].status]++;section.push(spec);
  }
  if(rnd(4)===0)v.errors.push({message:"PRIVATE_SYNTHETIC_TEXT"});
  if(rnd(4)===0)v.config.shard={total:2,current:1};
  return suite.project(v);
}
function mask(){
  const w=rnd(29)+1,h=rnd(20)+1;
  const masks=Array.from({length:rnd(5)},()=>{
    const x=rnd(w),y=rnd(h);
    return [x,y,1+rnd(w-x),1+rnd(h-y)];
  });
  const image=()=>Uint8ClampedArray.from({length:w*h*4},(_,i)=>i%4===3?255:rnd(256));
  return pixels.compare(image(),image(),pixels.layout(w,h,masks)).counts;
}
const enc=new TextEncoder();
const processReport=v=>input.project(input.parse(enc.encode(JSON.stringify(v))));
const xml=suite.compare(...["baseline","current"].map(side=>suite.parse(read("suite-delta",side+".xml")))).summary;
assert.deepEqual(xml,expected("tests-junit"));
const xmlReview=core.assess(input.group([processReport(xml)]),{tests:0});
assert.equal(xmlReview.verdict,"over");
assert.match(render.make().markdown(xmlReview),/Lost JUnit passes/);
assert.doesNotMatch(render.make(true).html(xmlReview),/Basket|expired coupon|Dispatch/);
console.log("JUnit XML · 3 lost, 1 possible move and no case names in the review.");
for(let turn=0;turn<300;turn++){
  const row=table.summary(table.compare(sheet(),sheet(),table.recipe(["id"])));
  const timing=har.compare(trace(),trace());
  const test=suite.compare(tests(),tests()).summary;
  const picture=mask();
  const group=input.group([row,timing,picture,test].map(processReport));
  assert.equal(group.rows.value,row.added+row.changed+row.removed);
  assert.equal(group.timing.value,timing.current.span-timing.baseline.span);
  assert.equal(group.pixels.value,picture.visible?picture.changed:null);
  assert.equal(group.tests.value,test.lost);
  const data=core.assess(group,core.limits(expected("limits")));
  assert.equal(data.rows.length,6);
  assert.equal(data.counts.missing,2);
  assert.doesNotMatch(render.make(!!(turn%2)).markdown(data),/PRIVATE_|private\.example|store\.spec|Checkout/);
}
console.log("300 runs · 1,200 generated reports passed projection, accounting and privacy checks.");

// Compare the adapter with real, locally generated OmitMap outputs. The
// two locks have the same reachable totals and different owner sets.
const graph=source("omitmap","src/graph.js"),plans=source("omitmap","src/plans.js");
const report=source("omitmap","src/report.js");
const trees=["before","after","swap"].map(name=>graph.parse(read("omitmap",name+".json")));
const swap=graph.view(trees[2]);
const selected=plans.frontier(swap);
const originalNpm=report.summary(swap,selected,plans.evaluate(swap,selected.rows[1].names),plans.changes(swap,trees[1]));
assert.deepEqual(originalNpm,expected("npm"));
assert.equal(processReport(originalNpm).value,2);
const fixtureSizes=JSON.parse(read("omitmap","sizes.json")).values;
let checked=0;
for(const tree of trees){
  for(const prior of [...trees,null]){
    for(const includeDev of [false,true])for(const omitOptional of [false,true]){
      for(const ignorePeers of [false,true])for(const target of graph.TARGETS){
        const flags={includeDev,omitOptional,ignorePeers,target};
        const view=graph.view(tree,flags,tree===trees[1]?fixtureSizes:null);
        const compare=plans.changes(view,prior);
        const lock=view.roots.filter((_,i)=>i%3===1).map(r=>r.name);
        const policy=prior?{records:10,growth:0,...(!includeDev?{promoted:0}:{})}:{records:10};
        const rank=plans.frontier(view,{keep:lock,metric:view.measured?"bytes":"count"});
        const cut=rank.rows.at(-1)?.names||[];
        const projection=plans.evaluate(view,cut,lock);
        const modeled=report.summary(view,rank,projection,compare,policy);
        const signal=processReport(modeled);
        const expectedEntries=prior?view.records.filter(r=>!compare.before.lookup.has(r.node.path)).length:null;
        assert.equal(signal.value,expectedEntries);
        const verdict=core.assess(input.group([signal]),{npm:0});
        const complete=prior&&!includeDev&&!omitOptional&&!ignorePeers&&target==="all";
        assert.equal(verdict.verdict,complete?(expectedEntries?"over":"passed"):"review");
        assert.doesNotMatch(JSON.stringify(verdict),/zine|doc-info|node_modules|fileBytes|fixture/);
        checked++;
      }
    }
  }
}
assert.equal(checked,1056);
console.log(checked+" OmitMap reports · compared arrivals, missing baselines, simulations and scope changes.");

// Count on each side independently. Histories are small on purpose, so a
// scan of every revision on every clock tick is a useful second algorithm.
{
  const tables=source("lagproof","src/tables.js"),lag=source("lagproof","src/replay.js");
  const summarize=source("lagproof","src/report.js");
  const table=name=>tables.parse(read("lagproof",name+".csv"),"comma");
  const original=lag.plan(lag.prepare(table("events"),table("history"),{numeric:true}),60000);
  assert.deepEqual(summarize.counts(original,lag.snapshot(original,0)),expected("lag"));
  const date=minute=>new Date(Date.UTC(2026,0,1,0,minute)).toISOString();
  const stamp=arr=>arr.map(x=>x.join(",")).join("\n");
  let reports=0;
  const outcomes={passed:0,over:0,review:0};
  for(let k=0;k<160;k++){
    const history=[];
    for(let i=0;i<18;i++){
      const entity="local-"+rnd(4);
      // A repeated effective date is possible. Keep distinct availability
      // so no two wire records have an indistinguishable timestamp pair.
      history.push({entity,effective:rnd(12)-6,available:i-4,revision:"id-"+i,value:String(rnd(4)+1)});
    }
    const events=Array.from({length:1+rnd(18)},(_,i)=>{
      const pick=history[rnd(history.length)];
      return {id:"row-"+i,entity:rnd(6)?pick.entity:"local-none",when:rnd(10)-3,
        revision:rnd(4)?pick.revision:"",value:rnd(6)?pick.value:""};
    });
    const h=tables.parse(stamp([["entity","effective_at","available_at","revision","value"],
      ...history.map(r=>[r.entity,date(r.effective),date(r.available),r.revision,r.value])]),"comma");
    const e=tables.parse(stamp([["event_id","entity","decision_at","used_revision","used_value"],
      ...events.map(r=>[r.id,r.entity,date(r.when),r.revision,r.value])]),"comma");
    const winners=events.map(event=>{
      const choices=history.filter(h=>h.entity===event.entity&&h.effective<=event.when)
        .sort((x,y)=>y.effective-x.effective||y.available-x.available);
      return delay=>choices.find(h=>h.available<=event.when+delay);
    });
    for(const mode of ["none","revision","value"]){
      const data=lag.prepare(e,h,{mode,numeric:!!(k%2)});
      for(const minutes of [1,60]){
        const step=60000*minutes,model=lag.plan(data,step);
        // The last update can arrive at most 16 minutes after an event.
        const ticks=minutes===1?Array.from({length:18},(_,i)=>i):[0,60];
        const hits=ticks.map(delay=>events.map((event,i)=>(winners[i](delay)?.[mode]??"")===event[mode]));
        const count=arr=>arr.filter(Boolean).length;
        const best=Math.max(...hits.map(count)),possible=events.filter((_,i)=>hits.some(a=>a[i])).length;
        for(const current of [0,ticks.length-1]){
          const report=summarize.counts(model,lag.snapshot(model,ticks[current]*60000));
          const signal=processReport(report);
          const summary=core.assess(input.group([signal]),{lag:k%4});
          if(mode==="none"){
            assert.equal(summary.verdict,"review");assert.equal(signal.value,null);
          }else{
            assert.equal(signal.facts.best,best);
            assert.equal(signal.facts.possible,possible);
            assert.equal(signal.facts.matched,count(hits[current]));
            assert.equal(signal.value,events.length-best);
            assert.equal(summary.verdict,events.length-best>k%4?"over":"passed");
          }
          assert.doesNotMatch(JSON.stringify(summary),/id-|row-|local-|delayMs|available|2026-/);
          outcomes[summary.verdict]++;reports++;
        }
      }
    }
  }
  assert.equal(reports,1920);
  assert.ok(Object.values(outcomes).every(n=>n>0));
  console.log(reports+" LagProof reports · independent snapshots and best delays.",outcomes);
}

// Independently verify the numerical assignment exported by RowTrail.
// A valid proof concerns the reduced problem, including any pins. It
// carries neither the source values nor the identity of pinned edits.
{
  const merge=source("rowtrail","src/merge.js");
  const demo=prefix=>["base","left","right"].map(key=>table.parse(read("rowtrail","merge/"+prefix+key+".csv")));
  const studio=merge.prepare(demo(""),["booking"],["studio","hour"]);
  const desk=merge.prepare(demo("desks-"),["id"],["desk"]);
  for(const [name,m,keep] of [["booking",studio,[]],["pinned",studio,[5]],["blocked",studio,[2,5]],["desk",desk,[]]]){
    const proof=merge.proof(m,merge.analyze(m,{keep}));
    assert.deepEqual(proof,expected(name+".proof"));
  }
  const outcomes={passed:0,over:0,review:0};
  const shuffle=a=>{
    for(let j=a.length-1;j>0;j--){
      const k=rnd(j+1);
      [a[j],a[k]]=[a[k],a[j]];
    }
    return a;
  };
  for(let turn=0;turn<2000;turn++){
    const n=rnd(27)+4;
    const range=Array.from({length:n},(_,i)=>i);
    const names=range.map(i=>"LOCAL_"+i);
    const version=side=>{
      const places=side?shuffle(range.concat([n,n+1])):range;
      const csv=(side?shuffle(range.slice()):range).filter(()=>rnd(side?12:20)).map(i=>
        [names[i],"DESK_"+places[i],side&&rnd(3)===0?"PRIVATE_"+side:"existing"].join(","));
      return table.parse(["id,slot,note",...csv].join("\n")+"\n","comma");
    };
    const m=merge.prepare([0,1,2].map(version),["id"],turn%9?["slot"]:[]);
    const keep=[],hold=[];
    for(const {id} of m.edits){
      const k=rnd(10);
      if(k===0)keep.push(id);
      else if(k===1)hold.push(id);
    }
    const result=merge.analyze(m,{keep,hold}),proof=merge.proof(m,result);
    const signal=processReport(proof),cap=rnd(30);
    const data=core.assess(input.group([signal]),{merge:cap});
    if(result.status==="blocked"){
      assert.equal(data.verdict,"review");
      assert.equal(signal.value,null);
      assert.ok(signal.facts.required>signal.facts.available);
      assert.throws(()=>processReport({...proof,shortage:{units:[],slots:[]}}),{code:"proof"});
    }else{
      const held=m.edits.length-result.accepted.length;
      const floor=result.allowed.reduce((v,opts)=>v+Math.min(...opts.map(o=>o.loss)),0);
      assert.equal(signal.value,held);
      assert.equal(signal.facts.independent,floor);
      assert.equal(signal.facts.competition,held-floor);
      assert.equal(data.verdict,held<=cap?"passed":"over");
      assert.throws(()=>processReport({...proof,loss:held+1}),{code:"proof"});
    }
    assert.doesNotMatch(JSON.stringify(data),/DESK_|LOCAL_|PRIVATE_|"units"|"prices"|"choice"/);
    outcomes[data.verdict]++;
  }
  assert.ok(Object.values(outcomes).every(n=>n>0));
  console.log("2000 RowTrail assignments · proved optima and shortages, rejected altered proofs.",outcomes);
}

// Independently enumerate the library's 96 inputs using one rule per
// visible decision. Do not read the planner's branch ids or masks here.
{
  const pd=source("pluraldeck","core.cjs");
  const example=name=>pd.decode(Buffer.from(read("pluraldeck",name+".json")));
  for(const [name,project] of [["original","locker"],["fixed","locker.compact"],["narrow","locker.narrow"]]){
    assert.deepEqual(pd.summary(pd.audit(example(project))),expected("pluraldeck-"+name));
  }
  const locker=example("locker"),all=[];
  for(const mode of ["locker","desk"])for(const pass of ["guest","member"])
    for(let books=1;books<=24;books++)all.push({mode,pass,books});
  const rules={en:new Intl.PluralRules("en"),pl:new Intl.PluralRules("pl")};
  function tally(rows){
    const paths=new Set();
    for(const {books,mode,pass} of rows){
      for(const [locale,plurals] of Object.entries(rules)){
        paths.add(locale+"/ready/"+plurals.select(books));
        paths.add(locale+"/collect/"+mode+"/"+plurals.select(books));
      }
      for(const language of ["pl","en","zh-CN"]){
        paths.add(language+"/collect/"+mode);
        paths.add(language+"/access/"+pass);
        if(pass==="member")paths.add(language+"/access/member/"+mode);
      }
    }
    return paths.size;
  }
  const verdicts=new Set();
  for(let i=0;i<768;i++){
    const pool=all.slice();
    for(let end=pool.length;end>1;end--){
      const j=rnd(end);
      [pool[j],pool[end-1]]=[pool[end-1],pool[j]];
    }
    const exclude=pool.splice(0,rnd(61));
    const tests=pool.slice(0,i%12===0?0:i%11===0?pool.length:rnd(15));
    const pins=tests.map((_,j)=>j+1).filter(()=>i%16===0||rnd(4)===0);
    const reached=tally(tests),possible=tally(pool);
    const minimum=i%3===0?33:possible,maximum=i%2===0?0:possible-reached;
    const group={...locker,tests,exclude,pins};
    for(const work of [0,1800000]){
      const run=pd.audit(group,{work}),counts=pd.summary(run);
      const actual=core.assess(input.group([processReport(counts)]),{icu:maximum,reach:minimum});
      assert.deepEqual(actual.rows.map(r=>r.value),[possible-reached,possible]);
      assert.deepEqual(actual.rows.map(r=>r.state),[possible-reached<=maximum?"passed":"over",possible>=minimum?"passed":"over"]);
      assert.equal(actual.rows[0].facts.excluded,33-possible);
      verdicts.add(actual.rows.map(r=>r.state).join("/"));
      for(const plan of ["append","compact"]){
        const rows=run.plans[plan].rows.map(r=>run.asObject(r.values));
        assert.equal(tally(rows),possible);
        assert.ok(rows.every(row=>!exclude.some(r=>r.mode===row.mode&&r.pass===row.pass&&r.books===row.books)));
      }
      assert.doesNotMatch(render.make(!!(i%2)).markdown(actual),/książ|locker|guest|collect|book[s]?|ready/);
    }
  }
  assert.equal(verdicts.size,4);
  const domains=Object.fromEntries(Array.from({length:12},(_,i)=>["q"+i,{from:0,to:5000}]));
  const huge={format:"pluraldeck/1",domains,
    messages:{en:{a:"{q0, plural, one {# book} other {# books}}"}}};
  const counts=pd.summary(pd.audit(huge));
  assert.equal(counts.combinations,(5001n**12n).toString());
  assert.equal(processReport(counts).value,2);
  console.log("1536 PluralDeck counts · all four outcomes, exact and bounded plans, plus a 45-digit domain.");
}

// Enumerate every subset of the eight notification settings. Derive
// expected effects from the three switches, not from the source reports.
{
  const pd=source("pluraldeck","core.cjs");
  const example=name=>pd.decode(Buffer.from(read("pluraldeck",name+".json")));
  const before=example("alerts.before"),after=example("alerts.after");
  for(const [name,earlier,later] of [
    ["original",before,after],["reviewed",before,example("alerts.review")],
    ["fixed",before,before],["scope",example("locker"),example("locker.narrow")]
  ]){
    const delta=pd.compare(earlier,later);
    assert.deepEqual(pd.deltaSummary(delta),expected("wording-"+name));
  }
  const states=[];
  for(const delivery of ["email","sms"])for(const receipts of ["email","sms"])for(const offers of ["email","sms"])
    states.push({delivery,receipts,offers});
  const results={passed:0,over:0,review:0};
  const missingCounts=Array(4).fill(0);
  for(let subset=0;subset<256;subset++){
    const tests=states.filter((_,i)=>subset&(1<<i));
    const seen=[false,false,false];
    let showing=0;
    for(const {delivery,receipts,offers} of tests){
      if(delivery!==receipts||delivery!==offers)showing++;
      seen[0]||=delivery!==receipts;
      seen[1]||=receipts!==offers;
      seen[2]||=offers!==delivery;
    }
    const unseen=seen.filter(x=>!x).length;
    missingCounts[unseen]++;
    const d=pd.deltaSummary(pd.compare(before,{...after,tests}));
    const signal=processReport(d);
    assert.deepEqual([signal.value,signal.facts.showing,signal.facts.add],[unseen,showing,Math.ceil(unseen/2)]);
    for(const limit of [0,1,3]){
      const result=core.assess(input.group([signal]),{wording:limit});
      assert.equal(result.verdict,unseen<=limit?"passed":"over");
      results[result.verdict]++;
    }
    // Same number of available states on each side, different members.
    // A relaxed limit must not turn this run green.
    const lost=states[subset%8],gained=states[(subset+1)%8];
    const changed=pd.compare({...before,tests:[],exclude:[gained]},
      {...after,tests:tests.filter(t=>t!==lost),exclude:[lost]});
    const v=pd.deltaSummary(changed);
    assert.equal(v.states.onlyBefore,"1");
    assert.equal(v.states.onlyAfter,"1");
    assert.equal(v.before.states,v.after.states);
    const data=core.assess(input.group([processReport(v)]),{wording:384});
    assert.equal(data.verdict,"review");
    assert.equal(data.rows[0].margin,null);
    results.review++;
  }
  assert.deepEqual(missingCounts,[216,36,0,4]);
  assert.deepEqual(results,{passed:724,over:44,review:256});
  console.log("256 notification suites · 1024 checks including 256 equal-sized scope changes.",results);
}
