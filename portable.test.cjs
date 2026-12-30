"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {tmpdir}=require("node:os");
const {join}=require("node:path");
const fs=require("node:fs");
const {spawnSync}=require("node:child_process");
const build=require("./build-cli.cjs");
const entry="buildslip.cjs";
const source=join(__dirname,entry);
const builder=join(__dirname,"build-cli.cjs");
const run=(file,args,input="")=>{
  const r=spawnSync(process.execPath,[file,...args],{input,encoding:"utf8",timeout:15000,
    cwd:require("node:path").dirname(file)});
  assert.ifError(r.error);
  assert.equal(r.signal,null);
  return {status:r.status,stdout:r.stdout,stderr:r.stderr};
};
function portable(t){
  const root=fs.mkdtempSync(join(tmpdir(),"buildslip-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const app=join(root,entry);
  const first=run(builder,["--out",app]);
  assert.equal(first.status,0,first.stderr);
  assert.deepEqual(fs.readFileSync(app),build());
  return app;
}
test("a download is reproducible, verifies without running it and cannot overwrite a file",t=>{
  const app=portable(t);
  const body=fs.readFileSync(app,"utf8");
  assert.match(body,/MIT License/);
  assert.doesNotMatch(body,/\brequire\(\s*["']\.|\b__dirname\b|\beval\(/);
  assert.equal(run(builder,["--check",app]).status,0);
  assert.equal(run(builder,["--out",app]).status,2);
  fs.writeFileSync(app,body.slice(0,-1)+"x");
  assert.equal(run(builder,["--check",app]).status,1);
  assert.equal(run(builder,["--out",app]).status,2);
  assert.equal(fs.readFileSync(app,"utf8"),body.slice(0,-1)+"x");
});

const example=name=>join(__dirname,"examples",name);
const bytes=name=>fs.readFileSync(example(name+".json"));
const scenario=["tests","timing","pixels","rows","lighthouse","coverage"].map(n=>example(n+".json"));
const fromPipe=["--stdin","--max-held","2","--check"];
test("the six-report demo uses the same checks as the original reports and trusted limits",t=>{
  const app=portable(t);
  for(const flags of [[],["--zh","--check"],["--format","json"],["--format","html"]]){
    const expected=run(source,[...scenario,"--limits",example("limits.json"),...flags]);
    assert.equal(expected.status,flags.includes("--check")?1:0);
    assert.deepEqual(run(app,["--demo",...flags]),expected);
    assert.deepEqual(run(source,["--demo",...flags]),expected);
  }
  const patch=["--patch",example("change/shipping.diff"),"--line-report",example("change/current.info"),"--format","patch"];
  const original=run(source,patch);
  assert.equal(original.status,0,original.stderr);
  assert.deepEqual(run(app,patch),original);
});
test("one piped proof, three outcomes, exactly the same result as explicit files",t=>{
  const app=portable(t);
  for(const [name,verdict,loss] of [["booking","passed",2],["pinned","over",3],["blocked","review",null]]){
    const flags=["--format","json","--check"];
    const fromDisk=run(source,[example(name+".proof.json"),"--limits",example("merge-limits.json"),...flags]);
    assert.equal(fromDisk.status,verdict==="passed"?0:1);
    const body=bytes(name+".proof");
    for(const program of [source,app]){
      const pipe=run(program,["--stdin","--max-held","2",...flags],body);
      assert.deepEqual(pipe,fromDisk);
      const data=JSON.parse(pipe.stdout);
      assert.equal(data.verdict,verdict);
      assert.equal(data.rows[0].value,loss);
      assert.doesNotMatch(pipe.stdout,/Pine|Mira|units|choice|prices|slots|14:00/);
    }
  }
  const blocked=run(app,fromPipe,bytes("blocked.proof"));
  assert.match(blocked.stdout,/2 decisions, 1 available target\./);
  assert.equal(run(app,["--stdin","--max-held","0","--check"],bytes("booking.proof")).status,1);
  assert.equal(run(app,["--stdin","--max-held","100000","--check"],bytes("blocked.proof")).status,1);
  assert.equal(run(app,["--stdin","--max-held","2","--zh","--check"],bytes("booking.proof")).status,0);
});

test("a piped report can replace one file in a mixed review, with the same parser and caps",t=>{
  const app=portable(t);
  const flags=["--limits",example("limits.json"),"--format","json"];
  const control=run(source,[...scenario,...flags]);
  const both=run(app,[...scenario.slice(1),"--stdin",...flags],bytes("tests"));
  assert.deepEqual(both,control);
  assert.equal(JSON.parse(both.stdout).rows.length,6);
  assert.equal(run(app,["--stdin","--max-held","2","--check"],bytes("tests")).status,1);
  assert.equal(run(app,["--stdin",scenario[0]],bytes("tests")).status,2);
  const tooBig=Buffer.alloc(12*1024*1024+1,32);
  bytes("tests").copy(tooBig);
  assert.equal(run(app,["--stdin"],tooBig.subarray(0,-1)).status,0);
  const r=run(app,["--stdin"],tooBig);
  assert.equal(r.status,2);assert.match(r.stderr,/12 MiB/);
});

test("invalid proofs, overspecified policies and mixed demos never produce a green summary",t=>{
  const app=portable(t);
  const secret="PRIVATE_NOTE_876",
    valid=bytes("booking.proof"),mutated=JSON.parse(valid);
  mutated.loss=0;
  for (const data of ["","{}","{"+secret,Buffer.from([0xff]),valid.toString().repeat(2),
     JSON.stringify(mutated),valid.toString().replace('"loss":2','"loss":2,"loss":2'),
     bytes("merge-limits")]){
    const bad=run(app,fromPipe,data);
    assert.equal(bad.status,2);
    assert.equal(bad.stdout,"");
    assert.ok(!bad.stderr.includes(secret));
  }
  for(const args of [["--stdin","--stdin"],["--demo","--stdin"],["--demo",scenario[0]],
      ["--demo","--limits",example("limits.json")],["--demo","--max-held","2"],
      ["--stdin","--max-held","2","--limits",example("merge-limits.json")],["--max-held","2"],
      ["--stdin","--max-held","1.5"],["--stdin","--max-held","-1"],["--stdin","--max-held","100001"],
      ["--stdin","--max-held","2","--max-held","3"],["--stdin","--format","line-map"]]){
    const bad=run(app,args,valid);
    assert.equal(bad.status,2,String(args));
    assert.equal(bad.stdout,"");
  }
});
