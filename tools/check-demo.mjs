import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const directory = new URL('../site/', import.meta.url);
const files = readdirSync(directory, { withFileTypes: true });
assert(files.every(file => file.isFile()), '发布目录只能包含普通的静态文件');
const window = {};
runInNewContext(readFileSync(new URL('cat-artwork.js', directory), 'utf8'), { window }, { timeout: 500 });
const artFiles = window.NOTEBOOK_CAT_ARTWORK;
assert(Array.isArray(artFiles) && new Set(artFiles).size === artFiles.length, '小猫图片清单必须是没有重复项的数组');
const assetLimits = new Map([
  ...[1, 2, 3].flatMap(level => ['awake', 'asleep'].map(pose => [`cat-lv${level}-${pose}.webp`, 120_000])),
  ['cat-hero-bg.webp', 220_000], ['cat-hero-lettering.webp', 60_000]
]);
for (const file of artFiles) {
  assert(assetLimits.has(file), `不允许发布未知小猫图片：${file}`);
  const bytes = readFileSync(new URL(file, directory));
  assert(bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', `${file} 必须是 WebP`);
  assert(bytes.length <= assetLimits.get(file), `${file} 超出素材体积预算`);
}
assert.deepEqual(files.map(file => file.name).sort(),
  ['app.js', 'book.svg', 'cat-art.svg', 'cat-artwork.js', 'cat.css', 'cat.js', 'extension-bank.js', 'extension-figures.js', 'index.html', 'notebook.svg', 'records.js', 'review-answers.js', 'styles.css', ...artFiles].sort(),
  '发布目录不能包含备份、原卷或其他非站点文件');

runInNewContext(readFileSync(new URL('records.js', directory), 'utf8'), { window }, { timeout: 500 });
const data = window.NOTEBOOK_DATA;
assert(data?.edition === 'school', '发布数据必须为学校真实错题数据');
const versions = Array.isArray(data.versions) ? data.versions : [{ records: data.records ?? [] }];
assert(versions.length === 1, '发布数据应只包含最新一个版本');
const records = versions[0].records ?? [];
assert(Array.isArray(records) && records.length === 59, '发布数据应包含全部 59 道错题');
const ids = new Set();
for (const record of records) {
  assert(!Object.hasOwn(record, 'paper'), '发布数据不能包含原题图');
  assert(!Object.hasOwn(record, 'status') && !Object.hasOwn(record, 'note'), '学习状态应单独存放，不能混入错题数据');
  assert(typeof record.id === 'string' && record.id && !ids.has(record.id), '错题 id 不能重复或为空');
  ids.add(record.id);
}
runInNewContext(readFileSync(new URL('review-answers.js', directory), 'utf8'), { window }, { timeout: 500 });
const reviewAnswers = Object.entries(window.NOTEBOOK_REVIEW_ANSWERS);
assert(reviewAnswers.every(([id, checks]) => ids.has(id) && Array.isArray(checks) && checks.length), '重练判题规则必须对应现有错题');
assert(reviewAnswers.length >= 10, '至少应有 10 道错题可判题并赚取积分');
const learning = window.NOTEBOOK_LEARNING;
assert(learning?.app === 'little-math-notebook-learning', '缺少学习数据种子');
assert(Object.keys(learning?.states ?? {}).length === 0, '不能发布任何学习状态');
console.log(`检查通过：${files.length} 个静态文件，${records.length} 道真实错题（${reviewAnswers.length} 道支持提交判题），单一版本。`);
