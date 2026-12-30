"use strict";
const {join}=require("node:path");
const fs=require("node:fs");
const {createHash}=require("node:crypto");
const read=name=>fs.readFileSync(join(__dirname,name),"utf8").replace(/\r\n/g,"\n").trimEnd();
const names=["tests","timing","pixels","rows","lighthouse","coverage"];
function build(){
  const files=names.map(n=>JSON.parse(read("examples/"+n+".json")));
  const limits=JSON.parse(read("examples/limits.json"));
  const sample=JSON.stringify({files,limits}).replaceAll("<","\\u003c");
  const cases=Object.fromEntries(["booking","pinned","blocked","desk"].map(name=>
    [name,JSON.parse(read("examples/"+name+".proof.json"))]));
  const mergeExample=JSON.stringify({cases,limits:JSON.parse(read("examples/merge-limits.json"))})
    .replaceAll("<","\\u003c");
  const icuExample=JSON.stringify({
    cases:Object.fromEntries(["original","narrow","fixed"].map(key=>[key,JSON.parse(read("examples/pluraldeck-"+key+".json"))])),
    limits:JSON.parse(read("examples/icu-limits.json"))
  }).replaceAll("<","\\u003c");
  const wordingExample=JSON.stringify({
    cases:Object.fromEntries(["original","reviewed","fixed","scope"].map(key=>[key,JSON.parse(read("examples/wording-"+key+".json"))])),
    limits:JSON.parse(read("examples/wording-limits.json"))
  }).replaceAll("<","\\u003c");
  const lagExample=JSON.stringify({report:JSON.parse(read("examples/lag.json")),
    limits:JSON.parse(read("examples/lag-limits.json"))}).replaceAll("<","\\u003c");
  const npmExample=JSON.stringify({report:JSON.parse(read("examples/npm.json")),
    limits:JSON.parse(read("examples/npm-limits.json"))}).replaceAll("<","\\u003c");
  const patchExample=JSON.stringify({diff:read("examples/change/shipping.diff")+"\n",
    report:read("examples/change/current.json")}).replaceAll("<","\\u003c");
  const script=["\n/*\n"+read("LICENSE")+"\n*/","(()=>{",'"use strict";',
    read("src/input.js"),read("src/core.js"),read("src/report.js"),
    read("src/patch/diff.js"),read("src/patch/reports.js"),read("src/patch/engine.js"),
    "const sample="+sample+";", "const mergeSample="+mergeExample+";", "const icuSample="+icuExample+";", "const wordingSample="+wordingExample+";", "const npmSample="+npmExample+";", "const lagSample="+lagExample+";", "const patchSample="+patchExample+";",
    read("src/app.js"),read("src/patch/ui.js"),"})();\n"].join("\n");
  const css=read("src/style.css")+"\n"+read("src/patch/panel.css")+"\n"+read("src/proof.css");
  if(/<\/script/i.test(script)||/<\/style/i.test(css))throw Error("Unexpected closing tag.");
  const data={PATCH:read("src/patch/panel.html"),CSS:css,CODE:script,HASH:createHash("sha256").update(script).digest("base64")};
  return read("src/index.html").replace(/@@([A-Z]+)@@/g,(_,key)=>{
    if(!Object.hasOwn(data,key))throw Error("Unknown placeholder "+key);
    return data[key];
  })+"\n";
}
if(require.main===module){
  const page=build();
  if(process.argv.includes("--check")){
    if(read("index.html")+"\n"!==page)throw Error("Rebuild index.html with node build.cjs.");
  }else fs.writeFileSync(join(__dirname,"index.html"),page);
}
module.exports=build;
