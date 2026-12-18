'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  vm = require('node:vm'),
  path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const core = html.match(/<script id="zhiji-core">([\s\S]*?)<\/script>/)[1];
const Z = vm.runInNewContext(core + '\nZhiji', { crypto: require('node:crypto').webcrypto });
const anchor = '2026-12-28';
const sample = (note) => JSON.parse(JSON.stringify(Z.local(note, anchor)));
const cases = [
  [
    '明早把展板图发给小齐，附件用 v8。周四请小朱校对展签。改一下，展板图等到周三下午再发。',
    (r) => {
      assert.equal(r.items.length, 2);
      const send = r.items.find((i) => i.title.includes('展板图'));
      assert.equal(send.scheduled_time, '2026-12-30 下午');
      assert.deepEqual(send.notes, ['附件用 v8']);
      assert.equal(r.items.find((i) => i.title.includes('校对')).scheduled_time, '2026-12-31');
    },
  ],
  [
    '明晚的电影取消了。取票通知说周二上午九点，短信又说周二上午十一点，不知道哪个对。周三下班前把收据交给小文。',
    (r) => {
      assert.equal(r.items.length, 1);
      assert.match(r.items[0].title, /收据/);
      assert.equal(r.items[0].due_time, '2026-12-30 下班前');
      assert.equal(r.questions.length, 1);
      assert.match(r.questions[0], /九点.*十一点/);
    },
  ],
  [
    '周三下午提醒我在元旦前提交报销，发票在蓝袋里。',
    (r) => {
      assert.equal(r.items.length, 1);
      assert.equal(r.items[0].type, 'reminder');
      assert.equal(r.items[0].scheduled_time, '2026-12-30 下午');
      assert.equal(r.items[0].due_time, '2027-01-01 前');
      assert.deepEqual(r.items[0].notes, ['发票在蓝袋里']);
    },
  ],
];
for (const [note, check] of cases) {
  const result = sample(note);
  check(result);
  assert(result.items.every((i) => i.source === note && i.priority === null));
}

// 真实近邻：改期只匹配提到的动作；独立动作与附注不被吞掉。
let r = sample('周二给甲方发合同，附件用修订版。周三让同事核对预算。改到周四上午的合同再发。');
assert.equal(r.items.length, 2);
assert.equal(r.items.find((i) => i.title.includes('合同')).scheduled_time, '2026-12-31 上午');
assert.equal(r.items.find((i) => i.title.includes('合同')).notes[0], '附件用修订版');
assert.equal(r.items.find((i) => i.title.includes('核对')).scheduled_time, '2026-12-30');

// 反例：取消只取消对应事项；提议/否决不应生成已确定的会议。
r = sample('周五的聚餐取消了。周六把报告交给小李。');
assert.equal(r.items.length, 1);
assert.match(r.items[0].title, /报告/);
r = sample('有人提议周五开会，但我否决了。');
assert.equal(r.items.length, 0);
r = sample('提议下周开会，时间待定。');
assert.equal(r.items.length, 0);
assert.ok(r.questions.length >= 1);

// 无依据旧消息仍保留原词并标注无法换算，不把转述变成确定日期。
r = sample('旧短信里写着“明天寄文件”，日期不详。');
assert.equal(r.items.length, 1);
assert.equal(r.items[0].scheduled_time, '明天');
assert.match(r.items[0].notes[0], /缺少发送日期/);
console.log('PASS local corrections: synthetic 3 + neighbors + counterexamples');

r = sample('周一给小周寄灯，周二给小安寄书。灯改周三寄。');
assert.equal(r.items.length, 2);
assert.equal(r.items[0].scheduled_time, '2026-12-30');
assert.equal(r.items[1].scheduled_time, '2026-12-29');
r = sample('周一寄灯，周二买灯。灯改到周三。');
assert.equal(r.items.length, 2);
assert.ok(r.questions.length);
r = sample('周一聚餐，周二看电影，都取消。');
assert.equal(r.items.length + r.questions.length, 0);
r = sample('下周一前完成测试。');
assert.equal(r.items[0].due_time, '2027-01-04 前');
assert.equal(r.items[0].scheduled_time, null);
r = sample('周末前完成整理。');
assert.equal(r.items[0].due_time, '周末前');
assert.equal(sample('明天25:11发文件。').items.length, 0);
console.log('PASS short names, ambiguous targets, total cancellation, deadlines and invalid clocks');
