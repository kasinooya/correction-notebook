(() => {
  'use strict';

  const subjects = {
    chinese: { label: '语文', lang: 'zh-CN', modes: ['select'], skills: ['select', 'write'] },
    english: { label: '英语', lang: 'en-US', modes: ['select', 'spell'], skills: ['select', 'spell'] }
  };
  const skillLabels = { select: '会读', spell: '会写', write: '会写' };
  const statusText = { pending: '待复习', corrected: '已订正', mastered: '已掌握' };
  const assessment = window.NotebookAssessment;
  const maxWords = 1000;
  const app = 'little-notebook-language';
  const alphabet = [...'abcdefghijklmnopqrstuvwxyz'];
  const dayOK = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
    && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day);
  const normalize = value => typeof value === 'string' ? value.normalize('NFKC').trim() : '';
  const owns = (object, key) => Object.hasOwn(object, key);
  const idOf = (subject, word) => `${subject}:${word}`;
  const rowStatus = row => {
    const skills = Object.values(row.skills);
    return skills.some(skill => skill.status === 'pending') ? 'pending'
      : skills.some(skill => skill.status === 'corrected') ? 'corrected' : 'mastered';
  };
  const canAssess = (row, mode) => Boolean(row.skills?.[mode] && row.skills[mode].status !== 'pending'
    && (row.subject !== 'chinese' || rowStatus(row) !== 'pending'));

  function entry(subject, value, speech) {
    if (!owns(subjects, subject)) throw new Error('请先选语文或英语。');
    const word = subject === 'chinese' ? normalize(value) : normalize(value).toLowerCase();
    const spoken = subject === 'chinese' ? normalize(speech) : '';
    if (subject === 'chinese' && !/^[\p{Unified_Ideograph}〇]$/u.test(word)) throw new Error('请只输入一个正确的汉字。');
    if (subject === 'english' && !/^[a-z]{1,24}$/.test(word)) throw new Error('请输入一个英文单词（1～24 个字母，不带空格）。');
    if (spoken && (spoken.length > 40 || !/^[\p{Script=Han}，。！？、：；\s]+$/u.test(spoken) || !spoken.includes(word))) {
      throw new Error('要读的话不超过 40 个字，并包含这个生字。');
    }
    return { id: idOf(subject, word), subject, word, spoken };
  }

  function readBackup(payload) {
    const fail = () => { throw new Error('这不是有效的语英错题备份。'); };
    if (payload?.app !== app || payload?.version !== 1 || !Array.isArray(payload.rows) || payload.rows.length > maxWords) fail();
    const ids = new Set();
    return payload.rows.map(row => {
      if (!row || !row.skills || typeof row.skills !== 'object' || Array.isArray(row.skills) || !dayOK(row.updated)) fail();
      const modes = Object.keys(row.skills);
      if (!modes.length || !owns(subjects, row.subject) || modes.some(mode => !subjects[row.subject].skills.includes(mode))) fail();
      const { id, subject, word, spoken } = entry(row.subject, row.word, row.spoken);
      if (ids.has(id)) fail();
      ids.add(id);
      const skills = Object.fromEntries(modes.map(mode => {
        const skill = row.skills[mode];
        if (!skill || !owns(statusText, skill.status) || (skill.status === 'corrected' && !dayOK(skill.on))) fail();
        const passes = assessment.passCount(skill);
        if (skill.status === 'mastered') return [mode, passes ? { status: 'mastered', passes }
          : { status: 'corrected', on: row.updated }];
        return [mode, skill.status === 'corrected' ? { status: 'corrected', on: skill.on, ...(passes ? { passes } : {}) } : { status: 'pending' }];
      }));
      return { id, subject, word, spoken, updated: row.updated, skills };
    });
  }

  function mergeRows(current, incoming) {
    const byId = new Map(current.map(row => [row.id, row]));
    const rank = { pending: 0, corrected: 1, mastered: 2 };
    for (const row of incoming) {
      const previous = byId.get(row.id);
      if (!previous) { byId.set(row.id, row); continue; }
      const skills = { ...previous.skills };
      for (const [mode, skill] of Object.entries(row.skills)) {
        const prior = skills[mode];
        if (!prior || rank[skill.status] > rank[prior.status] || assessment.passCount(skill) > assessment.passCount(prior)
            || (skill.status === 'corrected' && prior.status === skill.status && skill.on < prior.on
              && assessment.passCount(skill) === assessment.passCount(prior))) skills[mode] = skill;
      }
      byId.set(row.id, { ...(row.updated > previous.updated ? row : previous), skills });
    }
    if (byId.size > maxWords) throw new Error(`最多保存 ${maxWords} 条语英错题。`);
    return [...byId.values()];
  }

  function createStore(key, today, storage) {
    let rows = [], temporary = false, unreadable = false;
    const backup = rows => ({ app, version: 1, rows });
    function read() {
      if (!temporary) {
        try {
          const raw = (storage ?? window.localStorage).getItem(key);
          rows = raw ? readBackup(JSON.parse(raw)) : [];
          unreadable = false;
        } catch { unreadable = true; }
      }
      return rows;
    }
    function save(next) {
      rows = next;
      try { (storage ?? window.localStorage).setItem(key, JSON.stringify(backup(next))); temporary = false; unreadable = false; }
      catch { temporary = true; }
    }
    return {
      key, read,
      get temporary() { return temporary || unreadable; },
      export() { return backup(read()); },
      import(payload) { const next = readBackup(payload); save(mergeRows(read(), next)); return next.length; },
      add({ id, subject, word, spoken }, corrected = []) {
        const current = read();
        const existing = current.find(row => row.id === id);
        if (!existing && current.length >= maxWords) throw new Error(`最多保存 ${maxWords} 条语英错题。`);
        const day = today();
        const skills = Object.fromEntries(subjects[subject].skills.map(mode =>
          [mode, corrected.includes(mode) ? { status: 'corrected', on: day } : { status: 'pending' }]));
        save([...current.filter(row => row.id !== id), { id, subject, word, spoken: spoken || existing?.spoken || '', updated: day, skills }]);
      },
      remove(id) {
        const current = read();
        const next = current.filter(row => row.id !== id);
        if (next.length === current.length) return false;
        save(next);
        return true;
      },
      correctPending(id) {
        const current = read();
        const row = current.find(item => item.id === id);
        if (!row) return [];
        const modes = subjects[row.subject].skills.filter(mode => row.skills[mode]?.status === 'pending');
        if (!modes.length) return [];
        const skills = { ...row.skills };
        const on = today();
        for (const mode of modes) skills[mode] = { status: 'corrected', on };
        save(current.map(item => item === row ? { ...row, skills } : item));
        return modes;
      },
      mark(id, mode, result, exam = false) {
        const day = today();
        let outcome;
        save(read().map(row => {
          if (row.id !== id || !subjects[row.subject].modes.includes(mode)) return row;
          // Legacy English entries may only have a reading skill; the first dictation adds spelling.
          if (!owns(row.skills, mode) && !(row.subject === 'english' && mode === 'spell')) return row;
          const skills = { ...row.skills };
          const before = skills[mode];
          if (exam && result !== 'guided' && canAssess(row, mode)) {
            const progress = assessment.record(before, result === 'independent');
            outcome = progress.passes;
            skills[mode] = !progress.passes ? { status: 'pending' } : progress.status === 'corrected' ? { ...progress, on: day } : progress;
            // Listening assesses the character after manual correction, not the handwriting itself.
            if (row.subject === 'chinese' && skills.write) {
              skills.write = progress.status === 'mastered' ? progress : { status: 'corrected', on: skills.write.on ?? day };
            }
          } else if (!before || before.status === 'pending') {
            skills[mode] = result === 'incorrect' ? { status: 'pending' } : { status: 'corrected', on: day };
          }
          return { ...row, skills };
        }));
        return outcome;
      }
    };
  }

  const soundIndex = new Map();
  function soundsFor(subject) {
    if (soundIndex.has(subject)) return soundIndex.get(subject);
    const map = new Map();
    (window.NOTEBOOK_HOMOPHONES?.[subject] ?? []).forEach((group, i) => {
      for (const word of subject === 'chinese' ? group : group.split(' ')) {
        if (!map.has(word)) map.set(word, new Set());
        map.get(word).add(i);
      }
    });
    soundIndex.set(subject, map);
    return map;
  }
  const shuffled = (list, random) => {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const spareChoices = { chinese: [...'山水木火田月云石风书'], english: ['book', 'fish', 'apple', 'chair', 'tree', 'dog', 'sun', 'milk'] };
  function round(rows, subject, mode, random = Math.random, { exam = false, targetId } = {}) {
    if (!owns(subjects, subject) || mode !== 'select') return [];
    const peers = rows.filter(row => row.subject === subject);
    const map = soundsFor(subject);
    const withSkill = shuffled(peers.filter(row => owns(row.skills, mode)
      && (!exam || (canAssess(row, mode) && (targetId ? row.id === targetId : row.skills[mode].status === 'corrected')))), random);
    const priority = skill => skill.status === 'corrected' ? -assessment.passCount(skill) : skill.status === 'pending' ? 1 : 2;
    const extras = exam ? spareChoices[subject].filter(word => !peers.some(row => row.word === word)).map(word => ({ word })) : [];
    return withSkill.sort((a, b) => priority(a.skills[mode]) - priority(b.skills[mode])).flatMap(row => {
      const choices = [row.word];
      const readings = new Set(map.get(row.word));
      const spoken = new Set([row.spoken || row.word]);
      for (const peer of [...shuffled(peers, random), ...shuffled(extras, random)]) {
        const prompt = peer.spoken || peer.word, sounds = map.get(peer.word) ?? [];
        if (peer.id === row.id || spoken.has(prompt) || [...sounds].some(id => readings.has(id))) continue;
        choices.push(peer.word);
        spoken.add(prompt);
        for (const id of sounds) readings.add(id);
        if (choices.length === 3) break;
      }
      return choices.length > 1 ? [{ row, mode, exam, choices: shuffled(choices, random) }] : [];
    }).slice(0, 5);
  }

  function dictationRound(rows, full, random = Math.random, { exam = false, targetId } = {}) {
    const eligible = rows.filter(row => row.subject === 'english' && (!exam || (full && canAssess(row, 'spell')
      && (targetId ? row.id === targetId : row.skills.spell.status === 'corrected'))));
    const queue = shuffled(eligible, random);
    if (exam) queue.sort((a, b) => assessment.passCount(b.skills.spell) - assessment.passCount(a.skills.spell));
    return queue.slice(0, 5).map(row => {
      const useMeaning = random() < .5;
      const question = { row, mode: 'spell', independent: full, useMeaning, exam: full && canAssess(row, 'spell') };
      if (!full) {
        const letters = [...new Set(row.word)];
        const distractors = shuffled(alphabet.filter(letter => !letters.includes(letter)), random).slice(0, 2);
        question.keys = shuffled([...letters, ...distractors], random);
      }
      return question;
    });
  }

  window.NotebookLanguageData = { subjects, skillLabels, statusText, rowStatus, canAssess, entry, readBackup, mergeRows, createStore, round, dictationRound };
})();
