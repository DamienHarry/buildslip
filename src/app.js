const $=id=>document.getElementById(id),all=s=>Array.from(document.querySelectorAll(s));
const core=BuildSlip,src=SlipInput;
const pristine="<!doctype html>\n"+document.documentElement.outerHTML+"\n";
const words={
  tryIcu:["Test translations","检查多语言"],
  tryWording:["Compare wording","对比文案"],
  wordingHeading:["Both versions cover 18 / 18","两版都覆盖了 18 / 18"],
  wordingSub:["Two saved tests miss three crossed switches. Add two mixed settings, then fix the labels.",
    "两条已有用例漏掉三个接错的开关。先补两条混合设置，再修正文案。"],
  wordingScopeTitle:["Where did 12 inputs go?","12 种输入去哪了？"],
  wordingScopeSub:["A library screen loses 12 settings. The remaining 84 look identical. The two versions now cover different inputs.",
    "取书页少了 12 种设置。其余 84 种的文字都没变，两版对比范围已经不同。"],
  wordoriginal:["Saved tests","原用例"],wordreviewed:["Add 2 tests","补 2 条"],wordfixed:["Fix labels","修正文案"],wordscope:["Library scope","取书范围"],
  wordHintoriginal:["All email and all SMS look identical in both versions. Six of eight mixed or uniform settings change text.",
    "全部邮件或全部短信时文字都相同。八种设置中，六种混合设置的文字有变化。"],
  wordHintreviewed:["Every change now has a test. The same six settings still produce different text. Check the wording before approving.",
    "每处变化都能测到了。仍有六种设置显示不同文字。请在通过审查前核对译文。"],
  wordHintfixed:["All eight settings now give the same text in both versions.",
    "八种设置的文字现在都一致。"],
  wordHintscope:["Try changing the limit. A higher allowance cannot recover missing inputs. Review the two projects in PluralDeck.",
    "试着放宽阈值。调高上限也找不回消失的输入，还要在 PluralDeck 核对两版项目。"],
  icuHeading:["Can 32 / 32 fail?","32 / 32 也会失败？"],
  icuSub:["Narrowing the scope gives six unchanged tests a perfect score. Try editing one case.",
    "缩小范围后，同样六条用例也能全部覆盖。再试试只改一个输入。"],
  caseoriginal:["Original","原始用例"],casenarrow:["Less scope","缩小范围"],casefixed:["Fix one case","修改用例"],
  icuHintoriginal:["A 12-book pickup at the locker misses the Polish few option. The desk case cannot cover it.",
    "自助柜取 12 本书没走到波兰语 few 分支。在前台取书无法覆盖它。"],
  icuHintnarrow:["Excluding 12 possible inputs hides the missed option. The suite still covers only 32 branches.",
    "排除 12 种有效输入后，漏测的分支被移出范围。原用例仍然只覆盖 32 个分支。"],
  icuHintfixed:["Restore all 96 states. Change 12 books to 22 on the second case. Both checks pass at the original limits.",
    "恢复全部 96 种输入。把第 2 条的 12 本改成 22 本，按原阈值两项都达标。"],
  tryMerge:["Verify a merge","验证合并"],
  mergeHeadingbooking:["Why hold two edits?","为什么要暂缓两项？"],
  mergeHeadingpinned:["What if B4 comes first?","优先 B4 会怎样？"],
  mergeHeadingblocked:["Can both get the slot?","同一时段能给两场吗？"],
  mergeHeadingdesk:["Where do the three come from?","这三项为什么要暂缓？"],
  mergeSubbooking:["B2 and B4 both want Pine at 14:00. The two revisions work separately.",
    "B2 和 B4 都想在 14 点用 Pine 工作室。两份修订单独看都能执行。"],
  mergeSubpinned:["B4 gets Pine at 14:00. See how the decision affects other bookings.",
    "把 Pine 工作室的 14 点给 B4。看看这会影响多少其他预约。"],
  mergeSubblocked:["B2 and B4 each require Pine at 14:00. Try raising the limit.",
    "B2 和 B4 都指定在 14 点用 Pine 工作室。试试把阈值调高。"],
  mergeSubdesk:["The desk schedule also holds three changes. Compare it with Prioritize B4.",
    "服务台安排也要暂缓三项。和「优先 B4」对照，看看原因有什么不同。"],
  proofbooking:["Bookings","预约"],
  proofpinned:["Prioritize B4","优先 B4"],
  proofblocked:["Require both","两场都要"],
  proofdesk:["Desk edits","服务台"],
  basisbooking:["B2 gets 14:00. B4 stays at 12:00, so B3 cannot move into that slot.",
    "B2 拿到 14 点，B4 留在 12 点。B3 也就无法移到 12 点。"],
  basispinned:["B2 stays at 10:00. That keeps B1 at 09:00 and blocks B5 from taking 09:00.",
    "B2 留在 10 点，B1 只好留在 9 点。B5 也无法移到 9 点。"],
  basisblocked:["Two bookings are pinned to one place. No numeric limit can fix a shortage.",
    "两场预约都被指定到同一位置。提高阈值也无法消除这个缺口。"],
  basisdesk:["Three pairs of requests disagree. Each pair needs one edit held even with unlimited desk space.",
    "三对请求分别在同一项上有分歧。就算服务台不限数量，每对仍得暂缓一项。"],
  tryLag:["Try price replay","试用报价回放"],
  lagHeading:["Can one delay fit all six?","统一延迟能复现几笔报价？"],
  lagSub:["Six quotes can each be replayed. Only five fit the same refresh delay.",
    "6 笔报价逐笔都能复现。所有订单按相同的延迟刷新时，最多能复现 5 笔。"],
  tryNpm:["Try the npm example","试用 npm 示例"],
  npmHeading:["How did 19 stay 19?","为什么总数还是 19？"],
  npmSub:["Two arrived from dev. Two left. Net growth was zero.",
    "两个包离开，另两个从开发范围转入。净增长为零。"],
  inspectPatch:["Patch coverage","新增行覆盖率"],
  headline:["What needs a closer look?","哪些检查需要再看一眼？"],
  example:["Example","示例"],local:["Files stay local","文件仅在本机处理"],
  offline:["Download offline app","下载离线应用"],guide:["Guide","指南"],
  sub:["Drop JSON reports from one run together. Adjust limits and share a review.","一次拖入同一轮的 JSON 报告，调整阈值后分享检查结果。"],
  open:["Open reports","打开报告"],loadLimits:["Load limits","载入规则"],
  checks:["Checks","检查项"],draft:["Fill blank limits","补齐空阈值"],reset:["Reset limits","重置阈值"],
  hint:["A blank limit leaves a check unrated.","阈值留空时，该项不判定达标。"],
  draftTip:["Fill empty limits with the current readings. Existing limits stay in place.","用当前实测值填补空缺，不覆盖已有阈值。"],
  getLimits:["Save limits","保存规则"],quick:["Review summary","审查摘要"],
  attention:["Check","检查项"],custom:["Edited","已调整"],loaded:["Loaded","已载入"],none:["No limits","未设阈值"],
  interpret:["A negative margin is the distance to the limit. Missing or incomplete evidence still needs review.",
    "负数表示距离达标还差多少。材料不完整时，即使数值达标也要核对。"],
  copy:["Copy Markdown","复制 Markdown"],copied:["Copied","复制成功"],preview:["Preview & export","预览与导出"],
  safe:["Numbers and fixed labels only. Review before sharing.","只保留数值与固定标签，分享前请复核。"],
  privacy:["No uploads or saved inputs.","不上传或保存输入。"],
  emptyTitle:["Start a review","开始审查"],emptyBody:["Drop up to twelve JSON reports at once, or load a limits file first. Each import replaces the previous reports.",
    "一起拖入最多十二份 JSON 报告，也可以先载入规则。每次导入会替换整组报告。"],
  formats:["Supported reports","支持的格式"],demo:["Load example","载入示例"],clear:["Clear","清空"],close:["Close","关闭"],
  maximum:["Maximum","上限"],minimum:["Minimum","下限"],invalid:["Check the limits","请核对阈值"],
  invalidTip:["Use a whole number from 0 to ","请输入整数，范围为 0 至 "],
  decimalTip:["Use 0–100, up to 2 decimals.","输入 0 到 100，最多两位小数。"],
  invalidSummary:["Fix invalid entries to export.","请修正无效设置再导出。"],
  reportOnly:["Choose a report before exporting.","请先选择一份报告。"],
  loadingLabel:["Reading locally…","正在本机读取…"],preserved:["The previous view was kept.","已保留原有视图。"],
  first:["The first real import clears the example, including its limits.","首次载入真实文件会清除示例及其规则。"],
  help1:["Choose one JSON report per source type. A new batch replaces all reports and keeps your own limits. Load a trusted limits file separately. Input files have a 12 MiB limit each.",
    "每种来源限一份 JSON。一次载入整组报告，原报告全部替换，自定阈值保留。请单独载入可信的规则文件。每份报告不超过 12 MiB。"],
  help2:["Set limits directly in the list. A saved limit also requires that report next time. Fill blank limits uses the current measurements as a draft. Review it before using it in CI.",
    "直接在列表里设置阈值。保存了某项规则，下一次就会要求提供对应报告。「补齐空阈值」使用本次数值起草规则，接入持续集成前请复核。"],
  help3:["Select a check to see its basis. In the example, change the span limit from 250 to 430 ms. The timing passes at equality, but four clean tests are still lost.",
    "点检查项查看依据。示例中把总跨度阈值从 250 改成 430 毫秒，计时项刚好达标，仍能看到 4 项稳定测试丢失。"],
  help4:["A report can contain secrets. Raw source, names, paths, URLs and logs are discarded. Counts may still reveal sensitive patterns. Opening the hosted app contacts GitHub Pages.",
    "原报告可能含敏感信息。应用只提取所需计数，不保留源码、名称、路径、网址和日志。数据分布仍可能敏感。打开在线版会访问 GitHub Pages。"],
  shareHint:["Review the full summary below. Save a static HTML page, Markdown or aggregate JSON. The limits file stores numbers and metric keys only.",
    "请先复核下面的完整摘要。可保存无脚本 HTML、Markdown 或汇总 JSON。规则文件只存数值和检查项标识。"],
  manual:["Select and copy the Markdown below.","请选中下方 Markdown 手动复制。"],
  static:["Static HTML","静态 HTML"],summaryJSON:["Summary JSON","汇总 JSON"],
  stripped:["Input paths, test titles and URLs are omitted.","省略了输入路径、测试名和网址。"],
  units:["points","分"],unrated:["Check limits","检查阈值"],
  pending:["Waiting for reports","等待报告"],require:["Required","需提供"],
  exampleMode:["Sample limits","示例规则"],sourceGuide:["Report formats","报告格式"]
};
const helpFormats={
  wording:["PluralDeck version counts for changes unseen by saved cases","PluralDeck 版本对比统计用于检查用例没有发现的变化"],
  icu:["PluralDeck Counts checks both missed branches and the size of the reachable set","一份 PluralDeck 统计同时核对遗漏数量和可达分支总数"],
  merge:["RowTrail numerical proof from a three-way merge","RowTrail 三方合并导出的数值证明"],
  lag:["LagProof counts with saved versions or values","LagProof 带已保存版本或数值的统计 JSON"],
  npm:["OmitMap counts from two locks using the default scope","OmitMap 默认范围下的双锁文件统计"],
  tests:["SuiteDelta summary","SuiteDelta 汇总"],
  timing:["HAR Silhouette comparison JSON","HAR Silhouette 两次对比 JSON"],
  pixels:["MaskPair counts","MaskPair 计数"],
  rows:["RowTrail counts","RowTrail 计数"],
  performance:["Lighthouse JSON report","Lighthouse JSON 报告"],
  patch:["BuildSlip patch counts from a Git diff and a line report","BuildSlip 根据 Git 差异和逐行报告生成的新增行统计"],
  coverage:["Istanbul / nyc coverage-summary.json","Istanbul / nyc 的 coverage-summary.json"]
};
const formulas={
  wording:["A change counts once per locale and key. A passing check means the number unseen fits the limit. Review intent and actual text in PluralDeck.",
    "每种语言的每个键单独统计。达标只说明用例未发现的变化数在限额内。请到 PluralDeck 核对实际文字和修改意图。"],
  icu:["Uses saved or replayed inputs before any suggested edits. Review the actual language and message in PluralDeck.",
    "按当前用例计算，未采用的建议不计入覆盖。请在 PluralDeck 核对具体语言和文案。"],
  reach:["Set a minimum from a trusted run. An unchanged size can hide different branches. Check the domain, messages and locale list in PluralDeck.",
    "请按可信记录设置下限。数量相同仍可能对应不同分支，需在 PluralDeck 复核取值范围、文案和语言列表。"],
  merge:["Checks the assignment and its lower bound, or verifies a shortage. Confirm the private inputs, rules and pins in RowTrail.",
    "核对分配与下界，或验证位置不足。原始输入、规则及指定项请在 RowTrail 核对。"],
  lag:["Use one delay across all events. Subtract the best matching count on this grid from the total. Check the grid and match mode in LagProof. A fit does not prove which delay was used.",
    "所有记录共用一个延迟。实测值等于总数减去该步长下最多能吻合的笔数。请在 LagProof 核对步长和匹配方式。能够复现也无法证明实际采用了该延迟。"],
  npm:["Every newly reachable directory counts once. A move adds an arrival. A version change at the same location does not. Simulated removals do not lower the reading.",
    "每个新进入范围的目录记一次。移动位置计作一次进入，原位置只升级版本不计入。模拟移除不会降低实测值。"],
  junit:["Previously reported passes that changed or disappeared. Check your reporter and filters before raising the limit.","统计原本通过、现在变化或消失的检查。请在调高阈值前核对报告器和筛选条件。"],
  tests:["Clean tests that changed or went missing. A project change or unexpected result needs review.",
    "计入不再稳定通过或消失的检查。项目集合变化或意外结果需单独核对。"],
  timing:["Current request span minus baseline span. Added HTTP errors and incomplete captures need review.",
    "本次请求总跨度减去基准总跨度。HTTP 错误增加或采集不完整需核对。"],
  pixels:["Differences in the visible parts of the two images. Check the masks and tolerance in the source tool.",
    "比较两张图未遮挡区域的变化像素。请在原工具核对遮挡范围和容差。"],
  rows:["Edited, added and removed rows combined. Unresolved keys or changed columns require review.",
    "修改、新增和移除的行数之和。主键未解决或表头增删时需核对。"],
  performance:["Performance category score × 100. Check device and network settings across runs.",
    "性能类别分数乘以 100。请核对运行时的设备和网络设置。"],
  patch:["Measured additions only. Limits use both ends of the range. Unmatched files or binary changes require review.",
    "显示已计量的新增行。阈值按区间两端判断，文件未匹配或二进制改动需要复核。"],
  coverage:["Covered lines divided by total lines. The percentage is rounded down to two decimals.",
    "已覆盖行数除以总行数，百分数向下取两位小数。"]
};
let zh=["#wording-zh","#icu-zh","#npm-zh","#lag-zh","#merge-zh"].includes(location.hash)||/^zh/i.test(navigator.language),r=SlipReport.make(zh);
const t=k=>words[k]?words[k][+zh]:r.t(k);
let reports={},limits={},saved={},editing={},demo=false,changed=false,data=null,loading=false;
let generation=0,revision=0,copyReset;
function el(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
}
function icon(key){
  const ns="http://www.w3.org/2000/svg";
  const svg=document.createElementNS(ns,"svg"),use=document.createElementNS(ns,"use");
  use.setAttribute("href","#i-"+key);
  svg.setAttribute("aria-hidden","true");svg.append(use);
  return svg;
}
function button(key,id,fn){
  const node=el("button",null,t(key));node.type="button";node.id=id;node.onclick=fn;return node;
}
function notice(text=""){
  $("error").hidden=!text;$("error").textContent=text;
}
function translate(){
  r=SlipReport.make(zh);
  document.documentElement.lang=zh?"zh-CN":"en";
  $("lang").textContent=zh?"English":"中文";$("lang").lang=zh?"en":"zh-CN";
  for(const node of all("[data-t]"))node.textContent=t(node.dataset.t);
  for(const node of all("[data-aria]")){
    node.title=t(node.dataset.aria);node.setAttribute("aria-label",node.title);
  }
  if(demo&&reports.wording){
    const scope=wordingCase==="scope";
    document.querySelector('[data-t=headline]').textContent=t(scope?"wordingScopeTitle":"wordingHeading");
    document.querySelector('[data-t=sub]').textContent=t(scope?"wordingScopeSub":"wordingSub");
  }else if(demo&&reports.icu){
    document.querySelector('[data-t=headline]').textContent=t("icuHeading");
    document.querySelector('[data-t=sub]').textContent=t("icuSub");
  }else if(demo&&reports.merge){
    document.querySelector('[data-t=headline]').textContent=t("mergeHeading"+proofCase);
    document.querySelector('[data-t=sub]').textContent=t("mergeSub"+proofCase);
  }else if(demo&&reports.lag){
    document.querySelector('[data-t=headline]').textContent=t("lagHeading");
    document.querySelector('[data-t=sub]').textContent=t("lagSub");
  }else if(demo&&reports.npm){
    document.querySelector('[data-t=headline]').textContent=t("npmHeading");
    document.querySelector('[data-t=sub]').textContent=t("npmSub");
  }
  $("draft").title=t("draftTip");
}
function measurement(kind){
  const field=core.metrics[kind];
  const panel=el("div","check");panel.id="check-"+kind;
  const row=el("div","row");
  const more=el("button","more");
  const glyph=el("i","glyph");glyph.append(icon(kind));
  const label=el("span","caption");
  const name=r.metric({kind,facts:reports[kind]?.facts});
  label.append(el("b",null,name),el("small",null,field.source));
  more.append(glyph,label,el("i","chevron"));
  const tip=el("div","tip");tip.id="tip-"+kind;tip.hidden=true;
  more.setAttribute("aria-expanded","false");more.setAttribute("aria-controls",tip.id);
  more.onclick=()=>{tip.hidden=!tip.hidden;more.setAttribute("aria-expanded",String(!tip.hidden));};
  const value=el("div","reading");
  const screen=el("span","sr",t("reading")+" ");
  value.append(screen,el("strong","number"));
  const input=el("input");
  input.type="text";input.inputMode=field.min&&!field.integer?"decimal":"numeric";input.autocomplete="off";
  input.maxLength=15;input.placeholder="—";input.id="input-"+kind;
  input.setAttribute("aria-label",name+" · "+t(field.min?"minimum":"maximum")+
    (kind==="timing"?" ms":field.min&&!field.integer?" %":""));
  input.value=editing[kind]??String(limits[kind]??"");
  input.readOnly=!reports[kind];input.disabled=loading;
  const limit=el("label","limit");
  limit.append(el("span","op",field.min?"≥":"≤"),input);
  const result=el("span","result");
  const reason=el("p","invalid");reason.id="warning-"+kind;reason.hidden=true;
  reason.textContent=field.min&&!field.integer?t("decimalTip"):t("invalidTip")+r.fmt(field.max)+(zh?"。":".");
  input.setAttribute("aria-describedby",reason.id);
  input.oninput=()=>{
    editing[kind]=input.value;
    changed=true;notice();refresh();
  };
  input.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==="Escape"){
      e.preventDefault();input.value=String(saved[kind]??"");input.oninput();
    }
    if(e.key==="Enter")input.blur();
  };
  row.append(more,value,limit,result);panel.append(row,reason,tip);
  return panel;
}
function parseSettings(){
  const values={},invalid=new Set();
  for(const kind of core.kinds){
    const field=$("input-"+kind);
    if(!field)continue;
    if(field.value.trim()!==""){
      try{values[kind]=core.fromText(kind,field.value.trim());}
      catch{invalid.add(kind);}
    }
    field.setAttribute("aria-invalid",String(invalid.has(kind)));
    $("warning-"+kind).hidden=!invalid.has(kind);
  }
  return {values,invalid};
}
function npmGraph(f){
  const chart=el("div","npmGraph");
  const span=Math.max(1,f.baseline,f.current),same=f.baseline-f.left;
  const header=el("div","spread");
  header.append(el("strong",null,(zh?"始终可达 ":"Still reachable ")+r.fmt(same)),
    el("strong",null,(zh?"净增长 ":"Net change ")+r.signed(f.current-f.baseline)));
  chart.append(header);
  for(const [before,value,diff] of [[true,f.baseline,f.left],[false,f.current,f.entered]]){
    const row=el("div","npmLedger");
    const title=el("span",null,(before?(zh?"旧版 ":"Before "):(zh?"新版 ":"After "))+r.fmt(value));
    const track=el("div","npmTrack");
    track.setAttribute("aria-hidden","true");
    // Keep the same denominator on both sides, including net decreases.
    const add=(n,cls)=>{
      if(!n)return;
      const cell=el("span",cls);
      cell.style.width=String(n/span*100)+"%";
      track.append(cell);
    };
    const change=before?"departing":"arriving";
    if(span<=40){
      for(let i=0;i<value;i++)add(1,i<same?"common":change);
    }else{
      add(same,"common");add(diff,change);
    }
    const label=before?(zh?"离开 ":"Out "):(zh?"进入 ":"In ");
    row.append(title,track,el("b",change,label+r.fmt(diff)));chart.append(row);
  }
  return chart;
}
// Aggregate bars use one denominator. They do not claim that matching
// populations at different delays contain the same individual rows.
function lagGraph(f){
  const chart=el("div","lagGraph");
  const rows=[
    [zh?"当前延迟":"Current delay",f.matched],
    [zh?"最佳统一延迟":"Best shared delay",f.best],
    [zh?"逐笔自选延迟":"Separate delays",f.possible]
  ];
  for(const [index,[title,n]] of rows.entries()){
    const line=el("div","lagLedger");
    const track=el("div","lagTrack");
    track.setAttribute("aria-hidden","true");
    const add=(value,cls)=>{
      if(!value)return;
      const cell=el("span",cls);
      cell.style.width=String(value/f.events*100)+"%";track.append(cell);
    };
    if(f.events<=30){
      for(let i=0;i<f.events;i++)add(1,i<n?"hit":"miss");
    }else{
      add(n,"hit");add(f.events-n,"miss");
    }
    line.append(el("span",null,title),track,el("b",null,r.fmt(n)+" / "+r.fmt(f.events)));
    if(index===1)line.classList.add("target");
    chart.append(line);
  }
  const details=el("div","lagSplit");
  const diff=f.best-f.matched,gap=f.possible-f.best,never=f.events-f.possible;
  for(const [n,title] of [
    [diff,zh?"调整延迟可多复现":"Gain by retuning"],
    [gap,zh?"统一延迟少复现":"Lost with one delay"],
    [never,zh?"单独也无法复现":"Impossible alone"]
  ]){
    const cell=el("div");
    cell.append(el("strong",null,r.fmt(n)),el("span",null,title));
    details.append(cell);
  }
  chart.append(details);
  return chart;
}
// Only the built-in demos switch certificates. A real review never blends
// example inputs into an uploaded batch or puts its numeric graph in a report.
let proofCase="booking";
function mergeGraph(f){
  const chart=el("div","proofGraph");
  if(demo){
    const cases=el("div","flex proofCases");
    for(const key of Object.keys(mergeSample.cases)){
      const b=button("proof"+key,"proof-"+key,()=>{
        if(loading||!demo||!reports.merge||proofCase===key)return;
        proofCase=key;
        reports=src.group([src.project(mergeSample.cases[key])]);
        notice();translate();refresh();
        $("proof-"+key).focus({preventScroll:true});
      });
      b.setAttribute("aria-pressed",String(key===proofCase));
      b.disabled=loading;cases.append(b);
    }
    chart.append(cases);
  }
  const counts=el("div","proofCounts");
  const shortage=f.required!==undefined;
  const entries=shortage?[
    [f.required,zh?"需要分配":"Need placement"],
    [f.available,zh?"可用位置":"Available targets"],
    [f.required-f.available,zh?"至少缺少":"Minimum shortage"]
  ]:[
    [f.independent,zh?"逐项冲突":"Held individually"],
    [f.competition,zh?"争用位置":"Extra for shared targets"],
    [f.lowerBound,zh?"最少暂缓":"Minimum on hold"]
  ];
  for(const [i,[n,caption]] of entries.entries()){
    if(i)counts.append(el("span","proofOp",i===2?"=":shortage?"−":"+"));
    const cell=el("div");
    if(n>=10000)cell.classList.add("wideCount");
    cell.append(el("strong",null,r.fmt(n)),el("span",null,caption));
    counts.append(cell);
  }
  chart.append(counts);
  if(demo)chart.append(el("p","proofHint",t("basis"+proofCase)));
  return chart;
}
let wordingCase="original";
function wordingGraph(f){
  const chart=el("div","proofGraph wordingGraph");
  if(demo){
    const options=el("div","flex proofCases");
    for(const key of Object.keys(wordingSample.cases)){
      const node=button("word"+key,"wording-"+key,()=>{
        if(loading||!demo||!reports.wording||wordingCase===key)return;
        wordingCase=key;
        reports=src.group([src.project(wordingSample.cases[key])]);
        notice();translate();refresh();
        $("wording-"+key).focus({preventScroll:true});
      });
      node.setAttribute("aria-pressed",String(wordingCase===key));
      node.disabled=loading;
      options.append(node);
    }
    chart.append(options);
  }
  const coverage=(n,all)=>all?r.fmt(n)+"/"+r.fmt(all):"—";
  const head=el("div","spread wordCoverage");
  head.append(el("span",null,zh?"分支覆盖":"Branch coverage"),
    el("strong",null,coverage(f.beforeCovered,f.beforeReachable)+" → "+coverage(f.afterCovered,f.afterReachable)));
  const row=el("div","proofCounts");
  const cell=(n,label)=>{
    const node=el("div");node.append(el("strong",null,r.fmt(n)),el("span",null,label));return node;
  };
  row.append(cell(f.changed,zh?"有变化":"Changed"),el("span","proofOp","−"),
    cell(f.seen,zh?"已测出":"Revealed"),el("span","proofOp","="),
    cell(f.changed-f.seen,zh?"未测出":"Unseen"));
  chart.append(head,row);
  const list=[];
  if(f.inputsRemoved)list.push(zh?"输入减少":"Inputs removed");
  if(f.inputsAdded)list.push(zh?"输入新增":"Inputs added");
  if(f.removed)list.push((zh?"移除文案 ":"Messages removed ")+r.fmt(f.removed));
  if(f.added)list.push((zh?"新增文案 ":"Messages added ")+r.fmt(f.added));
  if(list.length)chart.append(el("p","wordScope",list.join(" · ")));
  if(demo)chart.append(el("p","proofHint",t("wordHint"+wordingCase)));
  return chart;
}
let translationCase="narrow";
function translationGraph(f){
  const chart=el("div","proofGraph icuGraph");
  if(demo){
    const group=el("div","flex proofCases");
    for(const key of Object.keys(icuSample.cases)){
      const b=button("case"+key,"icu-"+key,()=>{
        if(loading||!demo||!reports.icu||translationCase===key)return;
        translationCase=key;
        reports=src.group([src.project(icuSample.cases[key])]);
        notice();translate();refresh();
        $("icu-"+key).focus({preventScroll:true});
      });
      b.setAttribute("aria-pressed",String(key===translationCase));
      b.disabled=loading;group.append(b);
    }
    chart.append(group);
  }
  const summary=el("div","spread icuSummary");
  summary.append(el("strong",null,r.fmt(f.covered)+" / "+r.fmt(f.reachable)),
    el("span",null,(zh?"覆盖率 ":"Coverage ")+r.fmt(f.covered/f.reachable*100)+"%"));
  const bar=el("div","icuTrack"),legend=el("div","flex icuLegend");
  bar.setAttribute("aria-hidden","true");
  const segments=[
    ["hit",f.covered,zh?"覆盖":"reached"],
    ["miss",f.reachable-f.covered,zh?"漏测":"missed"],
    ["out",f.branches-f.reachable,zh?"范围外":"out of scope"]
  ];
  for(const [cls,n,label] of segments){
    const part=el("span",cls);part.append(el("i"),r.fmt(n)+" "+label);legend.append(part);
    const cells=f.branches<=48?n:Number(n>0);
    for(let i=0;i<cells;i++){
      const block=el("i",cls);
      if(f.branches>48)block.style.flexGrow=String(n);
      bar.append(block);
    }
  }
  if(f.branches>48)bar.classList.add("dense");
  chart.append(summary,bar,legend);
  if(demo)chart.append(el("p","proofHint",t("icuHint"+translationCase)));
  return chart;
}
function updateCard(row,invalid){
  const panel=$("check-"+row.kind);
  const state=invalid?"invalid":row.state;
  panel.dataset.state=state;
  panel.querySelector(".number").textContent=r.observed(row);
  panel.querySelector(".result").textContent=t(state==="invalid"?"unrated":state);
  const tip=$("tip-"+row.kind);
  tip.replaceChildren(el("b",null,r.explanation(row)),el("p",null,formulas[row.facts.junitBefore?"junit":row.kind][+zh]));
  if(row.kind==="npm"&&row.facts.baseline!==undefined){
    tip.prepend(npmGraph(row.facts));
  }
  if(row.kind==="wording"&&row.facts.changed!==undefined)tip.prepend(wordingGraph(row.facts));
  if(row.kind==="icu"&&row.facts.branches!==undefined)tip.prepend(translationGraph(row.facts));
  if(row.kind==="lag"&&row.facts.best!==undefined)tip.prepend(lagGraph(row.facts));
  if(row.kind==="merge"&&row.facts.decisions!==undefined)tip.prepend(mergeGraph(row.facts));
  if((row.reasons.length||["npm","lag","merge","icu","wording"].includes(row.kind)&&demo)&&tip.hidden&&!tip.dataset.seen){
    tip.dataset.seen="1";tip.hidden=false;
    panel.querySelector(".more").setAttribute("aria-expanded","true");
  }
}
function refresh(){
  revision++;clearTimeout(copyReset);$("copyTitle").textContent=t("copy");
  const {values,invalid}=parseSettings();
  const empty=!Object.keys(reports).length&&!Object.keys(values).length;
  const valid=!invalid.size;
  limits=values;
  const present=Object.keys(reports).length;
  const disabled=loading||!valid||!present;
  $("copy").disabled=$("preview").disabled=disabled;
  $("getLimits").disabled=loading||!valid||!Object.keys(limits).length;
  $("draft").disabled=disabled||Object.keys(core.observed(reports,values)).length===Object.keys(values).length;
  $("reset").disabled=loading||!changed;
  $("open").disabled=$("loadLimits").disabled=$("inspectPatch").disabled=loading;
  $("clear").disabled=empty&&!loading;
  $("stage").hidden=empty;$("empty").hidden=!empty;
  $("sample").hidden=!demo;$("example").hidden=demo&&!changed&&!reports.patch&&!reports.npm&&!reports.lag&&!reports.merge&&!reports.icu&&!reports.wording;
  $("tryWording").hidden=loading||!!reports.wording||!demo&&!empty;
  $("tryIcu").hidden=loading||!!reports.icu||!demo&&!empty;
  $("tryMerge").hidden=loading||!!reports.merge||!demo&&!empty;
  $("tryLag").hidden=loading||!!reports.lag||!demo&&!empty;
  $("tryNpm").hidden=loading||!!reports.npm||!demo&&!empty;
  if(empty){
    data=null;
    for(const id of ["mode","count","verdict","summary","track","items"])$(id).replaceChildren();
    return;
  }
  const view=core.assess(reports,values);
  data=valid?view:null;
  const rows=view.rows;
  $("count").textContent=String(rows.length);
  $("mode").textContent=t(changed?"custom":demo?"exampleMode":Object.keys(saved).length?"loaded":"none");
  $("verdict").textContent=valid?r.title(view):t("invalid");
  $("summary").textContent=valid?r.breakdown(view):t("invalidSummary");
  const bar=$("track"),list=$("items");
  bar.replaceChildren();list.replaceChildren();
  for(const row of rows){
    const bad=invalid.has(row.kind);
    const state=bad?"invalid":row.state;
    const mark=el("i",state);bar.append(mark);
    const item=el("div","spread item "+state);
    const stat=bad||row.state==="review"||row.margin===null?"—":r.delta(row);
    item.append(el("span",null,r.metric(row)),el("strong",null,stat));
    list.append(item);
    updateCard(row,bad);
  }
}
function render(){
  translate();
  const rows=$("rows");
  rows.replaceChildren(...core.kinds.filter(k=>reports[k]||Object.hasOwn(limits,k)||
    Object.hasOwn(editing,k)).map(measurement));
  refresh();
}
function setRun(group,values,isDemo=false){
  reports=group;limits={...values};saved={...values};editing={};
  changed=false;demo=isDemo;loading=false;
  notice();render();
}
function loadDemo(){
  generation++;
  setRun(src.group(sample.files.map(src.project)),core.limits(sample.limits),true);
}

