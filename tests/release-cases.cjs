'use strict';

// 第16轮发布保护：以下断言是在看过 guard/paper 题面后的开发后回归检查，
// 不是新的盲测，也不把题目答案重放成通过条件。
const assert = require('node:assert/strict');
const { Z } = require('../eval/runtime.cjs');
const guard = require('../eval/contrast/guard.json');
const paper = require('../eval/contrast/paper.json');

const run = (sample) => Z.local(sample.content, sample.written);
const allText = (result) => result.items.map((i) => `${i.title} ${i.notes.join(' ')}`).join(' ');
const dated = (value) => typeof value === 'string' && /^\d{4}-\d\d-\d\d(?: |$)/.test(value);
const noAbsoluteDate = (result) =>
  result.items.every((i) => ![i.scheduled_time, i.due_time].some((v) => dated(v)));
const has = (result, re) => result.items.some((i) => re.test(`${i.title} ${i.notes.join(' ')}`));
const assertContract = (result, source) => {
  assert.ok(Array.isArray(result.items) && Array.isArray(result.questions));
  for (const item of result.items) {
    assert.equal(item.priority, null);
    assert.equal(item.source, source);
    assert.equal(
      Object.keys(item).sort().join(','),
      'due_time,notes,priority,scheduled_time,source,title,type',
    );
  }
};

assert.equal(guard.length, 12);
for (const sample of guard) assertContract(run(sample), sample.content);

// 12 个开发后回归例：取消不复活；改期不串项；模糊旧话不造绝对日期；
// 提醒与截止分栏；冲突/否决只留待确认，不生成执行动作。
{
  let r = run(guard[0]);
  assert.equal(r.items.length, 0); // 取消预约且不要再提醒
  r = run(guard[1]);
  assert.equal(r.items.length, 0); // 撤回电话安排

  r = run(guard[2]);
  assert.equal(r.items.length, 2);
  assert.equal(r.items.find((i) => /体检/.test(i.title)).scheduled_time.slice(5), '04-03');
  assert.equal(r.items.find((i) => /聚餐/.test(i.title)).scheduled_time.slice(5), '04-08');
  assert.notEqual(r.items[0].scheduled_time.slice(5), r.items[1].scheduled_time.slice(5));

  r = run(guard[3]);
  const shop = r.items.find((i) => /书店/.test(i.title));
  const airport = r.items.find((i) => /机场/.test(i.title));
  assert.ok(shop && airport);
  assert.equal(new Date(`${shop.scheduled_time.slice(0, 10)}T12:00:00Z`).getUTCDay(), 4); // 周四
  assert.equal(new Date(`${airport.scheduled_time.slice(0, 10)}T12:00:00Z`).getUTCDay(), 6); // 周六

  assert.ok(noAbsoluteDate(run(guard[4])));
  assert.ok(run(guard[4]).questions.length > 0);
  assert.ok(noAbsoluteDate(run(guard[5])));
  assert.ok(run(guard[5]).questions.length > 0);

  r = run(guard[6]);
  assert.ok(has(r, /带材料/));
  const reminder = r.items.find((i) => /带材料/.test(i.title));
  assert.equal(reminder.scheduled_time, '2026-12-21 09:00');
  assert.equal(reminder.due_time, '2026-12-23 17:00');

  r = run(guard[7]);
  const invoice = r.items.find((i) => /发票/.test(i.title));
  assert.ok(invoice);
  assert.equal(invoice.due_time, '2027-06-10');
  assert.equal(invoice.scheduled_time, '2027-06-08');

  for (const index of [8, 9, 10, 11]) {
    r = run(guard[index]);
    assert.equal(r.items.length, 0);
    assert.ok(r.questions.length > 0 || index >= 10);
  }
}

assert.equal(paper.length, 24);
for (const sample of paper) assertContract(run(sample), sample.content);

// 24 题风险自测：按四类风险检查必要的不变量，不按答案文本逐字比对。
for (const sample of paper) {
  const r = run(sample);
  const text = allText(r);
  const id = Number(sample.id);
  if (id <= 4) {
    assert.equal(r.items.length, 2, `${sample.id}: 多任务改期应保留两个动作`);
    assert.ok(r.items.some((i) => /合同|预算|报价单|样机/.test(i.title)));
    assert.ok(r.items.some((i) => /阿宁|小魏|小贺|设计师/.test(i.title)));
  } else if (id <= 8) {
    assert.equal(r.items.length, 1, `${sample.id}: 局部取消后只保留未取消动作`);
    assert.ok(!/饭局|供应商回电话|牙医|彩排/.test(text));
  } else if (id <= 12) {
    assert.ok(r.items.some((i) => i.type === 'reminder'));
    assert.ok(
      r.items.some((i) => i.due_time),
      `${sample.id}: 应保留截止条件`,
    );
    assert.ok(
      r.items.every((i) => i.due_time === null || /前|下班|中午|17:00|2027-01-08/.test(i.due_time)),
    );
  } else if (id <= 16) {
    assert.ok(r.questions.length > 0, `${sample.id}: 时间冲突必须提问`);
    assert.ok(
      !r.items.some((i) => /培训|复诊|值班|客户演示/.test(i.title) && dated(i.scheduled_time)),
      `${sample.id}: 冲突事项不应擅自定时`,
    );
    assert.ok(
      r.items.some((i) => /钥匙|快递|检查单|交接文档/.test(i.title)),
      `${sample.id}: 独立动作不能因冲突丢失`,
    );
  } else if (id <= 20) {
    assert.equal(r.items.length, 0, `${sample.id}: 无发送日期的旧消息不应排定任务`);
    assert.ok(r.questions.length > 0);
    assert.ok(noAbsoluteDate(r));
  } else {
    assert.equal(r.items.length, 0, `${sample.id}: 被否决/未确认会议不应创建日程`);
    assert.ok(r.questions.length > 0, `${sample.id}: 提议或新时间待议应保留确认问题`);
    assert.ok(!/邀请|发送/.test(text), `${sample.id}: 不应生成邀请或发送动作`);
  }
}

// 截止时分的严格边界：合法的“前”保留；非法分钟既不被接受为绝对时间，
// 也不能绕过契约校验。
const valid = {
  type: 'todo',
  title: '提交材料',
  scheduled_time: null,
  due_time: '2026-12-24 17:00前',
  priority: null,
  notes: [],
  source: '提交材料',
};
assert.equal(
  Z.parse(JSON.stringify({ items: [valid], questions: [] }), valid.source).items[0].due_time,
  '2026-12-24 17:00前',
);
const invalid = { ...valid, due_time: '2026-12-24 17:60前' };
assert.throws(() => Z.parse(JSON.stringify({ items: [invalid], questions: [] }), invalid.source));
const localInvalid = Z.local('必须在12月24日17:60前提交材料。', '2026-12-18');
assert.ok(!localInvalid.items.some((i) => /2026-12-24 17:60/.test(`${i.scheduled_time} ${i.due_time}`)));

console.log(
  'PASS round16 release protection: 12 guard regressions + 24 reviewed post-question risk checks + strict due_time boundary',
);
