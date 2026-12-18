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
assert(data?.edition === 'demo', '只允许发布演示数据');
const records = Array.isArray(data.versions)
  ? data.versions.flatMap(version => version.records ?? [])
  : data.records;
assert(Array.isArray(records) && records.length > 0, '演示数据不能为空');
assert(records.every(record => record.id.startsWith('demo-') && record.source === '原创示例' && !Object.hasOwn(record, 'paper')),
  '发布数据必须为原创示例，且不能包含原题图');
assert(window.NOTEBOOK_LEARNING?.app === 'little-math-notebook-learning', '缺少演示学习数据种子');
console.log(`检查通过：6 个静态文件，${records.length} 道原创示例。`);
