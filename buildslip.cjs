#!/usr/bin/env node
"use strict";
const fs=require("node:fs"),path=require("node:path");
const input=require("./src/input.js"),core=require("./src/core.js"),report=require("./src/report.js");
const {need,SlipError}=input;
const patchCover=require("./src/patch/engine.js");
const help=[
  "Usage: node buildslip.cjs [REPORT.json ...] [options]",
  "",
  "Read up to twelve JSON reports. No network, package install or GitHub login.",
  "  --demo               Use only the six sample reports and limits",
  "  --stdin              Read one UTF-8 report from a pipe (12 MiB maximum)",
  "  --max-held N         Allow at most N held edits in a RowTrail proof",
  "                       Equivalent to a limits file with only maxHeldEdits",
  "  --limits FILE        Trusted BuildSlip limits, separate from report inputs",
  "  --format TYPE        markdown (default), json, html or limits",
  "  --patch FILE         Complete unified Git diff (text)",
  "  --line-report FILE   LCOV, coverage.py JSON or Istanbul coverage-final.json",
  "  --coverage-root DIR  Strip one exact path prefix in the line report",
  "  --format patch       Counts only, import into another BuildSlip review",
  "  --format line-map    Local review with file paths, line numbers and labels",
  "  --zh                 Chinese summary and input diagnostics",
  "  --check              Exit 1 unless every check has a limit and passes",
  "  --help               Show this help",
  "",
  "Use --format limits to draft missing thresholds from complete reports.",
  "Review the draft before using it. A draft never loosens an existing limit.",
  "Exit 2 on invalid input. Redirect only to a new output file."
].join("\n")+"\n";

