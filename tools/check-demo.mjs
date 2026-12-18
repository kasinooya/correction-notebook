import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const directory = new URL('../site/', import.meta.url);
const files = readdirSync(directory, { withFileTypes: true });
assert(files.every(file => file.isFile()), '发布目录只能包含普通的静态文件');
assert.deepEqual(files.map(file => file.name).sort(),
  ['app.js', 'book.svg', 'index.html', 'notebook.svg', 'records.js', 'styles.css'],
  '发布目录不能包含备份、原卷或其他非站点文件');

const window = {};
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
const learning = window.NOTEBOOK_LEARNING;
assert(learning?.app === 'little-math-notebook-learning', '缺少学习数据种子');
assert(Object.keys(learning?.states ?? {}).length === 0, '不能发布任何学习状态');
console.log(`检查通过：6 个静态文件，${records.length} 道真实错题，单一版本。`);
