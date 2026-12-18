# 第十七轮 · 一场还没有定下来的设计评审

[第 05 题的两种处理](https://shizhen-yi.github.io/shizhen-yi/zhiji/decisions.html#05) · [第 09 题的评分误读](https://shizhen-yi.github.io/shizhen-yi/zhiji/decisions.html#09) · [看第 10 题漏掉的上下文](https://shizhen-yi.github.io/shizhen-yi/zhiji/decisions.html#10)

第 05 题里，前端组在原计划的 11 点有冲突。普通提示一边追问改期，一边把 11 点写进了日程。候选 Skill 只问新的时间，保留了两组参会人和移动端导航议题。第 10 题则是它的短板。取机已取消，签收单仍要交给仓管。候选留下了交接，却丢了原先的依赖关系。

## 同一批答卷，两次判读

每类 8 题，每题四项。只有原导入检查通过、两名评审均判四项全对，才算严格通过。每列 96 分制取对应两位评审的总分平均值。120 份输出均通过导入检查。

| 版本 | 首评通过 /24 | 首评 /96 | 复核通过 /24 | 复核 /96 |
| --- | ---: | ---: | ---: | ---: |
| 普通 AI | 15 | 85.5 | 16 | 85.5 |
| 默认 K57 | 13 | 82.5 | 17 | 82.5 |
| 本轮候选 | 12 | 81 | 19 | 87.5 |
| 上轮网页 | 0 | 35 | 5 | 69.5 |
| 本轮网页候选 | 0 | 35.5 | 5 | 69.5 |

**本阶段结束，保留原版 K57。** [事先写下的比较规则](protocol.cjs)要求候选严格通过题数高于普通提示，本轮首评未过。复核发现具体误读，名次对评审方式敏感。复核复用同一批答案，无法证明在下一批笔记上能稳定胜出。候选文本作为研究材料保留。

| 类别 /32 | 普通 AI 首评 → 复核 | 默认首评 → 复核 | 候选首评 → 复核 |
| --- | ---: | ---: | ---: |
| 会议语义 | 26.5 → 25.5 | 25 → 23.5 | 24 → 28.5 |
| 跨句关联 | 30.5 → 30 | 29 → 28 | 29 → 28 |
| 决策校验 | 28.5 → 30 | 28.5 → 31 | 28 → 31 |

- 第 09 题，默认和候选均写了研发群、批次 A 以及单列的小陶复核，A 却判收件人及复核缺失。B、C、D 均给满分。第 05 题 A 将仅有问题的回答称为空计划，漏掉了问题里的参会人与议题。原始评分全部保留。
- 首评按每题四项均分，候选对普通提示 2 胜、16 平、6 负。复核为 3 胜、20 平、1 负。两对评审给候选的逐项一致数分别为 74/96 和 93/96。第四项按题目定义，有时包含遗漏，不能据此推断真实操作次数。
- 23 条题面使用带连字符的日期。冻结的网页遇到该格式经常把整句交还用户核实。复核对包含原文的问题给分差异大，两位复核者对候选网页只有 63/96 个检查点判断一致。谨慎解读网页分数。
- 看过题后修订的网页能处理明确的 YYYY-MM-DD，提示核对未决状态、重复事项、版本缺失和晚于截止的具体时间。复杂改口仍可能只返回追问、误分动作或遗漏材料。比如第 09 题可以再拆出独立复核项，第 24 题仍会追问截止时间属于哪项工作。阅读页把修订结果单独标为未计分。

## 实验记录

2026-12-18，以 [f2b52ae](https://github.com/shizhen-yi/zhiji-public/commit/f2b52aef346d2a3b8fcf1517778c83bc31e3ea48) 为基线。独立出题，用旧集合去重。[题面与四条判据](paper.json)、[默认说明](previous.txt)、[候选说明](candidate.txt)和评分规则在模型作答前本地锁定。网页开发与模型作答并行，开发者接触题面前另行冻结两版离线逻辑。文件哈希用于复算校验，没有第三方时间戳。

1. 三个模型条件共 72 次独立作答。Codex CLI 0.173.0，gpt-6.3-astra，low，同一要求、日期表、上海时区和 JSON 契约，只有 Skill 两组追加对应文本。未使用工具、记忆、运行环境 Skill 或补答。另运行两版离线规则，得到 [120 份输出](records.json)。合成样本，每题每组只抽一次。没有真人评审、用户留存或实际任务执行数据。
2. 同题同内容归一化后合并成 89 份。首评 [A](A.json) 和 [B](B.json) 隐去版本，分配[不同编号](mapping.json)，阅读顺序相反，分别按 4 位二进制打分，1 代表满足判据。首评包含 source 引用。[结果与逐题差异](results.json)独立保存。
3. 抽查发现误读后，对全部答卷重新匿名编号，每批三题，两名新评审 [C](C.json) 和 [D](D.json) 逆序独立判读。保留完整题面、事项和问题，隐藏重复的 source 引用。此前和此后都要求将追问纳入语义判断。实际呈现与评审者都换了，无法单独归因。[复核映射](audit-map.json)与[复核结果](audit-results.json)单列。没有把两次评分相加，也没有改动任何回答。
4. 原网页、候选网页只运行离线解析。两版测试代码均作为快照保存，包含实验版本的已知缺陷。正常使用请打开仓库根目录的 index.html。网页不会自动确认变更。

## 本地复算

在仓库根目录使用 Node.js 22 或更高版本，不需要密钥。用尚未存在的文件名生成阅读页。

```sh
node eval/decisions/study.cjs
node eval/decisions/audit.cjs
node eval/decisions/study.cjs --packet A
node eval/decisions/audit.cjs --packet C
node eval/decisions/study.cjs --html review.html
node eval/decisions/study.cjs --local
node tests/check.cjs
node tests/m2.cjs
```

脚本检查哈希、重建提示、复跑冻结的本地规则、核对评审覆盖并从存档评分复算。不会请求模型或生成新的评语。--local 另列当前网页的处理结果。

## English summary

[Inspect note 05](https://shizhen-yi.github.io/shizhen-yi/zhiji/decisions.html#05) or [audit note 09](https://shizhen-yi.github.io/shizhen-yi/zhiji/decisions.html#09). Two AI reviewers gave plain prompting 15 strict passes and the trial Skill 12. After finding an overlooked task, we had two fresh reviewers reread the same 89 distinct plans with repeated source quotes hidden. The order reversed, 16 to 19. We kept the original scores, retained the default Skill and closed this phase. The revised offline parser is shown separately and has no new blind score.
