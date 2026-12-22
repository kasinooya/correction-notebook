import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const directory = new URL('../site/', import.meta.url);
const files = readdirSync(directory, { withFileTypes: true });
assert(files.every(file => file.isFile() || (['english-audio', 'english-dict', 'english-spelling', 'hanzi', 'paper-crops'].includes(file.name) && file.isDirectory())), '发布目录只能包含站点静态文件和已批准的数据目录');
const window = {};
runInNewContext(readFileSync(new URL('cat-artwork.js', directory), 'utf8'), { window }, { timeout: 500 });
const artFiles = window.NOTEBOOK_CAT_ARTWORK;
assert(Array.isArray(artFiles) && new Set(artFiles).size === artFiles.length, '小猫图片清单必须是没有重复项的数组');
const careFiles = [1, 2, 3].flatMap(level => ['play', 'feed', 'bath'].map(kind => `cat-lv${level}-${kind}.webp`));
assert(careFiles.every(file => artFiles.includes(file)), '三个等级都应包含陪玩、喂饭和洗澡的帧图');
const assetLimits = new Map([
  ...[1, 2, 3].flatMap(level => ['awake', 'asleep'].map(pose => [`cat-lv${level}-${pose}.webp`, 120_000])),
  ...careFiles.map(file => [file, 160_000]),
  ['cat-hero-bg.webp', 220_000], ['cat-hero-lettering.webp', 60_000]
]);
for (const file of artFiles) {
  assert(assetLimits.has(file), `不允许发布未知小猫图片：${file}`);
  const bytes = readFileSync(new URL(file, directory));
  assert(bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP', `${file} 必须是 WebP`);
  assert(bytes.length <= assetLimits.get(file), `${file} 超出素材体积预算`);
}
assert.deepEqual(files.map(file => file.name).sort(),
  ['app.js', 'assessment.js', 'book.svg', 'cat-art.svg', 'cat-artwork.js', 'cat.css', 'cat.js', 'cover-chinese.svg', 'cover-english.svg', 'english-audio', 'english-dict', 'english-dictionary.js', 'english-spelling', 'english-spelling.js', 'extension-bank.js', 'extension-figures.js', 'hanzi', 'hanzi.js', 'index.html',
    'language.css', 'language.js', 'language-data.js', 'language-sounds.generated.js', 'notebook.svg', 'paper-crops', 'records.js',
    'review-answers.js', 'review-figures.js', 'styles.css', ...artFiles].sort(),
  '发布目录不能包含备份、整张原卷或其他非站点文件');

const audioRoot = new URL('english-audio/', directory);
assert.deepEqual(readdirSync(audioRoot).sort(), ['SOURCES.txt', 'index.generated.js', 'uk', 'us']);
runInNewContext(readFileSync(new URL('index.generated.js', audioRoot), 'utf8'), { window }, { timeout: 500 });
const audioWords = [...window.NOTEBOOK_ENGLISH_AUDIO_WORDS];
const wordList = readFileSync(new URL('english-audio-words.txt', import.meta.url), 'utf8').replace(/#[^\n]*/gu, '').trim().split(/\s+/u);
assert.deepEqual(audioWords, [...new Set(wordList)].sort(), '英语示范音清单必须匹配固定词表');
assert(audioWords.every(word => /^[a-z]{1,24}$/u.test(word)) && audioWords.includes('water'));
let audioBytes = 0;
for (const accent of ['uk', 'us']) {
  const path = new URL(`${accent}/`, audioRoot);
  const clips = readdirSync(path, { withFileTypes: true });
  assert(clips.every(clip => clip.isFile()));
  assert.deepEqual(clips.map(clip => clip.name).sort(), audioWords.map(word => `${word}.mp3`).sort());
  for (const { name } of clips) {
    const data = readFileSync(new URL(name, path));
    assert(data.length >= 1000 && data.length < 18_000 && data[0] === 255 && (data[1] & 224) === 224, `${accent}/${name} 不是有效的短 MP3`);
    audioBytes += data.length;
  }
}
assert(audioBytes < 12_000_000, '英语示范音超出了静态站点体积预算');
assert.notDeepEqual(readFileSync(new URL('uk/water.mp3', audioRoot)), readFileSync(new URL('us/water.mp3', audioRoot)));

const spellingRoot = new URL('english-spelling/', directory);
assert.deepEqual(readdirSync(spellingRoot).sort(), ['SCOWL-Copyright.txt', 'SOURCES.txt', 'words.generated.js']);
const spellingSource = readFileSync(new URL('words.generated.js', spellingRoot), 'utf8');
assert(Buffer.byteLength(spellingSource) < 850_000);
runInNewContext(spellingSource, { window }, { timeout: 500 });
const spellings = window.NOTEBOOK_ENGLISH_SPELLINGS.split(' ');
const spellingSet = new Set(spellings);
assert(spellingSet.size === spellings.length && spellings.length > 75_000 && spellings.every(word => /^[a-z]{1,24}$/u.test(word)));
assert(['colour', 'color', 'running', 'schoolbag', 'pencilcase', 'strawberries', ...audioWords].every(word => spellingSet.has(word)));
assert(!['aple', 'aplpe', 'bananna', 'zznotaword'].some(word => spellingSet.has(word)));

const englishFiles = readdirSync(new URL('english-dict/', directory), { withFileTypes: true });
const englishNotices = ['SOURCES.txt', 'ECDICT-LICENSE.txt', 'Britfone-LICENSE.txt', 'ipa-dict-LICENSE.txt', 'cmudict-ipa-LICENSE.txt', 'cmudict-LICENSE.txt'];
const englishKeys = Array.from({ length: 64 }, (_, i) => i.toString(16).padStart(2, '0'));
assert(englishFiles.every(file => file.isFile()));
assert.deepEqual(englishFiles.map(file => file.name).sort(), ['classroom.js', ...englishNotices, ...englishKeys.map(key => `${key}.generated.js`)].sort());
for (const key of englishKeys) {
  const source = readFileSync(new URL(`english-dict/${key}.generated.js`, directory), 'utf8');
  assert(Buffer.byteLength(source) < 65_000, `英语词典 ${key} 的分片过大`);
  runInNewContext(source, { window }, { timeout: 500 });
}
let englishCount = 0, ukCount = 0, usCount = 0, dualCount = 0;
for (const [key, block] of Object.entries(window.NOTEBOOK_ENGLISH_WORDS)) {
  for (const [word, [uk, us, senses, forms = {}]] of Object.entries(block)) {
    assert(/^[a-z]{1,24}$/u.test(word));
    const bucket = [...word].reduce((hash, char) => (31 * hash + char.charCodeAt(0)) % 64, 0);
    assert.equal(key, bucket.toString(16).padStart(2, '0'));
    assert([uk, us].every(ipa => typeof ipa === 'string' && (!ipa || /^\/[^/\s]{1,80}\/$/u.test(ipa))));
    assert(senses.length >= 1 && senses.length <= 4 && senses.every(([part, gloss]) => typeof part === 'string' && gloss.length >= 1 && gloss.length <= 140));
    assert(Object.entries(forms).every(([kind, form]) => /^[3pidsrt]$/u.test(kind) && /^[A-Za-z][A-Za-z' -]{0,39}$/u.test(form)));
    englishCount++;
    if (uk) ukCount++;
    if (us) usCount++;
    if (uk && us) dualCount++;
  }
}
assert.equal(englishCount, 30_000);
assert(ukCount > 11_000 && usCount > 27_000 && dualCount > 11_000);
assert.equal(window.NOTEBOOK_ENGLISH_WORDS['16'].cat[2][0][1], '猫');
assert.equal([...window.NOTEBOOK_ENGLISH_WORDS['33'].bath].slice(0, 2).join(' '), '/bɑːθ/ /bæθ/');
const paint = Object.values(window.NOTEBOOK_ENGLISH_WORDS).find(block => Object.hasOwn(block, 'paint')).paint;
assert.equal(paint[2][0][1].split('；')[0], '油漆');
assert.equal(paint[3].p, 'painted');
assert.equal(paint[3].i, 'painting');

const hanziFiles = readdirSync(new URL('hanzi/', directory), { withFileTypes: true });
const notices = ['SOURCES.txt', 'ARPHICPL.TXT', 'Unicode-LICENSE.txt', 'pinyin-LICENSE.txt', 'child-glosses.json', 'example-pinyin.json', 'usage-words.txt'];
const catalog = 'catalog.generated.js';
const chunkPattern = /^(readings|strokes|meanings)-([0-9a-f]+)\.generated\.js$/u;
assert(hanziFiles.every(file => file.name === 'audio' ? file.isDirectory() : file.isFile() && (notices.includes(file.name) || file.name === catalog || chunkPattern.test(file.name))), '汉字数据目录包含意外的文件');
assert(notices.every(name => hanziFiles.some(file => file.name === name)), '缺少汉字数据来源或授权');
for (const { name } of hanziFiles.filter(file => file.isFile() && !notices.includes(file.name))) {
  const source = readFileSync(new URL(`hanzi/${name}`, directory), 'utf8');
  assert(source.length < 250_000, `${name} 应保持为小块按需加载`);
  runInNewContext(source, { window }, { timeout: 500 });
}
const readingBlocks = window.NOTEBOOK_HANZI_READINGS;
assert.deepEqual([...window.NOTEBOOK_HANZI_BLOCKS].sort(), Object.keys(readingBlocks).sort());
assert.deepEqual([...window.NOTEBOOK_HANZI_MEANING_BLOCKS].sort(), Object.keys(window.NOTEBOOK_HANZI_MEANINGS).sort());
const clips = readdirSync(new URL('hanzi/audio/', directory), { withFileTypes: true });
assert.equal(clips.length, 1414);
assert.deepEqual(clips.map(clip => clip.name).sort(), [...window.NOTEBOOK_HANZI_AUDIO].map(sound => `${sound}.mp3`).sort());
for (const clip of clips) {
  assert(clip.isFile() && /^[a-z]+[1-5]\.mp3$/u.test(clip.name), '发现意外的音频素材');
  const bytes = readFileSync(new URL(`hanzi/audio/${clip.name}`, directory));
  assert(bytes.length < 16_000 && (bytes.toString('ascii', 0, 3) === 'ID3' || (bytes[0] === 255 && (bytes[1] & 224) === 224)), `${clip.name} 必须是短 MP3`);
}
let hanziCount = 0;
for (const [block, words] of Object.entries(window.NOTEBOOK_HANZI_STROKES)) for (const [word, [paths, medians]] of Object.entries(words)) {
  const meta = readingBlocks[(word.codePointAt(0) >> 12).toString(16)]?.[word];
  assert((word.codePointAt(0) >> 6).toString(16) === block && Array.isArray(meta?.[0]) && meta[2] === paths.length && medians.length === paths.length, `笔顺与字典数据不一致：${word}`);
  assert(paths.every(path => /^[MLCQZmlcqz0-9,.\s+-]+$/u.test(path)), `笔画路径数据非法：${word}`);
  assert(medians.every(line => line.length >= 2 && line.every(pair => pair.length === 2 && pair.every(Number.isInteger))), `笔画中线数据非法：${word}`);
  hanziCount++;
}
assert.equal(hanziCount, 8491);
assert.equal(readingBlocks['9']['部'][0].join(' '), 'bù pǒu');
assert.equal(readingBlocks['9']['部'][2], 10);
assert.equal(readingBlocks['9']['魑'][2], 19);
assert(window.NOTEBOOK_HANZI_MEANINGS['9']['部']['pou3'].meaning.includes('小土丘'));
assert.equal(window.NOTEBOOK_HANZI_MEANINGS['9']['部']['bu4'].words.map(({ word }) => word).join(' '), '部分 全部 内部 外部');
assert.equal(window.NOTEBOOK_HANZI_MEANINGS['9']['部']['bu4'].words[0].pinyin, 'bù fen');
assert.equal(window.NOTEBOOK_HANZI_MEANINGS['9']['部']['pou3'].words[0].pinyin, 'pǒu lóu');
assert.equal(window.NOTEBOOK_HANZI_MEANINGS['9']['部']['pou3'].words[0].audio.join(' '), 'pou3 lou2');
const bian = window.NOTEBOOK_HANZI_MEANINGS['5']['变'].bian4;
assert.equal(bian.meaning, '变得和原来不一样。');
assert(bian.sentences.includes('秋天到了，树叶变黄了。'));
let usageCount = 0;
for (const chunk of Object.values(window.NOTEBOOK_HANZI_MEANINGS)) for (const [char, item] of Object.entries(chunk)) {
  usageCount++;
  for (const detail of Object.values(item)) {
    assert(!Object.hasOwn(detail, 'english'), `生字卡不应包含英文释义：${char}`);
    for (const { word, pinyin, audio } of detail.words ?? []) {
      assert(word.includes(char) && pinyin.split(' ').length === [...word].length && pinyin.trim(), `例词缺少对应的汉字或拼音：${word}`);
      assert(!audio || audio.every(key => window.NOTEBOOK_HANZI_AUDIO.includes(key)), `例词缺少音节录音：${word}`);
    }
    assert((detail.sentences ?? []).every(sentence => sentence.includes(char)), `例句应包含目标汉字：${char}`);
  }
}
assert(usageCount >= 400);
assert(window.NOTEBOOK_HANZI_AUDIO.includes('pou3') && window.NOTEBOOK_HANZI_AUDIO.includes('bu4') && window.NOTEBOOK_HANZI_AUDIO.includes('chi1'));

const recordsSource = readFileSync(new URL('records.js', directory), 'utf8');
assert(!recordsSource.includes('data:image/'), '公开错题版本应使用素材链接，不能嵌入私有备份');
runInNewContext(recordsSource, { window }, { timeout: 500 });
const data = window.NOTEBOOK_DATA;
assert(data?.edition === 'school', '发布数据必须为学校真实错题数据');
const versions = Array.isArray(data.versions) ? data.versions : [{ records: data.records ?? [] }];
assert.equal(JSON.stringify(versions.map(version => [version.id, version.records.length])),
  JSON.stringify([['2026-12-18', 59], ['2026-12-22', 64]]),
  '发布数据只保留 12 月 18 日和 12 月 22 日两个累计错题快照');
assert.equal(JSON.stringify(Array.from(data.retainedVersions ?? [])), JSON.stringify(['2026-12-18', '2026-12-22']), '版本保留规则应写入发布数据');
assert.equal(data.defaultVersion, '2026-12-18', '首次打开应默认生效 12 月 18 日版本');
assert.equal(JSON.stringify(versions.map(version => version.label)),
  JSON.stringify(['2026 年 12 月 18 日版本', '2026 年 12 月 22 日版本']), '版本名称应包含完整年份');
const records = versions.at(-1).records ?? [];
assert(Array.isArray(records) && records.length === 64, '站点快照应包含全部 64 道错题');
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
