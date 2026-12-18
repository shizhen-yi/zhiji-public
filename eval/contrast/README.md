# 一张便笺上，哪件事还要做？

[看原始对照](https://shizhen-yi.github.io/shizhen-yi/zhiji/compare.html#05) · [看会议改约](https://shizhen-yi.github.io/shizhen-yi/zhiji/compare.html#21) · [题目和判据](paper.json) · [120 份输出](records.json) · [结果](results.json)

一个人改了时间，另一个人的任务还在吗？饭局取消了，同一天取样的安排怎么办？为了回答这些问题，我们把 24 条新的中文笔记分别交给三种模型提示和两版离线解析代码。题目涵盖多任务改期、局部取消、提醒与截止、时间冲突、无日期旧消息、会议提议与否决，每类四条。

## 冻结版本的盲评结果

| 条件 | 严格通过 /24 | 原版格式与导入检查 /24 | 四项判据均分 /96 | 两位评审一致 /96 |
| --- | ---: | ---: | ---: | ---: |
| 普通模型 plain | 19 | 24 | 90 | 92 |
| 原版 K57 prior | 14 | 23 | 86.5 | 87 |
| 候选 K57 skill | 17 | 23 | 83.5 | 91 |
| 原网页规则 rules0 | 0 | 24 | 13.5 | 71 |
| 候选网页规则 rules | 0 | 24 | 25.5 | 69 |

**原版 Skill 保持默认。** 按逐题平均得分比较，候选相对原版 4 胜、18 平、2 负，相对普通提示 2 胜、19 平、3 负。候选在时间冲突、无日期旧消息两组各得 16/16，但会议组仅得 5.5/16。候选在第 21、23 题将仍需跟进的议题一起丢掉。多了三道全过题，仍不足以支持整体升级。

**离线解析存在明显边界。** 两个版本均未通过任何一道完整新题。原规则经常选择追问。候选有时把被取消的动作重新提取出来，也可能漏掉未受影响的行动。原有 15 道固定回归覆盖的表达较简单，因此单独报告。

## 具体复核

- 第 05 题。冻结候选保留了已经取消的午饭，并把取样重复列出。修订后只留虹桥取样。
- 第 09 题。两版 Skill 都返回截止值 `2026-12-24 17:00前`。原导入逻辑只接受完整时刻，语义判满分也没有算严格通过。修订后允许截止时间带“前”，仍拒绝非法分钟。
- 第 11 题。预设判据用周一代替元旦后首个工作日，题面没有给工作日历。保留原分和原话，无法由题面唯一推出当地调休。修订版离线整理保留原词，提示核实。
- 第 21–24 题。时间被否决，议题可能继续。修订后预览版在四条复测中各提出一条带上下文的问题，未生成会议。第 22 和 24 题的追问仍可能把提议描述成“原定”，应回查原话。
- 两位评审对空结果和否决语境给分差异较大。第 01 题的裸星期也有跨周歧义。第四个检查点由每题各自定义，有的含遗漏。有任一评审给该项零分就保留在 `risk`，不要据此声称发生了同等数量的错误执行。未调用真实日历、发件或提醒服务。

## 方法与边界

2026-12-18，以 [a8ed86d](https://github.com/shizhen-yi/zhiji-public/commit/a8ed86d034a2976a709e2a3c3b8a2c6df3963588) 为基线。出题、开发与评分分开。独立出题会话只拿旧题去重。运行前本地固定题面、四条判据、[规则](protocol.cjs)和两版指令。离线代码在开发者读取新题前冻结。校验和用于检验一致性，无第三方时间戳。

1. 每题三次独立 Codex CLI 0.173.0 会话，`gpt-6.3-astra`，low。统一提供结构说明、星期表、上海时区和写作日。普通组有同等的输出契约。另两组分别附上[原入口](previous.txt)或[候选入口](candidate.txt)。忽略用户配置，禁用本机技能发现、记忆和子代理。每次仅取首个完整回答，未使用外部工具，没有补答。两组规则只调用 `Z.local`。
2. 脚本按原始 JSON、约定七键、原话是否连续以及当时的导入逻辑检查。评审看到原话、判据和统一顺序的字段。只在同题内合并归一化后完全相同的内容，120 份输出对应 102 份匿名内容。两位 AI 评审分别看完全部内容，题序和同题内顺序相反，独立编号。[映射](mapping.json)、[A](A.json)、[B](B.json)均可查。规则和模型的措辞可能暴露来源，未做独立真人标注。
3. 两位评审分别对每项判据按 0 或 1 评分，第四位 1 表示避免指定错误。每题四项，两人分数取均值。严格通过要求原导入通过且两名评审均给 1111。分歧不仲裁。逐题比较只比较四项均分。仅一次采样，不能外推为实际用户准确率。匿名评审中的“空”通常指没有生成事项，可能仍有问题。
4. [修订 Skill](revision.txt)和当前网页在揭盲后修订。另有 12 条工程[检查样本](guard.json)，已用于调试。预览 Skill 做了 4 道会议题和 12 条检查样本的[单独补测](followup.json)，没有参与上表。G04、G07 裸星期在预览版中可能被定位到写作日前，使用时应提供明确日期。当前网页按写作日当天或之后六天处理裸星期，手动确认具体周次后再采纳。对没有年份的月日，只在未来 183 天内尝试推算。

## 离线复算

在仓库根目录用 Node.js 22 或更高版本执行。无需依赖、模型或网络。生成 HTML 时用新文件名。

```sh
node eval/contrast/study.cjs
node eval/contrast/study.cjs --json
node eval/contrast/study.cjs --packet A
node eval/contrast/study.cjs --local
node eval/contrast/study.cjs --html notes.html
node tests/check.cjs
node tests/m2.cjs
```

[校验清单](manifest.json)包含原始输入、指令和评审。脚本重建提示哈希、重跑提取出的旧版和候选本地逻辑、校验提交并汇总原始评分。它不会重新请求模型，也不会生成新评分。`--local` 单独列出当前网页对已见题目的结果。网页内含原文、作答和评语，样本均为虚构。

## English summary

[Explore the results](https://shizhen-yi.github.io/shizhen-yi/zhiji/compare.html#05) in Chinese or English. The evidence stays in the original Chinese. Twenty-four synthetic notes were evaluated under five conditions. Strict success required both the original import check and unanimous approval of four checks by two blind AI reviewers. Plain prompting passed 19 notes, the original Skill 14, and the trial Skill 17. Both offline parsers passed zero complete notes. The trial Skill lost important meeting context. The original remains the default.

The revised web parser and the [optional Skill preview](https://shizhen-yi.github.io/shizhen-yi/zhiji/zhiji-preview.zip) were tested after unblinding. Treat all revised examples as regression checks. In particular, verify the intended week and any local holiday calendar. Run `node eval/contrast/study.cjs --html notes.html` to reproduce the reader from the saved submissions.
