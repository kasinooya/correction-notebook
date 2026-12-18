import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
for (const file of ['records.js', 'extension-figures.js', 'extension-bank.js']) {
  runInNewContext(readFileSync(new URL(`../site/${file}`, import.meta.url), 'utf8'), { window });
}
const { createRound, ROUND_SIZE, TWO_STEP_TOPIC, paperOf, scopePapers, inExamRange, isTwoStep } = window.NotebookExtension;
const records = window.NOTEBOOK_DATA.versions[0].records;
let seed = 7;
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const families = new Set();

for (const record of records) {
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
    assert(item.checks.length && item.answer && (item.figure?.includes('data-figure=') || item.worksheet?.lines.length));
    for (const check of item.checks) {
      const numbers = check.numbers ?? (typeof check.value === 'number' ? [check.value] : []);
      assert(numbers.every(n => Number.isInteger(n) && n >= 0 && n <= 20), item.prompt);
    }
  }
  families.add([...patterns][0]);
}
assert.equal(paperOf({ source: '一上 数学单元练习单(二) · B 级第 2 题' }), '一上数学单元练习单（二）');
const originals = scopePapers(records);
assert(originals.every(paper => paper.park || paper.unit), '自编卷不进入原始试卷范围');
const weekly = originals.filter(inExamRange);
assert.equal(weekly.length, 11);
assert.equal(weekly.filter(paper => paper.unit).map(paper => paper.title).join('、'), '一上数学单元练习单（一）、一上数学单元练习单（二）');
assert.equal(weekly.find(paper => paper.title.endsWith('（一）')).count, 0);
const paperIds = new Set(weekly.map(paper => paper.title));
const sources = records.filter(record => paperIds.has(paperOf(record)));
const twoStepSources = sources.filter(isTwoStep);
assert.equal(twoStepSources.length, 6);
const draw = id => createRound({ sources: [records.find(record => record.id === id)], random }, {});
const layouts = round => new Set(round.map(item => item.figure.match(/data-layout="([^"]+)/)[1]));
const books = draw('park9-q4-6');
assert.deepEqual(layouts(books), new Set(['part-book-bar', 'part-book-brace']));
for (const item of books) {
  const outside = Number(item.prompt.match(/包外有 (\d+)/)[1]);
  assert.equal([...item.figure.matchAll(/data-object="book"/g)].length, outside);
}
assert.deepEqual(layouts(draw('park9-q4-1')), new Set(['arrive-apple', 'arrive-bird-branch', 'arrive-bird-wire']));
assert.deepEqual(layouts(draw('park10-b1-draw')), new Set(['total-people', 'total-circles']));
assert(draw('park16-b4-2').every(item => item.worksheet.lines.length === 3 && item.checks.length === 3));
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
