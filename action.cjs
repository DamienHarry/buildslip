"use strict";
const fs=require("node:fs");
const {collect}=require("./buildslip.cjs");
const {SlipError}=require("./src/input.js");
const report=require("./src/report.js");
function main(env){
  const {GITHUB_WORKSPACE:root,GITHUB_OUTPUT:output,GITHUB_STEP_SUMMARY:summary,
    INPUT_REPORTS:files="",INPUT_LIMITS:config="",INPUT_CHECK:check="false",INPUT_LANGUAGE:lang="en"}=env;
  const paths=files.split(/\r?\n/).map(path=>path.trim()).filter(Boolean);
  const patch=(env.INPUT_PATCH||"").trim(),lineReport=(env.INPUT_LINE_REPORT||"").trim();
  const coverageRoot=(env.INPUT_COVERAGE_ROOT||"").trim();
  if(!!patch!==!!lineReport||(!patch&&coverageRoot)||!root||!summary||!output||
    (!paths.length&&!patch)||!["true","false"].includes(check)||
    !["en","zh-CN"].includes(lang)||(check==="true"&&!config.trim()))throw Error();
  const {data}=collect(paths,config.trim(),root,patch?{patch,lineReport,coverageRoot}:undefined);
  const r=report.make(lang==="zh-CN");
  fs.appendFileSync(summary,r.markdown(data)+"\n","utf8");
  const fields={verdict:data.verdict,...data.counts};
  fs.appendFileSync(output,Object.entries(fields).map(([k,v])=>k+"="+v+"\n").join(""),"utf8");
  console.log("BuildSlip · "+r.breakdown(data));
  if(check==="true"&&data.verdict!=="passed"){
    console.error("::error::BuildSlip checks require attention. See the job summary.");
    return 1;
  }
  return 0;
}
if(require.main===module){
  try{process.exitCode=main(process.env);}
  catch(err){
    const msg=err instanceof SlipError?err.message:"Check action inputs, runner files and limits in check mode.";
    console.error("::error::BuildSlip · "+msg);process.exitCode=2;
  }
}
module.exports=main;
