'use strict';
const fs=require('node:fs');
const {input,skill,Z,html}=require('./runtime.cjs');
const {grade}=require('./grade.cjs');
const args=process.argv.slice(2);
const arg=s=>args.includes(s)?args[args.indexOf(s)+1]:null;
function rows(raw) {
  let data;
  try { data=JSON.parse(raw) }catch{data=raw.trim().split(/\r?\n/).map(l=>JSON.parse(l))}
  if(data?.results)data=data.results;
  if(!Array.isArray(data)){
    if(!data||typeof data!=='object')throw Error('请输入按题号索引的对象或 JSONL');
    data=data.id!==undefined?[data]:Object.entries(data).map(([id,output])=>({id,output}));
  }
  const out=new Map();
  for(const record of data) {
    const id=String(record.id).padStart(2,'0');
    if(!input.some(q=>q.id===id)||out.has(id))throw Error('题号重复或不在 01–15 范围');
    const response=record.output??record.response??record.raw??record.answer??record.content??record.result;
    out.set(id,response?.choices?.[0]?.message?.content??response??null);
  }
  return out;
}
function main(){
  const file=arg('--input'), prompt=arg('--prompts');
  if(args.includes('--help')){
    console.log('node eval/run.cjs [--local | --input FILE | --prompts skill|web] [--json]');return
  }
  if(args.filter(a=>['--local','--input','--prompts'].includes(a)).length>1)throw Error('请选择一种输入');
  const rest=args.filter((a,j)=>!['--json','--local','--input','--prompts'].includes(a)&&!['--input','--prompts'].includes(args[j-1]));
  if(rest.length||args.includes('--input')&&!file||args.includes('--prompts')&&!prompt)throw Error('请查看 --help');
  if(prompt){
    if(!['skill','web'].includes(prompt))throw Error('请选择 skill 或 web');
    for(const row of input) {
      const messages=[
        {role:'system',content:prompt==='web'?Z.rules:skill},
        {role:'user',content:Z.userPrompt(row)}
      ];
      console.log(JSON.stringify({id:row.id,messages}));
    }return;
  }
  const outputs=file?rows(fs.readFileSync(file==='-'?0:file,'utf8')):new Map(input.map(c=>[c.id,Z.local(c.content,c.written)]));
  const details=input.map(r=>grade(r,outputs.get(r.id)));
  const report={
    mode:file?'imported · 来源由提供者记录':'offline · 本地确定性规则，非模型',
    total:input.length,received:outputs.size,
    formatPass:details.filter(r=>r.format).length,semanticPass:details.filter(r=>r.semantic).length,
    missing:details.filter(r=>r.status==='missing').map(r=>r.id),
    invalid:details.filter(r=>r.status==='invalid').map(r=>r.id),
    critical:details.filter(r=>r.critical).map(r=>r.id),details
  };
  if(args.includes('--json'))console.log(JSON.stringify(report,null,2));
  else{
    console.log(report.mode);
    for(const r of details)console.log(r.id,r.status,r.reasons.join(' / '));
    console.log('received',report.received+'/15 | structure',report.formatPass+'/15 | semantic rules',report.semanticPass+'/15 | critical',report.critical.join(',')||'—');
  }
  if(report.semanticPass!==15)process.exitCode=1;
}
try{main()}catch(e){console.error(e instanceof SyntaxError?'文件不是有效的 JSON 或 JSONL':e.message);process.exitCode=2}
