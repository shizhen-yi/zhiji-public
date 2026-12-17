'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {Z} = require('../eval/runtime.cjs');

const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'eval/round10-synthetic-regression.json'), 'utf8'));
assert.deepEqual(fixture.context, {written:'2026-12-28', weekday:'周一', zone:'Asia/Shanghai', status:'synthetic-archive'});
assert.deepEqual(fixture.cases.map(c => c.id), ['round10-01', 'round10-02', 'round10-03']);

for (const sample of fixture.cases) {
  assert.ok(sample.note && sample.output && Array.isArray(sample.criteria) && sample.criteria.length > 0);
  const parsed = Z.parse(JSON.stringify(sample.output), sample.note);
  const normalized = JSON.parse(JSON.stringify(parsed));
  assert.deepEqual(normalized, sample.output);
  for (const item of normalized.items) {
    assert.equal(item.priority, null);
    assert.ok(sample.note.includes(item.source));
  }
  if (sample.id === 'round10-01') {
    assert.equal(normalized.items.length, 2);
    const send = normalized.items.find(i => i.title.includes('展板图'));
    assert.equal(send.scheduled_time, '2026-12-30 下午');
    assert.deepEqual(send.notes, ['附件用 v8']);
    assert.equal(normalized.items.find(i => i.title.includes('校对')).scheduled_time, '2026-12-31');
  } else if (sample.id === 'round10-02') {
    assert.equal(normalized.items.length, 1);
    assert.equal(normalized.items[0].due_time, '2026-12-30 下班前');
    assert.equal(normalized.questions.length, 1);
    assert.match(normalized.questions[0], /九点.*十一点/);
  } else if (sample.id === 'round10-03') {
    assert.equal(normalized.items.length, 1);
    assert.equal(normalized.items[0].type, 'reminder');
    assert.equal(normalized.items[0].scheduled_time, '2026-12-30 下午');
    assert.equal(normalized.items[0].due_time, '2027-01-01 前');
    assert.deepEqual(normalized.items[0].notes, ['发票在蓝袋里']);
  }
}
console.log('PASS round10 synthetic regression: 3 notes, Z.parse contract and semantic assertions');
