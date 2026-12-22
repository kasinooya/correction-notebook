import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const directory = new URL('../site/', import.meta.url);
const files = readdirSync(directory, { withFileTypes: true });
assert(files.every(file => file.isFile() || (file.name === 'paper-crops' && file.isDirectory())), '发布目录只能包含站点静态文件和审核后的裁图目录');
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
  ['app.js', 'book.svg', 'cat-art.svg', 'cat-artwork.js', 'cat.css', 'cat.js', 'extension-bank.js', 'extension-figures.js', 'index.html', 'notebook.svg', 'paper-crops', 'records.js', 'review-answers.js', 'review-figures.js', 'styles.css', ...artFiles].sort(),
  '发布目录不能包含备份、整张原卷或其他非站点文件');

const recordsSource = readFileSync(new URL('records.js', directory), 'utf8');
assert(!recordsSource.includes('data:image/'), '公开错题版本应使用素材链接，不能嵌入私有备份');
runInNewContext(recordsSource, { window }, { timeout: 500 });
const data = window.NOTEBOOK_DATA;
assert(data?.edition === 'school', '发布数据必须为学校真实错题数据');
const versions = Array.isArray(data.versions) ? data.versions : [{ records: data.records ?? [] }];
assert.equal(JSON.stringify(versions.map(version => [version.id, version.records.length])),
  JSON.stringify([['2026-12-18', 59], ['2026-12-22', 64]]),
  '发布数据只保留 12 月 18 日和 12 月 22 日两个累计错题快照');
assert.equal(data.defaultVersion, '2026-12-18', '首次打开应默认生效 12 月 18 日版本');
assert.equal(JSON.stringify(Array.from(data.retainedVersions ?? [])), JSON.stringify(['2026-12-18', '2026-12-22']), '版本保留规则应写入发布数据');
assert.equal(JSON.stringify(versions.map(version => version.label)),
  JSON.stringify(['2026 年 12 月 18 日版本', '2026 年 12 月 22 日版本']), '版本名称应包含完整年份');
const records = versions.at(-1).records ?? [];
assert(Array.isArray(records) && records.length === 64, '站点最新快照应包含全部 64 道错题');
const ids = new Set();
const versionRecords = new Map();
const cropFiles = new Set();
for (const version of versions) {
  assert(version.date === version.id && version.label && version.description, `错题版本说明不完整：${version.id}`);
  const inVersion = new Set();
  for (const record of version.records) {
    assert(!Object.hasOwn(record, 'status') && !Object.hasOwn(record, 'note'), '学习状态应单独存放，不能混入错题数据');
    assert(typeof record.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(record.id) && !inVersion.has(record.id), '错题 id 不合法或重复');
    assert(record.date <= version.date, `错题不应晚于所属快照：${record.id}`);
    inVersion.add(record.id);
    if (versionRecords.has(record.id)) {
      assert.equal(JSON.stringify(record), JSON.stringify(versionRecords.get(record.id)), `同一道错题在不同快照中的内容应一致：${record.id}`);
      continue;
    }
    versionRecords.set(record.id, record);
    ids.add(record.id);
    assert(record.paper, `错题版本缺少原卷题图链接：${record.id}`);
    const { src, width, height, page, text } = record.paper;
    const match = new RegExp(`^paper-crops/${record.id}-([0-9a-f]{12})\\.webp$`).exec(src);
    assert(match, `题图须是当前错题对应的同站 WebP 链接：${record.id}`);
    assert([width, height].every(n => Number.isInteger(n) && n > 0 && n <= 2500)
      && Number.isInteger(page) && page >= 1 && page <= 999 && typeof text === 'string' && text.trim(), `题图缺少尺寸、页码或文字题干：${record.id}`);
    const bytes = readFileSync(new URL(src, directory));
    assert(bytes.length < 112_500 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', `题图格式或体积错误：${src}`);
    assert(createHash('sha256').update(bytes).digest('hex').startsWith(match[1]), `题图内容改变时需要新链接：${src}`);
    cropFiles.add(src.slice('paper-crops/'.length));
  }
}
const crops = readdirSync(new URL('paper-crops/', directory), { withFileTypes: true });
assert(crops.every(file => file.isFile()) && crops.length === cropFiles.size && crops.every(file => cropFiles.has(file.name)),
  '题图目录只能发布错题版本直接引用的普通 WebP 文件');
runInNewContext(readFileSync(new URL('review-answers.js', directory), 'utf8'), { window }, { timeout: 500 });
const reviewAnswers = Object.entries(window.NOTEBOOK_REVIEW_ANSWERS);
assert(reviewAnswers.every(([id, checks]) => ids.has(id) && Array.isArray(checks) && checks.length), '重练判题规则必须对应现有错题');
assert(reviewAnswers.length >= 10, '至少应有 10 道错题可判题并赚取积分');
for (const script of ['extension-figures.js', 'review-figures.js']) {
  runInNewContext(readFileSync(new URL(script, directory), 'utf8'), { window }, { timeout: 500 });
}
for (const id of window.NotebookReviewFigures.ids) {
  const { prompt, figure } = window.NotebookReviewFigures.get(id);
  assert(ids.has(id) && prompt.trim() && figure.includes('<svg ') && figure.includes('role="img"'), `无效的重练图示：${id}`);
  assert(!/<image\b|base64/i.test(figure), `重练图示须为矢量重绘，不能内嵌原卷：${id}`);
}
const learning = window.NOTEBOOK_LEARNING;
assert(learning?.app === 'little-math-notebook-learning', '缺少学习数据种子');
assert(Object.keys(learning?.states ?? {}).length === 0, '不能发布任何学习状态');
console.log(`检查通过：${versions.length} 个累计版本、最新 ${records.length} 道真实错题、${cropFiles.size} 个原卷题图链接（${reviewAnswers.length} 道支持提交判题）。`);
