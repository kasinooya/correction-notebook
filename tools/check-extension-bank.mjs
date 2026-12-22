import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
for (const file of ['records.js', 'extension-figures.js', 'extension-bank.js']) {
  runInNewContext(readFileSync(new URL(`../site/${file}`, import.meta.url), 'utf8'), { window });
}
const { createRound, assessmentRound, validAssessmentVariant, ROUND_SIZE, TWO_STEP_TOPIC, paperOf, scopePapers, inExamRange, isTwoStep } = window.NotebookExtension;
const records = window.NOTEBOOK_DATA.versions.at(-1).records;
let seed = 7;
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const families = new Set();

for (const record of records) {
  const [firstExam] = assessmentRound([record], () => undefined, () => .5);
  const [secondExam] = assessmentRound([record], () => ({ lastPassed: firstExam.rewardId }), () => .5);
  const signature = item => [item.prompt, item.worksheet?.lines, item.figure];
  assert.equal(firstExam.source, record);
  assert.equal(secondExam.source, record);
  assert.notEqual(firstExam.rewardId, secondExam.rewardId);
  assert.notDeepEqual(signature(firstExam), signature(secondExam), `连续两轮必须更换变式：${record.id}`);
  const scope = { sources: [record], random };
  const first = createRound(scope, {});
  const second = createRound({ ...scope, avoid: first.map(item => item.rewardId) }, {});
  assert.equal(first.length, ROUND_SIZE, record.id);
  assert.equal(second.length, ROUND_SIZE, record.id);
  assert.equal(new Set([...first, ...second].map(item => item.prompt + (item.figure ?? ''))).size, 2 * ROUND_SIZE, record.id);
  assert.equal(new Set([...first, ...second].map(item => item.rewardId)).size, 2 * ROUND_SIZE, record.id);
  const patterns = new Set([...first, ...second].map(item => item.rewardId.split(':')[2]));
  assert.equal(patterns.size, 1, `已收录错题应映射到确定的变式：${record.id}`);
  for (const item of [...first, ...second]) {
    assert.equal(item.topicId, record.category);
    assert.equal(item.source, record);
    assert.equal(item.assessedSourceId, record.id, '有准确变式的原错题才关联掌握状态');
    assert(item.checks.length && item.answer && (item.figure?.includes('data-figure=') || item.worksheet?.lines.length));
    for (const check of item.checks) {
      const numbers = check.numbers ?? (typeof check.value === 'number' ? [check.value] : []);
      assert(numbers.every(n => Number.isInteger(n) && n >= 0 && n <= 20), item.prompt);
    }
  }
  families.add([...patterns][0]);
}
assert.equal(new Set(assessmentRound(records, () => undefined, random).map(item => item.source.id)).size, ROUND_SIZE);

