'use strict';
const assert = require('node:assert/strict');
const m = require('../eval/decisions/study.cjs');
const {audit} = require('../eval/decisions/audit.cjs');
const {valid} = require('../eval/decisions/protocol.cjs');
const {Z,skill,input} = require('../eval/runtime.cjs');
const d = m.load();
assert.equal(d.previous, skill);
m.check(d,require('../eval/decisions/old.cjs'));
m.reproduce(d);
const old = [...input,...require('../eval/contrast/paper.json'),...require('../eval/contrast/guard.json')];
const rows = m.join(d);
for(const q of d.paper){
  assert(!old.some(t=>t.content===q.content));
  assert.equal(q.checks.length,4);
  const local = m.local(Z,q);
  assert(valid(Z,local,q.content));
  for(const rec of rows.filter(r=>r.id===q.id))assert(valid(Z,rec.raw,q.content));
}
const first=m.summary(d.paper,rows);
assert.deepEqual(first,require('../eval/decisions/results.json'));
assert(first.decision.close && !first.decision.eligible);
const reread=audit(d);
assert.deepEqual(reread.summary,require('../eval/decisions/audit-results.json'));
for(const j of ['C','D']){
  const packet = reread.sheets[j];
  assert.equal(packet.flatMap(r=>r.variants).length,89);
  for(const q of packet)for(const v of q.variants){
    assert(!v.items.some(t=>'source' in t));
    assert(!('arm' in v));
  }
}
assert.equal(reread.reviews.length,120);
const tamper=JSON.parse(JSON.stringify(d));
tamper.records[0].raw='{}';
assert.throws(()=>m.check(tamper,require('../eval/decisions/old.cjs')));
const hostile=m.page(d,[{raw:'</script><img src=x>'}],first);
assert(!hostile.includes('</script><img src=x>'));
console.log('PASS 24 fresh notes, 120 submissions, two separate pairs of reviews, snapshot and anonymization checks');

// After-study checks guard specific mistakes. They do not update the scores.
const rerun = m.post(d).map(row=>row.output);
for (const r of rerun.slice(0,8)) assert.equal(r.items.length,0);
assert.equal(rerun[8].items.length,2);
assert.match(rerun[8].items[0].title,/研发群/);
assert.match(rerun[8].items[0].notes.join(' '),/批次A/);
assert.equal(rerun[8].items[0].scheduled_time,'2027-01-02 09:00');
assert.equal(rerun[8].items[1].scheduled_time,'2026-12-30 10:00');
assert(!rerun[13].items.some(i=>i.title.includes('带样品清单')));
assert.equal(rerun[18].items[0].due_time,'2027-01-15 16:00前');
assert.equal(rerun[19].items[0].scheduled_time,'2027-01-18 11:00');
assert.equal(rerun[21].items.length,1);
assert.equal(rerun[21].items[0].type,'reminder');
console.log('PASS post-study checks for rejected times, independent edits, changed reminders and due times');
