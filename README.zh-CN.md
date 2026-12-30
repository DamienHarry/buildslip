# BuildSlip

**把多份构建报告整理成一张可以贴进 Pull Request 的检查表。** 既能设置阈值，也能发现本次漏交的检查。汇总中省略文件名、网址、源码和日志。

[试用六份报告](https://damienharry.github.io/DamienHarry/demos/buildslip/) · [管道用法](#通过管道核对一份报告) · [GitHub Action](#github-action) · [示例 Markdown](./docs/sample.zh-CN.md) · [English](./README.md)

**下载 v0.1.0**　[buildslip.cjs](https://github.com/DamienHarry/buildslip/releases/download/v0.1.0/buildslip.cjs) · [离线网页版](https://github.com/DamienHarry/buildslip/releases/download/v0.1.0/buildslip.html) · [发行说明与 SHA-256](https://github.com/DamienHarry/buildslip/releases/tag/v0.1.0)

[![BuildSlip 汇总六项检查，四项达标，两项未达标。请求总跨度超过阈值 180 毫秒。](./docs/zh-CN.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/)

示例的行覆盖率有 **93.33%**，性能评分有 **93 分**，但 4 项原本稳定通过的测试发生了变化，请求总跨度也增加了 430 毫秒。把时间阈值从 250 改成 430，计时项就会达标，测试项仍会提醒。若下一次漏交必需的报告，整体状态会变成「需要核对」。

**试试其他案例**　[满分为何不达标](https://damienharry.github.io/DamienHarry/demos/buildslip/#icu-zh) · [验证三方合并](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge-zh) · [回放六笔报价](https://damienharry.github.io/DamienHarry/demos/buildslip/#lag-zh) · [总数不变的 npm 更新](https://damienharry.github.io/DamienHarry/demos/buildslip/#npm-zh) · [检查新增行](https://damienharry.github.io/DamienHarry/demos/buildslip/#patch)

## 用自己的报告开始

单独一份 Lighthouse 或 Istanbul 报告就能使用。一份报告通常对应一个检查项，PluralDeck 对应两项。无需服务器、账号或额外运行依赖。

1. 在 [index.html](./index.html) 页点 GitHub 的 **Download raw file** 下载，随后在本机打开。
2. 按「打开报告」，一次选中同一轮检查的所有 JSON 文件。首次导入会清除示例和示例规则。后续导入会替换整组报告，保留你设置的阈值。
3. 点左侧的检查项看计算依据。可以直接填数，也可以按「补齐空阈值」，用当前可判断的实测值起草规则。已经填过的阈值保持不变。复核后点「保存规则」。
4. 下次用「载入规则」应用同一份文件。已配置阈值的项目就必须提交对应报告。用「复制 Markdown」贴进审查说明，或导出没有脚本的 HTML 和汇总 JSON。

余量为正表示还有空间，为负表示距离达标还差多少。上限和下限的计算方向相反。阈值留空时不会判为达标。

- [Lighthouse](https://github.com/GoogleChrome/lighthouse) 性能得分乘以 100 后与 `minPerformance` 比较。[示例为 93 分](./examples/lighthouse.json)。
- [Istanbul / nyc](https://github.com/istanbuljs/nyc) 的 `coverage-summary.json` 记录已覆盖行数与总行数。用 `minLineCoverage` 检查覆盖百分比。[示例覆盖 300 行中的 280 行](./examples/coverage.json)。
- [SuiteDelta](https://github.com/DamienHarry/suite-delta) 统计原本稳定通过、现在发生变化或消失的测试。[示例有 4 项](./examples/tests.json)，上限为 `maxLostTests`。使用 JUnit 时先通过 SuiteDelta 导出计数，再用[这份 JUnit 汇总](./examples/tests-junit.json)替换 `tests.json` 试用。3 项通过记录缺失或变化，其中一项可能移动了位置。XML 报告可能省略重试。
- [HAR Silhouette](https://github.com/DamienHarry/har-silhouette) 对比两次请求总跨度。[示例增加 430 毫秒](./examples/timing.json)，增加上限为 `maxSpanIncreaseMs`。
- [MaskPair](https://github.com/DamienHarry/maskpair) 只统计未遮挡区域内的变化。[示例有 540 个像素变化](./examples/pixels.json)，上限为 `maxChangedPixels`。
- [RowTrail](https://github.com/DamienHarry/rowtrail) 合计修改、新增及删除的行数。[示例共 7 行](./examples/rows.json)，上限为 `maxChangedRows`。
- [OmitMap](https://github.com/DamienHarry/omitmap) 统计新进入范围的 npm 安装位置。用 `maxNpmArrivals` 限制进入数，即使总数没变也能识别替换。
- [LagProof](https://github.com/DamienHarry/lagproof) 核对同一刷新延迟能否复现原来的版本或数值。用 `maxUnreproducibleRows` 限制最佳统一延迟下仍无法复现的笔数。
- [RowTrail 三方合并](https://github.com/DamienHarry/rowtrail/blob/main/docs/merge.zh-CN.md)检查当前条件下至少要暂缓多少项改动。导入数值证明，设置 `maxHeldEdits`。这项可以与双表对比同时运行。
- [PluralDeck](https://github.com/DamienHarry/pluraldeck) 统计 ICU 文案的漏测数和可达分支总数。搭配 `maxMissedBranches` 和 `minReachableBranches` 使用。
- [PluralDeck 版本对比统计](examples/wording-original.json)检查已有用例看不到的文字变化。使用 `maxUnseenMessages`。

含新增行覆盖率在内，最多同时检查十二种报告。每种限一份 JSON，每份不超过 12 MiB。SuiteDelta 到 LagProof 六项使用对应工具的汇总导出。请在原工具处理原始 HAR、截图、表格和 Playwright 执行记录。Istanbul 使用 `json-summary` 报告器，Lighthouse 选择 JSON 输出。

## 覆盖率 100% 为什么还会不达标？

[![6 条用例覆盖了 32 个可达分支，但可达分支的下限是 33。](./docs/icu-zh.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#icu-zh)

[切换三次检查](https://damienharry.github.io/DamienHarry/demos/buildslip/#icu-zh)。[同一份规则](./examples/icu-limits.json)要求漏测数为 0，可达分支数至少为 33。

| 统计 | 覆盖 | 结果 |
| --- | ---: | --- |
| [原用例](./examples/pluraldeck-original.json) | 32/33 | 漏测 1 项 |
| [缩小范围](./examples/pluraldeck-narrow.json) | 32/32 | 少了 1 个可达分支 |
| [改一条用例](./examples/pluraldeck-fixed.json) | 33/33 | 两项都达标 |

[打开缩小范围的项目](https://damienharry.github.io/DamienHarry/demos/pluraldeck/#scope-zh)。排除 12 种取书组合，恰好挡住了所有能触发自助柜提示里一个波兰语复数分支的输入。恢复这些组合，把用例 02 的 12 本改成 22 本，仍然用六条测试就能覆盖全部分支。

```sh
node buildslip.cjs examples/pluraldeck-narrow.json --limits examples/icu-limits.json --check
node buildslip.cjs examples/pluraldeck-fixed.json --limits examples/icu-limits.json --check
```

第一条命令退出码为 1，第二条为 0。在 PluralDeck 点「导出 → 统计」，或将命令行默认输出保存为 JSON。统计只计算已保存的用例或命令行回放的结果，建议方案要实际应用后才会生效。请把原文和回放文件留在本地，按可信版本设定两个阈值。数量相同仍可能对应不同分支，请同时审查词典和输入范围的变化。

## 两个版本都覆盖 18/18，会漏掉什么？

[![两版都覆盖 18 个分支。三条文案有变化，原来的两条用例全都没测出来。](./docs/wording-zh.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#wording-zh)

[打开版本检查](https://damienharry.github.io/DamienHarry/demos/buildslip/#wording-zh)。在[通知偏好页](https://damienharry.github.io/DamienHarry/demos/pluraldeck/#compare-zh)，三条中文提示都读取了下一个开关。两条用例覆盖全部分支，仍然看不出错接。

1. [原用例](examples/wording-original.json)没能发现三条变化。上限设为零时，检查失败。
2. [补两条用例](examples/wording-reviewed.json)，三条变化都能测到了。检查通过，但八种设置中仍有六种的文字不一致，必须人工判断改动意图。
3. [修正文案](examples/wording-fixed.json)，八种输入下的文字才全部相同。
4. [切换到取书页](examples/wording-scope.json)，有 12 种输入消失了。放宽阈值也不能消除范围变化。

```sh
node buildslip.cjs examples/wording-original.json --limits examples/wording-limits.json --check
node buildslip.cjs examples/wording-reviewed.json --limits examples/wording-limits.json --check
```

第一条命令退出码为 1，第二条为 0。使用自己的项目时，在 PluralDeck 的「对比版本」中导出「统计」，也可以运行 `node pluraldeck.cjs after.json --before before.json`。将 `pluraldeck-delta/1` 统计交给 BuildSlip，设置 `maxUnseenMessages` 为 0 到 384 的整数。相同语言和键名下，某种共同输入会显示不同文字，而新版已有用例没有一次显示出这个差异，就计入一条。只要合法输入集合或语言和键名组合有变化，即使总数不变也要另行核对。

BuildSlip 核对统计是否自洽。复现渲染结果仍需使用 PluralDeck 和原词典。这里会拒绝明细、回放文件和词典，导出也不会保留实际输入、真实文字及完整输入规模。

## 合并时真的要暂缓这么多项吗？

[![两场预约想用同一间工作室。能执行的最佳方案暂缓两项，刚好达标。](./docs/merge-zh.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge-zh)

[切换四种情况](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge-zh)，或回到 [RowTrail 核对原表](https://damienharry.github.io/DamienHarry/projects/rowtrail/#merge-zh)。B2 和 B4 都想在 14 点用同一间工作室。其中一场得留在原处，又挡住下一场的调动。最少要暂缓**两项**。把阈值设为 2，对照下面四个文件。

| 数值证明 | 判断依据 |
| --- | --- |
| [预约](./examples/booking.proof.json) | **达标**。逐项看没有冲突，争用时段使两项改动暂缓。 |
| [优先 B4](./examples/pinned.proof.json) | **超限**。指定把 14 点给 B4，另三场预约都得留在原时段。 |
| [两场都要](./examples/blocked.proof.json) | **需核对**。两场预约只有一个可用位置。提高阈值也解决不了。 |
| [服务台](./examples/desk.proof.json) | **超限**。三对请求各自有分歧。即使服务台不限数量也要暂缓三项。 |

```sh
node buildslip.cjs examples/booking.proof.json --limits examples/merge-limits.json --check --zh
node buildslip.cjs examples/blocked.proof.json --limits examples/merge-limits.json --check --zh
```

第一条返回 0，第二条返回 1。用自己的文件时，在 RowTrail 三方合并中导出「数值证明」，或在命令行加 `--format proof`。BuildSlip 逐项检查分配是否允许、位置是否互斥，再验证总代价等于重新算出的下界。无解时，检查指定选择可用的全部位置是否确实不够。证明不成立返回 2。可行时，第一部分是保留指定条件、各项单独选择时至少要暂缓的数量。其余来自争用位置。

数值证明只覆盖给出的分配问题。数字之间的关系仍可能暴露数据特征，请留在本机。持续集成时应在可信任务里，按约定的原表、主键、唯一组合和指定条件重新生成。单凭这份证明，无法确认原表及设置的来源。BuildSlip 的汇总不包含分配图。

## 两笔报价有冲突，为什么只差一笔？

[![当前延迟能复现 4 笔，最佳统一延迟能复现 5 笔，允许每笔采用不同延迟时能复现 6 笔。](./docs/lag-zh.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#lag-zh)

[试用报价回放](https://damienharry.github.io/DamienHarry/demos/buildslip/#lag-zh)，也可以回到 [LagProof 查看六笔运费](https://damienharry.github.io/DamienHarry/demos/lagproof/#zh)。当前延迟能复现 4 笔。调节延迟可以再复现 1 笔。两笔报价的延迟要求互相冲突，统一延迟下**最少有 1 笔无法复现**。允许每笔报价单独选延迟时，6 笔都能吻合。

```sh
node buildslip.cjs examples/lag.json --limits examples/lag-limits.json --check --zh
```

[规则](./examples/lag-limits.json)要求全部复现，示例特意返回 1。实测值等于总数减去统一延迟最多能复现的笔数。图下三项分别表示调整延迟可多复现多少、所有记录必须使用同一延迟时少复现多少、单独也无法复现多少。比较的是数量，不同延迟下对得上的订单可能不同。

请在 LagProof 选择「导出 → 计数 JSON」，或使用其命令行默认输出。这里不接收逐行报告。缺少原来保存的版本或数值列时，结果为「需核对」。比较时请在原工具确认步长和匹配方式。能够复现也无法证明实际采用了该延迟。检查某个固定延迟请用 LagProof 的 `--require current`。

## 两次都装了 19 个包，哪里变了？

[![17 个位置一直可达，2 个从开发范围转入，2 个离开，总数仍是 19。](./docs/npm-zh.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#npm-zh)

[打开示例](https://damienharry.github.io/DamienHarry/demos/buildslip/#npm-zh)，也可以在页面底部点「试用 npm 示例」。[印刷工作室](https://damienharry.github.io/DamienHarry/demos/omitmap/#swap-zh)把 SVG 导出模块和编码模块移到开发范围，把预览工具及其窗口模块移入常规依赖。**17 个保留、2 个离开、2 个进入**，净增为零。将进入数上限从 0 改为 2 即可达标。

```sh
node buildslip.cjs examples/npm.json --limits examples/npm-limits.json --check
```

使用自己的项目时，在 OmitMap 中同时打开新旧锁文件，在「仅保存统计」中导出 JSON。命令行可用 `node omitmap.cjs current.json --before previous.json --format json`，不要加 `--details`。请使用默认根项目范围，选择所有平台，排除开发依赖，包含可选依赖和必需同级依赖。更改范围或缺少旧版时，检查会提示复核。移动到新目录算一次进入，同一位置只变更版本不计入。

模拟移除不会降低实际进入数。报告自带上限也不会覆盖 BuildSlip 单独载入的规则。可参考[十三项规则](./examples/all-limits.json)和[测试工作流](./.github/workflows/test.yml)，一次检查首页的六项报告、报价回放、合并证明、新增行覆盖率、npm 安装变化和三项多语言检查。

## 四个测试全部通过，哪两笔运费没有测到？

点「新增行覆盖率 → 未覆盖」。[运费样例](examples/change/shipping.diff)中，第 10 行的离岛附加费和第 13 行的重件附加费均未执行。右侧可点测试名称，查看它执行过哪些行。

[![第 10、13 行未执行。七行有命中，两行未列出。](docs/patch-zh.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/#patch)

1. 同时选择一份 Git 统一差异文件（`.diff` 或 `.patch`）和一份逐行报告。支持 LCOV（`.info`、`.lcov`）、coverage.py JSON 和 Istanbul 的 `coverage-final.json`。两份文件需针对同一版代码。单文件最大 12 MiB。
2. 核对完整相对路径。报告为绝对路径时，可选择移除目录前缀。仅当一个前缀能匹配所有改动路径时页面才建议，需点击确认。路径不匹配、二进制改动或没有任何可计量的新增行均需复核。
3. 点「保存统计」或「带回审查单」。这一项可和原有六项一起核对。汇总中不含路径、源码或测试名称。离开新增行页面会释放所选文件。示例不会混入导入的真实报告。

[示例报告](examples/change/current.json)中 11 行新增，7 行已执行，2 行未执行，另有 `else:` 和注释两行没有记录。已计量部分为 7/9。先将未知行全部视为没执行，再全部视为已执行，得到 7/11 至 9/11 的范围。明确排除的行不参与计算。百分数向下保留两位小数。

| 最低要求 | 结果 | 依据 |
| --- | --- | --- |
| 60% | 达标 | 即使是 7/11 也达标。 |
| 80% | 需核对 | 两行未知数据会影响判断。 |
| 90% | 未达标 | 即使是 9/11 也不够。 |

余量依据下界，缺口依据上界。存在未列出行时不会自动生成阈值。建议核对后自行配置 `minPatchCoverage`。

```sh
node buildslip.cjs --patch examples/change/shipping.diff --line-report examples/change/current.json --limits examples/change/limits.json --check --zh
node buildslip.cjs --patch examples/change/shipping.diff --line-report examples/change/current.info --format patch
```

第一条命令使用 80% 门槛，特意返回 1。第二条生成[同等计数](examples/change/counts.json)。真实项目可使用 `git diff --no-color --no-ext-diff --src-prefix=a/ --dst-prefix=b/ BASE HEAD -- src/ > change.diff`，请替换版本与源码目录，用 UTF-8 保存完整文本，避免颜色、合并提交的多方差异或不完整片段。用 `--coverage-root` 指定报告中要移除的目录前缀。

### 如何解读测试名称

- Python 项目使用 pytest-cov 时可加 `--cov-context=test`，再运行 `python -m coverage json --show-contexts`。LCOV 可用 `TN` 提供名称。LCOV 只根据 `DA` 逐行计数。当 Node.js 报告的行与分支命中不同，正数分支记录不会覆盖零次行记录。Istanbul 取同一行起始语句中最高的执行次数。
- 最多 16 个名称时，找出能覆盖全部有名称命中行的最小组合。17 至 4,096 个名称时，每次选能增加最多已覆盖行的名称。更多名称只显示行统计。名称可能是测试套件或准备步骤，组合仅用于定位，不能代替完整测试。
- 本地选项 `--format line-map` 会显示文件路径、行号与执行名称。请勿把这份明细上传到公开任务摘要。

[手机预览](docs/patch-mobile.png) · [详细格式与上限](docs/patch.md)

## 通过管道核对一份报告

用 Node.js 22 或 24 运行发行页的 [buildslip.cjs](https://github.com/DamienHarry/buildslip/releases/download/v0.1.0/buildslip.cjs)。核对 [SHA-256](https://github.com/DamienHarry/buildslip/releases/tag/v0.1.0) 后，在下载目录打开终端。源码树中的同名脚本依赖同一仓库的其他文件，需完整检出。

运行 `node buildslip.cjs --demo --zh` 试用六份内置报告。加 `--format json` 可获得结构化输出。示例不会混入命令行的文件、管道或自定义规则。

**两项改动能同时保留吗？** 把 [rowtrail.cjs](https://github.com/DamienHarry/rowtrail/releases/download/v0.1.0/rowtrail.cjs) 放在同一目录。第一条命令输出数值证明，第二条核对分配与最少暂缓数量，检查是否超过允许的两项。

```sh
node rowtrail.cjs --merge --example --format proof | node buildslip.cjs --stdin --max-held 2 --check --zh
```

| 在 `--example` 后添加 | 最少暂缓 | 退出码 |
| --- | ---: | ---: |
| 不加参数 | 2 | 0 |
| `--keep 5` | 3 | 1 |
| `--keep 2 --keep 5` | 无可行方案 | 1 |

在 BuildSlip 一侧使用 `--format json`，可通过 `over` 和 `review` 区分超限和需要人工处理的情况。[独立核验脚本](check-bookings.cjs) 枚举 128 种排班。示例中 7 项改动分别可保留、暂缓或自由选择，在 8 个上限下共 17,496 次判定都能复核。

- `--stdin` 接收一份完整的 UTF-8 JSON 报告，限 12 MiB，可搭配其他文件，合计不超过 12 份。空输入、重复报告或无效证明的退出码为 2。
- `--max-held 2` 等价于[这份合并规则](examples/merge-limits.json)。多项检查请改用 `--limits 文件名`。把可信规则与待核对的数据分开。
- Bash 构建脚本中建议设置 `set -o pipefail`，让上游命令的失败也能传递。数值证明仍会透露分配结构，无法单独确认工作簿来源。请在同一个可信任务里从已核对的输入生成证明。

在可信源码目录运行 `node build-cli.cjs --out standalone.cjs` 生成独立文件。使用同一版本源码运行 `node build-cli.cjs --check standalone.cjs` 可核对已有文件，不会执行下载内容。

## 命令行

在项目根目录使用 Node.js 22 或 24，无需安装 npm 包。

```sh
node buildslip.cjs examples/lighthouse.json examples/coverage.json --zh
node buildslip.cjs examples/lighthouse.json examples/coverage.json --format limits
```

可把第二条命令的输出重定向到一个新文件，复核后再用作阈值。[示例规则](./examples/limits.json)要求六种报告齐全，运行下面的完整例子会按预期返回 **1**。

```sh
node buildslip.cjs examples/tests.json examples/timing.json examples/pixels.json examples/rows.json examples/lighthouse.json examples/coverage.json --limits examples/limits.json --check --zh
```

摘要支持默认的 `--format markdown`、`html` 和 `json`。`--zh` 输出中文说明。`--format limits` 单独生成规则草案，不与 `--check` 同用。若本次请求更快，草案会把最大允许增量写成 0。是否可接受这些数值仍由项目维护者判断。

| 总体状态 | 含义 | 加 `--check` 后的退出码 |
| --- | --- | ---: |
| `review` | 报告缺失或信息不足 | 1 |
| `over` | 至少有一项可判断的实测值超限 | 1 |
| `unset` | 至少一项可判断的报告没有设置阈值 | 1 |
| `passed` | 已提供以及要求提供的每项检查都有结论并达标 | 0 |

多种情况同时出现时，表中靠前的状态优先，各项原始判断仍会保留。不加 `--check` 时，只要完成对比就返回 0。输入格式有误、同一工具重复提交、关键总数矛盾或选项错误会返回 2。诊断不输出文件名或原文片段。

## GitHub Action

[任务摘要](docs/sample.zh-CN.md)第一列显示检查项和结论，第二列依次显示实测值、阈值、余量和计算依据。复制的 Markdown 使用相同排版。自动化流程建议读取 Action 输出或 `--format json`。

把报告和**可信的规则文件**提前放进运行器工作区。下例只用两份报告，除了 `"format": "buildslip-limits/1"`，规则文件只需配置 `minPerformance` 和 `minLineCoverage`。对外部贡献执行正式检查时，请使用经过审核的基准分支规则。

```yaml
- name: 汇总构建检查
  id: summary
  uses: DamienHarry/buildslip@238578073e682894a5a86dcd27c878c0fb407d20
  with:
    reports: |
      reports/lighthouse.json
      coverage/coverage-summary.json
    limits: ci/buildslip-limits.json
    check: "true"
    language: zh-CN
```

路径相对工作区，每行一个，不展开通配符，也不执行命令。Action 用运行器的 Node 24 生成任务摘要并输出 `verdict`、`passed`、`over`、`review`、`missing` 和 `unset`。后五项按检查项计数。例如同时启用两项文案规则却漏交 PluralDeck 时，`missing` 会增加 2。默认 `check: "false"` 仅汇总可读报告。无需传入令牌，不下载构件、不发布评论。可先检查[示例工作流](./.github/workflows/test.yml)和 [Action 定义](./action.yml)。

如果只检查新增行，先在运行器工作区准备好同一版本的 Git 差异与逐行报告，并使用经过核对的[阈值文件](examples/change/limits.json)。可同时传入上面的 `reports`。若使用绝对路径，`coverage_root` 可指定移除的前缀。

```yaml
- name: Check added lines
  uses: DamienHarry/buildslip@238578073e682894a5a86dcd27c878c0fb407d20
  with:
    patch: reports/change.diff
    line_report: reports/lcov.info
    limits: ci/patch-limits.json
    check: "true"
    language: zh-CN
```

## 使用边界

- 工具不能证明报告的来源，也不判断不同报告的运行环境、筛选条件、遮挡范围和数据集是否可比。请在同一次审查里使用对应的报告。
- 抓包时序不完整、HTTP 错误增加、测试配对有歧义、测试项目变动、意外结果、全部像素被遮挡、表格主键无法配对、增删列、没有可计算的代码行或缺少评分，都会提示核对。放宽数值阈值无法消除这些警告。
- 性能和行覆盖率向下保留两位小数。行覆盖率根据 `total.lines.covered` 和 `total.lines.total` 重算。请继续保留项目自身的测试、无障碍和安全检查。
- 工具不保存输入、不接入访问统计。在线版由 GitHub Pages 提供，处理敏感数据时可提前下载后断网使用。汇总使用固定标签、数值和状态。数量和时间分布本身仍可能敏感，请复核后再分享。

[样例](./examples/)均为虚构数据。跨项目检查使用七款来源工具自带的样例。性能和覆盖率报告也使用虚构数据。[开发与联测](./CONTRIBUTING.md) · [MIT 许可](./LICENSE)