const listRecord = records.find(record => record.id === 'park13-a3-3');
assert.match(listRecord.paper.text, /0～20.*十位上是“1”.*一共有/);
assert(!validAssessmentVariant(listRecord.id, 'extension:v:tens:7'), '错配题型的通过记录不能计入新题型');
const shown = [];
let last;
for (let i = 0; i < 25; i++) {
  const [item] = assessmentRound([listRecord], () => ({ shown, lastPassed: shown.length === 24 ? shown.at(-1) : undefined }), () => .5);
  assert.notEqual(item.rewardId, last);
  assert(validAssessmentVariant(listRecord.id, item.rewardId));
  if (i < 24) assert(!shown.includes(item.rewardId), '即使不提交，也优先出没见过的变式');
  else assert.equal(item.rewardId, shown.at(-2), '变式用完后选最久没见过且不是上次通过的题');
  const [, start, end] = /^在 (\d+)～(\d+) 中，十位上是“1”的数有：$/.exec(item.worksheet.instructions);
  assert.deepEqual(Array.from(item.worksheet.lines), ['＿，', '数一数，一共有＿个。']);
  const expected = Array.from({ length: 10 }, (_, i) => i + 10).filter(n => n >= +start && n <= +end);
  assert(expected.length >= 2 && expected.length < 10, '保留原题考法，但不能照搬原例的答案');
  assert.deepEqual(Array.from(item.checks[0].numbers), expected);
  assert.equal(item.checks[1].value, expected.length);
  shown.unshift(item.rewardId);
  last = item.rewardId;
}
assert.equal(paperOf({ source: '一上 数学单元练习单(二) · B 级第 2 题' }), '一上数学单元练习单（二）');
const originals = scopePapers(records);
assert(originals.every(paper => paper.park || paper.unit), '自编卷不进入原始试卷范围');
assert.equal(originals.find(paper => paper.park === 17).count, 5);
const weekly = originals.filter(inExamRange);
assert.equal(weekly.length, 11);
assert.equal(weekly.filter(paper => paper.unit).map(paper => paper.title).join('、'), '一上数学单元练习单（一）、一上数学单元练习单（二）');
assert.equal(weekly.find(paper => paper.title.endsWith('（一）')).count, 0);
const paperIds = new Set(weekly.map(paper => paper.title));
const sources = records.filter(record => paperIds.has(paperOf(record)));
const twoStepSources = sources.filter(isTwoStep);
assert.equal(twoStepSources.length, 6);
const draw = (id, avoid) => createRound({ sources: [records.find(record => record.id === id)], random, avoid }, {});
const drawTwo = id => {
  const first = draw(id);
  return [...first, ...draw(id, first.map(item => item.rewardId))];
};
const layouts = round => new Set(round.map(item => item.figure.match(/data-layout="([^"]+)/)[1]));
const books = drawTwo('park9-q4-6');
assert.deepEqual(layouts(books), new Set(['part-book-bar', 'part-book-brace']));
for (const item of books) {
  const outside = Number(item.prompt.match(/包外有 (\d+)/)[1]);
  assert.equal([...item.figure.matchAll(/data-object="book"/g)].length, outside);
}
assert.deepEqual(layouts(drawTwo('park9-q4-1')), new Set(['arrive-apple', 'arrive-bird-branch', 'arrive-bird-wire']));
assert.deepEqual(layouts(drawTwo('park10-b1-draw')), new Set(['total-people', 'total-circles']));
assert(draw('park16-b4-2').every(item => item.worksheet.lines.length === 3 && item.checks.length === 3));
assert(isTwoStep(records.find(record => record.id === 'park17-a1-1-1')));
for (const item of draw('park17-a1-1-1')) {
  const [, start, removed, result] = /^(\d+)＋（□）－(\d+)＝(\d+)$/.exec(item.worksheet.lines[0]);
  assert.equal(+start + item.checks[0].value - +removed, +result);
}
for (const [id, target] of [['park17-a2-3-max', '最大'], ['park17-a2-3-min', '最小']]) {
  for (const item of draw(id)) {
    const [, start, limit] = /^(\d+)＋（　）＜(\d+)$/.exec(item.worksheet.lines[0]);
    assert.equal(item.worksheet.lines[1], `括号里${target}填（□）。`);
    const allowed = Array.from({ length: 21 }, (_, n) => n).filter(n => +start + n < +limit);
    assert.equal(item.checks[0].value, target === '最大' ? allowed.at(-1) : allowed[0]);
  }
}
for (const item of draw('park17-a5-7')) {
  const [arrived, left, now] = item.worksheet.lines[0].match(/\d+/g).map(Number);
  const [check] = item.checks;
  assert(check.equationOnly && check.expressions.includes(`${now}+${left}-${arrived}`));
  assert.equal(check.value + arrived - left, now);
}
for (const item of draw('park17-b2-2')) {
  const references = item.worksheet.lines.map(line => /比(.{2})大/.exec(line)[1]);
  assert.equal(item.checks[0].value.join(''), references[0]);
  assert.equal(references[0], references[1]);
}
for (let i = 0; i < 25; i++) {
  const round = createRound({ sources, spreadPapers: true, random }, {});
  assert.equal(round.length, ROUND_SIZE);
  assert.deepEqual(new Set(round.map(item => paperOf(item.source))), new Set(weekly.filter(paper => paper.count).map(paper => paper.title)));
  const twoStep = createRound({ topics: [TWO_STEP_TOPIC], random }, {});
  assert.equal(twoStep.length, ROUND_SIZE);
  assert.equal(new Set(twoStep.map(item => item.rewardId)).size, ROUND_SIZE);
  assert.equal(new Set(twoStep.map(item => item.prompt.match(/[＋－]/g).join(''))).size, 4);
}
console.log(`出题检查通过：${records.length} 道错题各出两轮，每轮 ${ROUND_SIZE} 道互不重复的题，覆盖 ${families.size} 类变式。`);
