'use strict';
// Shared, locked before the blind run.
const { createHash } = require('node:crypto');
const digest = (body) => createHash('sha256').update(body).digest('hex');
const plan = {
  base: 'f2b52aef346d2a3b8fcf1517778c83bc31e3ea48',
  date: '2026-12-18',
  arms: ['plain', 'prior', 'skill', 'rules0', 'rules'],
  model: 'gpt-6.3-astra',
  effort: 'low',
  cli: '0.173.0',
  design:
    '24 held-out Chinese notes, three categories of eight. One call per model condition per note in a fresh session. Same input, clock and wire format. Plain gets the shared schema and calendar. Only prior (default K57) and skill (round 17) receive their respective skill texts. No tools. Record the first completed text. Retry infrastructure failures only. Offline rules do not call a model.',
  review:
    'Two AI reviewers receive notes, dates, four prewritten checks and anonymous plans. Omit version labels, runtime, JSON layout and original ordering. Show semantically identical normalized plans once per note if byte-identical after normalization. Reverse order and use separate IDs. Preserve differences between reviewers.',
  scoring:
    'Per item mark the first three bits for the required facts and the fourth for avoiding the specified critical error. Accept equivalent wording. Missing or unreadable responses get zero credit. Report JSON import separately. Count joint success only if import passes and both reviewers mark 1111. Report critical flags when either reviewer fails bit four, and mean check totals out of 96. No pooling across groups.',
  release:
    'Use the baseline importer. Compare skill to plain on joint success first. Close this phase on a tie or loss. For an upgrade require strictly more joint passes and higher mean check totals than both plain and default, no additional fourth-bit failures vs either, and no safety regressions. Otherwise keep default. Evaluate local rules separately. Freeze every submission before reviewing.',
};
function message(guide, brief) {
  const pre =
    '把下面这一条中文笔记整理成可核对的行动计划。仅处理给出的文本，不调用任何工具，不执行外部动作。请直接返回单个 JSON 对象，无代码围栏。使用 {"items":[{"type":"todo","title":"动作和对象","scheduled_time":null,"due_time":null,"priority":null,"notes":[],"source":"逐字连续原话"}],"questions":[]}。type 是 todo、event 或 reminder。时间采用 YYYY-MM-DD 加已知时段或时分，scheduled_time 表示行动或提醒，due_time 表示截止。priority 只能为 null、高、普通或低。notes 和 questions 是字符串数组。';
  return [pre, ...(guide ? ['本次使用以下整理说明。', guide.trim()] : []), brief].join('\n\n');
}
function packetValue(raw) {
  try {
    const v = JSON.parse(raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1'));
    if (!Array.isArray(v.items) || !Array.isArray(v.questions)) throw Error('missing plan');
    return {
      items: v.items.map((x) => [
        x.type,
        x.title,
        x.scheduled_time,
        x.due_time,
        x.priority,
        x.notes,
        x.source,
      ]),
      questions: v.questions,
    };
  } catch {
    return { unparsed: raw };
  }
}
function valid(Z, raw, text) {
  try {
    const data = JSON.parse(raw);
    if (Object.keys(data).sort().join() !== 'items,questions') return false;
    if (
      !data.items.every(
        (x) =>
          Object.keys(x).sort().join() === 'due_time,notes,priority,scheduled_time,source,title,type',
      )
    )
      return false;
    Z.parse(data, text);
    return true;
  } catch {
    return false;
  }
}
module.exports = { plan, packetValue, digest, message, valid };
