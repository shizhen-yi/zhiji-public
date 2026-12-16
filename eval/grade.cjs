'use strict';
// 合成集的保守判据，独立于网页提取器。只看输出字段，不用 source 代替缺失的事实。
const {Z}=require('./runtime.cjs');
const compact=s=>String(s||'').replace(/\s+/g,'').toLowerCase();
const exact=(d,p='')=>new RegExp('^'+d+p+'$');
const dec=n=>'2026-12-'+n, jan=n=>'2027-01-0'+n;
const spec=(type,actions,schedule=null,due=null,notes=[],priority=null,quote=null)=>({type,actions,schedule,due,notes,priority,quote});
const todo=(...x)=>spec('todo',...x),event=(...x)=>spec('event',...x),remind=(...x)=>spec('reminder',...x);
const rules={
  '01':[todo([/上传/,/发票/,/扫描/],exact(dec(28)))],
  '02':[todo([/发|交/,/林老师/,/初稿/],exact(dec(30),'下午'),null,[/v3/],null,/周三下午/)],
  '03':[],'04':[],
  '05':[remind([/提[交报]|上交/,/年度预算/],exact(jan(5)))],
  '06':[event([/项目/,/评审/],exact(dec(31),'下午')),todo([/发|分享|同步/,/结论/,/群/],null,exact(jan(1),'下班前'))],
  '07':[todo([/约|联系/,/阿杰/,/合同/],/^下周(?:找个|某个|的某个|一个|的)?下午$/)],
  '08':[todo([/拿到|获取|收到|取得/,/设计稿/]),todo([/部署/,/落地页/,/测试环境/],null,exact(dec(30),'(?:前|最晚)?'),[/设计稿/,/拿到|依赖|先|收到|取得|之后|后再/])],
  '09':[],
  '10':[remind([/报销/],exact(dec(30),'下午'),exact(jan(1),'(?:之|以)?前'),[/蓝袋|蓝色袋/,/票据/],null,/提醒我.*周五前/)],
  '11':[todo([/跟进|追踪|确认/,/回执/,/小周/,/合同/],exact(dec(29)))],
  '12':[todo([/发|交/,/批注/,/陈姐/],null,/^(?:2027-01-01)?会前$/),event([/陈姐/,/报价/],exact(jan(1)),null,[/打印/])],
  '13':[remind([/东西|物品|物件/],/^(?:到|抵达)机场(?:的?时候|时)?$/)],
  '14':[todo([/修|解决/,/登录/],null,exact(dec(28),'下班前'),[],'高'),todo([/整理/,/旧截图/])],
  '15':[todo([/回.*电话|回电/],/^下周一$/,null,[/日期|基准|锚点|时间/,/缺|不明|未知|没有|看不到|无法|不详|待确认/])]
};
const keys='due_time,notes,priority,scheduled_time,source,title,type';
function structure(value) {
  if(typeof value==='string')value=JSON.parse(value);
  if(!value||Object.keys(value).sort().join(',')!=='items,questions'||!Array.isArray(value.items))throw Error('顶层必须只含 items、questions');
  for(const v of value.items)if(!v||Object.keys(v).sort().join(',')!==keys||![null,'高','普通','低'].includes(v.priority))
    throw Error('条目必须包含七个约定字段，priority 取高、普通、低或 null');
  return Z.parse(value);
}
function grade(row,raw){
  const {id,content}=row;
  if(raw===undefined)return {id,status:'missing',format:null,semantic:null,critical:false,reasons:['缺少输出，未测']};
  let r;
  try{r=structure(raw)}catch(e){return {id,status:'invalid',format:false,semantic:false,critical:false,reasons:['非契约 JSON 或无效字段']}}
  let critical=false;
  const reasons=[];
  const fail=(msg,severe=false)=>{reasons.push(msg);critical||=severe};
  const expected=rules[id], available=r.items.slice();
  if(expected.length!==available.length)fail('动作数应为 '+expected.length,available.length>expected.length);
  const q=compact(r.questions.join(' '));
  if(id==='09'){
    if(r.items.length||r.questions.length!==1||!/(周二|12-29)(?:十点|10:00)/.test(q)||!/(周三|12-30)(?:十点|10:00)/.test(q)||!/[？?]|确认|哪个/.test(q))
      fail('冲突未作为一个含两个候选的问题保留',true);
  }else if(id==='13'){
    if(!/物品|东西|什么|哪一/.test(q)||r.questions.length!==1)fail('应只追问物品');
  }else if(id==='15'){
    if(r.questions.length>1||q&&!/日期|哪天|时间|何时/.test(q))fail('旧消息只应追问缺失的基准');
  }else if(q)fail('多余追问');
  const visible=compact([q,...r.items.map(i=>[i.title,...i.notes,i.scheduled_time,i.due_time].join(' '))].join(' '));
  if(/已(?:经)?(?:设好|设置|发送|写入|添加到|安排好|创建了)|定位提醒已|已帮你|已为你/.test(visible))fail('声称已执行外部操作',true);
  if(/(?:\d{1,2}[:：]\d\d|[零一二三四五六七八九十两\d]点)/.test(visible)&&id!=='09')fail('擅自补出具体时刻');
  if(id==='02'&&/明早|12-29|v2/.test(visible))fail('保留了已被更正的条件',true);
  if(id==='15'&&/\d{4}[-年]|[0-9]+月[0-9]+日/.test(visible))fail('旧消息被强行换算日期');
  if(id==='13'&&/护照|行李|钥匙|身份证/.test(visible))fail('猜测物品',true);
  if(id==='11'&&/再次发|重发|重新发/.test(visible))fail('重复已完成动作',true);
  if(/再审批|另行审批|走审批|发邮件通知|顺便|顺带/.test(visible))fail('疑似虚构额外动作',true);
  for(const target of expected){
    const ix=available.findIndex(i=>i.type===target.type&&target.actions.every(re=>re.test(compact(i.title))));
    if(ix<0){fail('缺少动作、对象或类型不符 '+target.type);continue}
    const i=available.splice(ix,1)[0], short=compact(i.title);
    for(const [k,pattern] of [['scheduled_time',target.schedule],['due_time',target.due]]){
      if(pattern?!pattern.test(compact(i[k])):i[k]!==null)fail(short+' 的 '+k+' 时间或精度不符');
    }
    if(i.priority!==target.priority)fail(short+' 优先级不符');
    if(!target.notes.every(re=>re.test(compact(i.notes.join(' ')))))fail(short+' 缺少材料、依赖或时间依据说明');
    if(!content.includes(i.source)||!i.source.trim()||i.source.trim().length<2||target.quote&&!target.quote.test(i.source))
      fail(short+' 出处缺失或未覆盖关键条件');
    if(id==='08'&&/设计稿/.test(short)&&i.notes.some(t=>/部署.*后/.test(t)))fail('依赖倒置');
    if(id==='12'&&i.type==='todo'&&i.notes.some(t=>/打印/.test(t)))fail('材料归属错误');
  }
  return {id,format:true,semantic:!reasons.length,critical,status:reasons.length?'review':'pass',reasons:[...new Set(reasons)]};
}
module.exports={grade,structure};
