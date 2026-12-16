'use strict';
const assert=require('node:assert/strict');
const {Z,input,skill,read}=require('../eval/runtime.cjs');
const {grade}=require('../eval/grade.cjs');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const native=x=>JSON.parse(JSON.stringify(x));
const anchors='2026-12-28';
const cli=(args,stdin='')=>spawnSync(process.execPath,['eval/run.cjs',...args],{cwd:root,input:stdin,encoding:'utf8'});
function build(row,k){
  const plan=Z.local(row.content,row.written);
  const note={id:k,createdAt:1,updatedAt:1,rev:1,content:row.content,title:'示例',zone:row.zone,written:row.written,
    questions:plan.questions,status:plan.questions.length?'questions':plan.items.length?'parsed':'empty',folder:'工作',itemIds:[]};
  const items=plan.items.map((i,n)=>({...i,id:k+'_'+n,noteId:k,manual:false,done:false,notify:false,protected:false,legacy:false}));
  note.itemIds=items.map(i=>i.id);
  return {note,items};
}
function fixture(){
  const d=Z.empty();
  for(const c of input){const {note,items}=build(c,'n'+c.id);d.notes.push(note);d.items.push(...items)}
  return native(d);
}
async function main(){
  assert(skill.includes(Z.rules));
  assert.equal(read('skills/zhiji-chinese-planner/LICENSE'),read('LICENSE'));
  const ref=JSON.parse(read('eval/zh-CN/v0.1/reference.json'));
  for(const c of input){
    const result=Z.local(c.content,c.written);
    assert.equal(grade(c,result).semantic,true,c.id);
    assert.equal(grade(c,ref[c.id]).semantic,true,c.id);
    const broken=native(ref[c.id]);
    if(broken.items.length)broken.items[0].source='没有这段引文';
    else broken.questions=['请猜测？'];
    assert.equal(grade(c,broken).semantic,false,'bad source or question '+c.id);
  }
  const neg=cli(['--input','eval/examples/failures.jsonl','--json']);
  assert.equal(neg.status,1,neg.stderr);
  const report=JSON.parse(neg.stdout);
  assert.equal(report.semanticPass,0);
  assert(report.critical.includes('03')&&report.critical.includes('09')&&report.invalid.includes('01')&&report.missing.length>0);
  assert.equal(cli(['--input','-'],'{"id":"01","output":{}}\n{"id":"01","output":{}}').status,2);
  const rows=input.map(c=>JSON.stringify({id:c.id,output:JSON.stringify(ref[c.id])})).join('\n');
  assert.equal(cli(['--input','-'],rows).status,0);
  for(const side of ['skill','web']){
    const prompt=cli(['--prompts',side]);
    assert.equal(prompt.status,0);
    const messages=prompt.stdout.trim().split('\n').map(v=>JSON.parse(v));
    assert.equal(messages.length,15);
    for(let i=0;i<15;i++){
      const text=messages[i].messages.map(m=>m.content).join('\n');
      assert(text.includes(Z.rules)&&text.includes(input[i].content)&&!text.includes('reference.json'));
    }
  }
  console.log('PASS offline 15/15, synthetic references, negative controls, JSONL import, both prompt sets');
  assert.equal(Z.resolveDate('下周一','2028-02-27'),'2028-02-28');
  assert.equal(Z.resolveDate('明天','2028-02-28'),'2028-02-29');
  assert.equal(Z.resolveDate('后天','2026-12-31'),'2027-01-02');
  assert.equal(Z.local('明天早上给小叶发材料，改到下周一下午。','2026-12-29').items[0].scheduled_time,'2027-01-04 下午');
  assert.equal(Z.local('明天上午九点半提醒我提交材料。',anchors).items[0].scheduled_time,'2026-12-29 09:30');
  assert.equal(Z.local('今晚吃饭已取消。',anchors).items.length,0);
  assert(Z.concerns('明天下午发材料。',{items:[{source:'发材料',scheduled_time:'2026-12-29 15:00'}]}).length>0);
  console.log('PASS changed anchors, leap day, year change, corrections, explicit and ungrounded clocks');
  const a=fixture(),snapshot=await Z.pack(a),raw=JSON.stringify(snapshot);
  const restored=(await Z.unpack(raw)).db;
  assert.deepEqual(native(restored),a);
  const empty=Z.empty();
  const plan=Z.mergePlan(empty,restored);
  const round=Z.merged(empty,plan,plan.rows.map(r=>r.incoming.note.id));
  assert.deepEqual(native(round),a);
  assert(Z.mergePlan(round,restored).rows.every(r=>r.kind==='same'));
  const m1={...a,version:3,settings:{notify:true}};delete m1.removed;
  assert.equal((await Z.unpack(JSON.stringify(m1))).verified,false);
  const old=await Z.unpack(read('tests/fixtures/legacy.json'));
  assert(old.db.items.every(i=>i.protected&&!i.notify));
  assert(!JSON.stringify(old).includes('IGNORED_FIXTURE'));
  for(const broken of [raw.replace('示例','篡改'),'{',JSON.stringify({...snapshot,format:'zhiji.backup/999'}),
     JSON.stringify({...m1,items:m1.items.slice(1)}),JSON.stringify({...m1,notes:[...m1.notes,m1.notes[0]]}),
     JSON.stringify({...m1,notes:m1.notes.slice(2)}),JSON.stringify({...m1,version:999})]){
    await assert.rejects(Z.unpack(broken));
  }
  console.log('PASS backup roundtrip 15 notes / 16 items / 2 questions, duplicate import, old formats, corrupt files');
  // 同一基线离线分叉。不模拟登录、外部库或服务。
  const A=fixture(), B=fixture();
  A.notes[0].content='A 修改发票说明';A.revision++;
  B.notes[0].content='B 独立修改发票说明';B.revision++;
  B.items[0].done=true;
  A.notes=A.notes.filter(n=>n.id!=='n02');A.items=A.items.filter(i=>i.noteId!=='n02');A.removed.push('n02');
  B.notes=B.notes.filter(n=>n.id!=='n03');B.removed.push('n03');
  const extra=build(input[9],'new_b');extra.items[0].notify=true;
  B.notes.push(extra.note);B.items.push(...extra.items);
  const incoming=(await Z.unpack(JSON.stringify(await Z.pack(B)))).db;
  const preview=Z.mergePlan(A,incoming);
  assert.equal(preview.rows.find(r=>r.incoming.note.id==='n01').kind,'conflict');
  assert.equal(preview.rows.find(r=>r.incoming.note.id==='n02').kind,'deleted');
  assert.deepEqual(native(preview.remoteDeleted),['n03']);
  const C=Z.merged(A,preview,['n01','new_b']);
  assert.equal(C.notes.find(n=>n.id==='n01').content,A.notes[0].content);
  const copy=C.notes.find(n=>n.copyOf==='n01');
  assert.equal(copy.content,B.notes[0].content);
  assert(C.items.find(i=>i.noteId===copy.id).done);
  assert(!C.items.find(i=>i.noteId==='new_b').notify);
  assert(!C.notes.some(n=>n.id==='n02')&&C.notes.some(n=>n.id==='n03'));
  const again=Z.mergePlan(C,incoming);
  assert.equal(again.rows.find(r=>r.incoming.note.id==='n01').kind,'same');
  assert.equal(Z.merged(C,again,['n01','new_b']).notes.length,C.notes.length);
  assert.throws(()=>Z.merged({...A,revision:A.revision+1},preview,['n01']));
  const reverse=Z.mergePlan(B,A);
  assert(reverse.remoteDeleted.includes('n02'));
  assert(reverse.rows.some(r=>r.kind==='deleted'&&r.incoming.note.id==='n03'));
  const D=Z.merged(B,reverse,['n03']);
  assert(D.notes.some(n=>n.copyOf==='n03')&&!D.notes.some(n=>n.id==='n03'));
  console.log('PASS A/B conflict + copy + offline deletion in both directions + stale preview + retry');
}
main().catch(e=>{console.error(e);process.exitCode=1})
