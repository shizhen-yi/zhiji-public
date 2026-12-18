# 智记中文回归与模型输出导入

在项目根目录执行，不启动服务，不执行模型。仅测试合成文本。题集输入、参考对象和判据分别在 [inputs.json](zh-CN/v0.1/inputs.json)、[reference.json](zh-CN/v0.1/reference.json)、[grade.cjs](grade.cjs)。[逐题说明](zh-CN/v0.1/README.md) 列出判据。评分器与题目在第二轮提示修订前后保持相同。

[第十七轮的 24 条新笔记](decisions/README.md)聚焦会议、跨句改动和决策校验。运行 `node eval/decisions/study.cjs` 和 `node eval/decisions/audit.cjs` 可分别复算首评与另一组评审的复核。两次使用相同答卷。

第十六轮已发布的阅读页使用留存的解析器版本，保证历史页面可复算。`--local` 仍用当前代码处理旧题。

另见 [24 题对照](contrast/README.md)。这批包含普通模型、原 Skill、候选 Skill 和新旧离线规则，题目与下方 15 道固定回归分开。运行 `node eval/contrast/study.cjs` 可离线复算。

## 三类结果必须分开

```sh
node tests/check.cjs
node eval/run.cjs --local
node eval/run.cjs --input eval/zh-CN/v0.1/reference.json
node eval/run.cjs --input eval/examples/failures.jsonl --json
```

1. 第一条测试结构往返、字段保留及三种模拟返回封装。第二条使用网页内联的确定性中文规则提取后，调用独立评分器。第三条是人工参考对象的正对照。三者都没有调用模型。
2. 第四条是故意失败的负对照，预期退出 1。覆盖坏 JSON、旧安排残留、已取消饭局复活、错年、丢失冲突问题、漏截止、优先级串项、无依据换算旧消息。其余题缺失明确标 missing。
3. 真实输出单独导入，一份文件只对应一种模式、一个固定模型配置的一次运行。评测器不会自动将导入文件标榜为真实模型，也不会自动保留原始输出。请自行记录模型版本、量化、模板、采样、时间、提示文件哈希和原始回复，勿提交私密数据。

## 导出两端提示

```sh
node eval/run.cjs --prompts skill > skill-prompts.jsonl
node eval/run.cjs --prompts web > web-prompts.jsonl
```

每行包含 `id`、`messages`。Skill 路径 system 为完整技能文本，网页路径 system 为网页使用的中文契约，user 共用动态写作日与日期表。网页导出对应 DeepSeek 消息形式。Dify 使用同一文本拼接后交由后端解释。题目不包含参考对象、评分规则或既往回复。将 messages 逐题放入独立上下文。不要用题号拼接答案。导出文件与真实推理结果留在测试工作目录。

## 导入返回值

```json
{"id":"03","output":{"items":[],"questions":[]}}
```

`output` 可以是对象或原始回复字符串，也接受 `response`、`raw`、`answer`、`content`、`result` 及封装内的 `choices[0].message.content`。支持 JSONL、记录数组、包含 results 数组的对象、按题号索引的 JSON 字典。每题最多一条。只有一行也可跑，缺题不会默认判对。

```sh
node eval/run.cjs --input model-answers.jsonl --json
node eval/run.cjs --input - < model-answers.jsonl
```

退出 0 表示收齐且自动判据均通过，1 表示有失败或缺题，2 表示文件、参数、重复题号或范围错误。details 逐题列出格式与语义判断、关键错误及原因。输入格式不合格时该题无法通过，不自动修复模型文本。轮次与载体单独报告，不合并分母。

**证据边界**　自动判据用枚举、字段、关键词、时间精度、问题和原话对照。仅用于本题集，无法覆盖所有等义改写、指代和隐含语义。可能误判或漏判，需人工复核争议题。不要将固定回归集分数当作泛化准确率，也不要以参考对象替代真实输出。
