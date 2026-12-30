"""Cross-browser checks against the standalone HTML using only synthetic data."""
import json
import os
from pathlib import Path
import subprocess

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parent
ORIGIN = "https://fixture.test/"
MARKER = "PRIVATE_BS_"


def sample(report, side):
    return {"name": f"{MARKER}file_{side}.json", "mimeType": "application/json",
            "buffer": json.dumps(report).encode()}


def main():
    problems = []
    with sync_playwright() as p:
        engine = os.getenv("TEST_ENGINE", "chromium")
        if engine not in ("chromium", "firefox", "webkit"):
            raise ValueError("TEST_ENGINE must be chromium, firefox or webkit")
        browser = getattr(p, engine).launch(executable_path=os.getenv(engine.upper()+"_PATH") or None)
        # All engines route only to these in-memory pages. Chromium additionally
        # supports offline emulation without blocking the fixture itself.
        context = browser.new_context(offline=engine == "chromium", locale="en-US",
                                      viewport={"width":1340, "height":950})
        pages = {ORIGIN: (ROOT / "index.html").read_bytes()}

        def route(request):
            url = request.request.url
            if url not in pages:
                problems.append(("network", url[:100]))
                return request.abort()
            return request.fulfill(content_type="text/html; charset=utf-8", body=pages[url])

        context.route("**/*", route)
        page = context.new_page()
        page.set_default_timeout(7600)
        page.on("pageerror", lambda error: problems.append(("page",str(error))))
        page.on("console", lambda m: problems.append(("console",m.text[:200])) if m.type=="error" else None)
        page.goto(ORIGIN)
        get, click, key = page.locator, page.click, page.keyboard.press

        def save(selector):
            with page.expect_download() as event:
                click(selector)
            d = event.value
            assert MARKER not in d.suggested_filename
            body = d.path().read_bytes()
            assert MARKER.encode() not in body
            return body

        def fit(width):
            page.set_viewport_size({"width":width, "height":950})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), width

        def summary():
            click("#preview")
            result = json.loads(save("#saveJson"))
            click("#close")
            return result

        def private():
            assert MARKER not in page.content()

        names = ["tests","timing","pixels","rows","lighthouse","coverage"]
        files = ["examples/"+name+".json" for name in names]
        command = ["node","buildslip.cjs",*files,"--limits","examples/limits.json"]
        cli = lambda *args:subprocess.check_output([*command,*args],cwd=ROOT)
        original = json.loads(cli("--format","json"))
        policy = json.loads((ROOT/"examples/limits.json").read_bytes())
        fixtures = [json.loads((ROOT/f).read_bytes()) for f in files]
        fixtures[4]["requestedUrl"]="https://private.invalid/"+MARKER
        fixtures[4]["audits"]={"time-to-interactive":{"title":MARKER+"log"}}
        fixtures[5][MARKER+"src/file.js"]={"lines":{"pct":0}}
        for f in fixtures:
            f["inputFileName"]=MARKER+"<b>not markup</b>"
        batch = [sample(f,i) for i,f in enumerate(fixtures)]
        assert summary()==original
        expect(get("#track i.passed")).to_have_count(4)
        expect(get("#track i.over")).to_have_count(2)
        for language in ("en","zh-CN"):
            expect(get("html")).to_have_attribute("lang",language)
            expect(get(".titles span").nth(1)).to_have_text("Observed" if language=="en" else "实测值")
            for w in (320,375,416,560,680,768,986,1024,1161,1340):
                fit(w)
                assert page.evaluate("""()=>Array.from(document.querySelectorAll('.row,.check,.panel,.slip'))
                    .every(el=>el.scrollWidth<=el.clientWidth+1)"""),(language,w)
            if os.getenv("CAPTURE_DOCS")=="1":
                page.screenshot(path=ROOT/"docs"/(language+".png"),full_page=True)
            click("#guide")
            expect(get("#modal")).to_be_visible()
            key("Escape")
            expect(get("#modal")).to_be_hidden()
            click("#lang")
        get("#check-timing button").focus()
        key("Enter")
        expect(get("#tip-timing")).to_contain_text("2,410")
        get("#input-timing").fill("430")
        expect(get("#track i.over")).to_have_count(1)
        assert summary()["rows"][1]["margin"]==0
        get("#input-timing").fill("-5")
        expect(get("#input-timing")).to_have_attribute("aria-invalid","true")
        for btn in ("#copy","#preview","#getLimits","#draft"):
            expect(get(btn)).to_be_disabled()
        click("#lang")
        expect(get("#input-timing")).to_have_value("-5")
        expect(get("#verdict")).to_have_text("请核对阈值")
        get("#input-timing").focus()
        key("Escape")
        expect(get("#input-timing")).to_have_value("250")
        click("#lang")
        get("#input-coverage").fill("93.34")
        expect(get("#track i.over")).to_have_count(3)
        get("#input-coverage").fill("93.330")
        expect(get("#preview")).to_be_disabled()
        click("#reset")
        assert summary()==original
        assert json.loads(save("#getLimits"))==policy

        # A real import removes the reports and limits of the demo.
        get("#reports").set_input_files(batch)
        expect(get("#sample")).to_be_hidden()
        expect(get("#summary")).to_have_text("No limit 6")
        private()
        expect(get("#getLimits")).to_be_disabled()
        get("#input-timing").fill("75")
        click("#draft")
        expected = json.loads(cli("--format","json"))
        limits = json.loads(save("#getLimits"))
        assert limits["maxSpanIncreaseMs"]==75 and limits["minLineCoverage"]==93.33
        expect(get("#track i.over")).to_have_count(1)
        get("#limits").set_input_files(sample(policy,8))
        expect(get("#track i.over")).to_have_count(2)
        assert summary()==expected
        private()
        for language in ("en","zh-CN"):
            args=["--zh"] if language=="zh-CN" else []
            click("#preview")
            md=save("#saveMd")
            assert md==cli("--format","markdown",*args)
            assert get("#markdown").input_value()==md.decode()
            static=save("#saveHtml")
            assert static==cli("--format","html",*args)
            assert b"<script" not in static and b"https://" not in static
            click("#close")
            pages[ORIGIN+"summary"]=static
            other=context.new_page()
            other.goto(ORIGIN+"summary")
            expect(other.locator("tbody tr")).to_have_count(6)
            expect(other.locator("tbody tr.over")).to_have_count(2)
            assert not other.locator("script,iframe,a,img").count()
            for w in [320,375,768,871,1100]:
                other.set_viewport_size({"width":w,"height":900})
                assert other.evaluate("document.documentElement.scrollWidth<=innerWidth"),(language,w)
            other.close()
            click("#lang")
        private()

        # Clipboard denial must fall back to selectable Markdown.
        page.evaluate("""()=>{Object.defineProperty(navigator,"clipboard",{configurable:true,value:{
            writeText:()=>Promise.reject(Error("denied"))}})}""")
        click("#copy")
        expect(get("#modal")).to_be_visible()
        expect(get("#markdown")).to_be_focused()
        assert get("#markdown").input_value()==cli().decode()
        click("#close")
        page.evaluate("""()=>{Object.defineProperty(navigator,"clipboard",{configurable:true,value:{
            writeText:text=>{window.copied=text;return Promise.resolve()}}})}""")
        click("#copy")
        expect(get("#copyTitle")).to_have_text("Copied")
        assert page.evaluate("window.copied")==cli().decode()
        for invalid in [[batch[0],batch[0]],[batch[0],sample({},3)],[sample(policy,7)],batch+[batch[0]]]:
            get("#reports").set_input_files(invalid)
            expect(get("#error")).to_contain_text("kept")
            assert summary()==expected
            private()
        get("#limits").set_input_files(sample({**policy,"arbitrary":MARKER},5))
        expect(get("#error")).to_contain_text("kept")
        assert summary()==expected
        # The next run is a whole replacement. It cannot borrow old passes.
        get("#reports").set_input_files([batch[4],batch[5]])
        expect(get("#summary")).to_contain_text("Missing report 4")
        assert get("#input-tests").evaluate("f=>f.readOnly")
        assert summary()["verdict"]=="review"
        pages[ORIGIN+"offline"]=save("#offline")
        click("#clear")
        expect(get("#empty")).to_be_visible()
        assert get("#rows").text_content()==get("#items").text_content()==""
        private()
        click("#example")
        get("#limits").set_input_files(sample(policy,5))
        expect(get("#sample")).to_be_hidden()
        expect(get("#summary")).to_have_text("Missing report 6")
        expect(get("#copy")).to_be_disabled()
        no_score={**fixtures[4],"runtimeError":{"message":MARKER}}
        get("#reports").set_input_files([sample(no_score,4),batch[5]])
        expect(get("#check-performance")).to_have_attribute("data-state","review")
        expect(get("#tip-performance")).to_be_visible()
        assert summary()["counts"]["review"]==1
        fit(320)
        private()
        junit=json.loads((ROOT/"examples/tests-junit.json").read_bytes())
        junit["files"]["filename"]=MARKER+"private.xml"
        get("#reports").set_input_files([sample(junit,7),*batch[1:]])
        expect(get("#check-tests .caption b")).to_have_text("Lost JUnit passes")
        expect(get("#check-tests")).to_have_attribute("data-state","over")
        expect(get("#input-tests")).to_have_attribute("aria-label","Lost JUnit passes · Maximum")
        click("#check-tests .more")
        expect(get("#tip-tests")).to_contain_text("Retries may be omitted")
        expect(get("#tip-tests")).to_contain_text("Possible moves")
        assert summary()["rows"][0]["facts"]["possibleMoves"]==1
        click("#lang")
        expect(get("#check-tests .caption b")).to_contain_text("JUnit")
        fit(320)
        private()
        click("#lang")
        page.goto(ORIGIN+"offline")
        expect(get("#sample")).to_be_visible()
        assert summary()==expected
        assert page.evaluate("[localStorage.length,sessionStorage.length]")==[0,0]

        page.goto(ORIGIN+"#patch")
        # Navigating only the hash need not reload the document.
        page.reload()
        expect(get("#pcRuling")).to_have_attribute("data-state","review")
        expect(get("#pcMeasured")).to_have_text("77.77%")
        expect(get("#pcLabels button")).to_have_count(2)
        click("#pcExpandLabels")
        expect(get("#pcLabels button")).to_have_count(3)
        click("#pcExpandLabels")
        expect(get("#pcLabels button")).to_have_count(2)
        get("#pcLabels button").first.click()
        assert get(".pcLine").count()==6
        click("#pcResetLabels")
        click('#pcFilters [data-filter="missed"]')
        assert get(".pcNum").all_inner_texts()==["+10","+13"]
        assert get(".pcLine code").all_text_contents()[0].strip()=="cost += 6"
        for language in ("en","zh-CN"):
            for w in (320,370,460,540,768,980,1012,1340):
                fit(w)
            click("#lang")
        for val,expected_state in [("bad","invalid"),("60","passed"),("90","over"),("80","review")]:
            get("#pcLimit").fill(val)
            expect(get("#pcRuling")).to_have_attribute("data-state",expected_state)
            assert get("#pcUse").is_disabled()==(val=="bad")
        gd=ROOT/"examples/change"
        raw=(gd/"counts.json").read_bytes()
        assert save("#pcSave")==raw
        click("#pcUse")
        expect(get("#check-patch")).to_have_attribute("data-state","review")
        assert summary()["rows"][0]["facts"]["unreported"]==2
        click("#example")
        expect(get("#track i.passed")).to_have_count(4)

        def upload(name, raw):
            return {"name":name,"mimeType":"application/octet-stream","buffer":raw}
        d=(gd/"shipping.diff").read_text().replace("app/delivery.py","app/"+MARKER+".py").replace("return cost","<b>PRIVATE_SOURCE</b>")
        c=(gd/"current.json").read_text().replace("app/delivery.py","/repo/app/"+MARKER+".py").replace("test_fee.py",MARKER+"_ctx.py")
        pair=[upload(MARKER+".json",c.encode()),upload(MARKER+".diff",d.encode())]
        get("#reports").set_input_files(batch)
        expect(get("#sample")).to_be_hidden()
        get("#limits").set_input_files(sample(policy,6))
        expect(get("#track i.passed")).to_have_count(4)
        click("#inspectPatch")
        click("#pcDemo")
        expect(get("#pcUse")).to_be_disabled()
        get("#pcFiles").set_input_files(pair)
        expect(get("#pcSample")).to_be_hidden()
        expect(get("#pcRuling")).to_have_attribute("data-state","review")
        expect(get('#pcFilters [data-filter="unmatched"]')).to_be_visible()
        assert "PRIVATE_SOURCE" not in page.content()
        expect(get("#pcCandidate")).to_have_text("/repo/")
        click("#pcTryPrefix")
        expect(get("#pcMeasured")).to_have_text("77.77%")
        expect(get("#pcHint")).to_be_hidden()
        click("#pcOptions")
        get("#pcPrefix").fill("/repo")
        expect(get("#pcSave")).to_be_disabled()
        click("#pcApplyRoot")
        expect(get("#pcMeasured")).to_have_text("77.77%")
        assert not get("#pcSource").is_checked()
        get("#pcSource").check()
        assert "PRIVATE_SOURCE" in get("#pcRows").inner_text()
        assert get("#pcRows b").count()==0
        get("#pcLimit").fill("80")
        assert save("#pcSave")==raw
        copy=save("#offline")
        assert b"PRIVATE_SOURCE" not in copy
        click("#pcUse")
        expect(get("#check-patch")).to_have_attribute("data-state","review")
        expect(get("#count")).to_have_text("7")
        fit(320)
        seven=summary()
        assert seven["rows"][:6]==original["rows"]
        assert seven["counts"]=={"passed":4,"over":2,"review":1,"unset":0,"missing":0}
        private()
        assert "PRIVATE_SOURCE" not in page.content()
        click("#inspectPatch")
        get("#pcFiles").set_input_files([pair[1]])
        expect(get("#pcMessage")).to_have_class("error")
        expect(get("#pcSave")).to_be_disabled()
        click("#pcBack")
        assert summary()==seven
        private()
        npm=json.loads((ROOT/"examples/npm.json").read_bytes())
        npm_policy=json.loads((ROOT/"examples/npm-limits.json").read_bytes())
        at_limit={"format":"buildslip-limits/1","maxNpmArrivals":2}
        click("#clear")
        click("#tryNpm")
        expect(get("#tip-npm")).to_be_visible()
        expect(get("#check-npm")).to_have_attribute("data-state","over")
        expect(get(".npmTrack .arriving")).to_have_count(2)
        expect(get(".npmTrack .departing")).to_have_count(2)
        for w in (320,375,540,768,900,1340):
            fit(w)
        assert summary()["rows"][0]["value"]==2
        get("#input-npm").fill("2")
        expect(get("#check-npm")).to_have_attribute("data-state","passed")
        assert json.loads(save("#getLimits"))==at_limit
        click("#lang")
        expect(get("#tip-npm")).to_be_visible()
        click("#reset")
        assert json.loads(save("#getLimits"))==npm_policy
        click("#example")
        assert summary()==original
        page.goto(ORIGIN+"#npm-zh")
        page.reload()
        expect(get("html")).to_have_attribute("lang","zh-CN")
        expect(get(".npmGraph")).to_contain_text("净增长 0")
        alone=summary()
        get("#reports").set_input_files(sample({**npm,"schema":"omitmap.details.v1","names":[MARKER]},9))
        expect(get("#error")).to_be_visible()
        assert summary()==alone
        get("#reports").set_input_files(sample(npm,8))
        expect(get("#input-npm")).to_have_value("")
        expect(get("#check-npm")).to_have_attribute("data-state","unset")
        click("#draft")
        assert json.loads(save("#getLimits"))==at_limit
        get("#reports").set_input_files(sample({**npm,"comparison":None},8))
        expect(get("#check-npm")).to_have_attribute("data-state","review")
        expect(get("#tip-npm")).to_be_visible()
        get("#limits").set_input_files(sample({**policy,"minPatchCoverage":80,"maxNpmArrivals":0},9))
        full=batch+[sample(json.loads((ROOT/"examples/change/counts.json").read_bytes()),7),sample(npm,8)]
        get("#reports").set_input_files(full)
        expect(get("#count")).to_have_text("8")
        expect(get("#check-npm")).to_have_attribute("data-state","over")
        for w in (320,390,640,873,1340):
            fit(w)
        whole=summary()
        assert whole["rows"][:6]==original["rows"]
        assert whole["counts"]=={"passed":4,"over":3,"review":1,"unset":0,"missing":0}
        get("#reports").set_input_files(full+[full[-1]])
        expect(get("#error")).to_be_visible()
        assert summary()==whole
        private()
        lag=json.loads((ROOT/"examples/lag.json").read_bytes())
        lag_policy=json.loads((ROOT/"examples/lag-limits.json").read_bytes())
        assert get("#tryLag").is_hidden()
        click("#clear")
        click("#tryLag")
        expect(get("#tip-lag")).to_be_visible()
        expect(get("#check-lag")).to_have_attribute("data-state","over")
        expect(get(".lagLedger.target .hit")).to_have_count(5)
        expect(get(".lagLedger.target .miss")).to_have_count(1)
        assert get(".lagSplit strong").all_text_contents()==["1","1","0"]
        assert json.loads(save("#getLimits"))==lag_policy
        assert summary()["rows"][0]["value"]==1
        for w in (320,375,540,768,900,1340):
            fit(w)
        click("#lang")
        expect(get(".lagGraph")).to_contain_text("Best shared delay")
        get("#input-lag").fill("1")
        expect(get("#check-lag")).to_have_attribute("data-state","passed")
        click("#reset")
        assert json.loads(save("#getLimits"))==lag_policy
        page.goto(ORIGIN+"#lag-zh")
        page.reload()
        expect(get("html")).to_have_attribute("lang","zh-CN")
        expect(get(".lagGraph")).to_contain_text("最佳统一延迟")
        summary_before=summary()
        get("#reports").set_input_files(sample({"schema":"lagproof.report.v1","private":[MARKER]},10))
        expect(get("#error")).to_be_visible()
        assert summary()==summary_before
        get("#reports").set_input_files(sample({**lag,"mode":"none","saved":None},9))
        expect(get("#tip-lag")).to_contain_text("原来保存的版本")
        expect(get("#check-lag")).to_have_attribute("data-state","review")
        expect(get("#draft")).to_be_disabled()
        get("#limits").set_input_files(ROOT/"examples/ten-limits.json")
        proofs={n:json.loads((ROOT/"examples"/(n+".proof.json")).read_bytes())
                for n in ("booking","pinned","blocked","desk")}
        merge_policy=json.loads((ROOT/"examples/merge-limits.json").read_bytes())
        ten=full+[sample(lag,9),sample(proofs["booking"],10)]
        get("#reports").set_input_files(ten)
        expect(get("#count")).to_have_text("10")
        assert summary()["rows"][:8]==whole["rows"]
        assert summary()["counts"]=={"passed":5,"over":4,"review":1,"unset":0,"missing":0}
        get("#reports").set_input_files(ten+[ten[-1]])
        expect(get("#error")).to_be_visible()
        assert summary()["counts"]["over"]==4
        private()
        if os.getenv("CAPTURE_DOCS")=="1":
            for fragment,size,name in [("#merge",(1340,870),"merge"),("#merge-zh",(1320,864),"merge-zh")]:
                page.set_viewport_size({"width":size[0],"height":size[1]})
                page.goto(ORIGIN+fragment)
                page.reload()
                expect(get("#tip-merge")).to_be_visible()
                page.screenshot(path=ROOT/"docs"/(name+".png"))
            get("#reports").set_input_files(ten)
            expect(get("#count")).to_have_text("10")
        assert get("#tryMerge").is_hidden()
        click("#clear")
        click("#tryMerge")
        expect(get("#tip-merge")).to_be_visible()
        expect(get("#check-merge")).to_have_attribute("data-state","passed")
        assert get(".proofCounts strong").all_text_contents()==["0","2","2"]
        assert json.loads(save("#getLimits"))==merge_policy
        for width in (320,375,540,768,950,1340):
            fit(width)
        click("#lang")
        expect(get('h1[data-t="headline"]')).to_have_text("Why hold two edits?")
        click("#proof-pinned")
        expect(get("#proof-pinned")).to_be_focused()
        expect(get("#check-merge")).to_have_attribute("data-state","over")
        assert get(".proofCounts strong").all_text_contents()==["0","3","3"]
        get("#input-merge").fill("3")
        expect(get("#check-merge")).to_have_attribute("data-state","passed")
        click("#proof-blocked")
        expect(get("#proof-blocked")).to_have_attribute("aria-pressed","true")
        expect(get('h1[data-t="headline"]')).to_have_text("Can both get the slot?")
        expect(get("#input-merge")).to_have_value("3")
        expect(get("#check-merge")).to_have_attribute("data-state","review")
        assert get(".proofCounts strong").all_text_contents()==["2","1","1"]
        get("#input-merge").fill("100000")
        row=summary()["rows"][0]
        assert row["state"]=="review" and row["margin"] is None and row["value"] is None
        click("#proof-desk")
        assert get(".proofCounts strong").all_text_contents()==["3","0","3"]
        click("#reset")
        expect(get("#check-merge")).to_have_attribute("data-state","over")
        assert json.loads(save("#getLimits"))==merge_policy
        page.goto(ORIGIN+"#merge-zh")
        page.reload()
        expect(get("html")).to_have_attribute("lang","zh-CN")
        expect(get('h1[data-t="headline"]')).to_have_text("为什么要暂缓两项？")
        baseline=summary()
        for malformed,message in [
                ({**proofs["booking"],"loss":1},"无法通过验证"),
                ({**proofs["blocked"],"shortage":{"units":[1],"slots":[]}},"无法通过验证"),
                ({"format":"rowtrail-merge-counts/1","source":MARKER},"数值证明")]:
            get("#reports").set_input_files(sample(malformed,10))
            expect(get("#error")).to_contain_text(message)
            assert summary()==baseline
            private()
        get("#reports").set_input_files(sample(proofs["blocked"],10))
        expect(get("#check-merge")).to_have_attribute("data-state","review")
        expect(get(".proofCases")).to_have_count(0)
        expect(get(".proofHint")).to_have_count(0)
        expect(get("#draft")).to_be_disabled()
        expect(get("#input-merge")).to_have_value("")
        get("#limits").set_input_files(sample(merge_policy,11))
        expect(get("#input-merge")).to_have_value("2")
        get("#reports").set_input_files(sample(proofs["booking"],10))
        expect(get("#check-merge")).to_have_attribute("data-state","passed")
        assert summary()==baseline
        click("#check-merge .more")
        assert get(".proofCounts strong").all_text_contents()==["0","2","2"]
        expect(get(".proofCases")).to_have_count(0)
        for content in (save("#getLimits"),json.dumps(summary()).encode()):
            assert not any(secret in content for secret in (b'"units"',b'"choice"',b'"prices"',b"Pine",b"14:00"))
        private()
        counts={name:json.loads((ROOT/"examples"/("pluraldeck-"+name+".json")).read_bytes())
                for name in ("original","narrow","fixed")}
        rules=json.loads((ROOT/"examples/icu-limits.json").read_bytes())
        changes={name:json.loads((ROOT/"examples"/("wording-"+name+".json")).read_bytes())
                 for name in ("original","reviewed","fixed","scope")}
        twelve=ten+[sample(counts["original"],11),sample(changes["original"],12)]
        get("#limits").set_input_files(ROOT/"examples/all-limits.json")
        get("#reports").set_input_files(twelve)
        expect(get("#count")).to_have_text("13")
        data=summary()
        assert data["rows"][:8]==whole["rows"]
        assert data["counts"]=={"passed":6,"over":6,"review":1,"unset":0,"missing":0}
        get("#reports").set_input_files(twelve+[twelve[-1]])
        expect(get("#error")).to_be_visible()
        assert summary()==data
        expect(get("#tryIcu")).to_be_hidden()
        click("#clear")
        click("#tryIcu")
        expect(get("#check-icu .more")).to_be_focused()
        expect(get("#tip-icu")).to_be_visible()
        expect(get(".icuSummary strong")).to_have_text("32 / 32")
        expect(get(".icuTrack .hit")).to_have_count(32)
        expect(get(".icuTrack .out")).to_have_count(4)
        assert json.loads(save("#getLimits"))==rules
        expect(get("#input-reach")).to_have_attribute("inputmode","numeric")
        assert "%" not in get("#input-reach").get_attribute("aria-label")
        for name,states,score in [
                ("original",["over","passed"],"32 / 33"),
                ("fixed",["passed","passed"],"33 / 33"),
                ("narrow",["passed","over"],"32 / 32")]:
            click("#icu-"+name)
            expect(get("#icu-"+name)).to_be_focused()
            expect(get("#icu-"+name)).to_have_attribute("aria-pressed","true")
            expect(get(".icuSummary strong")).to_have_text(score)
            cli=["node","buildslip.cjs","examples/pluraldeck-"+name+".json","--format","json",
                 "--limits","examples/icu-limits.json"]
            result=summary()
            assert result==json.loads(subprocess.check_output(cli,cwd=ROOT))
            assert [r["state"] for r in result["rows"]]==states
            for width in (320,375,540,768,950,1340):
                fit(width)
        get("#input-reach").fill("32.1")
        expect(get("#warning-reach")).to_be_visible()
        expect(get("#preview")).to_be_disabled()
        click("#icu-fixed")
        expect(get("#input-reach")).to_have_value("32.1")
        click("#reset")
        expect(get("#input-reach")).to_have_value("33")
        assert summary()["verdict"]=="passed"
        click("#lang")
        expect(get('h1[data-t="headline"]')).to_have_text("Can 32 / 32 fail?")
        if os.getenv("CAPTURE_DOCS")=="1":
            for fragment,size,name in [("#icu",(1350,902),"icu"),("#icu-zh",(1320,910),"icu-zh")]:
                page.set_viewport_size({"width":size[0],"height":size[1]})
                page.goto(ORIGIN+fragment)
                page.reload()
                expect(get("#tip-icu")).to_be_visible()
                page.screenshot(path=ROOT/"docs"/(name+".png"),full_page=True)
        page.goto(ORIGIN+"#icu-zh")
        page.reload()
        expect(get("html")).to_have_attribute("lang","zh-CN")
        expect(get('h1[data-t="headline"]')).to_have_text("32 / 32 也会失败？")
        baseline=summary()
        for data in ({"format":"pluraldeck/1","messages":MARKER},
                     {"format":"pluraldeck-fixtures/1","cases":[MARKER]},
                     {**counts["original"],"extra":MARKER}):
            get("#reports").set_input_files(sample(data,12))
            expect(get("#error")).to_be_visible()
            assert summary()==baseline
            private()
        get("#reports").set_input_files(sample(counts["narrow"],11))
        expect(get("#check-reach")).to_have_attribute("data-state","unset")
        get("#limits").set_input_files(sample(rules,12))
        expect(get("#check-reach")).to_have_attribute("data-state","over")
        click("#check-icu .more")
        expect(get(".icuGraph")).to_be_visible()
        expect(get(".proofCases")).to_have_count(0)
        expect(get(".proofHint")).to_have_count(0)
        assert summary()==baseline
        private()
        expect(get("#tryWording")).to_be_hidden()
        click("#clear")
        click("#tryWording")
        expect(get("#check-wording .more")).to_be_focused()
        expect(get(".wordingGraph")).to_be_visible()
        word_limits=json.loads((ROOT/"examples/wording-limits.json").read_bytes())
        assert json.loads(save("#getLimits"))==word_limits
        for choice,state,score in [
                ("original","over",["3","0","3"]),("reviewed","passed",["3","3","0"]),
                ("fixed","passed",["0","0","0"]),("scope","review",["0","0","0"])]:
            click("#wording-"+choice)
            expect(get("#wording-"+choice)).to_have_attribute("aria-pressed","true")
            expect(get("#wording-"+choice)).to_be_focused()
            expect(get(".wordingGraph .proofCounts strong")).to_have_text(score)
            expect(get("#check-wording")).to_have_attribute("data-state",state)
            cli=["node","buildslip.cjs","examples/wording-"+choice+".json","--format","json",
                 "--limits","examples/wording-limits.json"]
            assert summary()==json.loads(subprocess.check_output(cli,cwd=ROOT))
            for width in (320,375,540,768,950,1340):
                fit(width)
        get("#input-wording").fill("384")
        expect(get("#check-wording")).to_have_attribute("data-state","review")
        get("#input-wording").fill("0.1")
        expect(get("#preview")).to_be_disabled()
        click("#reset")
        click("#wording-original")
        expect(get("#check-wording")).to_have_attribute("data-state","over")
        click("#lang")
        expect(get('h1[data-t="headline"]')).to_have_text("Both versions cover 18 / 18")
        page.goto(ORIGIN+"#wording-zh")
        page.reload()
        expect(get("#tip-wording")).to_be_visible()
        expect(get('h1[data-t="headline"]')).to_have_text("两版都覆盖了 18 / 18")
        baseline=summary()
        for value in ({"format":"pluraldeck-changes/1","messages":MARKER},
                      {**changes["reviewed"],"other":MARKER}):
            get("#reports").set_input_files(sample(value,13))
            expect(get("#error")).to_be_visible()
            assert summary()==baseline
            private()
        get("#reports").set_input_files(sample(changes["reviewed"],14))
        expect(get("#check-wording")).to_have_attribute("data-state","unset")
        get("#limits").set_input_files(sample(word_limits,15))
        expect(get("#check-wording")).to_have_attribute("data-state","passed")
        click("#check-wording .more")
        expect(get(".wordingGraph")).to_be_visible()
        expect(get(".proofCases")).to_have_count(0)
        expect(get(".wordingGraph .proofCounts strong")).to_have_text(["3","3","0"])
        private()
        assert not problems,problems
        context.close()
        browser.close()
    print(engine,"OK · thirteen checks, version comparison, patch, merge proofs, ICU coverage and scope, thresholds, privacy, clipboard and three exports")


if __name__=="__main__":
    main()
