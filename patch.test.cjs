"use strict";
const test=require("node:test"),a=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {spawnSync}=require("node:child_process");
const diff=require("./src/patch/diff.js"),reports=require("./src/patch/reports.js");
const patch=require("./src/patch/engine.js"),src=require("./src/input.js");
const core=require("./src/core.js"),render=require("./src/report.js");
const sample=n=>fs.readFileSync(path.join(__dirname,"examples/change",n));
const delta=sample("shipping.diff"),lcov=sample("current.info"),py=sample("current.json");
const counts=JSON.parse(sample("counts.json"));
const utf=s=>Buffer.from(s),json=o=>utf(JSON.stringify(o));
const failure=(fn,key)=>a.throws(fn,e=>e.code===key);
const file=(p,hunks)=>utf("--- a/"+p+"\n+++ b/"+p+"\n"+hunks);
const line=(name,data,title="")=>utf("TN:"+title+"\nSF:"+name+"\n"+data+"end_of_record\n");
const read=v=>src.project(v);
const assess=(raw,min)=>core.assess({patch:read(raw)},min===null?{}:{patch:min}).rows[0];
const simple="@@ -0,0 +1,2 @@\n+a\n+b\n";
const marker="PRIVATE_CHANGE_254";
const keys=["covered","missed","excluded","unreported","unmatched"];

test("real pytest contexts and LCOV agree on the 11 additions including both gaps",()=>{
  for(const report of [lcov,py]){
    const x=patch.inspect(delta,report);
    a.deepEqual(x.counts,counts);
    a.deepEqual(keys.map(k=>x.rows.filter(r=>r.state===k).map(r=>r.line)),
      [[4,5,6,8,9,12,14],[10,13],[],[7,11],[]]);
    a.deepEqual(x.rows.map(r=>r.line),Array.from({length:11},(_,i)=>i+4));
  }
  const {context}=patch.inspect(delta,py);
  a.equal(context.labeled,7);
  a.equal(context.labels,3);
  a.equal(context.chosen.length,2);
  a.equal(context.mode,"exact");
  a.equal(patch.inspect(delta,lcov).context.mode,"none");
});

test("unified hunks count new-side coordinates and do not confuse source for headers",()=>{
  const data=file("src/a b.py","@@ -1,3 +1,4 @@ function\n x\n-old\n+++ x\n+@@ -0 +4 @@\n y\n"+
    "@@ -7 +7,0 @@\n-removed\n@@ -10,0 +11 @@\n+last\n\\ No newline at end of file\n");
  for(const bytes of [data,utf(data.toString().replaceAll("\n","\r\n"))]){
    const p=diff.parse(bytes);
    a.equal(p.removed,2);a.equal(p.hunks,3);
    a.deepEqual(p.files.get("src/a b.py"),[{line:2,text:"++ x"},{line:3,text:"@@ -0 +4 @@"},{line:11,text:"last"}]);
  }
  const noNewline=file("f","@@ -1 +1 @@\n-a\n\\ No newline at end of file\n+new\n\\ No newline at end of file");
  a.equal(diff.parse(noNewline).added,1);
});

