# BuildSlip

**把多份构建报告整理成一张可以贴进 Pull Request 的检查表。** 既能设置阈值，也能发现本次漏交的检查。汇总中省略文件名、网址、源码和日志。

[打开六份报告的交互示例](https://damienharry.github.io/DamienHarry/demos/buildslip/) · [English](./README.md) · [单文件离线版](./index.html) · [GitHub Action](#github-action) · [示例 Markdown](./docs/sample.zh-CN.md)

[![BuildSlip 汇总六项检查，四项达标，两项未达标。请求总跨度超过阈值 180 毫秒。](./docs/zh-CN.png)](https://damienharry.github.io/DamienHarry/demos/buildslip/)

示例的行覆盖率有 **93.33%**，性能评分有 **93 分**，但 4 项原本稳定通过的测试发生了变化，请求总跨度也增加了 430 毫秒。把时间阈值从 250 改成 430，计时项就会达标，测试项仍会提醒。若下一次漏交必需的报告，整体状态会变成「需要核对」。

## 用自己的报告开始

单独一份 Lighthouse 或 Istanbul 报告就能使用。每种 JSON 报告对应一个检查项。无需服务器、账号或额外运行依赖。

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

每个来源限一份 JSON，每份不超过 12 MiB。后四项使用对应工具的汇总导出。请在原工具处理原始 HAR、截图、表格和 Playwright 执行记录。Istanbul 使用 `json-summary` 报告器，Lighthouse 选择 JSON 输出。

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

把报告和**可信的规则文件**提前放进运行器工作区。下例只用两份报告，除了 `"format": "buildslip-limits/1"`，规则文件只需配置 `minPerformance` 和 `minLineCoverage`。对外部贡献执行正式检查时，请使用经过审核的基准分支规则。

```yaml
- name: 汇总构建检查
  id: summary
  uses: DamienHarry/buildslip@feb84ff75562e085dd2a2c4bea805569b23b8894
  with:
    reports: |
      reports/lighthouse.json
      coverage/coverage-summary.json
    limits: ci/buildslip-limits.json
    check: "true"
    language: zh-CN
```

路径相对工作区，每行一个，不展开通配符，也不执行命令。Action 用运行器的 Node 24 生成任务摘要并输出 `verdict`、`passed`、`over`、`review`、`missing` 和 `unset`。后五项为计数。默认 `check: "false"` 仅汇总可读报告。无需传入令牌，不下载构件、不发布评论。可先检查[示例工作流](./.github/workflows/test.yml)和 [Action 定义](./action.yml)。

## 使用边界

- 工具不能证明报告的来源，也不判断不同报告的运行环境、筛选条件、遮挡范围和数据集是否可比。请在同一次审查里使用对应的报告。
- 抓包时序不完整、HTTP 错误增加、测试配对有歧义、测试项目变动、意外结果、全部像素被遮挡、表格主键无法配对、增删列、没有可计算的代码行或缺少评分，都会提示核对。放宽数值阈值无法消除这些警告。
- 性能和行覆盖率向下保留两位小数。行覆盖率根据 `total.lines.covered` 和 `total.lines.total` 重算。请继续保留项目自身的测试、无障碍和安全检查。
- 工具不保存输入、不接入访问统计。在线版由 GitHub Pages 提供，处理敏感数据时可提前下载后断网使用。汇总使用固定标签、数值和状态。数量和时间分布本身仍可能敏感，请复核后再分享。

[样例](./examples/)均为虚构数据。四份对比结果来自对应工具的自带样例，另外两份为精简的虚构输入。[开发与联测](./CONTRIBUTING.md) · [MIT 许可](./LICENSE)