function read(file,root,policy,raw=false){
  let fd;
  try{
    let target=file;
    if(root!==undefined){
      need(!!root&&!!file&&!path.isAbsolute(file),"file");
      const dir=fs.realpathSync(root);
      target=fs.realpathSync(path.resolve(dir,file));
      const rel=path.relative(dir,target);
      need(rel&&rel!==".."&&!rel.startsWith(".."+path.sep)&&!path.isAbsolute(rel),"file");
    }
    fd=fs.openSync(target,fs.constants.O_RDONLY|(fs.constants.O_NONBLOCK||0));
    const s=fs.fstatSync(fd);
    need(s.isFile(),"file");
    need(s.size<=(policy?65536:input.maxBytes),"size");
    const data=Buffer.alloc(s.size);
    for(let pos=0;pos<data.length;){
      const n=fs.readSync(fd,data,pos,data.length-pos,null);
      need(n>0,"file");
      pos+=n;
    }
    need(!fs.readSync(fd,Buffer.alloc(1),0,1,null),"file");
    return raw?data:input.parse(data,policy);
  }catch(e){throw e instanceof SlipError?e:new SlipError("file");}
  finally{if(fd!==undefined)fs.closeSync(fd);}
}
function collect(files,config,root,change,extra={}){
  const {piped,maxHeld,demo}=extra;
  need(files.length||config||change||piped||demo,"empty");
  need(files.length+Number(!!change)+Number(!!piped)<=input.maxFiles,"size");
  const sample=demo?require("./src/sample.cjs"):null;
  const limits=sample?core.limits(sample.limits):config?core.limits(read(config,root,true)):
    maxHeld!==undefined?core.limits({format:core.format,maxHeldEdits:maxHeld}):{};
  const signals=sample?sample.reports.map(value=>input.project(value)):
    files.map(file=>input.project(read(file,root,false)));
  if(piped)signals.push(input.project(input.parse(piped)));
  let local;
  if(change){
    const delta=read(change.patch,root,false,true);
    const covered=read(change.lineReport,root,false,true);
    try{local=patchCover.inspect(delta,covered,change.coverageRoot||"");}
    catch(e){throw e instanceof SlipError?e:new SlipError("patchInput");}
    signals.push(input.project(local.counts));
  }
  const reports=input.group(signals);
  return {limits,reports,data:core.assess(reports,limits),local};
}
function parseArgs(argv){
  const flags=new Set(),files=[];
  let type="markdown",config,rest=false,patch,lineReport,coverageRoot,maxHeld;
  for(let i=0;i<argv.length;i++){
    const arg=argv[i];
    if(!rest&&arg==="--"){rest=true;continue;}
    if(rest||!arg.startsWith("-")){files.push(arg);continue;}
    if(!["--format","--limits","--zh","--check","--patch","--line-report","--coverage-root",
      "--stdin","--max-held","--demo"].includes(arg)||flags.has(arg))throw Error();
    flags.add(arg);
    if(!["--zh","--check","--stdin","--demo"].includes(arg)){
      const token=argv[++i];
      if(!token||token.startsWith("-"))throw Error();
      if(arg==="--limits")config=token;
      else if(arg==="--max-held")maxHeld=core.fromText("merge",token);
      else if(arg==="--patch")patch=token;
      else if(arg==="--line-report")lineReport=token;
      else if(arg==="--coverage-root")coverageRoot=token;
      else type=token;
    }
  }
  const standalone=type==="patch"||type==="line-map";
  const stdin=flags.has("--stdin"),demo=flags.has("--demo");
  if(demo&&(stdin||config||files.length||patch||maxHeld!==undefined))throw Error();
  if(maxHeld!==undefined&&(config||standalone||(!stdin&&!files.length)))throw Error();
  if(!!patch!==!!lineReport||(!patch&&coverageRoot)||(!files.length&&!config&&!patch&&!stdin&&!demo)||
    (!standalone&&!["markdown","html","json","limits"].includes(type))||
    (type==="limits"&&flags.has("--check"))||
    (standalone&&(!patch||config||files.length||stdin||flags.has("--check"))))throw Error();
  const change=patch?{patch,lineReport,coverageRoot}:undefined;
  return {files,config,type,change,stdin,maxHeld,demo,zh:flags.has("--zh"),check:flags.has("--check")};
}
function lineMap(local){
  // Paths and LCOV test names may be referenced by many thousands of rows.
  // Cap repeated labels before serializing, even when both files are small.
  let size=0;
  const rows=[];
  for(const {name,line,state,labels} of local.rows){
    size+=name.length;
    for(const label of labels)size+=label.length;
    need(size<=8*1024*1024,"mapSize");
    rows.push({name,line,state,labels});
  }
  return {format:"buildslip-local/1",source:local.kind,context:local.context,rows};
}
async function readPipe(stream){
  if(stream.isTTY)throw new SlipError("file");
  const chunks=[];
  let length=0;
  for await(const chunk of stream){
    length+=chunk.length;
    need(length<=input.maxBytes,"size");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks,length);
}
async function main(args){
  if(args.length===1&&args[0]==="--help"){process.stdout.write(help);return 0;}
  const {files,config,type,zh,check,change,stdin,maxHeld,demo}=parseArgs(args);
  const piped=stdin?await readPipe(process.stdin):undefined;
  const {limits,reports,data,local}=collect(files,config,undefined,change,{piped,maxHeld,demo});
  const r=report.make(zh);
  const json=v=>JSON.stringify(v,null,2)+"\n";
  const result=type==="patch"?json(local.counts):
    type==="line-map"?json(lineMap(local)):
    type==="json"?json(data):type==="limits"?json(core.exportLimits(core.observed(reports,limits))):
    type==="html"?r.html(data):r.markdown(data);
  process.stdout.write(result);
  return check&&data.verdict!=="passed"?1:0;
}
if(require.main===module){
  const args=process.argv.slice(2);
  main(args).then(code=>{process.exitCode=code;}).catch(err=>{
    const zh=args.includes("--zh");
    const message=err instanceof SlipError?err.local(zh):zh?"请用 --help 核对参数。":"Check arguments with --help.";
    console.error("BuildSlip · "+message);process.exitCode=2;
  });
}
module.exports={collect,parseArgs};