function loadWordingDemo(){
  generation++;wordingCase="original";
  setRun(src.group([src.project(wordingSample.cases.original)]),core.limits(wordingSample.limits),true);
}
function loadIcuDemo(){
  generation++;translationCase="narrow";
  setRun(src.group([src.project(icuSample.cases.narrow)]),core.limits(icuSample.limits),true);
}
function loadMergeDemo(){
  generation++;proofCase="booking";
  setRun(src.group([src.project(mergeSample.cases.booking)]),core.limits(mergeSample.limits),true);
}
function loadLagDemo(){
  generation++;
  setRun(src.group([src.project(lagSample.report)]),core.limits(lagSample.limits),true);
}
function loadNpmDemo(){
  generation++;
  setRun(src.group([src.project(npmSample.report)]),core.limits(npmSample.limits),true);
}
async function load(files,policy=false){
  if(!files.length||$("modal").open)return;
  const ticket=++generation;
  loading=true;notice(t("loadingLabel"));refresh();
  for(const field of all(".limit input"))field.disabled=true;
  try{
    src.need(files.length<=(policy?1:src.maxFiles),"size");
    const records=[];
    for(const file of files){
      src.need(file.size<=(policy?65536:src.maxBytes),"size");
      const raw=await file.arrayBuffer();
      if(ticket!==generation)return;
      const obj=src.parse(raw,policy);
      records.push(policy?core.limits(obj):src.project(obj));
    }
    if(policy)setRun(demo?{}:reports,records[0]);
    else{
      const group=src.group(records);
      // If a limit edit is invalid, leave that edit and the last run intact.
      if(!demo&&parseSettings().invalid.size)throw new src.SlipError("policy");
      setRun(group,demo?{}:limits);
    }
  }catch(err){
    if(ticket!==generation)return;
    loading=false;
    for(const field of all(".limit input"))field.disabled=false;
    refresh();
    const issue=err instanceof src.SlipError?err:new src.SlipError("file");
    notice(issue.local(zh)+(!$("stage").hidden?" "+t("preserved"):""));
  }
}
function save(filename,text,type="application/json"){
  const url=URL.createObjectURL(new Blob([text],{type:type+";charset=utf-8"}));
  const anchor=el("a");anchor.download="buildslip"+filename;anchor.href=url;
  document.body.append(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function modal(title){
  $("modalTitle").textContent=t(title);
  $("body").replaceChildren();
  $("modal").showModal();
  return $("body");
}
function guide(){
  const root=modal("guide");
  root.append(el("p",null,t("help1")),el("p",null,t("first")),el("h3",null,t("sourceGuide")));
  const list=el("ul");
  for(const key of core.kinds)if(helpFormats[key])list.append(el("li",null,helpFormats[key][+zh]));
  root.append(list,el("p",null,t("help2")),el("p",null,t("help3")),el("p",null,t("help4")));
}
const json=data=>JSON.stringify(data,null,2)+"\n";
function preview(manual=false){
  if(!data||loading)return;
  const root=modal("preview");
  const text=r.markdown(data);
  const box=el("textarea");box.readOnly=true;box.spellcheck=false;
  box.setAttribute("aria-label","Markdown");box.id="markdown";box.value=text;
  const buttons=el("div","flex downloads");
  const md=el("button",null,"Markdown");md.id="saveMd";
  md.onclick=()=>save("-summary.md",text,"text/markdown");
  buttons.append(md,button("static","saveHtml",()=>save("-summary.html",r.html(data),"text/html")),
    button("summaryJSON","saveJson",()=>save("-summary.json",json(data))));
  root.append(el("p",null,t(manual?"manual":"shareHint")),box,buttons);
  if(manual){box.focus();box.select();}
}
$("copy").onclick=async()=>{
  if(!data||loading)return;
  const id=revision;
  try{
    await navigator.clipboard.writeText(r.markdown(data));
    if(id!==revision)return;
    $("copyTitle").textContent=t("copied");
    clearTimeout(copyReset);
    copyReset=setTimeout(()=>{$("copyTitle").textContent=t("copy");},2200);
  }catch{
    if(id===revision&&!$("modal").open)preview(true);
  }
};
$("preview").onclick=()=>preview();
$("close").onclick=()=>$("modal").close();
$("modal").onclose=()=>{if(!$("modal").open)$("body").replaceChildren();};
$("getLimits").onclick=()=>save("-limits.json",json(core.exportLimits(limits)));
$("offline").onclick=()=>save(".html",pristine,"text/html");
$("lang").onclick=()=>{
  zh=!zh;notice();render();
  if(!$("patchPage").hidden)patchDesk.translate();
  if(loading)notice(t("loadingLabel"));
};
$("example").onclick=loadDemo;
$("tryWording").onclick=()=>{
  if(loading||(!demo&&(Object.keys(reports).length||Object.keys(limits).length)))return;
  loadWordingDemo();
  const label=$("check-wording").querySelector(".more");label.focus();label.scrollIntoView({block:"center"});
};
$("tryIcu").onclick=()=>{
  if(loading||(!demo&&(Object.keys(reports).length||Object.keys(limits).length)))return;
  loadIcuDemo();
  const label=$("check-icu").querySelector(".more");label.focus();label.scrollIntoView({block:"center"});
};
$("tryMerge").onclick=()=>{
  if(loading||(!demo&&(Object.keys(reports).length||Object.keys(limits).length)))return;
  loadMergeDemo();
  const label=$("check-merge").querySelector(".more");label.focus();label.scrollIntoView({block:"center"});
};
$("tryLag").onclick=()=>{
  if(loading||(!demo&&(Object.keys(reports).length||Object.keys(limits).length)))return;
  loadLagDemo();
  const label=$("check-lag").querySelector(".more");label.focus();label.scrollIntoView({block:"center"});
};
$("tryNpm").onclick=()=>{
  if(loading||(!demo&&(Object.keys(reports).length||Object.keys(limits).length)))return;
  loadNpmDemo();
  const label=$("check-npm").querySelector(".more");label.focus();label.scrollIntoView({block:"center"});
};
$("guide").onclick=$("formats").onclick=guide;
$("clear").onclick=()=>{generation++;setRun({},{});};
$("draft").onclick=()=>{
  limits=core.observed(reports,limits);editing={};changed=true;
  notice();render();
};
$("reset").onclick=()=>{
  limits={...saved};editing={};changed=false;
  notice();render();
};
for(const [trigger,id] of [["open","reports"],["loadLimits","limits"]]){
  $(trigger).onclick=()=>$(id).click();
  $(id).onchange=event=>{
    const files=Array.from(event.target.files);event.target.value="";
    load(files,id==="limits");
  };
}
document.addEventListener("dragover",event=>{
  if(event.dataTransfer?.types.includes("Files")){
    event.preventDefault();document.body.classList.add("dropping");
  }
});
document.addEventListener("dragleave",e=>{if(!e.relatedTarget)document.body.classList.remove("dropping");});
document.addEventListener("drop",event=>{
  document.body.classList.remove("dropping");
  if(!event.dataTransfer?.files.length)return;
  event.preventDefault();
  if(!$("patchPage").hidden)patchDesk.load([...event.dataTransfer.files]);
  else load([...event.dataTransfer.files]);
});
if(["#npm","#npm-zh"].includes(location.hash))loadNpmDemo();
else if(["#merge","#merge-zh"].includes(location.hash))loadMergeDemo();
else if(["#wording","#wording-zh"].includes(location.hash))loadWordingDemo();
else if(["#icu","#icu-zh"].includes(location.hash))loadIcuDemo();
else if(["#lag","#lag-zh"].includes(location.hash))loadLagDemo();
else loadDemo();
