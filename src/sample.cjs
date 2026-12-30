"use strict";
// Trusted synthetic reports for --demo. Real inputs always use the strict parser.
const fs=require("node:fs");
const {join}=require("node:path");
function fixture(name){
  return JSON.parse(fs.readFileSync(join(__dirname,"../examples",name+".json"),"utf8"));
}
module.exports={reports:["tests","timing","pixels","rows","lighthouse","coverage"].map(fixture),
  limits:fixture("limits")};
