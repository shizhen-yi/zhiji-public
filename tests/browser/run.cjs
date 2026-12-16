'use strict';
// 仅启动独立、临时的无头 Chrome。通过进程管道控制测试页，不开放调试端口。
const {spawn}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
const home=fs.mkdtempSync(path.join(os.tmpdir(),'zhiji-synthetic-'));
const bin=process.env.CHROME_PATH||(process.platform==='darwin'?path.join(path.parse(root).root,'Applications','Google Chrome.app','Contents','MacOS','Google Chrome'):'google-chrome');
const url=pathToFileURL(path.join(home,'index.html')).href;
fs.copyFileSync(path.join(root,'index.html'),path.join(home,'index.html'));
const legacy=require('../fixtures/legacy.json');
const cases=require('../../eval/zh-CN/v0.1/inputs.json');
const refs=require('../../eval/zh-CN/v0.1/reference.json');
const chrome=spawn(bin,['--headless=new','--remote-debugging-pipe','--user-data-dir='+path.join(home,'profile'),
  '--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions',
  '--disable-component-update','--disable-sync','--disable-breakpad','--disable-default-apps','--no-pings',
  '--host-resolver-rules=MAP * ~NOTFOUND','--no-proxy-server','--password-store=basic','--use-mock-keychain','about:blank'],
  {stdio:['ignore','ignore','ignore','pipe','pipe'],env:{...process.env,HOME:home,XDG_CONFIG_HOME:home,XDG_CACHE_HOME:home}});
