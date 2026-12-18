'use strict';
const assert=require('node:assert/strict');
const {Z}=require('../eval/runtime.cjs');
const anchor='2026-12-28';
const parse=note=>Z.local(note,anchor);

// 时段被拒不等于整场会议取消：没有替代时间时只保留带有议题的问题。
let r=parse('周五开会，上午时段被拒。');
assert.equal(r.items.length,0);
assert.match(r.questions.join(' '),/开会.*时间/);

// 跨句修正仍定位原会议，不产生第二个 todo，也不留下多余冲突问题。
r=parse('周五开会。这个时间不行。改到周六下午。');
assert.equal(r.items.length,1);
assert.equal(r.items[0].title,'开会');
assert.equal(r.items[0].scheduled_time,'2027-01-02 下午');
assert.equal(r.questions.length,0);

// 给出替代时段时，拒绝只作为上下文，会议仍是同一个 event。
r=parse('周五开会，上午时段被拒，改到周六下午。周六交报告。');
assert.equal(r.items.filter(i=>i.type==='event').length,1);
assert.equal(r.items.filter(i=>i.type==='todo').length,1);
assert.equal(r.items.find(i=>i.type==='event').scheduled_time,'2027-01-02 下午');

// 整场取消/待定只影响会议，不吞掉相邻行动；待定不生成 event。
r=parse('周五开会，整个会议取消了。周六交报告。');
assert.equal(r.items.length,1);
assert.equal(r.items[0].type,'todo');
r=parse('周五开会，会议时间待定。周六交报告。');
assert.equal(r.items.length,1);
assert.equal(r.items[0].type,'todo');
assert.ok(r.questions.length>0);

// 两个来源给出冲突时先提问，不擅自生成会议或“去确认”任务。
r=parse('会议通知写周五上午十点，日历写周五下午两点，不知道哪个准。');
assert.equal(r.items.length,0);
assert.equal(r.questions.length,1);
assert.equal(/确认|核实/.test(r.questions[0]),true);

console.log('PASS meeting slot rejection, whole cancellation/pending, cross-sentence correction and conflict guard');
