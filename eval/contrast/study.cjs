'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { plan, digest, message, packetValue, valid } = require('./protocol.cjs');
const arms = plan.arms;
const judges = ['A', 'B'];
const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
const brief = (Z, q) => Z.userPrompt({ written: q.written, zone: 'Asia/Shanghai', content: q.content });
const local = (Z, q) => {
  try {
    return JSON.stringify(Z.local(q.content, q.written));
  } catch {
    return '';
  }
};
function load() {
  const manifest = JSON.parse(read('manifest.json')),
    data = {};
  for (const name of [
    'paper.json',
    'records.json',
    'mapping.json',
    'A.json',
    'B.json',
    'candidate.txt',
    'previous.txt',
    'revision.txt',
    'guard.json',
    'followup.json',
    'old.cjs',
    'trial.cjs',
    'protocol.cjs',
  ]) {
    const s = read(name);
    assert.equal(digest(s), manifest[name], 'drift ' + name);
    if (!name.endsWith('.cjs')) data[name.split('.')[0]] = name.endsWith('.json') ? JSON.parse(s) : s;
  }
  return data;
}
function check(data, Z) {
  const { paper, records, candidate, previous } = data;
  assert.equal(paper.length, 24);
  assert.equal(new Set(paper.map((q) => q.content)).size, 24);
  assert.equal(records.length, paper.length * arms.length);
  const inputs = new Set();
  for (const [i, q] of paper.entries()) {
    assert.equal(q.id, String(i + 1).padStart(2, '0'));
    assert.equal(q.checks.length, 4);
    assert.equal(paper.filter((c) => c.group === q.group).length, 4);
    for (const arm of arms) {
      const rec = records.find((r) => r.id === q.id && r.arm === arm);
      assert(rec, 'missing ' + arm + q.id);
      assert.equal(digest(rec.raw), rec.sha256);
      assert.equal(valid(Z, rec.raw, q.content), rec.importable, 'import status ' + arm + q.id);
      if (arm.startsWith('rules')) continue;
      const prompt = message(arm === 'plain' ? '' : arm === 'prior' ? previous : candidate, brief(Z, q));
      assert.equal(rec.prompt, digest(prompt));
      inputs.add(rec.prompt);
    }
  }
  assert.equal(inputs.size, 72);
}
function packet(data, j) {
  assert(judges.includes(j));
  const { paper, mapping, records } = data;
  const order = (x) => (j === 'A' ? x : [...x].reverse());
  return order(paper).map((q) => {
    const { written, content, checks, id } = q;
    const variants = order(mapping[id]).map((x) => {
      const parts = x.arms.map((arm) =>
        packetValue(records.find((r) => r.id === id && r.arm === arm).raw),
      );
      for (const step of parts) assert.deepEqual(step, parts[0]);
      return { key: x[j], plan: parts[0] };
    });
    return { id, written, content, checks, variants };
  });
}
function join(data) {
  const { paper, records, mapping } = data,
    seen = new Set(),
    rows = [];
  assert.equal(Object.keys(mapping).length, paper.length);
  for (const q of paper) {
    const groups = mapping[q.id];
    assert.deepEqual(groups.flatMap((x) => x.arms).sort(), [...arms].sort());
    const unique = new Set();
    for (const x of groups) {
      const grades = {};
      for (const j of judges) {
        assert(/^[a-f0-9]{10}$/.test(x[j]) && !seen.has(x[j]));
        seen.add(x[j]);
        const g = data[j][x[j]];
        assert(g && /^[01]{4}$/.test(g.bits) && g.note.trim(), 'rating ' + x[j]);
        grades[j] = g;
      }
      let same;
      for (const arm of x.arms) {
        const r = records.find((y) => y.arm === arm && y.id === q.id);
        const raw = JSON.stringify(packetValue(r.raw));
        if (same !== undefined) assert.equal(raw, same);
        same = raw;
        const score = judges.reduce((acc, j) => acc + grades[j].bits.split('1').length - 1, 0) / 2;
        const risk = judges.some((j) => grades[j].bits[3] === '0');
        const joint = r.importable && score === 4;
        rows.push({ ...r, grades, score, risk, joint });
      }
      assert(!unique.has(same));
      unique.add(same);
    }
  }
  for (const j of judges) assert.equal(Object.keys(data[j]).length, seen.size / 2);
  return rows;
}
function summary(paper, rows) {
  const totals = {};
  for (const arm of arms) {
    const rs = rows.filter((r) => r.arm === arm);
    assert.equal(rs.length, 24);
    const count = (k) => rs.filter((x) => x[k]).length;
    const sum = (items) => items.reduce((s, r) => s + r.score, 0);
    const agreement = rs.reduce(
      (n, r) => n + [...r.grades.A.bits].filter((b, i) => b === r.grades.B.bits[i]).length,
      0,
    );
    const risk = rs.filter((x) => x.risk).map((r) => r.id);
    const group = {};
    for (const name of new Set(paper.map((q) => q.group))) {
      const ids = paper.filter((q) => q.group === name).map((q) => q.id);
      group[name] = sum(rs.filter((r) => ids.includes(r.id)));
    }
    totals[arm] = {
      importable: count('importable'),
      joint: count('joint'),
      score: sum(rs),
      risk,
      agreement,
      group,
    };
  }
  const pairs = {};
  for (const [base, trial] of [
    ['plain', 'skill'],
    ['prior', 'skill'],
    ['rules0', 'rules'],
  ]) {
    const dif = { better: [], tie: [], worse: [], newFlags: [], removedFlags: [] };
    for (const q of paper) {
      const [x, y] = [base, trial].map((a) => rows.find((r) => r.arm === a && r.id === q.id));
      dif[y.score > x.score ? 'better' : y.score < x.score ? 'worse' : 'tie'].push(q.id);
      if (x.risk !== y.risk) dif[y.risk ? 'newFlags' : 'removedFlags'].push(q.id);
    }
    pairs[trial + '-vs-' + base] = dif;
  }
  return { totals, pairs };
}
function reproduce(data) {
  const all = [
    ...data.paper.slice(-4),
    ...data.guard.map((x, i) => ({ ...x, id: 'G' + String(i + 1).padStart(2, '0') })),
  ];
  assert.equal(data.guard.length, 12);
  assert.equal(data.followup.length, 16);
  const z = require('./trial.cjs');
  for (const q of all) {
    const r = data.followup.find((x) => x.id === q.id);
    assert.equal(digest(r.raw), r.sha256);
    assert.equal(digest(message(data.revision, brief(z, q))), r.prompt);
  }
  for (const [arm, Z] of [
    ['rules0', require('./old.cjs')],
    ['rules', z],
  ]) {
    for (const q of data.paper) {
      const r = data.records.find((x) => x.id === q.id && x.arm === arm);
      assert.equal(local(Z, q), r.raw, 'cannot reproduce ' + arm + ' ' + q.id);
    }
  }
}
function post(data, Z = require('../runtime.cjs').Z) {
  return data.paper.map((q) => ({
    id: q.id,
    output: JSON.parse(local(Z, q)),
    preview: data.followup.find((x) => x.id === q.id)?.raw,
  }));
}
function page(data, rows, results) {
  // Preserve the published 16th-round comparison. --local still uses today's parser.
  const release = require('../decisions/old.cjs');
  const text = JSON.stringify({ paper: data.paper, rows, results, post: post(data, release) })
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
  const template = read('reader.html.in');
  assert.equal(template.split('__BLIND__').length, 2);
  return template.replace('__BLIND__', () => text);
}
module.exports = { load, check, packet, join, summary, page, local, brief, reproduce, post };
if (require.main === module) {
  const data = load(),
    Z = require('./trial.cjs');
  check(data, Z);
  reproduce(data);
  const rows = join(data),
    result = summary(data.paper, rows);
  assert.deepEqual(JSON.parse(read('results.json')), result);
  const [mode, arg] = process.argv.slice(2);
  if (mode === '--packet') console.log(JSON.stringify(packet(data, arg), null, 2));
  else if (mode === '--html') fs.writeFileSync(arg, page(data, rows, result), { flag: 'wx' });
  else if (mode === '--json') console.log(JSON.stringify(result, null, 2));
  else if (mode === '--local') {
    const { Z } = require('../runtime.cjs');
    console.log(JSON.stringify(post(data), null, 2));
    const accepted = data.records.filter((r) =>
      valid(Z, r.raw, data.paper.find((q) => q.id === r.id).content),
    ).length;
    console.error('Post-study parser accepts', accepted, 'of 120 files. No new blind scores.');
  } else {
    assert(!mode, 'Use --packet A|B, --html NEW_FILE, --json or --local');
    for (const [arm, t] of Object.entries(result.totals))
      console.log(
        arm,
        'import',
        t.importable + '/24',
        'joint',
        t.joint + '/24',
        'mean checks',
        t.score + '/96',
        'flagged',
        t.risk.length,
        'agreement',
        t.agreement + '/96',
      );
  }
}