test("new, deleted, renamed, quoted multi-byte names and a binary-only change",()=>{
  const text='diff --git a/x b/x\nnew file mode 100644\n--- /dev/null\n+++ "b/\\346\\265\\267.py"\n'+simple+
    'diff --git a/source b/target\nsimilarity index 80%\nrename from source\nrename to target\n'+
    '--- a/source\n+++ b/target\n@@ -0,0 +1 @@\n+new\n'+
    'diff --git a/remove b/remove\ndeleted file mode 100644\n--- a/remove\n+++ /dev/null\n@@ -1 +0,0 @@\n-old\n'+
    'diff --git a/image b/image\nBinary files a/image and b/image differ\n';
  const p=diff.parse(utf(text));
  a.deepEqual([...p.files.keys()],["海.py","target"]);
  a.equal(p.binaryFiles,1);a.equal(p.removed,1);
  const x=patch.compare(p,reports.parse(line("海.py","DA:1,1\nDA:2,1\n")));
  a.equal(x.counts.unmatched,1);a.equal(x.counts.unmatchedFiles,1);
  a.deepEqual(assess(x.counts,0).reasons,["binaryPatch","fileGap"]);
  const deletion=diff.parse(utf("--- a/foo\n+++ /dev/null\n@@ -1 +0,0 @@\n-z\n"));
  a.deepEqual(assess(patch.compare(deletion,reports.parse(lcov)).counts,0).reasons,["noPatch"]);
});
test("malformed hunks, unsafe ambiguity, invalid encoding and excess data stay out of budgets",()=>{
  for(const h of ["","@@@ -1 +1 @@\n-a\n+b\n","@@ -1 +1 @@\n-a\n","@@ -2 +8 @@\n-a\n+b\n",
    "@@ -0,0 +1 @@\n+ok\n+extra\n","@@ -0,0 +1 @@\n+ok\n@@ -0,0 +1 @@\n+x\n",
    "@@ -0,0 +1,3 @@\n+x\n+y\n","@@ -9 +9 @@\n-unfinished","@@ -1 +1 @@\nx\n"]){
    failure(()=>diff.parse(file("f",h)),"diff");
  }
  failure(()=>diff.parse(utf("diff --cc f\n@@@ a b @@@\n")),"combined");
  failure(()=>diff.parse(Buffer.concat([file("a",simple),file("a",simple)])),"repeatedPath");
  for(const name of ["../update","a//b","/private","a/../b","C:/repo","a\\b"]){
    failure(()=>diff.parse(file(name,simple)),"path");
  }
  for(const bad of [Buffer.of(255),Buffer.of(0)])failure(()=>diff.parse(bad),"utf8");
  failure(()=>diff.parse(utf("x".repeat(12*1024*1024+1))),"size");
  failure(()=>diff.parse(file("a","@@ -0,0 +1,100001 @@\n"+"+x\n".repeat(100001))),"size");
});

test("no basename fallback, Windows root strips by component, aliases are errors",()=>{
  const d=file("app/mod.py",simple);
  for(const [name,root] of [["C:\\work\\app\\mod.py","C:\\work"],["/root/app/mod.py","/root/"],["./app/mod.py",""]]){
    const v=patch.inspect(d,line(name,"DA:1,1\nDA:2,0\n"),root);
    a.equal(v.counts.covered,1);a.equal(v.counts.missed,1);
  }
  for(const path of ["/rooted/app/mod.py","App/mod.py","other/mod.py"]){
    const v=patch.inspect(d,line(path,"DA:1,1\n"),"/root");
    a.equal(v.counts.unmatched,2);a.equal(assess(v.counts,0).state,"review");
  }
  failure(()=>reports.parse(Buffer.concat([line("/abc/x","DA:1,1\n"),line("x","DA:1,1\n")]),"/abc"),"repeatedPath");
});

test("LCOV merges same-source runs, honors test names and rejects inconsistent records",()=>{
  const first=line("app","DA:1,0,check1\nDA:2,3\nLF:2\nLH:1\n","a");
  const second=line("app","DA:1,1,check1\nDA:2,0\nLF:2\nLH:1\n","b");
  const x=patch.inspect(file("app",simple),Buffer.concat([first,second]));
  a.equal(x.counts.covered,2);a.deepEqual(x.context.chosen,["a","b"]);
  failure(()=>reports.parse(Buffer.concat([first,line("app","DA:1,2,different\n")])),"report");
  for(const body of ["DA:0,1\n","DA:1,-1\n","DA:1,2\nLF:2\n","DA:1,0\nLH:1\n","DA:1,1\nDA:1,0\n",
    "DA:1,1\nLH:1\nLH:1\n","DA:2,3,extra,junk\n","DA:1,not-known\n","other\n"]){
    failure(()=>reports.parse(line("src/x",body)),"report");
  }
  failure(()=>reports.parse(utf("SF:src/a\nDA:1,1\n")),"report");
  failure(()=>reports.parse(utf("TN:missing-file\n")),"report");
});

