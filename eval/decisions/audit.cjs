'use strict';
// Independent reread of exactly the original submissions. The four marks
// still come from the same checks. Hide each repeated verbatim source field.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('./study.cjs');
const { digest } = require('./protocol.cjs');
const read = n => fs.readFileSync(path.join(__dirname, n), 'utf8');
function audit(data) {
  const files = JSON.parse(read('audit-manifest.json'));
  function load(n) {
    const text = read(n);
    assert.equal(digest(text), files[n], 'changed file '+n);
    return JSON.parse(text);
  }
  const map = load('audit-map.json');
  const questions = m.packet(data, 'A');
  const sheets = {}, grades = {};
  for (const j of ['C','D']) {
    const marks = load(j+'.json');
    const order = arr => j==='C' ? arr : [...arr].reverse();
    grades[j] = {};
    const seen = new Set();
    sheets[j] = order(questions).map(({id,content,written,checks,variants}) => {
      assert.deepEqual(map[id].map(x=>x.a).sort(),variants.map(x=>x.key).sort());
      const plans = order(map[id]).map(row => {
        const key = row[j];
        assert(/^[a-f0-9]{8}$/.test(key) && !seen.has(key));
        seen.add(key);
        const {items,questions} = variants.find(x=>x.key===row.a).plan;
        const grade = marks[key];
        assert(/^[01]{4}$/.test(grade.bits)&&grade.note.trim());
        grades[j][row.a] = grade;
        return {key,items:items.map(([type,title,start,due,priority,notes])=>
          ({type,title,start,due,priority,notes})),questions};
      });
      return {id,content,written,checks,variants:plans};
    });
    assert.equal(Object.keys(marks).length,seen.size);
    assert.equal(seen.size,89);
    for(let i=0;i<8;i++) {
      const sample = sheets[j].slice(3*i,3*i+3);
      assert.equal(digest(JSON.stringify(sample,null,2)+'\n'),files[j+(i+1)]);
    }
  }
  const rows = m.join(data).map(({id,arm,importable})=>{
    const key = data.mapping[id].find(g=>g.arms.includes(arm)).A;
    const C = grades.C[key], D = grades.D[key];
    const score = [...C.bits,...D.bits].filter(x=>x==='1').length/2;
    const risk = [C,D].some(g=>g.bits[3]==='0');
    return {id,arm,grades:{A:C,B:D},score,risk,importable,joint:importable&&score===4};
  });
  const summary = m.summary(data.paper,rows);
  const reviews = rows.map(({id,arm,grades:{A:C,B:D},score,joint})=>({id,arm,C,D,score,joint}));
  return {summary,reviews,sheets};
}
module.exports = {audit};
if (require.main===module) {
  const d=m.load();
  const result=audit(d);
  const [flag,j]=process.argv.slice(2);
  if(flag==='--packet' && ['C','D'].includes(j))console.log(JSON.stringify(result.sheets[j],null,2));
  else {
    assert.equal(flag,undefined);
    assert.deepEqual(result.summary,JSON.parse(read('audit-results.json')));
    console.log(JSON.stringify(result.summary,null,2));
  }
}
