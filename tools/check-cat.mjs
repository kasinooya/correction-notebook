import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const files = new Map();
const window = { localStorage: { getItem: key => files.get(key) ?? null, setItem: (key, value) => files.set(key, value) } };
runInNewContext(readFileSync(new URL('../site/cat.js', import.meta.url), 'utf8'), { window });
const { createStore, wake } = window.NotebookCat;
let date = '2026-12-21';
const store = createStore('cat', () => date);
const sync = () => store.sync();
const earn = (count, prefix = 'review') => {
  for (let i = 0; i < count; i++) assert.equal(store.attempt('math', `${prefix}:${i}`, true), 'earned');
};

assert.equal(sync().mood, 50);
assert.equal(sync().points, 0);
assert.equal(sync().unlocked.length, 0);
assert(!wake(sync()));
store.pet();
assert(wake(sync()));
assert.equal(sync().xp, 0);
const beforeLanguage = files.get('cat');
for (const subject of ['chinese', 'english']) {
  assert.equal(store.attempt(subject, 'correct', true), 'practice');
  assert.equal(store.attempt(subject, 'incorrect', false), 'practice');
}
assert.equal(files.get('cat'), beforeLanguage, '语文、英语不修改小猫存档');

earn(3);
assert.equal(sync().points, 6);
for (const kind of ['play', 'feed', 'bath']) assert.equal(store.care(kind), null);
assert.equal(store.attempt('math', 'review:0', true), 'duplicate');
assert.equal(store.attempt('math', 'wrong', false), 'practice');
assert.equal(store.attempt('math', 'wrong', true), 'retried');
earn(2, 'more');
assert.equal(store.attempt('math', 'sixth', true), 'limit');
assert.equal(sync().points, 10);
assert.equal(store.care('chinese'), null, '学科不是照顾动作');
const fed = store.care('feed');
assert.equal(fed.xpGain, 0);
assert.equal(fed.moodGain, 10);
assert.equal(sync().mood, 60);
assert.equal(sync().points, 0);
assert.equal(sync().unlocked.join(','), 'feed');
store.rename('  新名字  ');

date = '2026-12-22';
assert.equal(sync().mood, 50);
assert(!wake(sync()));
assert.equal(sync().unlocked.join(','), 'feed');
earn(5);
assert.equal(store.care('play').xpGain, 0);
date = '2026-12-25';
earn(5);
assert.equal(store.care('bath').xpGain, 0);
assert.equal(sync().weekly.length, 3, '三种照顾仍记录完成，但没有每周额外经验');
date = '2026-12-26';
earn(5);
assert.equal(store.care('play').xpGain, 0);

date = '2026-12-28';
assert.equal(sync().weekly.length, 0);
assert.equal(sync().xp, 0);
assert.equal(sync().points, 0);
assert.equal(sync().mood, 50);
earn(5);
assert.equal(store.care('play').xpGain, 0);
const secondTab = createStore('cat', () => date);
assert.equal(secondTab.sync().name, '新名字');
assert.equal(secondTab.sync().xp, 0);
assert.equal(secondTab.sync().unlocked.join(','), 'feed,play,bath');
assert.equal(secondTab.attempt('math', 'review:0', true), 'duplicate');

files.set('legacy', JSON.stringify({ name: '旧名字', day: date, mood: 95, points: 29, xp: 74, earned: ['old'], grown: true }));
const old = createStore('legacy', () => date);
assert.equal(old.sync().name, '旧名字');
assert.equal(old.sync().points, 29);
assert.equal(old.sync().mood, 95);
assert(wake(old.sync()), '线上旧存档心情高于 50 时，不必再次照顾就保持清醒');
assert.equal(old.sync().xp, 74);
assert.equal(old.attempt('math', 'old', true), 'duplicate');
assert.equal(old.care('play').moodGain, 5);
assert.equal(old.sync().mood, 100);
assert.equal(old.sync().xp, 74, '旧存档今天已领的经验不重复发放');
assert.equal(old.sync().points, 19);
assert.equal(old.care('play'), null, '有足够余分也不能重复兑换同种动作');

files.set('split', JSON.stringify({ version: 2, day: date, week: date, name: '旧钱包', xp: 45,
  points: { math: 4, chinese: 8, english: 6 }, meters: { math: 75, chinese: 90, english: 75 },
  earned: { math: ['a'], chinese: ['字'] }, attempted: { math: ['b'] }, cared: ['chinese'], weekly: ['math', 'chinese'] }));
const split = createStore('split', () => date);
assert.equal(split.sync().points, 18);
assert.equal(split.sync().mood, 75);
assert.equal(split.sync().xp, 45);
assert.equal(split.sync().unlocked.join(','), 'feed,play');
assert.equal(split.attempt('math', 'a', true), 'duplicate');
assert.equal(split.attempt('math', 'b', true), 'retried');
assert.equal(split.care('feed'), null);
assert.equal(split.care('bath').xpGain, 0, '当天已经按旧规则获得经验');
assert.equal(split.sync().version, 3);
assert.equal(split.sync().points, 8);
assert.equal(split.sync().unlocked.join(','), 'feed,play,bath');

files.set('growth', JSON.stringify({ version: 3, day: date, mood: 60, points: 50, xp: 27 }));
const growth = createStore('growth', () => date);
assert.equal(growth.care('play').xpGain, 0);
assert.equal(growth.sync().mood, 70);
assert.equal(growth.care('feed').xpGain, 3);
assert.equal(growth.sync().mood, 80);
assert.equal(growth.sync().xp, 30);
assert.equal(growth.care('bath').xpGain, 0, '同一天再兑换不加经验');
assert.equal(createStore('growth', () => date).sync().xp, 30, '刷新仍保留当天发放记录');

date = '2026-12-29';
assert.equal(growth.sync().mood, 80);
assert.equal(growth.sync().xp, 33, '新一天衰减后仍达标，可再加一次');
assert.equal(growth.sync().cared.length, 0);
assert(wake(growth.sync()), '跨天心情仍高于 50 时保持清醒');
assert.equal(growth.care('play').xpGain, 0);
assert.equal(growth.sync().xp, 33);
files.set('skipped', JSON.stringify({ version: 3, day: '2026-12-27', mood: 100, xp: 30, grownToday: true }));
const skipped = createStore('skipped', () => date);
assert.equal(skipped.sync().mood, 80);
assert.equal(skipped.sync().xp, 33, '只结算今天，不补发跳过的日期');

date = '2026-12-30';
assert.equal(skipped.sync().mood, 70);
assert.equal(skipped.sync().xp, 33, '跨天未达到 80 不加经验');

const official = files.get('cat');
const test = createStore('cat.test', () => date, { test: true });
assert.equal(store.addTestReward, undefined);
assert.equal(test.addTestReward('invalid'), 0);
assert.equal(test.addTestReward('points'), 10);
assert.equal(test.addTestReward('xp'), 5);
assert.equal(test.sync().earned.length, 0);
assert.equal(test.care('bath').moodGain, 10);
assert.equal(test.sync().xp, 5, '测试工具直接加经验，但测试兑换也遵循心情规则');
assert.equal(test.sync().unlocked.join(','), 'bath');
assert.equal(files.get('cat'), official);
test.resetTest();
assert.equal(test.sync().xp, 0);
assert.equal(test.sync().unlocked.length, 0);
assert.equal(files.get('cat'), official);
console.log('小猫检查通过：仅数学赚分、10 分兑换任一动作、心情 80 每天最多加 3 经验、重播解锁及存档隔离。');
