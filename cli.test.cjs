"use strict";
const test=require("node:test"),a=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {spawnSync}=require("node:child_process");
const {createHash}=require("node:crypto");
const src=require("./src/input.js");
const build=require("./build.cjs");
const files=["rows","timing","coverage","tests","pixels","lighthouse"].map(n=>"examples/"+n+".json");
const policy="examples/limits.json",opts=[...files,"--limits",policy],marker="PRIVATE_REPORT_CONTENT";
function run(script,args,env={},cwd=__dirname){
  const r=spawnSync(process.execPath,[path.join(__dirname,script),...args],{
    env:{...env,...(process.platform==="win32"?{SystemRoot:process.env.SystemRoot}:{})},
    encoding:"utf8",timeout:12000,cwd});
  a.ifError(r.error);a.equal(r.signal,null);
  for(const channel of [r.stdout,r.stderr])a.ok(!channel.includes(marker));
  return r;
}
const cli=(...args)=>run("buildslip.cjs",args);
function temp(t){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"buildslip-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  return root;
}
function action(t){
  const dir=temp(t),root=path.join(dir,"repository with spaces");
  fs.mkdirSync(root);
  const paths=[...files,policy].map((f,i)=>{
    const raw=JSON.parse(fs.readFileSync(path.join(__dirname,f),"utf8"));
    if(f!==policy)raw.provenance=marker+"\n::error::injected";
    const file=marker+" "+i+".json";fs.writeFileSync(path.join(root,file),JSON.stringify(raw));return file;
  });
  const limits=paths.pop();
  const summary=path.join(dir,"summary"),output=path.join(dir,"output");
  const defaults={INPUT_REPORTS:paths.join("\r\n")+"\r\n",INPUT_LIMITS:limits,
    GITHUB_WORKSPACE:root,GITHUB_OUTPUT:output,GITHUB_STEP_SUMMARY:summary};
  const invoke=env=>run("action.cjs",[],{...defaults,...env},dir);
  return {dir,root,paths,limits,summary,output,invoke};
}
test("the standalone HTML is current and uses a single pinned script",()=>{
  const page=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");
  a.equal(build(),page);
  const scripts=[...page.matchAll(/<script id="runtime">([\s\S]*?)<\/script>/g)];
  a.equal(scripts.length,1);
  const digest=createHash("sha256").update(scripts[0][1]).digest("base64");
  a.ok(page.includes("script-src 'sha256-"+digest+"'"));
  a.ok(page.includes("connect-src 'none'"));
  a.doesNotMatch(page,/<script[^>]*\bsrc=|<link[^>]* href="https?:/i);
  a.equal(run("build.cjs",["--check"]).status,0);
});
test("real CLI output, Markdown, script-free HTML and missing limits",()=>{
  const p=cli(...opts);
  a.equal(p.status,0);a.equal(p.stderr,"");a.match(p.stdout,/Outside limit 2/);
  const zh=cli("--zh",...opts,"--check","--format","html");
  a.equal(zh.status,1);a.match(zh.stdout,/存在未达标项/);
  a.doesNotMatch(zh.stdout,/<script|<img|https?:\/\//i);
  const data=cli(...opts,"--format","json","--check");
  a.equal(data.status,1);a.equal(JSON.parse(data.stdout).counts.passed,4);
  const partial=cli(files[0],"--limits",policy,"--check","--format","json");
  a.equal(partial.status,1);a.equal(JSON.parse(partial.stdout).counts.missing,5);
  const unbudgeted=cli(...files,"--check");
  a.equal(unbudgeted.status,1);a.match(unbudgeted.stdout,/No limit 6/);
  a.equal(cli("--limits",policy,"--check").status,1);
});
test("draft a limits file and reuse the same measurements in a different order",t=>{
  const generated=cli(...files,"--format","limits");
  a.equal(generated.status,0);
  const data=JSON.parse(generated.stdout);
  a.deepEqual(data,{format:"buildslip-limits/1",maxLostTests:4,maxChangedRows:7,
    maxSpanIncreaseMs:430,maxChangedPixels:540,minLineCoverage:93.33,minPerformance:93});
  const file=path.join(temp(t),marker+".json");
  fs.writeFileSync(file,generated.stdout);
  const output=cli("--limits",file,...files.toReversed(),"--check","--format","json");
  a.equal(output.status,0);a.equal(JSON.parse(output.stdout).counts.passed,6);
  a.deepEqual(JSON.parse(cli(...opts,"--format","limits").stdout),require("./examples/limits.json"));
});
test("invalid calls, duplicate inputs, raw exports and unreadable files never emit partial reports",t=>{
  a.equal(cli("--help").status,0);
  const d=temp(t),bad=path.join(d,marker),large=bad+".big";
  fs.writeFileSync(bad,'{"title":"'+marker+'"}');
  fs.writeFileSync(large,"");fs.truncateSync(large,src.maxBytes+1);
  for(const args of [[],["--"+marker],["--limits"],["--limits","--zh"],[...files,files[0]],
    [files[0],files[0]],[...opts,"--format","limits","--check"],[...opts,"--format","weird"],
    [files[0],"--check","--check"],[files[0],policy],[files[0],"--limits",bad],
    [bad],[large],[d],[bad+".missing"]]){
    const p=cli(...args);a.equal(p.status,2);a.equal(p.stdout,"");a.match(p.stderr,/^BuildSlip · /);
  }
  a.match(cli(bad,"--zh").stderr,/报告/);
});
test("action receives multiline relative paths and emits only six fixed outputs and aggregate Markdown",t=>{
  const {invoke,summary,output}=action(t);
  fs.writeFileSync(summary,"Prior output\n");
  const p=invoke({INPUT_CHECK:"true",INPUT_LANGUAGE:"zh-CN"});
  a.equal(p.status,1);a.match(p.stderr,/^::error::/);
  a.equal(fs.readFileSync(output,"utf8"),"verdict=over\npassed=4\nover=2\nreview=0\nmissing=0\nunset=0\n");
  const report=fs.readFileSync(summary,"utf8");
  a.equal(report,"Prior output\n"+cli(...opts,"--zh").stdout+"\n");
  a.ok(!report.includes(marker)&&!report.includes("::error::"));
});
test("default action is informational, check mode requires explicit limits and a complete run",t=>{
  const {paths,invoke,output,root,limits}=action(t);
  a.equal(invoke({}).status,0);
  a.equal(invoke({INPUT_LIMITS:""}).status,0);
  a.match(fs.readFileSync(output,"utf8"),/verdict=unset/);
  a.equal(invoke({INPUT_LIMITS:"",INPUT_CHECK:"true"}).status,2);
  a.equal(invoke({INPUT_REPORTS:paths[0],INPUT_CHECK:"true"}).status,1);
  a.match(fs.readFileSync(output,"utf8"),/missing=5/);
  fs.writeFileSync(path.join(root,limits),cli(...files,"--format","limits").stdout);
  a.equal(invoke({INPUT_CHECK:"true"}).status,0);
  a.match(fs.readFileSync(output,"utf8"),/verdict=passed\npassed=6/);
});
test("action rejects unsupported runner inputs and paths outside the workspace without revealing names",t=>{
  const {dir,root,paths,invoke,summary,output}=action(t);
  const outside=path.join(dir,marker);
  fs.copyFileSync(path.join(root,paths[0]),outside);
  const wrong=[{INPUT_REPORTS:""},{INPUT_LANGUAGE:"other"},{INPUT_CHECK:"yes"},
    {INPUT_REPORTS:outside},{INPUT_LIMITS:"../"+marker},{INPUT_REPORTS:path.join(root,paths[0])},
    {GITHUB_WORKSPACE:""},{GITHUB_OUTPUT:""},{GITHUB_STEP_SUMMARY:""}];
  if(process.platform!=="win32"){
    fs.symlinkSync(outside,path.join(root,"link"));wrong.push({INPUT_REPORTS:"link"});
  }
  for(const env of wrong){
    const p=invoke(env);a.equal(p.status,2);a.match(p.stderr,/^::error::BuildSlip/);
    a.equal(p.stdout,"");a.ok(!fs.existsSync(summary)&&!fs.existsSync(output));
  }
});
