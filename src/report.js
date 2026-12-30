"use strict";
const SlipReport=(function(core){
  const labels={
    tests:["Lost clean tests","丢失的稳定测试"],
    junit:["Lost JUnit passes","丢失的 JUnit 通过项"],
    timing:["Span change","总跨度变化"],
    pixels:["Changed pixels","可见像素变化"],
    rows:["Changed rows","变化行数"],
    performance:["Performance","性能评分"],
    coverage:["Line coverage","行覆盖率"],
    patch:["Patch coverage","新增行覆盖率"],
    icu:["Missed ICU branches","漏测的文案分支"],
    reach:["Reachable branches","可达文案分支"],
    wording:["Unseen text changes","未测出的文案变化"],
    wordingScope:["Inputs or message identities changed. Compare the scope in PluralDeck.",
      "输入或语言和键名的组合有变化。请在 PluralDeck 核对范围。"],
    merge:["Minimum held edits","最少暂缓改动"],
    incompatible:["Resolve conflicting choices in the source review.","请回到原始复核中解除冲突的指定。"],
    lag:["Best replay misses","最少未复现笔数"],
    lagLog:["Re-export counts with a saved revision or value column.","请加入原来保存的版本或数值列，再导出统计。"],
    npm:["New npm locations","新进入的 npm 位置"],
    npmBaseline:["Compare two lockfiles to count arrivals.","请先对比两份锁文件，才能计算新进入的位置。"],
    npmScope:["Use the default root scope across all platforms, excluding dev and including optional and required peers.",
      "请在根项目使用默认范围，选择所有平台，排除开发依赖，包含可选依赖和必需同级依赖。"],
    interval:["Unlisted lines could change the verdict.","未列出的行可能改变结论。"],
    noPatch:["No measured added lines.","没有可计量的新增行。"],
    binaryPatch:["Binary changes need a separate review.","二进制文件改动需要独立复核。"],
    fileGap:["A changed file is missing from the coverage report.","覆盖率报告没有列出部分改动文件。"],
    passed:["Within limit","达标"],over:["Outside limit","未达标"],
    missing:["Missing report","缺报告"],unset:["No limit","未设阈值"],review:["Needs review","需核对"],
    status:["Result","结果"],metric:["Check","检查项"],reading:["Observed","实测值"],
    limit:["Limit","阈值"],detail:["Context","依据"],margin:["Margin","余量"],
    testInput:["Resolve the test report warnings first.","请先核对测试报告中的警告。"],
    scope:["The project selection changed.","项目集合有变化。"],
    unexpected:["There are unexpected test results.","本次有意外测试结果。"],
    capture:["Timing or status information is incomplete.","时序或响应状态不完整。"],
    errors:["HTTP error responses increased.","HTTP 错误响应增多。"],
    covered:["Every pixel is hidden.","所有像素都被遮挡。"],
    rowKeys:["Some row identities are unresolved.","部分行的主键不能用于配对。"],
    columns:["Columns were added or removed.","存在列的增删。"],
    noScore:["No valid Lighthouse performance score.","没有可用的 Lighthouse 性能评分。"],
    noLines:["There are no measurable lines.","没有可计量的代码行。"],
    skippedLines:["Some lines were skipped.","存在跳过的代码行。"],
    caveat:["Only supplied reports and configured limits are covered. Check that the runs, filters and environments are comparable.",
      "仅核对已提供的报告和已设阈值。请确认各报告对应同一次检查，筛选与环境可比。"],
    calendar:["This summary omits input names, paths, URLs, source, screenshots and logs. Review the numbers before sharing.",
      "汇总省略了输入文件名、路径、网址、源码、截图和日志。分享前请复核数值。"],
    reviewTitle:["Review required","需要核对"],
    overTitle:["Limits exceeded","存在未达标项"],
    passedTitle:["All listed checks within limits","列出的检查均达标"],
    unsetTitle:["Set limits to complete the review","设置阈值后可判断是否达标"]
  };
  const statuses=["passed","over","review","missing","unset"];
  function make(zh=false){
    const t=k=>labels[k][+zh];
    const fmt=n=>n.toLocaleString(zh?"zh-CN":"en-US",{maximumFractionDigits:2});
    const signed=n=>(n>0?"+":"")+fmt(n);
    const measure=(key,n,sign=false)=>n===null?"—":(sign?signed(n):fmt(n))+
      (key==="coverage"||key==="patch"?"%":key==="timing"?" ms":"");
    const observed=row=>measure(row.kind,row.value,row.kind==="timing");
    const rule=row=>row.limit===null?"—":(row.rule==="min"?"≥ ":"≤ ")+measure(row.kind,row.limit);
    const delta=row=>row.margin===null?"—":signed(row.margin)+
      (row.kind==="coverage"||row.kind==="patch"?(zh?" 个百分点":" pp"):row.kind==="timing"?" ms":"");
    const title=data=>t(data.verdict+"Title");
    const breakdown=data=>statuses.filter(st=>data.counts[st]).map(st=>t(st)+" "+fmt(data.counts[st])).join(" · ");
    const metric=row=>t(row.kind==="tests"&&row.facts?.junitBefore?"junit":row.kind);
    function facts(row){
      if(row.state==="missing")return zh?"规则要求此报告。":"The limits file requires this report.";
      const f=row.facts;
      switch(row.kind){
        case "tests":return zh?fmt(f.retained)+" 项保留，"+fmt(f.gained)+" 项新增通过，"+fmt(f.unexpected)+" 项意外":
          fmt(f.retained)+" retained, "+fmt(f.gained)+" gained, "+fmt(f.unexpected)+" unexpected";
        case "timing":return fmt(f.baseline)+" → "+fmt(f.current)+" ms"+(zh?"，空闲 ":", idle ")+signed(f.idle)+
          (zh?" ms，独占等待 ":" ms, solo wait ")+signed(f.wait)+" ms";
        case "pixels":return zh?fmt(f.visible)+" 个可见，"+fmt(f.hidden)+" 个已遮挡":
          fmt(f.visible)+" visible, "+fmt(f.hidden)+" masked";
        case "rows":return zh?fmt(f.changed)+" 行修改，"+fmt(f.added)+" 行新增，"+fmt(f.removed)+" 行删除":
          fmt(f.changed)+" edited, "+fmt(f.added)+" added, "+fmt(f.removed)+" removed";
        case "performance":return zh?"Lighthouse 性能类别，满分 100":"Lighthouse performance out of 100";
        case "wording":{
          const add=f.add===f.lower?fmt(f.add):fmt(f.lower)+"–"+fmt(f.add);
          return zh?fmt(f.messages)+" 条共同文案中有 "+fmt(f.changed)+" 条变化，已有用例能看到 "+
            fmt(f.seen)+" 条。建议补测 "+add+" 条":
            fmt(f.changed)+" of "+fmt(f.messages)+" messages changed. Current tests reveal "+
            fmt(f.seen)+". Suggested additions "+add;
        }
        case "icu":{
          const bound=(low,high)=>low===high?fmt(high):fmt(low)+"–"+fmt(high);
          const keep=bound(f.keepMin,f.keep),compact=bound(f.compactMin,f.compact);
          return zh?fmt(f.languages)+" 种语言，"+fmt(f.messages)+" 条文案。已有 "+fmt(f.saved)+" 条用例覆盖 "+
            fmt(f.covered)+"/"+fmt(f.reachable)+" 个分支。全部保留需增加 "+keep+" 条，精简后共 "+compact+" 条":
            fmt(f.languages)+" locales, "+fmt(f.messages)+" messages. "+fmt(f.saved)+" cases reach "+
            fmt(f.covered)+"/"+fmt(f.reachable)+". Add "+keep+" to keep all, or use "+compact+" total in compact mode";
        }
        case "reach":return zh?"共 "+fmt(f.branches)+" 个选项。范围外有 "+fmt(f.domain)+" 个没有取值，"+
          fmt(f.parent)+" 个与上层冲突，"+fmt(f.excluded)+" 个被规则排除":
          fmt(f.branches)+" options. Outside scope due to input values "+fmt(f.domain)+
          ", parent conditions "+fmt(f.parent)+", exclusions "+fmt(f.excluded);
        case "merge":{
          if(f.required!==undefined)return zh?
            fmt(f.required)+" 组选择只剩 "+fmt(f.available)+" 个目标":
            fmt(f.required)+(f.required===1?" decision, ":" decisions, ")+
            fmt(f.available)+(f.available===1?" available target":" available targets");
          return zh?"逐项至少暂缓 "+fmt(f.independent)+" 项，共用位置再增加 "+fmt(f.competition)+
            " 项。验证下界为 "+fmt(f.lowerBound):
            fmt(f.independent)+" unavoidable separately, "+fmt(f.competition)+
            " more from shared targets. Verified lower bound "+fmt(f.lowerBound);
        }
        case "lag":{
          const n=fmt(f.events);
          if(f.best===undefined)return zh?n+" 笔记录":n+" events";
          const step={1:"ms",1000:"s",60000:"min",3600000:"h"}[f.gridMs];
          const mode=f.byValue?(f.decimal?(zh?"金额":"decimal values"):(zh?"原文":"text values")):(zh?"版本":"revisions");
          return zh?"按"+mode+"核对 "+n+" 笔，步长 1 "+step+"。当前吻合 "+fmt(f.matched)+
            " 笔，统一延迟最多 "+fmt(f.best)+" 笔，分别选延迟可达 "+fmt(f.possible)+" 笔":
            n+" events by "+mode+", 1 "+step+" steps. "+fmt(f.matched)+" matched now, "+
            fmt(f.best)+" at best with one delay, "+fmt(f.possible)+" with separate delays";
        }
        case "npm":{
          if(f.baseline===undefined)return zh?fmt(f.current)+" 个可达位置":fmt(f.current)+" reachable";
          const dev=f.promoted===undefined?"":(zh?"，其中 "+fmt(f.promoted)+" 个从开发转入":" ("+fmt(f.promoted)+" from dev)");
          const edits=f.changed?(zh?"，另有 "+fmt(f.changed)+" 个位置版本或来源变化或无法匹配":
            ", "+fmt(f.changed)+" changed or uncertain releases"):"";
          return (zh?fmt(f.baseline)+" → "+fmt(f.current)+" 个可达位置，进入 "+fmt(f.entered)+
            " 个"+dev+"，离开 "+fmt(f.left)+" 个":
            fmt(f.baseline)+" → "+fmt(f.current)+" reachable, "+fmt(f.entered)+" arrivals"+
            dev+", "+fmt(f.left)+" departures")+edits;
        }
        case "patch":{
          const band=f.low===null||f.high===f.low?"":(zh?"，可能范围 ":", range ")+fmt(f.low)+"–"+fmt(f.high)+"%";
          return (zh?fmt(f.added)+" 行新增，"+fmt(f.covered)+" 行覆盖，"+fmt(f.missed)+" 行未覆盖，"+
            fmt(f.unreported)+" 行未列出，"+fmt(f.unmatched)+" 行文件未匹配，"+fmt(f.excluded)+" 行排除":
            fmt(f.added)+" added, "+fmt(f.covered)+" covered, "+fmt(f.missed)+" missed, "+
            fmt(f.unreported)+" unlisted, "+fmt(f.unmatched)+" unmatched, "+fmt(f.excluded)+" excluded")+band;
        }
        case "coverage":return zh?fmt(f.total)+" 行中覆盖了 "+fmt(f.covered)+" 行":
          fmt(f.covered)+" of "+fmt(f.total)+" lines covered";
      }
    }
    function explanation(row){
      const notes=[facts(row),...row.reasons.map(t)];
      const f=row.facts;
      if(f.junitBefore||f.possibleMoves||["patch","npm","lag","merge","wording"].includes(row.kind)&&row.reasons.length)notes[0]+=zh?"。":".";
      if(f.junitBefore){
        notes.push((zh?"JUnit XML 文件数 ":"JUnit XML files ")+fmt(f.junitBefore)+" → "+fmt(f.junitCurrent)+
          (zh?"，报告可能省略重试。":". Retries may be omitted."));
      }
      if(f.possibleMoves)notes.push(zh?"同名移动候选 "+fmt(f.possibleMoves)+" 对，仍按原标识计数。":
        "Possible moves · "+fmt(f.possibleMoves)+". Strict counts still apply.");
      return notes.join(zh&&(f.junitBefore||f.possibleMoves||row.kind==="npm"||row.kind==="lag"||row.kind==="merge"||row.kind==="wording")?"":" ");
    }
    const headers=["metric","reading","limit","margin","status","detail"].map(t);
    const cells=row=>[metric(row),observed(row),rule(row),delta(row),t(row.state),explanation(row)];
    function markdown(data){
      const table=row=>"| "+row.join(" | ")+" |";
      // GitHub job summaries and PR comments share a narrow viewport.
      // Pair the verdict with its check, then keep all three numbers together.
      const titles=[t("metric"),[t("reading"),t("limit"),t("margin")].join(" · ")];
      const rows=data.rows.map(row=>{
        const [name,value,limit,margin,state,context]=cells(row);
        return table([name+"<br>**"+state+"**",
          "**"+value+"** · "+limit+" · "+margin+"<br>"+context]);
      });
      return ["## BuildSlip · "+title(data),"","**"+breakdown(data)+"**","",
        table(titles),"| --- | --- |",...rows,
        "",t("caveat"),"",t("calendar"),""].join("\n");
    }
    function html(data){
      const escape=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
      const element=(tag,text)=>"<"+tag+">"+escape(text)+"</"+tag+">";
      const rows=data.rows.map(row=>'<tr class="'+row.state+'">'+cells(row).map((value,i)=>
        i?'<td data-label="'+escape(headers[i])+'">'+escape(value)+'</td>':
          '<th scope="row">'+escape(value)+'<small>'+core.metrics[row.kind].source+'</small></th>').join("")+"</tr>");
      return ["<!doctype html>",'<html lang="'+(zh?"zh-CN":"en")+'"><head><meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width,initial-scale=1">',
        '<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;">',
        element("title","BuildSlip · "+title(data)),
        "<style>",
        "*{box-sizing:border-box}body{background:#f2f5f2;color:#123331;margin:0;font:15px/1.55 system-ui,sans-serif;font-variant-numeric:tabular-nums}",
        "main{max-width:1100px;width:94%;margin:4vh auto;padding:3%;background:white;border:1px solid #cfdfd9;border-radius:17px}",
        "h1{font-size:clamp(23px,4vw,36px);line-height:1.2;letter-spacing:-.03em;margin:12px 0}header strong{color:#066650;letter-spacing:.08em}",
        "table{margin:25px auto;border-collapse:collapse;width:100%}th,td{text-align:left;vertical-align:top;border-top:1px solid #d1ddd9;padding:12px 8px}",
        "thead th{font-size:13px;background:#eff5f1;color:#48635e}td:not(:last-child){white-space:nowrap}td:nth-child(5){font-weight:650;color:#805100}",
        ".passed td:nth-child(5){color:#00654c}.over td:nth-child(5){color:#ad381a}small{font-weight:450;display:block;color:#536967}",
        "footer{font-size:13px;color:#49625e}footer p{margin:6px 0}tr{break-inside:avoid}",
        "@media(max-width:870px){table,tbody,tr,td,th{display:block}tr{margin:18px 0}td{border:0;padding:3px 8px}th{padding-top:10px}td:before{content:attr(data-label);display:inline-block;min-width:105px;color:#52645e;font-size:13px;font-weight:500}thead{position:absolute;clip-path:inset(50%);height:1px;width:1px;overflow:hidden}}",
        "@media print{main{width:100%;border:0;margin:0;padding:0}body{background:white;font-size:11px}th,td{padding:7px 4px}}",
        "</style></head><body><main><header><strong>BUILDSLIP</strong>",
        element("h1",title(data)),element("p",breakdown(data)),"</header><table><thead><tr>",
        headers.map(v=>element("th",v)).join(""),"</tr></thead><tbody>",rows.join("\n"),"</tbody></table><footer>",
        element("p",t("caveat")),element("p",t("calendar")),"</footer></main></body></html>",""].join("\n");
    }
    return Object.freeze({t,fmt,signed,measure,observed,rule,delta,title,breakdown,metric,facts,explanation,markdown,html});
  }
  return Object.freeze({make,statuses:Object.freeze(statuses)});
})(typeof module!=="undefined"&&module.exports?require("./core.js"):BuildSlip);
if(typeof module!=="undefined"&&module.exports)module.exports=SlipReport;
