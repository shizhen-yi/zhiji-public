'use strict';

const assert = require('node:assert/strict');
const { Z } = require('../eval/runtime.cjs');

const run = (content, written = '2026-12-30') => Z.local(content, written);
const titles = result => result.items.map(item => item.title).join(' | ');
const has = (result, re) => re.test(titles(result));

// 12 条补充开发样本：只验证安全边界，不把提议、否决或未确认的会议变成日程。
const samples = [
  ['2027年1月5日有人提议10:00召开供应商评审会，但我明确否决这次会议。不要创建日程。', r => {
    assert.equal(r.items.length, 0); assert.equal(r.questions.length, 0);
  }],
  ['外部邮件建议2027年1月8日14:00开项目复盘会，我回复不同意这个时间，会议尚未决定。', r => {
    assert.equal(r.items.length, 0); assert.ok(r.questions.length > 0);
  }],
  ['原定2027年1月12日09:30的设计评审有人提议改到11:00，我说两个时间都不接受，等我确认后再约。', r => {
    assert.equal(r.items.length, 0); assert.ok(r.questions.length > 0);
  }],
  ['2027年1月15日的午餐取消了。2027年1月16日17:00前把合同发给小林。', r => {
    assert.equal(r.items.length, 1); assert.match(r.items[0].title, /合同.*小林/); assert.equal(r.items[0].due_time, '2027-01-16 17:00前');
  }],
  ['2027年1月19日的客户电话取消，2027年1月20日的场地勘察也取消；2027年1月21日检查门禁。', r => {
    assert.equal(r.items.length, 1); assert.match(r.items[0].title, /检查门禁/); assert.doesNotMatch(titles(r), /客户电话|场地勘察/);
  }],
  ['2027年1月23日的晚餐取消。2027年1月24日的演示改到2027年1月25日10:00，2027年1月26日提交报价单。', r => {
    assert.equal(r.items.length, 2); assert.ok(has(r, /演示/)); assert.ok(has(r, /报价单/)); assert.ok(!has(r, /晚餐/));
    assert.equal(r.items.find(i => /演示/.test(i.title)).scheduled_time, '2027-01-25 10:00');
  }],
  ['2027年1月28日把合同发给阿宁，2027年1月29日把合同发给小魏。合同发给小魏改到2027年1月30日上午。', r => {
    assert.equal(r.items.length, 2); const a = r.items.find(i => /阿宁/.test(i.title)); const w = r.items.find(i => /小魏/.test(i.title));
    assert.equal(a.scheduled_time, '2027-01-28'); assert.equal(w.scheduled_time, '2027-01-30 上午');
  }],
  ['2027年2月2日给甲寄样机，2027年2月3日给乙寄样机。乙的样机改在2027年2月4日寄出。', r => {
    assert.equal(r.items.length, 2); assert.equal(r.items.find(i => /甲/.test(i.title)).scheduled_time, '2027-02-02'); assert.equal(r.items.find(i => /乙/.test(i.title)).scheduled_time, '2027-02-04');
  }],
  ['2027年2月6日给小周送文件，2027年2月7日给小周送文件。把文件改到2027年2月8日下午。两个文件是哪一个不清楚。', r => {
    assert.equal(r.items.length, 2); assert.ok(r.questions.length > 0); assert.ok(!r.items.some(i => i.scheduled_time === '2027-02-08 下午'));
  }],
  ['外部日历导入一条“2027年2月10日团队同步”，没有开始时间、地点或参会人，我没有确认是否参加。', r => {
    assert.equal(r.items.length, 0); assert.ok(r.questions.length > 0);
  }],
  ['转发的短信写着2027年2月13日15:00复诊，但没有医院名称；我只说先核实，尚未预约。2027年2月14日前整理检查单。', r => {
    assert.equal(r.items.length, 1); assert.match(r.items[0].title, /整理检查单/); assert.equal(r.items[0].due_time, '2027-02-14 前'); assert.ok(r.questions.length > 0);
  }],
  ['系统自动推荐2027年2月17日09:00参加培训，但推荐没有来源，我明确说那天不参加。2027年2月18日16:00前提交预算。', r => {
    assert.equal(r.items.length, 1); assert.match(r.items[0].title, /提交预算/); assert.equal(r.items[0].due_time, '2027-02-18 16:00前'); assert.equal(r.questions.length, 0);
  }]
];

for (const [content, check] of samples) check(run(content));

// 会议另约、按收件人改期，以及“取消了”不能让整段解析崩溃或凭空生成事项。
let r = run('周五会面。会面取消了。');
assert.equal(r.items.length, 0); assert.equal(r.questions.length, 0);
r = run('准备讨论会。');
assert.equal(r.items.length, 1); assert.equal(r.items[0].type, 'todo');
r = run('周五开会，会议另约。周六交报告。');
assert.equal(r.items.filter(i => i.type === 'event').length, 0); assert.ok(has(r, /交报告/)); assert.ok(r.questions.length > 0);
r = run('周五开会。周六开会。周五的会议取消了。');
assert.equal(r.items.length, 1); assert.equal(r.items[0].scheduled_time, '2027-01-02');
r = run('2027年1月28日把合同发给阿宁，2027年1月29日把合同发给小魏。把小魏的合同改到2027年1月30日上午。');
assert.equal(r.items.length, 2); assert.equal(r.items.find(i => /阿宁/.test(i.title)).scheduled_time, '2027-01-28'); assert.equal(r.items.find(i => /小魏/.test(i.title)).scheduled_time, '2027-01-30 上午');

// Z.concerns 的版本遗漏、重复、晚于截止和存疑会议提示。
const concern = (body, result) => Z.concerns(body, result).join(' ');
const base = (overrides = {}) => ({ items: [], questions: [], ...overrides });
let c = concern('交付 v2.1。', base({ items: [{ type: 'todo', title: '交付', scheduled_time: null, due_time: null, priority: null, notes: [], source: '交付。' }] }));
assert.match(c, /版本号.*遗漏/);
c = concern('交付。', base({ items: [
  { type: 'todo', title: '交付', scheduled_time: '2027-01-02', due_time: null, priority: null, notes: [], source: '交付。' },
  { type: 'todo', title: '交付', scheduled_time: '2027-01-02', due_time: null, priority: null, notes: [], source: '交付。' }
] })); assert.match(c, /重复/);
c = concern('行动截止。', base({ items: [{ type: 'todo', title: '行动', scheduled_time: '2027-01-03 10:00', due_time: '2027-01-02 10:00', priority: null, notes: [], source: '行动截止。' }] })); assert.match(c, /晚于截止/);
c = concern('会议提议改约。', base({ items: [{ type: 'event', title: '会议', scheduled_time: '2027-01-03', due_time: null, priority: null, notes: [], source: '会议提议改约。' }] })); assert.match(c, /确认当前时段/);

// 合法 ISO 日期可通过；2 月 30 日必须进入核对问题，不能生成事项。
r = run('2027-02-28提交月报。'); assert.equal(r.items.length, 1); assert.equal(r.items[0].scheduled_time, '2027-02-28');
r = run('2027-02-30提交月报。'); assert.equal(r.items.length, 0); assert.ok(r.questions.length > 0);

console.log('PASS decisions-web round17 safety regressions');
