"use strict";
// Parse text hunks, never filenames as instructions. The hunk cursors decide
// whether +++ is a file header or an ordinary line that begins with "++".
const PatchDiff=(()=>{
  const maxBytes=12*1024*1024;
  const maxAdded=100000, maxFiles=10000, maxLines=500000;
  function requireValue(value,code="diff"){
    if(!value)throw Object.assign(new Error(code),{code});
  }
  function read(bytes){
    requireValue(bytes instanceof Uint8Array && bytes.byteLength<=maxBytes,"size");
    let text;
    try{text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
    catch{requireValue(false,"utf8");}
    requireValue(!text.includes("\0"),"utf8");
    return text;
  }
  function lines(text){
    let count=1;
    for(let i=0;i<text.length;i++)if(text.charCodeAt(i)===10)count++;
    requireValue(count<=maxLines+1,"size");
    const rows=text.split("\n");
    if(rows[rows.length-1]==="")rows.pop();
    return rows.map(s=>s.endsWith("\r")?s.slice(0,-1):s);
  }
  function integer(s,code="diff",zero=true,max=100000000){
    const n=Number(s);
    requireValue(/^(0|[1-9][0-9]*)$/.test(s)&&Number.isSafeInteger(n)&&n<=max&&(zero||n>0),code);
    return n;
  }
  // Git's core.quotePath surrounds special names with quotes and emits UTF-8
  // bytes as octal escapes. Forbid control characters even after unquoting.
  function pathFromHeader(s){
    s=s.split("\t",1)[0];
    requireValue(s.length>0&&s.length<=16384,"path");
    if(!s.startsWith('"'))return s;
    requireValue(s.length>=2&&s.endsWith('"'),"path");
    const bytes=[],enc=new TextEncoder();
    let start=1;
    for(let i=1;i<s.length-1;i++){
      requireValue(s[i]!=='"',"path");
      if(s[i]!=="\\")continue;
      if(i>start)bytes.push(...enc.encode(s.slice(start,i)));
      i++;
      requireValue(i<s.length-1,"path");
      if(s[i]==='"'||s[i]==="\\")bytes.push(s.charCodeAt(i));
      else{
        const oct=s.slice(i,i+3);
        requireValue(/^[0-3][0-7]{2}$/.test(oct),"path");
        bytes.push(parseInt(oct,8));i+=2;
      }
      start=i+1;
    }
    if(s.length-1>start)bytes.push(...enc.encode(s.slice(start,-1)));
    try{return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(Uint8Array.from(bytes));}
    catch{requireValue(false,"path");}
  }
  function path(value,report=false){
    requireValue(typeof value==="string"&&value.length>0&&value.length<=4096&&
      !/[\u0000-\u001F\u007F\uD800-\uDFFF]/u.test(value),"path");
    // Report files often originate on Windows. A backslash in a Git path
    // can be a literal Unix filename, so that ambiguous case is refused.
    if(report)value=value.replaceAll("\\","/");
    else requireValue(!value.includes("\\"),"path");
    if(value.startsWith("./"))value=value.slice(2);
    const abs=value.startsWith("/")||/^[A-Za-z]:\//.test(value);
    requireValue(report||!abs,"path");
    if(/^[A-Za-z]:/.test(value))requireValue(abs,"path");
    const parts=value.replace(/^(?:[A-Za-z]:)?\//,"").split("/");
    requireValue(!parts.some(k=>k===""||k===".."||k==="."),"path");
    return value;
  }
  function prefix(s){
    if(!s)return "";
    if(s==="/"||/^[a-zA-Z]:[\\/]$/.test(s))return s.replaceAll("\\","/");
    return path(s.replace(/[\\/]$/,""),true)+"/";
  }
  function normalized(s,root){
    const raw=path(s,true);
    if(!root||!raw.startsWith(root))return raw;
    return path(raw.slice(root.length));
  }

  function parse(bytes){
    const rows=lines(read(bytes));
    const files=new Map(),seen=new Set();
    let sections=0,binaryFiles=0,removed=0,added=0,hunks=0,metadata=false;
    let i=0;
    const peek=()=>rows[i]||"";
    const check=b=>requireValue(b);
    // A section can carry only a rename, mode or other recognized metadata.
    // Never silently skip malformed hunk headers or unrelated input.
    while(i<rows.length){
      const s=rows[i++];
      if(s.startsWith("diff --git ")){metadata=true;continue;}
      if(s.startsWith("diff --cc ")||s.startsWith("diff --combined ")||s==="GIT binary patch")
        requireValue(false,"combined");
      if(metadata&&/^(?:index [0-9a-f]+\.\.[0-9a-f]+(?: [0-7]{6})?|(?:new file|deleted file|old|new) mode [0-7]{6}|(?:dis)?similarity index [0-9]{1,3}%|(?:rename|copy) (?:from|to) .+)$/.test(s))continue;
      if(metadata&&/^Binary files .+ differ$/.test(s)){
        binaryFiles++;metadata=false;
        requireValue(binaryFiles<=maxFiles,"size");continue;
      }
      check(s.startsWith("--- ")&&peek().startsWith("+++ "));
      const minus=pathFromHeader(s.slice(4));
      const plus=pathFromHeader(rows[i++].slice(4));
      const deletion=plus==="/dev/null",creation=minus==="/dev/null";
      check(!deletion||!creation);
      const standard=(creation||minus.startsWith("a/"))&&(deletion||plus.startsWith("b/"));
      const clean=p=>path(standard?p.slice(2):p);
      if(!creation)clean(minus);
      const filename=deletion?null:clean(plus);
      if(filename!==null){
        requireValue(!seen.has(filename),"repeatedPath");
        seen.add(filename);
      }
      const changes=[];
      metadata=false;
      requireValue(++sections<=maxFiles,"size");
      let priorOld=0,priorNew=0,count=0;
      while(peek().startsWith("@@")){
        const h=/^@@ -([0-9]+)(?:,([0-9]+))? \+([0-9]+)(?:,([0-9]+))? @@(?: .*)?$/.exec(rows[i++]);
        check(h);
        const a=integer(h[1]),b=integer(h[3]);
        let left=integer(h[2]??"1"),right=integer(h[4]??"1");
        check((left||right)&&(!left||a)&&(!right||b));
        if(deletion)check(!right&&b===0);
        if(creation)check(!left&&a===0);
        const oldBase=left?a-1:a,newBase=right?b-1:b;
        check(oldBase>=priorOld&&newBase>=priorNew&&oldBase+left<=100000000&&newBase+right<=100000000);
        // For complete Git diffs the unmodified gap on both sides is equal.
        check(oldBase-priorOld===newBase-priorNew);
        priorOld=oldBase+left;priorNew=newBase+right;
        hunks++;count++;
        let next=b;
        while(left||right){
          check(i<rows.length);
          const row=rows[i++],kind=row[0];
          if(kind==="+"){
            check(right>0&&!deletion);
            requireValue(++added<=maxAdded,"size");
            changes.push({line:next++,text:row.slice(1)});
            right--;
          }else if(kind==="-"){
            check(left>0);
            removed++;left--;
          }else if(kind===" "){
            check(left>0&&right>0);left--;right--;next++;
          }else check(false);
          if(peek()==="\\ No newline at end of file")i++;
        }
      }
      check(count>0);
      if(changes.length)files.set(filename,changes);
    }
    check(hunks||binaryFiles);
    return {files,added,removed,binaryFiles,hunks};
  }
  return Object.freeze({read,lines,integer,requireValue,maxBytes,maxAdded,maxFiles,maxLines,
    path,prefix,normalized,parse});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=PatchDiff;