test("coverage.py distinguishes explicit exclusions and validates line partitions",()=>{
  const v=JSON.parse(py);
  const item=v.files["app/delivery.py"];
  item.excluded_lines.push(7);
  item.summary.excluded_lines=v.totals.excluded_lines=1;
  a.equal(patch.inspect(delta,json(v)).counts.excluded,1);
  item.excluded_lines.push(6);
  failure(()=>reports.parse(json(v)),"report");
  for(const change of [x=>x.totals.covered_lines++,x=>x.files["app/delivery.py"].missing_lines.push(12),
    x=>x.files["app/delivery.py"].contexts[4]=[false],x=>x.files["app/delivery.py"].summary.num_statements--]){
    const sample=JSON.parse(py);change(sample);
    failure(()=>reports.parse(json(sample)),"report");
  }
  failure(()=>reports.parse(utf('{"files":{},"f\\u0069les":{},"meta":{}}')),"repeated");
});
test("Istanbul merges starts on one line and does not infer execution on following lines",()=>{
  const data={"/repo/f":{path:"/repo/f",statementMap:{
    0:{start:{line:1},end:{line:3}},1:{start:{line:1},end:{line:1}},2:{start:{line:3},end:{line:3}}},
    s:{0:0,1:1,2:0}}};
  const x=patch.inspect(file("f","@@ -0,0 +1,3 @@\n+one\n+two\n+three\n"),json(data),"/repo");
  a.equal(x.kind,"istanbul");
  a.deepEqual(x.rows.map(r=>r.state),["covered","unreported","missed"]);
  delete data["/repo/f"].s[2];
  failure(()=>reports.parse(json(data)),"report");
});

test("all thresholds agree with both ends of the coverage interval, including ties",()=>{
  const r=read(counts);
  a.deepEqual([r.value,r.facts.low,r.facts.high],[77.77,63.63,81.81]);
  for(const [threshold,state,margin] of [[0,"passed",63.63],[60,"passed",3.63],[63.63,"passed",0],
    [63.64,"review",null],[80,"review",null],[81.81,"review",null],[81.82,"over",-0.01],[90,"over",-8.19],
    [null,"unset",null]]){
    const row=assess(counts,threshold);
    a.deepEqual([row.state,row.margin],[state,margin]);
    a.deepEqual(row.reasons,state==="review"?["interval"]:[]);
  }
  a.deepEqual(core.observed({patch:r}),{});
  a.deepEqual(core.observed({patch:read({...counts,excluded:2,unreported:0})}),{patch:77.77});
  a.deepEqual(core.limits(core.exportLimits({patch:80})),{patch:80});
  a.deepEqual(read(counts),r);
});

test("count-only imports cross-check file and line totals and reject unknown fields",()=>{
  for(const bad of [{covered:8},{missed:-1},{files:0},{files:12},{unmatchedFiles:1},
    {unmatched:1,covered:6},{added:4.5},{binary:10001},{labels:[marker]},{excluded:"0"}]){
    failure(()=>read({...counts,...bad}),"invalid");
  }
  const unknown={...counts,added:2,unreported:2,covered:0,missed:0};
  a.equal(assess(unknown,0).state,"review");
  a.equal(assess({...counts,unreported:0,excluded:2},77.77).state,"passed");
  a.equal(assess({...counts,unreported:0,excluded:2},77.78).state,"over");
});

test("LCOV branch hits never override a zero DA count at the same line",()=>{
  const v=patch.inspect(file("f",simple),line("f","BRDA:2,0,0,3\nDA:1,4\nDA:2,0\nLH:1\nLF:2\n"));
  a.equal(v.counts.missed,1);
  a.equal(v.rows[1].line,2);
});

