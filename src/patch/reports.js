"use strict";
const PatchReports=((diff,input)=>{
  const {requireValue,integer}=diff;
  const {object}=input;
  const check=ok=>requireValue(ok,"report");
  const size=ok=>requireValue(ok,"size");
  const isLine=n=>Number.isSafeInteger(n)&&n>0&&n<=100000000;
  const id=s=>integer(s,"report",false);
  function label(s){
    check(typeof s==="string"&&s.length<=4096);
    return s.trim()?s:"";
  }

  // A single file may have multiple LCOV test records. Never collapse two
  // different raw paths to the same source after separator / root handling.
  function inventory(root){
    const files=new Map(),paths=new Map();
    const prefix=diff.prefix(root);
    let total=0,edges=0;
    function begin(name,repeat=false){
      const key=diff.normalized(name,prefix);
      if(files.has(key)){
        requireValue(repeat&&paths.get(key)===name,"repeatedPath");
        return files.get(key);
      }
      size(files.size<diff.maxFiles);
      const data=new Map();
      paths.set(key,name);files.set(key,data);
      return data;
    }
    function add(rows,line,state,context,checksum){
      check(isLine(line));
      size(++total<=diff.maxLines);
      let item=rows.get(line);
      if(item){
        check(state!=="excluded"&&item.state!=="excluded");
        if(item.checksum&&checksum)check(item.checksum===checksum);
        if(checksum)item.checksum=checksum;
        if(state==="covered")item.state=state;
      }else{
        item={state,checksum};
        rows.set(line,item);
      }
      if(state==="covered"&&context){
        item.labels??=new Set();
        for(const key of context){
          const value=label(key);
          if(!value)continue;
          size(++edges<=250000);
          item.labels.add(value);
        }
      }
    }
    return {begin,add,files};
  }

  function python(value,store){
    check(object(value.files)&&object(value.meta)&&typeof value.meta.version==="string");
    let covered=0,missed=0,excluded=0;
    const validate=(s,a,b,c)=>check(object(s)&&s.covered_lines===a&&s.missing_lines===b&&
      s.num_statements===a+b&&s.excluded_lines===c);
    for(const [name,data] of Object.entries(value.files)){
      check(object(data)&&Array.isArray(data.executed_lines)&&
        Array.isArray(data.missing_lines)&&Array.isArray(data.excluded_lines));
      const context=data.contexts??{};
      check(object(context));
      const rows=store.begin(name);
      for(const [state,values] of [["covered",data.executed_lines],
        ["missed",data.missing_lines],["excluded",data.excluded_lines]]){
        for(const line of values){
          check(!rows.has(line));
          const labels=Object.hasOwn(context,line)?context[line]:[];
          check(Array.isArray(labels));
          store.add(rows,line,state,labels);
        }
      }
      const a=data.executed_lines.length,b=data.missing_lines.length,c=data.excluded_lines.length;
      validate(data.summary,a,b,c);
      covered+=a;missed+=b;excluded+=c;
    }
    if(Object.hasOwn(value,"totals"))validate(value.totals,covered,missed,excluded);
  }

  function istanbul(value,store){
    // Istanbul's line measure is the maximum count at each statement start.
    // It is independent of branch and function counts and does not extend
    // a multi-line statement to every line between start and end.
    for(const [name,data] of Object.entries(value)){
      check(object(data)&&object(data.statementMap)&&object(data.s)&&data.path===name);
      const rows=store.begin(name);
      const entries=Object.entries(data.statementMap);
      check(entries.length===Object.keys(data.s).length);
      for(const [key,location] of entries){
        const n=data.s[key];
        check(Object.hasOwn(data.s,key)&&Number.isSafeInteger(n)&&n>=0&&
          isLine(location?.start?.line)&&isLine(location?.end?.line)&&
          location.end.line>=location.start.line);
        store.add(rows,location.start.line,n?"covered":"missed");
      }
    }
  }

  function lcov(text,store){
    let tn="",inTest=false,current=null,records=0;
    for(const s of diff.lines(text)){
      if(!s||s.startsWith("#"))continue;
      if(s.startsWith("TN:")){
        check(!current&&!inTest);
        tn=label(s.slice(3));inTest=true;
      }else if(s.startsWith("SF:")){
        check(!current);
        current={rows:store.begin(s.slice(3),true),seen:new Set(),hits:0};
        records++;
      }else if(s==="end_of_record"){
        check(!!current);
        if(Object.hasOwn(current,"LF"))check(current.LF===current.seen.size);
        if(Object.hasOwn(current,"LH"))check(current.LH===current.hits);
        current=null;tn="";inTest=false;
      }else{
        check(!!current);
        if(s.startsWith("DA:")){
          const fields=s.slice(3).split(",");
          check(fields.length===2||fields.length===3&&fields[2].length>0&&fields[2].length<=128);
          const n=id(fields[0]),hits=integer(fields[1],"report",true,Number.MAX_SAFE_INTEGER);
          check(!current.seen.has(n));
          current.seen.add(n);
          if(hits)current.hits++;
          store.add(current.rows,n,hits?"covered":"missed",tn?[tn]:undefined,fields[2]);
        }else if(/^(LF|LH):/.test(s)){
          const k=s.slice(0,2);
          check(!Object.hasOwn(current,k));
          current[k]=integer(s.slice(3),"report");
        }else{
          // Known non-line records. No branch or function score is inferred.
          check(/^(?:FN|FNDA|FNF|FNH|FNL|FNA|BRDA|BRF|BRH|VER|MCDC|MCDT|MCDH):/.test(s));
        }
      }
    }
    check(!current&&!inTest&&records>0);
  }

  function parse(bytes,root=""){
    const text=diff.read(bytes);
    const store=inventory(root);
    let kind;
    if(text.trimStart().startsWith("{")){
      const value=input.parse(bytes);
      check(object(value));
      if(object(value.files)&&object(value.meta)){
        python(value,store);
        kind="python";
      }else{
        istanbul(value,store);
        kind="istanbul";
      }
    }else{
      lcov(text,store);
      kind="lcov";
    }
    check(store.files.size>0);
    return {kind,files:store.files};
  }
  return Object.freeze({parse});
})(typeof module!=="undefined"&&module.exports?require("./diff.js"):PatchDiff,
   typeof module!=="undefined"&&module.exports?require("../input.js"):SlipInput);
if(typeof module!=="undefined"&&module.exports)module.exports=PatchReports;
