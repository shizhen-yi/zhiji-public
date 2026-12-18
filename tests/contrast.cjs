'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const m=require('../eval/contrast/study.cjs');
const {valid}=require('../eval/contrast/protocol.cjs');
const d=m.load(),frozen=require('../eval/contrast/trial.cjs');
const {Z,skill}=require('../eval/runtime.cjs');
assert.equal(skill,d.previous);
m.check(d,frozen);
m.reproduce(d);
const rows=m.join(d),results=m.summary(d.paper,rows);
assert.deepEqual(results,require('../eval/contrast/results.json'));
assert.equal(rows.length,120);
const uniqueIds=new Set();
for(const j of ['A','B']){
 const pack=m.packet(d,j);
 assert.equal(pack.length,24);
 let n=0;
 for(const p of pack)for(const v of p.variants){
  assert.deepEqual(Object.keys(v),['key','plan']);
  assert(!uniqueIds.has(v.key));uniqueIds.add(v.key);n++;
 }
 assert.equal(n,102);
}
for(const t of rows)assert(valid(Z,t.raw,d.paper[+t.id-1].content),t.arm+t.id);
for(const t of d.followup){
 const q=d.paper.find(q=>q.id===t.id)||d.guard[Number(t.id.slice(1))-1];
 assert(valid(Z,t.raw,q.content),t.id);
 if(!t.id.startsWith('G')){
  const plan=JSON.parse(t.raw);
  assert.equal(plan.items.length,0);
  assert.equal(plan.questions.length,1);
 }
}
const copy=JSON.parse(JSON.stringify(d));
copy.records[0].raw='{}';
assert.throws(()=>m.check(copy,frozen));
const mark=Object.keys(copy.A)[0];
delete copy.A[mark];assert.throws(()=>m.join(copy));
const hostile=m.page(d,[{raw:'</script><img src=x>'}],results);
assert(!hostile.includes('</script><img src=x>'));
assert(hostile.includes('\\u003c/script\\u003e'));
console.log('PASS held-out notes, input and answer hashes, two frozen parsers, anonymous IDs, reviewer coverage, post-study imports, 16 follow-ups and static reader');
