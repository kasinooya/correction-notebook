(() => {
  'use strict';

  const loaded = new Map();
  const readingBlocks = new Set(window.NOTEBOOK_HANZI_BLOCKS);
  const meaningBlocks = new Set(window.NOTEBOOK_HANZI_MEANING_BLOCKS);
  const audioKeys = new Set(window.NOTEBOOK_HANZI_AUDIO);
  let stopStrokePlayer;
  const blockOf = word => (word.codePointAt(0) >> 12).toString(16);
  const toneMarks = { '\u0304': '1', '\u0301': '2', '\u030c': '3', '\u0300': '4' };
  function toneId(value) {
    const chars = [...value.toLowerCase().normalize('NFD')];
    return chars.filter(char => !toneMarks[char]).join('').normalize('NFC').replaceAll('ü', 'v')
      + (toneMarks[chars.find(char => toneMarks[char])] ?? '5');
  }
  function load(kind, block) {
    const key = `${kind}-${block}`;
    if (!loaded.has(key)) {
      const pending = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `hanzi/${key}.generated.js`;
        script.onload = () => { script.remove(); resolve(); };
        script.onerror = () => { script.remove(); reject(new Error('汉字资料没能加载。')); };
        document.head.append(script);
      });
      loaded.set(key, pending);
      pending.catch(() => loaded.delete(key));
    }
    return loaded.get(key);
  }

  const isHanzi = word => /^[\p{Unified_Ideograph}〇]$/u.test(word);
  async function reading(word) {
    if (!isHanzi(word)) return null;
    const block = blockOf(word);
    if (!readingBlocks.has(block)) return null;
    await load('readings', block);
    const result = window.NOTEBOOK_HANZI_READINGS?.[block]?.[word];
    return result ? { pinyin: result[0], radical: result[1], count: result[2] } : null;
  }

  function fillPinyin(node, values) {
    const tags = values.map(value => {
      const chip = document.createElement('span');
      chip.className = 'hanzi-reading';
      chip.lang = 'zh-Latn-pinyin';
      chip.textContent = value;
      return chip;
    });
    node.replaceChildren(...tags);
    if (!tags.length) node.textContent = '暂未收录拼音';
  }

  function showReading(node, word) {
    node.dataset.pinyinFor = word;
    reading(word).then(info => {
      if (node.isConnected && node.dataset.pinyinFor === word) fillPinyin(node, info?.pinyin ?? []);
    }, () => {
      if (node.isConnected && node.dataset.pinyinFor === word) node.textContent = '拼音加载失败';
    });
  }

  function mountLookup(form) {
    const input = form.elements.word;
    const output = form.querySelector('[data-hanzi-lookup]');
    const update = () => {
      const word = input.value.normalize('NFKC').trim();
      if (word === output.dataset.pinyinFor) return;
      if (isHanzi(word)) {
        output.textContent = '正在查拼音……';
        showReading(output, word);
      } else {
        output.dataset.pinyinFor = word;
        output.textContent = '填一个汉字，会自动显示拼音。';
      }
    };
    input.addEventListener('input', event => { if (!event.isComposing) update(); });
    input.addEventListener('compositionend', update);
  }

  function installStrokePlayer(panel, [strokes, medians]) {
    const layer = panel.querySelector('.hanzi-board');
    const controls = panel.querySelector('.hanzi-controls');
    const play = controls.querySelector('[data-stroke="play"]');
    const prev = controls.querySelector('[data-stroke="prev"]');
    const next = controls.querySelector('[data-stroke="next"]');
    const count = strokes.length;
    let step = 0, timer, playing = false;
    layer.innerHTML = `<svg viewBox="0 0 1024 1024" aria-hidden="true" focusable="false">
      <path class="hanzi-grid-lines" d="M0 0L1024 1024M1024 0L0 1024M0 512H1024M512 0V1024"/>
      <defs>${strokes.map((path, i) => `<clipPath id="hanzi-clip-${i}"><path d="${path}"/></clipPath>`).join('')}</defs>
      <g transform="translate(0 900) scale(1 -1)">${strokes.map((path, i) => `<g class="hanzi-stroke" data-hanzi-stroke="${i + 1}">
        <path d="${path}"/><polyline clip-path="url(#hanzi-clip-${i})" points="${medians[i].map(pair => pair.join(',')).join(' ')}" pathLength="1"/>
      </g>`).join('')}</g></svg>`;
    const parts = [...layer.querySelectorAll('.hanzi-stroke')];
    function update() {
      parts.forEach((part, i) => {
        part.classList.toggle('is-complete', i < step - 1);
        part.classList.toggle('is-current', i === step - 1);
      });
      prev.disabled = step === 0;
      next.disabled = step === count;
      play.textContent = playing ? '暂停' : '播放';
    }
    function stop() { clearTimeout(timer); playing = false; }
    function advance() {
      if (!playing || !panel.isConnected) { stop(); return; }
      step = step === count ? 0 : step + 1;
      update();
      // Hold the complete character before looping. The empty frame restarts
      // the current-stroke animation even for one-stroke characters.
      timer = setTimeout(advance, step === count ? 1120 : step === 0 ? 200 : 640);
    }
    play.addEventListener('click', () => {
      if (playing) { stop(); update(); }
      else { playing = true; advance(); }
    });
    prev.addEventListener('click', () => { stop(); if (step > 0) step--; update(); });
    next.addEventListener('click', () => { stop(); if (step < count) step++; update(); });
    controls.hidden = false;
    stopStrokePlayer = stop;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      step = count;
      update();
    } else { playing = true; advance(); }
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function soundIcon() {
    const svg = 'http://www.w3.org/2000/svg';
    const glyph = document.createElementNS(svg, 'svg');
    const shape = document.createElementNS(svg, 'path');
    glyph.classList.add('icon', 'hanzi-sound-icon');
    glyph.setAttribute('viewBox', '0 0 24 24');
    glyph.setAttribute('aria-hidden', 'true');
    shape.setAttribute('d', 'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14');
    glyph.append(shape);
    return glyph;
  }

  async function drawReadings(panel, pronunciations, playReading) {
    const word = panel.dataset.word;
    const list = panel.querySelector('[data-hanzi-readings]');
    const block = blockOf(word);
    let loadedMeanings = true;
    if (meaningBlocks.has(block)) await load('meanings', block).catch(() => { loadedMeanings = false; });
    if (!panel.isConnected) return;
    if (!pronunciations.length) { list.textContent = '暂未收录这个字的普通话拼音。'; return; }
    const meanings = window.NOTEBOOK_HANZI_MEANINGS?.[block]?.[word];
    const entries = [...pronunciations].sort((a, b) => Number(Boolean(meanings?.[toneId(a)]?.rare)) - Number(Boolean(meanings?.[toneId(b)]?.rare)));
    const group = element('ul', 'hanzi-reading-list');
    for (const value of entries) {
      const key = toneId(value), detail = meanings?.[key];
      const row = element('li', 'hanzi-reading-row');
      const heading = element('div', 'hanzi-reading-heading');
      const audio = audioKeys.has(key) ? `hanzi/audio/${key}.mp3` : '';
      const hasAudio = audio || detail?.say;
      const chip = element(hasAudio ? 'button' : 'span', 'hanzi-reading hanzi-reading-play');
      const syllable = element('span', '', value);
      syllable.lang = 'zh-Latn-pinyin';
      chip.append(syllable);
      if (hasAudio) {
        chip.type = 'button';
        chip.setAttribute('aria-label', `播放 ${value}`);
        chip.append(soundIcon());
        chip.addEventListener('click', () => playReading(audio, detail?.say));
      }
      heading.append(chip);
      if (detail?.rare) heading.append(element('span', 'tag slate', '不常用'));
      if (!hasAudio) heading.append(element('small', 'lang-hint', '暂无音频'));
      else if (!audio) heading.append(element('small', 'lang-hint', '词组示范'));
      row.append(heading);
      if (detail?.meaning) row.append(element('p', 'hanzi-definition explain-lead', detail.meaning));
      if (!detail?.meaning && !detail?.words?.length) {
        row.append(element('p', 'lang-hint', loadedMeanings ? '暂未收录这个读音的中文用法。' : '中文用法未加载，请返回后重试。'));
      }
      if (detail?.words?.length) {
        const examples = element('div', 'hanzi-examples');
        examples.append(element('small', 'hanzi-definition-label', '例词'));
        const tiles = element('div', 'hanzi-example-tiles');
        tiles.append(...detail.words.map(({ word, pinyin, audio }) => {
          const tile = element('button', 'button quiet hanzi-example');
          tile.type = 'button';
          tile.setAttribute('aria-label', `播放例词 ${word}`);
          const spelling = element('span', 'hanzi-example-pinyin', pinyin);
          spelling.lang = 'zh-Latn-pinyin';
          const written = element('span', 'hanzi-example-word', word);
          written.append(soundIcon());
          tile.append(spelling, written);
          tile.addEventListener('click', () => playReading(audio?.map(key => `hanzi/audio/${key}.mp3`), word));
          return tile;
        }));
        examples.append(tiles);
        row.append(examples);
      }
      if (detail?.sentences?.length) {
        const examples = element('div', 'hanzi-examples');
        examples.append(element('small', 'hanzi-definition-label', '例句'));
        const sentences = element('ul', 'hanzi-example-sentences');
        for (const sentence of detail.sentences) sentences.append(element('li', 'explain', sentence));
        examples.append(sentences);
        row.append(examples);
      }
      group.append(row);
    }
    list.replaceChildren(group);
  }

  async function mountCard(panel, playReading) {
    const { word } = panel.dataset;
    const info = await reading(word).catch(() => undefined);
    if (!panel.isConnected) return;
    const meta = panel.querySelector('.hanzi-meta');
    const fallback = panel.querySelector('[data-stroke-fallback]');
    if (!info) {
      fallback.textContent = info === null ? '这个字暂未收录笔顺，可先看字形和试听。' : '汉字资料未加载，请返回后重试。';
      panel.querySelector('[data-hanzi-readings]').textContent = info === null ? '暂未收录拼音。' : '拼音未加载，请返回后重试。';
      return;
    }
    drawReadings(panel, info.pinyin, playReading);
    const fields = [info.radical && ['部首', info.radical], info.count && ['笔画', `${info.count} 画`]].filter(Boolean);
    for (const [title, value] of fields) {
      const row = document.createElement('div'), label = document.createElement('dt'), content = document.createElement('dd');
      label.textContent = title; content.textContent = value;
      row.append(label, content); meta.append(row);
    }
    meta.hidden = !fields.length;
    if (!info.count) {
      fallback.textContent = '这个字暂未收录笔顺，可先看字形和试听。';
      return;
    }
    const block = (word.codePointAt(0) >> 6).toString(16);
    try {
      await load('strokes', block);
      if (!panel.isConnected) return;
      const paths = window.NOTEBOOK_HANZI_STROKES?.[block]?.[word];
      if (!paths) throw new Error('笔顺缺失');
      installStrokePlayer(panel, paths);
      fallback.hidden = true;
    } catch { if (panel.isConnected) fallback.textContent = '笔顺未加载，请返回后重试。'; }
  }

  function unmount() {
    stopStrokePlayer?.();
    stopStrokePlayer = undefined;
  }

  function mount(main, playReading) {
    unmount();
    main.querySelectorAll('[data-pinyin-for]').forEach(node => showReading(node, node.dataset.pinyinFor));
    const form = main.querySelector('#lang-add[data-subject="chinese"]');
    if (form) mountLookup(form);
    const card = main.querySelector('[data-hanzi-card]');
    if (card) mountCard(card, playReading);
  }

  window.NotebookHanzi = { mount, unmount };
})();