test("thresholds agree with all plausible completions in 900 generated inventories",()=>{
  let seed=974210;
  const pick=n=>(seed=(Math.imul(seed,22695477)+1)>>>0)%n;
  for(let i=0;i<900;i++){
    const covered=pick(40),missed=pick(40)+1,unreported=pick(13),excluded=pick(7);
    const limit=pick(10001)/100;
    const row=assess({...counts,covered,missed,unreported,excluded,added:covered+missed+unreported+excluded},limit);
    const decisions=new Set();
    for(let a=0;a<=unreported;a++)for(let b=0;b<=unreported-a;b++){
      // a of the unknown lines executed, b missed, the rest non-executable.
      const pct=Math.floor((covered+a)*1e4/(covered+missed+a+b))/100;
      decisions.add(pct>=limit);
    }
    a.equal(row.state,decisions.size===2?"review":decisions.has(true)?"passed":"over");
    if(row.state==="review")a.equal(row.margin,null);
  }
});
test("600 small context sets agree with exhaustive enumeration, never cover missed lines",()=>{
  let seed=872126;
  const pick=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>7)%n;
  for(let t=0;t<600;t++){
    const n=1+pick(8);
    const labels=Array.from({length:n},(_,i)=>"x:"+i);
    const rows=Array.from({length:1+pick(21)},()=>({state:"covered",labels:labels.filter(()=>pick(3)===0)}));
    rows.push({state:"missed",labels:["unrelated"]});
    const actual=patch.select(rows);
    const targets=rows.filter(r=>r.state==="covered"&&r.labels.length);
    const reaches=chosen=>targets.every(r=>r.labels.some(s=>chosen.includes(s)));
    let best=n;
    for(let m=0;m<(1<<n);m++){
      const choice=labels.filter((_,i)=>m&(1<<i));
      if(choice.length<best&&reaches(choice))best=choice.length;
    }
    a.ok(reaches(actual.chosen));
    a.equal(actual.labeled,targets.length);
    a.equal(actual.chosen.length,best);
    a.ok(!actual.chosen.includes("unrelated"));
  }
  const rows=Array.from({length:40},(_,i)=>({state:"covered",labels:["t"+i,"all"]}));
  const v=patch.select(rows);
  a.equal(v.mode,"greedy");a.deepEqual(v.chosen,["all"]);
  a.equal(patch.select([{state:"covered",labels:Array.from({length:4097},(_,i)=>String(i))}]).mode,"many");
});

function scenario(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"slip-patch-"));
  const root=path.join(dir,"local repo");
  fs.mkdirSync(root);
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const write=(file,s)=>fs.writeFileSync(path.join(root,file),s);
  const body=delta.toString().replaceAll("app/delivery.py",marker+".py").replace("return cost","return SAFE_SOURCE_SENTINEL");
  write("change.diff",body);
  write("run.json",py.toString().replaceAll("app/delivery.py",marker+".py").replaceAll("tests/test_fee.py","PRIVATE_CONTEXT"));
  write("counts.json",JSON.stringify(counts));
  write("limits.json",sample("limits.json"));
  const exec=(file,args,env={})=>spawnSync(process.execPath,[path.join(__dirname,file),...args],
    {cwd:root,encoding:"utf8",timeout:12000,env:{...(process.platform==="win32"?{SystemRoot:process.env.SystemRoot}:{}),...env}});
  const cmd=["--patch","change.diff","--line-report","run.json"];
  const cli=(...args)=>exec("buildslip.cjs",args);
  const summary=path.join(dir,"summary"),output=path.join(dir,"output");
  const action=values=>exec("action.cjs",[],{GITHUB_STEP_SUMMARY:summary,GITHUB_OUTPUT:output,
    GITHUB_WORKSPACE:root,INPUT_PATCH:"change.diff",INPUT_LINE_REPORT:"run.json",INPUT_CHECK:"true",
    INPUT_LIMITS:"limits.json",...values});
  return {root,dir,write,cli,cmd,action,summary,output};
}
function clean(s){a.doesNotMatch(s,/PRIVATE_CHANGE_254|PRIVATE_CONTEXT|SAFE_SOURCE_SENTINEL|test_express/);}

test("patch CLI keeps the line map local and the portable count report small",t=>{
  const {cli,cmd}=scenario(t);
  const ag=cli(...cmd,"--format","patch");
  a.equal(ag.status,0);
  a.deepEqual(JSON.parse(ag.stdout),counts);
  const body=cli(...cmd,"--format","line-map");
  a.equal(body.status,0);
  a.match(body.stdout,/PRIVATE_CONTEXT/);a.match(body.stdout,/PRIVATE_CHANGE_254/);
  a.doesNotMatch(body.stdout,/SAFE_SOURCE_SENTINEL|second label/);
  a.equal(JSON.parse(body.stdout).context.chosen.length,2);
  for(const fmt of ["json","html","markdown"]){
    const args=["--format",fmt,"--check","--limits","limits.json"];
    const raw=cli(...cmd,...args);
    const portable=cli("counts.json",...args);
    a.equal(raw.status,1);a.equal(portable.status,1);
    a.equal(raw.stdout,portable.stdout);
    clean(raw.stdout+raw.stderr);
    if(fmt!=="json")a.match(raw.stdout,/63.63–81.81%/);
  }
  for(const args of [["--patch","change.diff"],["--line-report","run.json"],
    ["--coverage-root","f","counts.json"],[...cmd,"--format","line-map","--check"],
    [...cmd,"counts.json"],[...cmd,"--format","patch","--limits","limits.json"],
    ["--patch","change.diff","--line-report",marker]]){
    const r=cli(...args);
    a.equal(r.status,2);a.equal(r.stdout,"");clean(r.stderr);
  }
});

