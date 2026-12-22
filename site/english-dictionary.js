(() => {
  'use strict';

  const directory = new URL('english-dict/', document.currentScript.src);
  const endpoint = 'https://freedictionaryapi.com/api/v1/entries/en/';
  const pending = new Map();
  const online = new Map();
  const parts = new Map([
    ['n', '名词'], ['v', '动词'], ['vt', '及物动词'], ['vi', '不及物动词'], ['a', '形容词'], ['adj', '形容词'],
    ['adv', '副词'], ['pron', '代词'], ['prep', '介词'], ['conj', '连词'], ['art', '冠词'], ['det', '限定词'],
    ['num', '数词'], ['interj', '感叹词'], ['int', '感叹词'], ['pl', '复数'], ['aux.v', '助动词'], ['modal', '情态动词']
  ]);
  const formNames = { '3': '第三人称单数', p: '过去式', i: '现在分词', d: '过去分词', s: '复数', r: '比较级', t: '最高级' };
  const onlineParts = new Map([['noun', 'n'], ['verb', 'v'], ['adjective', 'adj'], ['adverb', 'adv'],
    ['pronoun', 'pron'], ['preposition', 'prep'], ['conjunction', 'conj'], ['article', 'art'],
    ['interjection', 'interj'], ['determiner', 'det'], ['numeral', 'num']]);
  const displayPart = part => part === 'aux.v' ? 'aux. v.' : `${part}.`;
  const formatWord = word => word === 'i' ? 'I' : word;

  function element(tag, text = '', className = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  }

  function load(key) {
    if (!pending.has(key)) {
      pending.set(key, new Promise((resolve, reject) => {
        const script = document.createElement('script');
        function finish(block) {
          script.remove();
          if (block) resolve(block);
          else { pending.delete(key); reject(new Error('词典数据未加载')); }
        }
        script.src = new URL(`${key}.generated.js`, directory);
        script.onload = () => finish(window.NOTEBOOK_ENGLISH_WORDS?.[key]);
        script.onerror = () => finish();
        document.head.append(script);
      }));
    }
    return pending.get(key);
  }

  function lookup(word) {
    if (!/^[a-z]{1,24}$/u.test(word)) return Promise.resolve();
    let bucket = 0;
    for (const letter of word) bucket = (bucket * 31 + letter.charCodeAt(0)) % 64;
    return load(bucket.toString(16).padStart(2, '0')).then(block => Object.hasOwn(block, word) ? block[word] : undefined);
  }

  function showReadings(card, uk, us) {
    const readings = { 'en-GB': [uk, '英式'], 'en-US': [us, '美式'] };
    for (const row of card.querySelectorAll('[data-english-accent]')) {
      const [ipa, accent] = readings[row.dataset.englishAccent];
      const label = row.querySelector('[data-english-ipa]');
      label.textContent = ipa ? `[${ipa.slice(1, -1)}]` : '暂无音标';
      label.lang = ipa ? row.dataset.englishAccent : 'zh-CN';
      label.closest('button').setAttribute('aria-label', ipa ? `播放 ${card.dataset.englishWord} 的${accent}读音 ${ipa}` : `听${accent}发音`);
    }
  }

  function commonMeaning(senses, lang) {
    const first = senses[0]?.[1] ?? '';
    return (lang === 'zh-CN' ? first.split(/[；;，,]/u)[0] : first).trim();
  }

  async function dictationMeaning(word) {
    const entry = await lookup(word).catch(() => undefined);
    if (!entry) return '';
    const meaning = commonMeaning(entry[2], 'zh-CN');
    // Some dictionary glosses include English notes or the headword itself.
    return meaning.length <= 48 && /\p{Script=Han}/u.test(meaning) && !/\p{Script=Latin}/u.test(meaning) ? meaning : '';
  }

  function showSummary(container, senses, lang) {
    const summary = commonMeaning(senses, lang);
    if (!summary) return false;
    const common = container.querySelector('[data-english-common]');
    common.textContent = summary.length > 48 ? `${summary.slice(0, 47)}…` : summary;
    common.lang = lang;
    container.hidden = false;
    return true;
  }

  function showMeanings(card, senses, lang) {
    const meanings = card.querySelector('[data-english-meanings]');
    const items = senses.map(([part, meaning]) => {
      const row = element('li');
      const label = element('span', '', 'english-pos');
      if (part) {
        const english = element('span', parts.has(part) ? displayPart(part) : part);
        english.lang = 'en'; label.append(english);
        if (parts.has(part)) label.append(element('small', parts.get(part)));
      }
      const gloss = element('span', meaning, 'english-gloss');
      gloss.lang = lang;
      row.append(label, gloss);
      return row;
    });
    meanings.replaceChildren(...items);
    meanings.hidden = !items.length;
    const label = card.querySelector('[data-english-summary-label]');
    label.textContent = lang === 'zh-CN' ? '常见释义' : '英文释义';
    label.hidden = !showSummary(card.querySelector('[data-english-summary]'), senses, lang);
  }

  function showUsage(container, entries, empty) {
    container.replaceChildren();
    if (!entries.length) { container.append(element('p', empty, 'description')); return; }
    for (const [english, chinese] of entries) {
      const item = element('div', '', 'english-usage');
      const text = element('span', english);
      text.lang = 'en';
      const listen = element('button', '', 'button text-primary size-small english-usage-play');
      listen.type = 'button'; listen.dataset.langAction = 'hear-dictionary'; listen.dataset.text = english;
      listen.setAttribute('aria-label', `播放 ${english}`);
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'icon'); svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#i-sound'); svg.append(use); listen.append(svg);
      item.append(text, listen);
      if (chinese) item.append(element('p', chinese, 'english-usage-translation'));
      container.append(item);
    }
  }

  function showForms(card, forms) {
    const container = card.querySelector('[data-english-forms]');
    const rows = [];
    for (const kind of ['3', 'p', 'i', 'd', 's', 'r', 't']) {
      if (!forms[kind] || kind === 's' && forms.s === forms['3']) continue;
      const row = element('div');
      const form = element('dd', forms[kind]); form.lang = 'en';
      row.append(element('dt', formNames[kind]), form);
      rows.push(row);
    }
    // Keep the definition list valid even when there are no inflected forms.
    container.replaceChildren(...rows);
    let empty = container.nextElementSibling;
    if (!empty) { empty = element('p', '暂无变形记录。', 'description'); container.after(empty); }
    empty.hidden = rows.length > 0;
    container.hidden = !rows.length;
  }

  function renderLocal(card, entry) {
    const [uk = '', us = '', senses = [], rawForms = {}] = entry ?? [];
    const [examples, phrases] = Object.hasOwn(window.NOTEBOOK_ENGLISH_CLASSROOM, card.dataset.englishWord)
      ? window.NOTEBOOK_ENGLISH_CLASSROOM[card.dataset.englishWord] : [[], []];
    const isVerb = senses.some(([part]) => ['v', 'vt', 'vi'].includes(part));
    const forms = isVerb ? rawForms : Object.fromEntries(Object.entries(rawForms).filter(([kind]) => ['s', 'r', 't'].includes(kind)));
    showReadings(card, uk, us);
    showMeanings(card, senses, 'zh-CN');
    showUsage(card.querySelector('[data-english-examples]'), examples, '暂无例句');
    showUsage(card.querySelector('[data-english-phrases]'), phrases, '暂无词组');
    showForms(card, forms);
    return { uk, us, senses, forms, examples, phrases };
  }

  const byCard = new WeakMap();

  function mount(root) {
    const card = root.querySelector('[data-english-word]');
    if (!card) {
      for (const summary of root.querySelectorAll('[data-english-list-word]')) {
        lookup(summary.dataset.englishListWord).then(entry => {
          if (entry && summary.isConnected) showSummary(summary, entry[2], 'zh-CN');
        }).catch(() => { /* The recorded word remains usable without a local gloss. */ });
      }
      return;
    }
    if (byCard.has(card)) return;
    const status = card.querySelector('[data-english-dict-status]');
    const state = { local: null, loading: false, complete: false };
    byCard.set(card, state);
    lookup(card.dataset.englishWord).catch(() => null).then(entry => {
      if (!card.isConnected) return;
      status.textContent = entry ? '' : entry === null ? '本地词典没能加载。' : '本地词典暂未收录这个单词。';
      state.local = renderLocal(card, entry);
      if (!state.local.examples.length || !state.local.phrases.length) enrich(card);
    });
  }

  function values(value) { return Array.isArray(value) ? value : []; }
  const clean = (value, limit) => typeof value === 'string' && value.length <= limit ? value.replace(/\s+/gu, ' ').trim() : '';
  const unsuitable = new Set(['offensive', 'vulgar', 'derogatory', 'slang', 'obsolete', 'archaic', 'sexual', 'ethnic-slur']);
  const hasUnsafeTag = tags => values(tags).some(tag => unsuitable.has(tag));

  function readOnline(payload, word) {
    if (typeof payload?.word !== 'string' || payload.word.toLowerCase() !== word) return null;
    const result = { uk: '', us: '', senses: [], forms: {}, examples: [], phrases: [] };
    for (const entry of values(payload.entries).slice(0, 20)) {
      if (entry?.language?.code !== 'en') continue;
      const abbr = onlineParts.get(entry.partOfSpeech) ?? clean(entry.partOfSpeech, 32);
      for (const pronunciation of values(entry.pronunciations).slice(0, 25)) {
        if (pronunciation?.type !== 'ipa' || typeof pronunciation.text !== 'string' || !/^\/[^/\s]{1,80}\/$/u.test(pronunciation.text)) continue;
        const tags = values(pronunciation.tags).join(' ');
        if (/\b(?:UK|British|Received Pronunciation|RP)\b/iu.test(tags)) result.uk ||= pronunciation.text;
        if (/\b(?:US|American|General American|GA)\b/iu.test(tags) && !/UK|British/iu.test(tags)) result.us ||= pronunciation.text;
      }
      for (const form of values(entry.forms).slice(0, 35)) {
        const wordForm = clean(form?.word, 40), tags = new Set(values(form?.tags));
        if (!wordForm || !/^[A-Za-z][A-Za-z' -]*$/u.test(wordForm) || tags.has('obsolete') || tags.has('archaic')) continue;
        const key = tags.has('past') ? tags.has('participle') ? 'd' : 'p'
          : tags.has('present') ? tags.has('participle') ? 'i' : tags.has('third-person') ? '3' : ''
          : tags.has('plural') ? 's' : tags.has('comparative') ? 'r' : tags.has('superlative') ? 't' : '';
        if (key && !result.forms[key]) result.forms[key] = wordForm;
      }
      for (const sense of values(entry.senses).slice(0, 12)) {
        if (!sense || hasUnsafeTag(sense.tags)) continue;
        const definition = clean(sense.definition, 180);
        if (definition && result.senses.length < 5 && !result.senses.some(([part]) => part === abbr)) result.senses.push([abbr, definition]);
        for (const raw of values(sense.examples).slice(0, 5)) {
          const text = clean(raw, 115);
          const count = text.split(' ').length;
          if (count < 2 || !/[a-z]/iu.test(text) || /^[a-z-]+:\s/iu.test(text)) continue;
          const sentence = /[.!?]["”']?$/u.test(text);
          // Wiktionary's usage field can also contain notes and cross-references, not just phrases.
          if (!sentence && (count > 8 || !/^[a-z][a-z’' -]*$/iu.test(text))) continue;
          const target = sentence ? result.examples : result.phrases;
          if (target.length < 3 && !target.some(([used]) => used === text)) target.push([text, '']);
        }
      }
    }
    return result.senses.length || result.examples.length || result.phrases.length || result.uk || result.us || Object.keys(result.forms).length ? result : null;
  }

  function fetchEntry(word) {
    if (!/^[a-z]{1,24}$/u.test(word)) return Promise.resolve(null);
    if (!online.has(word)) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 16000);
      const result = fetch(`${endpoint}${encodeURIComponent(word)}`, { signal: controller.signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' })
        .then(response => {
          if (response.status === 404) return null;
          if (!response.ok) throw new Error('词典服务暂不可用');
          return response.json().then(payload => readOnline(payload, word));
        }).catch(error => { online.delete(word); throw error; }).finally(() => clearTimeout(timeout));
      online.set(word, result);
    }
    return online.get(word);
  }

  async function enrich(card) {
    const state = byCard.get(card);
    if (!card?.isConnected || !state?.local || state.loading || state.complete) return;
    const { local } = state;
    if (local.examples.length && local.phrases.length) return;
    const button = card.querySelector('[data-english-online]');
    const status = card.querySelector('[data-english-online-status]');
    const word = card.dataset.englishWord;
    state.loading = true;
    button.disabled = true;
    status.textContent = '正在补充用法…';
    try {
      const result = await fetchEntry(word);
      if (!card.isConnected) return;
      state.complete = true;
      button.hidden = true;
      status.textContent = '';
      if (!result) return;
      let used = false;
      if ((!local.uk && result.uk) || (!local.us && result.us)) {
        showReadings(card, local.uk || result.uk, local.us || result.us);
        used = true;
      }
      if (!local.senses.length && result.senses.length) {
        showMeanings(card, result.senses, 'en');
        card.querySelector('[data-english-dict-status]').textContent = '';
        used = true;
      }
      for (const field of ['examples', 'phrases']) {
        if (!local[field].length && result[field].length) {
          showUsage(card.querySelector(`[data-english-${field}]`), result[field]);
          used = true;
        }
      }
      const extraForms = Object.fromEntries(Object.entries(result.forms).filter(([kind, form]) =>
        !local.forms[kind] && !(kind === 's' && form === (local.forms['3'] || result.forms['3']))));
      if (Object.keys(extraForms).length) {
        showForms(card, { ...local.forms, ...extraForms });
        used = true;
      }
      if (used) {
        card.querySelector('[data-english-online-source]').href = `https://en.wiktionary.org/wiki/${encodeURIComponent(formatWord(word))}`;
        card.querySelector('[data-english-attribution]').hidden = false;
      }
    } catch {
      if (card.isConnected) {
        status.textContent = '暂时无法在线补充';
        button.hidden = false;
      }
    } finally {
      state.loading = false;
      if (card.isConnected) button.disabled = false;
    }
  }

  window.NotebookEnglishDictionary = { mount, enrich, dictationMeaning };
})();