let seq=0,buf='',sessionId,stopped=false;
const pending=new Map(),errors=[],network=[];
function failAll(error){stopped=true;for(const f of pending.values())f.reject(error);pending.clear()}
chrome.on('error',failAll);
const closed=new Promise(resolve=>chrome.on('close',()=>{failAll(Error('Chrome 已退出，请检查 CHROME_PATH。'));resolve()}));
chrome.stdio[3].on('error',failAll);
chrome.stdio[4].setEncoding('utf8').on('data',s=>{
  buf+=s;
  while(buf.includes('\0')){
    const i=buf.indexOf('\0');const m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);
    if(m.id) {
      const p=pending.get(m.id);pending.delete(m.id);
      if(p)m.error?p.reject(Error(m.error.message)):p.resolve(m.result);
    } else if(m.method==='Page.javascriptDialogOpening'){console.error('prompt',m.params.type);call('Page.handleJavaScriptDialog',{accept:true})}
    else if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description||'JS error');
    else if(m.method==='Network.requestWillBeSent'&&/^https?:/.test(m.params.request.url))network.push('unexpected remote request');
  }
});
function call(method,params={},sid=sessionId) {
  return new Promise((resolve,reject)=>{
    if(stopped)return reject(Error('Chrome 无法启动，请设置 CHROME_PATH。'));
    const id=++seq;
    const timer=setTimeout(()=>reject(Error('Timeout '+method)),12000);
    pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}});
    chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId:sid||undefined})+'\0');
  });
}
async function run(expression) {
  const x=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);
  return x.result.value;
}
async function load(hash=''){
  await call('Page.navigate',{url:url+hash});
  for(let i=0;i<80;i++){
    try { if(await run('document.readyState==="complete" && typeof db!=="undefined" && location.hash==='+JSON.stringify(hash)))return } catch{}
    await new Promise(ok=>setTimeout(ok,35));
  }
  throw Error('页面启动失败 '+errors.join(','));
}
async function restart(hash=''){
  await call('Page.navigate',{url:'about:blank'});
  for(let j=0;j<60;j++){
    try{if(await run('location.href==="about:blank"'))break}catch{}
    await new Promise(ok=>setTimeout(ok,25));
  }
  await load(hash);
}
async function test(name,fn,...params){
  await run('('+fn.toString()+')(...'+JSON.stringify(params)+')');
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log('PASS',name);
}
async function main(){
  const {targetId}=await call('Target.createTarget',{url:'about:blank'});
  sessionId=(await call('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  console.log((await call('Browser.getVersion',{},null)).product);
  await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
  await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await call('Emulation.setTimezoneOverride',{timezoneId:'Asia/Shanghai'});
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.check=(ok,label)=>{if(!ok)throw Error(label)};
    window.hit=(sel)=>{const b=document.querySelector(sel);check(b&&!b.disabled,'missing or disabled '+sel);b.click()};
    window.put=(sel,v)=>{const b=document.querySelector(sel);b.value=v;b.dispatchEvent(new Event('input',{bubbles:true}))};
    window.confirm=()=>true;
    window.fetch=async()=>{throw Error('unmocked request')};
    window.stored=()=>localStorage.getItem('zhiji-local-v4');
    window.written=()=>JSON.parse(stored());
    window.forget=()=>{for(const k of ['zhiji-v2','zhiji-data','zhiji-local-v3','zhiji-local-v4'])localStorage.removeItem(k)};
  `});
  await load();
  for (const width of [1350,390]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:width===390?844:900,deviceScaleFactor:1,mobile:false});
    await test('V1 '+width+'px × 3',()=>{
      for(let j=0;j<3;j++){
        hit('.fab');put('#quickText','合成演练 '+j);hit('[data-a=new]');
        const k=active;check(note(k).content.endsWith(String(j)),'raw note');
        hit('#editor [data-a=editItem]');put('#itemTitle','核对演示记录');hit('[data-a=saveManual]');
        check(entries(k)[0].scheduled_time===today(),'date only');
        hit('#analyze');check(entries(k).length===1&&$('#editor .feedback').textContent.includes('未启用'),'no ai');
        hit('#editor [data-a=close]');hit('[data-a=settings]');hit('#settings [data-a=close]');
        hit('[data-k=today]');hit('.tasktext[data-k="'+k+'"]');check(active===k,'list');hit('#editor [data-a=close]');
        hit('[data-k=calendar]');hit('.day.current');hit('#day [data-k="'+k+'"]');
        check(active===k && $('#editor').open,'calendar');hit('#editor [data-a=close]');hit('[data-k=today]');
        check(document.documentElement.scrollWidth<=innerWidth,'overflow');
      }
    });
  }
  await restart();
  await test('V1 persisted',()=>{check(db.notes.length===6&&db.items.length===6,'reload');forget()});
  for(const c of cases){
    await restart();
    await test('V2 '+c.id+' preview/confirm',(row,ref)=>{
      put('#top-quick-input',row.content);hit('[data-a=top]');
      check(written().notes[0].content===row.content,'note');
      const before=stored();hit('[data-a=paste]');put('#payload',JSON.stringify(ref));hit('[data-a=readPaste]');
      check($('#review').open&&stored()===before,'preview only');
      all('[name=add]').forEach(el=>el.checked=true);hit('[data-a=applyReview]');
      check(written().items.length===ref.items.length,'count');
    },c,refs[c.id]);
    await restart();
    await test('V2 '+c.id+' reload',(row,ref)=>{
      check(db.notes[0].content===row.content,'body');
      check(JSON.stringify(db.notes[0].questions)===JSON.stringify(ref.questions),'questions');
      for(const [j,v] of ref.items.entries())for(const k in v)check(JSON.stringify(db.items[j][k])===JSON.stringify(v[k]),'field '+k);
      check(db.notes[0].itemIds.length===ref.items.length,'links');
      forget();
    },c,refs[c.id]);
  }
  await run('localStorage.setItem("zhiji-v2",'+JSON.stringify(JSON.stringify(legacy))+')');
  await restart();
  await test('V7/V8 legacy isolation',()=>{
    check(!ai&&!notify&&db.notes.length===0&&legacyKey==='zhiji-v2','isolate');
    const raw=localStorage.getItem('zhiji-v2');hit('[data-a=importOld]');
    check(raw===localStorage.getItem('zhiji-v2')&&!stored().includes('IGNORED_FIXTURE'),'legacy untouched');
    check(db.items.length===2&&db.folders.includes('项目')&&!ai&&!notify,'copy');
    window.dispatchEvent(new Event('online'));document.dispatchEvent(new Event('visibilitychange'));
    check(!globalThis.supabase&&typeof Cloud==='undefined','no cloud');
    check(!JSON.stringify(backupObject()).includes('settings'),'private export');
  });
  await test('V3/V4/V6 cancellation, invalid replies, success, stale replies',async()=>{
    const n=db.notes[0], raw=stored();
    settings();put('#credential','MOCK');hit('[data-a=configure]');openNote(n.id);
    let calls=0;
    const answer=x=>({ok:true,json:async()=>({choices:[{message:{content:x}}]})});
    window.fetch=async(u,o)=>{calls++;check(JSON.parse(o.body).messages.at(-1).content.includes(n.content),'verified body');return answer('{\"items\":[],\"questions\":[]}')};
    startAI();hit('#consent [data-a=close]');check(!calls&&stored()===raw,'declined');
    startAI();await send();check(calls===1&&$('#review').open,'single call');hit('#review [data-a=close]');
    check(stored()===raw,'cancel review');
    for(const fn of [async()=>{throw Error('offline')},async()=>({ok:false,status:401}),async()=>answer('{bad'),async()=>answer('[{"title":"bad","notes":"text"}]')]){
      window.fetch=fn;startAI();await send();check(stored()===raw&&!$('#review').open,'bad response');
    }
    const valid={items:[{type:'todo',title:'上传扫描件',priority:null,scheduled_time:null,due_time:null,source:n.content,notes:[]}],questions:[]};
    for(const invalid of [{items:[{...valid.items[0],source:undefined}],questions:[]},{items:[{...valid.items[0],done:true}],questions:[]},[]]){
      window.fetch=async()=>answer(JSON.stringify(invalid));startAI();await send();check(stored()===raw&&!$('#review').open,'model contract');
    }
    window.fetch=async(u,o)=>{
      const p=JSON.parse(o.body);
      check(p.messages[0].content===Zhiji.rules&&p.messages[1].content===Zhiji.userPrompt(n),'actual model prompt');
      return answer(JSON.stringify(valid));
    };
    startAI();await send();
    check($('#review').open&&!$('[name=add]').checked&&!$('[name=remove]')&&stored()===raw,'safe unchecked model preview');
    hit('#review [data-a=close]');
    window.fetch=async()=>answer('{"items":[],"questions":[]}');startAI();await send();applyReview();
    check(db.items.length===2&&db.items[1].done&&db.items[0].manual,'preserve');
    let resume;
    window.fetch=()=>new Promise(ok=>resume=ok);
    startAI();const pending=send();put('#original','已改口');saveEditor();
    resume(answer('[{"title":"旧响应"}]'));await pending;
    check(!$('#review').open && db.items.length===2&&note(n.id).content==='已改口','stale');
    startAI();const late=send();removeNote();resume(answer('[{"title":"已删除"}]'));await late;
    check(!db.items.length&&!db.notes.length&&!$('#review').open,'orphan');
    forget();
  });
  await restart();
  await test('V5 quota + retry',()=>{
    const fn=Storage.prototype.setItem;
    Storage.prototype.setItem=()=>{throw new DOMException('quota','QuotaExceededError')};
    put('#top-quick-input','保留输入');hit('[data-a=top]');
    check(!stored()&&$('#top-quick-input').value==='保留输入'&&db.notes.length===0,'retain');
    Storage.prototype.setItem=fn;hit('[data-a=top]');
    check(written().notes.length===1,'retry');
    const original=stored();
    Storage.prototype.setItem=()=>{throw Error()};
    put('#original','未保存的编辑');saveEditor();
    check(stored()===original && $('#original').value==='未保存的编辑' && dirty(),'edit failed');
    Storage.prototype.setItem=fn;saveEditor();check(!dirty(),'saved');
    localStorage.setItem(key,'{bad');
  });
  await restart();
  await test('V5 damaged snapshot and isolation',()=>{
    check(blocked&&stored()==='{bad','blocked');put('#top-quick-input','不覆盖');hit('[data-a=top]');
    check(stored()==='{bad','unchanged');put('#top-quick-input','');forget();
  });
  await restart();
  await test('V9 timers, revocation, unsupported API',async()=>{
    window.Notification=undefined;await switchNotify();check(!notify,'denied');
    let fired=0;window.Notification=class {static permission='granted';constructor(){fired++}};
    const original=Date.now, t=Date.parse('2026-12-28T10:00:00+08:00');
    Date.now=()=>t;
    const n=newNote('测试提醒');
    const i={id:id(),title:'合成',type:'reminder',notify:true,source:'',due_time:null,scheduled_time:'2026-12-28 11:00',priority:null,notes:[],manual:true,noteId:n.id};
    const timer=window.setTimeout;let cb;
    window.setTimeout=(fn,ms)=>{if(ms===3600000)cb=fn;return 10};
    notify=true;save(d=>{d.notes.push(n);d.items.push(i)});check(tasks.size===1,'timer');
    const first=cb;done(i.id);Date.now=()=>t+3600000;first();check(fired===0&&!tasks.size,'done');
    Date.now=()=>t;done(i.id);const second=cb;await switchNotify();Date.now=()=>t+3600000;second();check(!fired&&!tasks.size,'off');
    Date.now=()=>t;notify=true;schedule();const third=cb;updateItems(n.id,d=>{d.items=[]});Date.now=()=>t+3600000;third();check(!fired,'deleted');
    Date.now=()=>t;save(d=>d.items.push(i));Date.now=()=>t+3600000;cb();cb();check(fired===1,'exactly once');
    window.setTimeout=timer;Date.now=original;forget();
  });
  await restart();
  await test('timeout + export + isolation',async()=>{
    put('#top-quick-input','测试导出');hit('[data-a=top]');
    settings();put('#credential','MOCK_ONLY');hit('[data-a=configure]');
    const oldTimeout=window.setTimeout, raw=stored();
    let tick;
    window.setTimeout=(f,d)=>{if(d===25000)tick=f;else return oldTimeout(f,d)};
    window.fetch=(_,o)=>new Promise((ok,fail)=>o.signal.addEventListener('abort',()=>fail(Error('mock'))));
    startAI();const before=send();tick();await before;
    check(!request&&stored()===raw&&$('#editor .feedback').textContent.includes('超时'),'timeout + unchanged');
    window.setTimeout=oldTimeout;
    let value;const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
    URL.createObjectURL=blob=>{value=blob;return 'blob:test'};
    HTMLAnchorElement.prototype.click=()=>{};
    await actions.backup();
    const content=await value.text();
    check(content.includes('测试导出')&&!content.includes('MOCK_ONLY')&&!content.includes('settings'),'export');
    URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click;
    const other=written();other.notes[0].content='另一个标签页已保存';
    localStorage.setItem(key,JSON.stringify(other));
    put('#original','另一份草稿');hit('#saved');
    check(conflict&&written().notes[0].content===other.notes[0].content&&$('#original').value==='另一份草稿','conflict');
    fillEditor();forget();
  });
  await restart();
  await test('V4 inject synthetic malformed row',legacy=>{
    const valid=decode(JSON.stringify(legacy),true).db;
    valid.items[0].notes='错误类型';
    localStorage.setItem(key,JSON.stringify(valid));
  },legacy);
  await restart();
  await test('partial read only',()=>{
    const raw=stored();
    check(blocked&&db.notes.length===1&&db.items.length===1&&backupObject().items.length===1,'salvage');
    check(!save(d=>{d.items=[]})&&stored()===raw,'immutable');
    forget();
  });
  await restart();
  await test('M2 offline rules: 15 real UI plans with fixed writing date',rows=>{
    window.plans=[];
    for(const row of rows){
      put('#top-quick-input',row.content);hit('[data-a=top]');
      put('#anchor',row.written);
      if(dirty())hit('#saved');
      const snapshot=stored();
      hit('[data-a=offline]');
      check($('#review').open&&stored()===snapshot,'preview '+row.id);
      all('[name=add]').forEach(b=>b.checked=true);
      hit('#review [data-a=applyReview]');
      hit('[data-a=sharePlan]');check($('#plan').open,'export plan '+row.id);
      const json=JSON.parse($('#planText').value);window.plans.push(json);
      check(JSON.stringify(json)===JSON.stringify(planObject(note(active))),'plan fields');
      hit('#plan [data-a=close]');hit('#editor [data-a=close]');
    }
    check(db.items.length===16&&db.notes.flatMap(n=>n.questions).length===2,'roundtrip counts');
  },cases);
  const actual=await run('plans');
  const {grade}=require('../../eval/grade.cjs');
  for(const [i,r] of actual.entries())assert.equal(grade(cases[i],r).semantic,true,cases[i].id);
  await restart();
  await test('M2 reload, cancel, explicit removal, duplicate & conflict recovery, rollback',async expected=>{
    for(let j=0;j<15;j++)check(JSON.stringify(planObject(db.notes[14-j]))===JSON.stringify(expected[j]),'reload '+j);
    const raw=JSON.stringify(await Zhiji.pack(db)), before=stored();
    settings();restoreView();await previewBackup(raw);
    check($('#mergeNow').disabled&&stored()===before,'duplicate');
    await previewBackup(raw.replace('年度预算','改动'));
    check(!importing&&$('#mergeNow').disabled&&stored()===before,'checksum rejected');
    hit('#restore [data-a=close]');hit('#settings [data-a=close]');
    const original=db.notes[13];openNote(original.id);
    put('#original','明天发初稿，已经取消了，不用提醒。');hit('#saved');hit('[data-a=offline]');
    check(!$('#review [name=remove]').checked,'no destructive default');
    hit('#review [data-a=close]');check(entries(active).length===1,'abort review');
    hit('[data-a=offline]');hit('[name=remove]');hit('#review [data-a=applyReview]');
    check(entries(active).length===0,'explicit cancellation');
    hit('#editor [data-a=close]');
    const pre=stored();
    settings();restoreView();await previewBackup(raw);
    check(!$('#restore [name=merge]').checked&&stored()===pre,'no preselected conflicts');
    hit('[name=merge]');hit('#mergeNow');
    check(db.notes.length===16&&db.notes.some(n=>n.copyOf===original.id)&&entries(original.id).length===0,'preserve both');
    hit('#undo');
    check(db.notes.length===15&&!db.notes.some(n=>n.copyOf)&&entries(original.id).length===0,'undo');
    hit('#settings [data-a=close]');
    const old=written();old.version=3;delete old.removed;
    forget();localStorage.setItem('zhiji-local-v3',JSON.stringify(old));
  },actual);
  await restart();
  await test('M2 migrate v3 without modifying it or enabling notices',()=>{
    const original=localStorage.getItem('zhiji-local-v3');
    check(legacyKey==='zhiji-local-v3'&&!stored(),'v3 untouched');
    hit('[data-a=importOld]');
    check(db.notes.length===15&&localStorage.getItem('zhiji-local-v3')===original,'migration');
    check(!notify&&!ai&&!db.items.some(i=>i.notify),'offline');
    forget();
  });

  await restart('#demo');
  await test('demo isolation + correction',()=>{
    hit('[data-a=tryExample]');hit('[name=remove]');applyReview();
    check(entries(active).length===1&&entries(active)[0].scheduled_time==='2026-12-30 下午'&&!stored(),'demo');
  });
  console.log('PASS network requests 0, uncaught errors 0. Synthetic inputs only.');
}
main().catch(e=>{console.error(e.message,errors);process.exitCode=1}).finally(async()=>{
  if(!stopped)chrome.kill('SIGTERM');
  await closed;
  fs.rmSync(home,{recursive:true,force:true,maxRetries:5});
});