test("workspace Action consumes patch inputs without writing names, labels or source to runners",t=>{
  const {dir,root,action,summary,output,write}=scenario(t);
  const first=action({INPUT_LANGUAGE:"zh-CN"});
  a.equal(first.status,1);
  const read=n=>fs.readFileSync(n,"utf8");
  a.match(read(summary),/新增行覆盖率/);
  a.match(read(output),/verdict=review/);
  clean(first.stdout+first.stderr+read(summary)+read(output));
  write("limits.json",json({format:"buildslip-limits/1",minPatchCoverage:60}));
  a.equal(action({}).status,0);
  a.match(read(output),/verdict=passed\npassed=1/);
  fs.writeFileSync(path.join(dir,marker),py);
  for(const bad of [{INPUT_LINE_REPORT:""},{INPUT_PATCH:""},{INPUT_PATCH:"../"+marker},
    {INPUT_LINE_REPORT:path.join(root,"run.json")},{INPUT_REPORTS:"counts.json"},
    {INPUT_COVERAGE_ROOT:"../"+marker},{INPUT_LIMITS:""}]){
    const note=read(summary),out=read(output),r=action(bad);
    a.equal(r.status,2);clean(r.stderr+r.stdout);
    a.equal(read(summary),note);a.equal(read(output),out);
  }
});

test("the optional patch combines with all six existing checks without changing the sample",()=>{
  const inputs=["tests","timing","pixels","rows","lighthouse","coverage"].map(n=>
    read(JSON.parse(fs.readFileSync(path.join(__dirname,"examples",n+".json")))));
  const rules=JSON.parse(fs.readFileSync(path.join(__dirname,"examples/limits.json")));
  const original=core.assess(src.group(inputs),core.limits(rules));
  const combined=core.assess(src.group([...inputs,read(counts)]),core.limits({...rules,minPatchCoverage:80}));
  a.equal(combined.rows.length,7);a.equal(combined.verdict,"review");
  a.deepEqual(combined.rows.slice(0,6),original.rows);
  a.match(render.make().markdown(combined),/Patch coverage/);
  a.match(render.make(true).html(combined),/未列出的行可能改变结论/);
});

test("prefix suggestions are never applied automatically, partial and ambiguous roots have no hint",()=>{
  const d=Buffer.concat([file("a/x",simple),file("b/y",simple)]);
  const pathPair=root=>Buffer.concat(["a/x","b/y"].map(name=>line(root+name,"DA:1,1\n")));
  const source=pathPair("/private/work/");
  const item=patch.inspect(d,source);
  a.equal(item.prefix,"/private/work/");
  a.equal(item.counts.unmatchedFiles,2);
  a.equal(patch.inspect(d,source,item.prefix).counts.unmatched,0);
  a.equal(patch.inspect(d,Buffer.concat([source,pathPair("/other/")])).prefix,null);
  a.equal(patch.inspect(d,line("/private/work/a/x","DA:1,1\n")).prefix,null);
  a.equal(patch.inspect(d,Buffer.concat([source,line("a/x","DA:1,1\n")])).prefix,null);
  a.doesNotMatch(JSON.stringify(item.counts),/private/);
});

test("a large repeated label cannot expand a bounded line report without limit",t=>{
  const {write,cli,cmd}=scenario(t);
  const n=2300;
  write("change.diff",file("f","@@ -0,0 +1,"+n+" @@\n"+"+y\n".repeat(n)));
  write("run.json",line("f",Array.from({length:n},(_,i)=>"DA:"+(i+1)+",2\n").join(""),"p".repeat(4096)));
  const packed=cli(...cmd,"--format","patch");
  a.equal(packed.status,0);a.equal(JSON.parse(packed.stdout).covered,n);
  const map=cli(...cmd,"--format","line-map");
  a.equal(map.status,2);a.equal(map.stdout,"");a.match(map.stderr,/too large/);
});
