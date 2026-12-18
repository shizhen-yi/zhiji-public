'use strict';
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const path=require('node:path');
const read=name=>readFileSync(path.join(__dirname,'..',name),'utf8');
const html=read('index.html');
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(scripts.length,2);
scripts.forEach(src=>new vm.Script(src));
assert.doesNotMatch(html,/<(?:script|link|iframe|img)[^>]+(?:src|href)=|supabase|pushAll|Notification\.requestPermission\(\).*init|localStorage\.(?:removeItem|clear)\(/i);
assert.equal((html.match(/localStorage\.setItem\(/g)||[]).length,1);
assert.match(read('LICENSE'),/Copyright \(c\) 2026 ccliu/);
const Z=vm.runInNewContext(scripts[0]+'\nZhiji',{crypto:require('node:crypto').webcrypto});
const native=v=>JSON.parse(JSON.stringify(v));
const legacy=read('tests/fixtures/legacy.json');
const old=Z.decode(legacy,true);
assert.equal(old.bad.length,0);
assert.equal(old.db.items.length,2);
assert(old.db.items.every(i=>i.protected&&!i.notify));
assert(!JSON.stringify(old.db).includes('IGNORED_FIXTURE'));
assert.throws(()=>Z.decode('{'));
assert.throws(()=>Z.decode('[]'));
const damaged=native(old.db);
damaged.items[0].notes='not an array';
assert.equal(Z.decode(JSON.stringify(damaged)).bad.length,1);
const input=JSON.parse(read('eval/zh-CN/v0.1/inputs.json'));
const answers=JSON.parse(read('eval/zh-CN/v0.1/reference.json'));
assert.equal(input.length,15);
assert.equal(new Set(input.map(c=>c.id)).size,15);
const add=(event,data={})=>'data: '+JSON.stringify({event,...data})+'\n\n';
let items=0,questions=0;
for(const row of input){
  const ref=answers[row.id], raw=JSON.stringify(ref);
  assert.deepEqual(Object.keys(row),['id','line','content','written','zone']);
  const chat=add('message',{answer:raw.slice(0,8)})+add('message',{answer:raw.slice(8)})+add('message_end');
  const flow=add('workflow_finished',{data:{status:'succeeded',outputs:{result:ref}}});
  for (const body of [raw,Z.stream(chat,false),Z.stream(flow,true)]) {
    const result=Z.parse(body,row.content);
    assert.deepEqual(native(result),ref);
    const db=Z.empty();
    db.notes=[{id:'n',title:'',content:row.content,createdAt:Date.UTC(2026,11,28),questions:result.questions}];
    db.items=result.items.map(i=>({...i,id:Z.id(),noteId:'n'}));
    const restored=Z.decode(JSON.stringify(db));
    assert.equal(restored.bad.length,0);
    assert.deepEqual(native(restored.db.notes[0].questions),ref.questions);
    assert.deepEqual(native(restored.db.items.map(i=>Object.fromEntries(Object.keys(ref.items[0]).map(k=>[k,i[k]])))),ref.items);
    const again=Z.reconcile(restored.db.items,result);
    assert.equal(again.add.length+again.review.length,0);
  }
  items+=ref.items.length;questions+=ref.questions.length;
  console.log('PASS',row.id,'line',row.line,ref.items.length,'items',ref.questions.length,'questions');
}
assert.equal(items,16);assert.equal(questions,2);
assert.equal(Z.reconcile(old.db.items,{items:[]}).keep.length,2);
assert.equal(Z.parse('[{"title":"旧条目","datetime":null}]').items.length,1);
for(const raw of ['','[bad','{}','null','[{"notes":"str","title":"x"}]','[{"title":"x","datetime":"2026-02-30"}]','[{"title":"x","datetime":"2026-12-30T25:00"}]','{"items":[],"questions":false}',{items:[{...answers['02'].items[0],source:'虚构'}],questions:[]}]){
  assert.throws(()=>Z.parse(raw,'测试内容'));
}
assert.throws(()=>Z.stream(add('message',{answer:'[]'}),false));
assert.throws(()=>Z.stream(add('workflow_finished',{data:{status:'failed',outputs:{text:'[]'}}}),true));
assert.equal(Z.instant('2026-12-28'),null);
assert.equal(Z.instant('2026-12-30 下午'),null);
console.log('PASS 15/15 × 3 envelopes | 16 items, 2 questions | legacy + invalid data | no model inference');
require('./round10-regression.cjs');
require('./corrections.cjs');
require('./release-cases.cjs');
require('./contrast.cjs');
