// The patch view retains raw file data only while it is open. Transferring
// a measurement copies a validated counts object and an optional limit.
const patchDesk=(()=>{
  const labels={
    back:["Back to review","返回审查单"],demo:["Try example","载入示例"],clear:["Clear files","清空文件"],
    sample:["Example","示例"],title:["Which new lines did tests reach?","哪些新增行被执行过？"],
    intro:["Open a Git diff and one line report from the same revision.","同时打开同一版本的 Git 差异与一份逐行覆盖率报告。"],
    paths:["Path prefix","路径前缀"],open:["Open file pair","打开两个文件"],
    prefix:["Prefix to remove from coverage paths","从覆盖率路径开头移除的前缀"],
    explainPrefix:["Match whole paths exactly after stripping a directory prefix. Use this for absolute coverage paths. No directory is opened.",
      "按目录边界移除一次前缀，随后精确匹配路径。适用于覆盖率报告中的绝对路径。程序不会读取目录。"],
    possiblePrefix:["One prefix fits every added path. Check it before matching.","有一个前缀可匹配全部新增路径，请先核对。"],
    tryPrefix:["Remove this prefix and retry","移除此处前缀并重试"],
    apply:["Apply prefix","应用前缀"],changed:["Coverage of added lines","新增行覆盖率"],
    rate:["Measured","已计量部分"],covered:["Covered","已覆盖"],missed:["Missed","未覆盖"],
    unreported:["Unlisted","未列出"],unmatched:["Unmatched","文件未匹配"],excluded:["Excluded","明确排除"],
    unknown:["Unknown","待确认"],all:["All","全部"],minimum:["Minimum","最低要求"],
    labels:["Which tests reached them?","哪些测试触及了这些行？"],
    claim:["Select a label to filter lines. Labels can represent suites or setup. Past execution does not prove behavior or replace a full test run.",
      "点名称筛选行。名称也可能代表套件或准备步骤。曾经执行过不能证明行为正确，仍应运行完整测试。"],
    lines:["Added lines","新增行明细"],source:["Show source here","在本机显示源码"],
    prev:["Previous","上一页"],next:["Next","下一页"],share:["Take the counts with you","带走统计结果"],
    private:["Count exports omit paths, code, test names and labels. Review the totals before sharing.",
      "统计导出不含路径、代码、测试名称和标签。分享前请核对数值。"],
    clearLabels:["Show all labels","清除名称筛选"],
    save:["Save counts","保存统计"],use:["Review counts →","带回审查单 →"],
    help:["Prepare your files and read the range","怎样准备文件和理解范围"],
    how:["Choose one .diff or .patch and one LCOV (.info or .lcov), coverage.py JSON or Istanbul coverage-final.json. Up to 12 MiB each. Use a complete UTF-8 text diff, for example",
      "同时选择 .diff 或 .patch 文件与一份 LCOV（.info 或 .lcov）、coverage.py JSON 或 Istanbul coverage-final.json。单文件最大 12 MiB。请使用完整的 UTF-8 文本差异，例如"],
    same:["Replace BASE and HEAD with your revisions. Change src/ to a source directory covered by your tests. Run the tests on the newer revision. The app cannot verify the revision.",
      "请替换 BASE、HEAD 和 src/，只包含本次测试涉及的源码目录。测试应在较新版本执行。应用无法核实版本。"],
    calculation:["Measured coverage is hits divided by hits plus misses. The range treats all unknown lines first as misses and then as hits. Non-executable lines fall between these extremes. Percentages round down to two decimals. Unmatched files, binary changes or zero measured lines need review.",
      "已计量覆盖率为已覆盖行数除以已覆盖与未覆盖之和。先把全部未知行视为未覆盖，再全部视为已覆盖。不参与计量的行会让结果落在两端之间。百分数向下取两位小数。文件未匹配、二进制改动或没有可计量行均需复核。"],
    data:["Use DA counts for LCOV. A branch hit never overrides a line miss. Per-test labels are optional, from coverage.py contexts or LCOV TN. No source files are executed. Leaving the view drops the selected files.",
      "LCOV 按 DA 逐行计数，分支命中不会把未执行行改成已覆盖。测试名称来自可选的 coverage.py contexts 或 LCOV TN。应用不执行源码，离开此视图后释放选中的文件。"],
    exact:["Minimum set","最少组合"],greedy:["Greedy set","贪心组合"],none:["No labels","无名称"],many:["Many labels","名称过多"],
    noLabels:["No named hits in this change. For Python, collect pytest-cov with --cov-context=test, then run coverage json --show-contexts.",
      "这些行没有执行名称。Python 项目可先用 pytest-cov 加 --cov-context=test，再运行 coverage json --show-contexts。"],
    manyLabels:["Over 4,096 labels. The line counts are available without suggesting a group.",
      "名称超过 4,096 个，仅显示逐行统计，不提供组合。"],
    choice:["Select a .diff or .patch and one .info, .lcov or .json together.","请同时选择一份 .diff 或 .patch 和一份 .info、.lcov 或 .json。"],
    loading:["Reading two local files…","正在本机读取两个文件…"],
    diff:["Check the diff. Use the full text output from Git, including both file headers and complete hunks.",
      "请检查 Git 的完整文本输出，保留两侧文件头和完整的改动块。"],
    combined:["Combined and binary patches are unsupported. Choose an ordinary text diff between two revisions.",
      "暂不支持合并差异或二进制补丁。请选择两个版本之间的普通文本差异。"],
    path:["Use unambiguous repository paths without parent or control characters.","请使用不含父目录或控制字符的明确路径。"],
    repeatedPath:["Two paths resolve to the same file. Check the prefix and patch.","两个路径解析到了同一文件。请检查前缀和改动文件。"],
    report:["Check the line report and its totals. Use a complete LCOV trace, coverage.py JSON or coverage-final.json.",
      "请检查逐行报告和总数。使用完整的 LCOV、coverage.py JSON 或 coverage-final.json。"],
    size:["A file exceeded the 12 MiB, line or record limit.","超过 12 MiB、行数或记录数上限。"],
    utf8:["Use UTF-8 text without NUL bytes.","请选择不含空字节的 UTF-8 文本。"],
    dirty:["Apply the prefix to update the match before exporting.","请先应用前缀，更新匹配结果再导出。"],
    limitError:["Use a percentage from 0 to 100, with up to two decimal places.","请输入 0 到 100 的百分数，最多两位小数。"],
    blank:["Set a minimum to see the decision.","输入最低要求查看判定。"],
    single:["Opens a separate one-check review with this minimum. The previous example will be replaced.",
      "使用当前最低要求单独审查这项结果，将替换上一份示例。"],
    merge:["Adds or replaces only the patch measurement and its minimum in your review.",
      "只在当前审查单中加入或替换新增行统计及其最低要求。"],
    block:["Example data stays separate from your reports. Load your own pair to add a check.",
      "示例数据与自己的报告分开。请载入自己的文件后再添加检查。"],
    adjust:["Fix any invalid limits in the review first.","请先在审查单中修正无效阈值。"],
    empty:["No lines matched. Clear the filters or choose a different file pair.","没有匹配行。请重设筛选或更换文件。"],
    again:["Could not read this pair. Choose two readable files.","无法读取文件。请重新选择两个可读取的文件。"]
  };
  const say=(en,cn)=>zh?cn:en;
  const tr=key=>labels[key][+zh];
  const put=(id,value)=>{$(id).textContent=value;};
  const fmt=n=>r.fmt(n),pct=n=>n===null?"—":fmt(n)+"%";
  const perPage=64;
  let files=null,result=null,signal=null,example=false,current=0,scope="all",label=null;
  let ticket=0,busy=false,message="",error=false;
  let limitValid=true,chosenLimit=null,expanded=false;
  const noReview=()=>!Object.keys(reports).length&&!Object.keys(limits).length;
  const permitted=()=>!example||demo||noReview();
  function showMessage(key,isError=false){
    message=key;error=isError;
    put("pcMessage",key?tr(key):"");
    $("pcMessage").classList.toggle("error",error);
  }
  function options(on){
    $("pcRootOptions").hidden=!on;
    $("pcOptions").setAttribute("aria-expanded",String(on));
  }
  function clearRows(){
    result=signal=null;
    $("pcResult").hidden=true;
    $("pcUse").disabled=$("pcSave").disabled=true;
    for(const id of ["pcRows","pcLabels","pcMatch","pcFilters","pcTransfer"])$(id).replaceChildren();
    put("pcCandidate","");
    $("pcHint").hidden=$("pcExpandLabels").hidden=true;
    scope="all";label=null;current=0;expanded=false;
  }
  function discard(){
    ticket++;busy=false;
    files=null;example=false;
    clearRows();
    $("pcSample").hidden=$("pcResetLabels").hidden=true;
    $("pcFiles").value=$("pcLimit").value=$("pcPrefix").value="";
    $("pcSource").checked=false;
    $("pcHelp").open=false;
    options(false);
    showMessage("");
  }
  function translate(){
    for(const e of all("[data-pc]"))e.textContent=tr(e.dataset.pc);
    showMessage(message,error);
    if(result)renderAll();
  }
  function intro(){
    if(loading||$("modal").open)return;
    $("reviewPage").hidden=$("guide").hidden=true;
    $("patchPage").hidden=false;
    discard();
    translate();
    if(demo||noReview())loadDemoPair();
    else{
      $("pcLimit").value=String(limits.patch??"");
      $("pcHelp").open=true;
    }
    $("pcHeading").focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  function leave(){
    discard();
    $("reviewPage").hidden=$("guide").hidden=false;
    $("patchPage").hidden=true;
    $("inspectPatch").focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  function loadDemoPair(){
    discard();
    const enc=new TextEncoder();
    example=true;
    files=[enc.encode(patchSample.diff),enc.encode(patchSample.report)];
    $("pcLimit").value="80";
    $("pcSource").checked=true;
    analyze();
  }
  function onError(e){
    const key=e instanceof src.SlipError?"report":Object.hasOwn(labels,e?.code)?e.code:"again";
    clearRows();
    showMessage(key,true);
  }
  function analyze(){
    if(!files)return;
    clearRows();
    try{
      result=PatchCover.inspect(...files,$("pcPrefix").value);
      signal=src.project(result.counts);
      showMessage("");
      renderAll();
    }catch(e){onError(e);}
  }
  async function load(selected){
    const version=++ticket;
    const first=selected.filter(f=>/\.(?:diff|patch)$/i.test(f.name));
    const second=selected.filter(f=>/\.(?:info|lcov|json)$/i.test(f.name));
    files=null;clearRows();
    $("pcSource").checked=example=busy=false;
    $("pcSample").hidden=true;
    $("pcLimit").value=demo?"":String(limits.patch??"");
    if(selected.length!==2||first.length!==1||second.length!==1)return showMessage("choice",true);
    if(selected.some(f=>f.size>src.maxBytes))return showMessage("size",true);
    busy=true;
    showMessage("loading");
    try{
      const pair=await Promise.all([first[0].arrayBuffer(),second[0].arrayBuffer()]);
      if(version!==ticket)return;
      files=pair.map(b=>new Uint8Array(b));
      busy=false;analyze();
    }catch(e){
      if(version!==ticket)return;
      busy=false;onError(e);
    }
  }

  function verdict(){
    if(!result)return;
    const input=$("pcLimit"),value=input.value.trim();
    limitValid=true;chosenLimit=null;
    try{if(value)chosenLimit=core.fromText("patch",value);}
    catch{limitValid=false;}
    input.setAttribute("aria-invalid",String(!limitValid));
    const row=core.assess({patch:signal},chosenLimit===null?{}:{patch:chosenLimit}).rows[0];
    const {low,high}=row.facts;
    const tick=$("pcTick");
    tick.hidden=chosenLimit===null;
    if(!tick.hidden)tick.style.left=chosenLimit+"%";
    const state=limitValid?row.state:"invalid";
    let note=tr("blank");
    if(!limitValid)note=tr("limitError");
    else if(row.reasons.length)note=row.reasons.map(r.t).join(" ");
    else if(state==="passed")note=say("The lower bound meets the minimum.","按区间下界计算也达标。");
    else if(state==="over")note=say("Even the upper bound falls short.","按区间上界计算仍未达标。");
    put("pcVerdict",state==="invalid"?t("invalid"):r.t(state));
    put("pcWhy",note);
    $("pcRuling").dataset.state=state;
    $("pcTrack").hidden=low===null;
    $("pcGuaranteed").style.width=(low||0)+"%";
    $("pcMaybe").style.left=(low||0)+"%";
    $("pcMaybe").style.width=((high||0)-(low||0))+"%";
    const invalid=parseSettings().invalid.size>0;
    $("pcUse").disabled=!limitValid||!permitted()||invalid;
    put("pcTransfer",tr(invalid?"adjust":!permitted()?"block":demo||noReview()?"single":"merge"));
  }

  function drawTotals(){
    const c=result.counts,f=signal.facts;
    const measured=c.covered+c.missed,unknown=c.unreported+c.unmatched;
    put("pcFormat",{python:"coverage.py",lcov:"LCOV",istanbul:"Istanbul"}[result.kind]);
    put("pcMeasured",pct(signal.value));
    put("pcCovered",fmt(c.covered));
    put("pcMissed",fmt(c.missed));
    put("pcUnknown",fmt(unknown));
    put("pcMath",say(fmt(c.added)+" added · "+fmt(c.covered)+" of "+fmt(measured)+" measured lines covered",
      "新增 "+fmt(c.added)+" 行 · "+fmt(measured)+" 行有计量，其中 "+fmt(c.covered)+" 行已执行")+
      (c.excluded?" · "+fmt(c.excluded)+say(" excluded"," 行明确排除"):"")+
      (c.binary?" · "+fmt(c.binary)+say(" binary changes"," 处二进制改动"):""));
    put("pcBand",f.low===null?say("No eligible lines","没有可用行"):
      say("Possible range ","可能范围 ")+pct(f.low)+(f.high===f.low?"":" – "+pct(f.high)));
    verdict();
  }

  function drawContexts(){
    const x=result.context;
    put("pcMethod",tr(x.mode));
    const box=$("pcLabels");
    box.replaceChildren();
    $("pcResetLabels").hidden=!label;
    if(x.mode==="none"||x.mode==="many"){
      put("pcContext",tr(x.mode==="many"?"manyLabels":"noLabels"));return;
    }
    const missing=result.counts.covered-x.labeled;
    const n=fmt(x.chosen.length),m=fmt(x.labels);
    put("pcContext",say(n+" of "+m+" labels reach all "+fmt(x.labeled)+" labeled hits.",
      "从 "+m+" 个名称中选出 "+n+" 个，即可覆盖有执行记录的 "+fmt(x.labeled)+" 行。")+
      (missing?say(" Another "+fmt(missing)+" hits have no label.","另有 "+fmt(missing)+" 行虽执行过但没有名称。"):""));
    const toggle=$("pcExpandLabels");
    toggle.hidden=x.chosen.length===x.labels;
    toggle.setAttribute("aria-pressed",String(expanded));
    toggle.textContent=expanded?say("Show selected group","仅看推荐组合"):say("Show all "+m+" labels","查看全部 "+m+" 个名称");
    const names=expanded?[...new Set(result.rows.flatMap(row=>row.labels))].sort():x.chosen;
    const totals=new Map(names.map(s=>[s,0]));
    for(const row of result.rows)for(const s of row.labels)if(totals.has(s))totals.set(s,totals.get(s)+1);
    for(const [name,num] of totals){
      const node=el("button");
      const bdi=el("bdi",null,safeName(name));bdi.dir="auto";
      node.append(bdi,el("span",null,say(fmt(num)+" lines reached",fmt(num)+" 行已执行")));
      node.setAttribute("aria-pressed",String(name===label));
      node.onclick=()=>{
        label=label===name?null:name;scope="all";current=0;
        for(const child of box.children)child.setAttribute("aria-pressed",String(child===node&&!!label));
        $("pcResetLabels").hidden=!label;
        drawLines();
      };
      box.append(node);
    }
  }

  const filters=["all","missed","unreported","unmatched","excluded","covered"];
  const safeName=(s)=>s.replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g,
    ch=>"\\u"+ch.charCodeAt(0).toString(16).padStart(4,"0"));
  function drawLines(){
    if(!result)return;
    const selected=label?result.rows.filter(row=>row.labels.includes(label)):result.rows;
    const totals={all:selected.length,missed:0,unreported:0,unmatched:0,excluded:0,covered:0};
    for(const row of selected)totals[row.state]++;
    const items=scope==="all"?selected:selected.filter(row=>row.state===scope);
    const nav=$("pcFilters");
    nav.replaceChildren();
    for(const key of filters){
      if(!totals[key]&&key!=="all"&&key!==scope)continue;
      const node=el("button",null,tr(key)+" "+fmt(totals[key]));
      node.dataset.filter=key;
      node.setAttribute("aria-pressed",String(key===scope));
      node.onclick=()=>{
        scope=key;current=0;drawLines();
        nav.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
      };
      nav.append(node);
    }
    const last=Math.max(0,Math.ceil(items.length/perPage)-1);
    current=Math.min(current,last);
    const first=current*perPage,next=Math.min(items.length,first+perPage);
    put("pcMatch",!items.length?tr("empty"):
      (label?safeName(label)+" · ":"")+say("Showing "+fmt(first+1)+"–"+fmt(next)+" of "+fmt(items.length),
        "显示第 "+fmt(first+1)+"–"+fmt(next)+" 行，共 "+fmt(items.length)+" 行"));
    const list=$("pcRows");
    list.replaceChildren();
    let name=null;
    for(const item of items.slice(first,next)){
      if(name!==item.name){
        name=item.name;
        const filename=el("h3","pcFile",safeName(name));filename.dir="auto";
        list.append(filename);
      }
      const row=el("div","pcLine "+item.state);
      row.append(el("span","pcNum","+"+item.line),el("span","pcState",tr(item.state)));
      if($("pcSource").checked)row.append(el("code",null,item.text||" "));
      else{
        let extra=item.labels.length?say(fmt(item.labels.length)+" context labels",fmt(item.labels.length)+" 个执行名称"):"";
        if(item.state==="unreported")extra=say("No line record","报告中没有该行");
        if(item.state==="unmatched")extra=say("Check the path prefix","请检查路径前缀");
        if(item.state==="missed")extra=say("Zero recorded hits","执行次数为零");
        row.append(el("small",null,extra||"—"));
      }
      list.append(row);
    }
    $("pcPagination").hidden=!last;
    $("pcPrev").disabled=current===0;
    $("pcNext").disabled=current===last;
    put("pcCurrent",(current+1)+" / "+(last+1));
  }
  function renderAll(){
    $("pcSample").hidden=!example;
    $("pcResult").hidden=false;
    $("pcSave").disabled=false;
    $("pcHint").hidden=!result.prefix;
    put("pcCandidate",safeName(result.prefix||""));
    drawTotals();drawContexts();drawLines();
  }
  function transfer(){
    if(!result||!limitValid||!permitted()||parseSettings().invalid.size||loading)return;
    generation++;
    // Sample reports are never combined with an imported file or a real review.
    const group=demo?{}:{...reports},rules=demo?{}:{...limits};
    const prev=demo?{}:{...saved};
    const isExample=example;
    group.patch=src.project(result.counts);
    if(chosenLimit===null)delete rules.patch;
    else rules.patch=chosenLimit;
    setRun(group,rules,isExample);
    if(!isExample){
      saved=prev;
      changed=JSON.stringify(saved)!==JSON.stringify(limits);
      refresh();
    }
    leave();
    const button=$("check-patch").querySelector(".more");
    if(button.getAttribute("aria-expanded")!=="true")button.click();
    button.focus();button.scrollIntoView({block:"center"});
  }

  $("inspectPatch").onclick=intro;
  $("pcBack").onclick=leave;
  $("pcOptions").onclick=()=>{options($("pcRootOptions").hidden);if(!$("pcRootOptions").hidden)$("pcPrefix").focus();};
  $("pcTryPrefix").onclick=()=>{
    if(result?.prefix){
      $("pcPrefix").value=result.prefix;
      analyze();
      if(!result)options(true);
      $("pcOptions").focus();
    }
  };
  $("pcExpandLabels").onclick=()=>{
    expanded=!expanded;
    if(label&&!expanded&&!result.context.chosen.includes(label)){
      label=null;scope="all";current=0;
    }
    drawContexts();drawLines();
  };
  $("pcDemo").onclick=loadDemoPair;
  $("pcClear").onclick=()=>{discard();$("pcHelp").open=true;$("pcOpen").focus();};
  $("pcPrefix").oninput=()=>{
    if(!files)return;
    clearRows();showMessage("dirty");
  };
  $("pcRootOptions").onsubmit=e=>{
    e.preventDefault();
    if(!busy&&files)analyze();
    if(result||!files)options(false);
  };
  $("pcOpen").onclick=()=>$("pcFiles").click();
  $("pcFiles").onchange=e=>{
    const files=Array.from(e.target.files);e.target.value="";
    if(files.length)load(files);
  };
  $("pcSource").onchange=drawLines;
  $("pcLimit").oninput=verdict;
  $("pcPrev").onclick=()=>{current--;drawLines();$("pcHeadingRows").scrollIntoView();};
  $("pcNext").onclick=()=>{current++;drawLines();$("pcHeadingRows").scrollIntoView();};
  $("pcResetLabels").onclick=()=>{
    label=null;scope="all";current=0;drawContexts();drawLines();
    $("pcFilters").firstChild?.focus();
  };
  $("pcSave").onclick=()=>{if(result)save("-patch.json",json(result.counts));};
  $("pcUse").onclick=transfer;
  if(location.hash==="#patch")intro();
  return {translate,load};
})();
