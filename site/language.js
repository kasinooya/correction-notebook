(() => {
  'use strict';

  const data = window.NotebookLanguageData;
  const assessment = window.NotebookAssessment;
  const modeName = { select: '练读', spell: '默写' };
  const dictationName = full => full ? '完整键盘挑战' : '提示字母练习';
  const dictationInput = '#lang-dictation-answer';
  const normalizeSpelling = value => value.normalize('NFKC').trim().toLowerCase();
  const modeLabel = (subject, mode) => subject === 'chinese' ? '听音选字' : modeName[mode];
  const activeSubject = route => Object.hasOwn(data.subjects, route);
  const englishAccents = { 'en-GB': '英式', 'en-US': '美式' };
  const englishAudioRoot = new URL('english-audio/', document.currentScript.src);
  const englishAudioWords = new Set(window.NOTEBOOK_ENGLISH_AUDIO_WORDS);
  const voiceLocale = voice => voice.lang.toLowerCase().replaceAll('_', '-');
  const noveltyVoices = /\b(?:albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox)\b/iu;
  const preferredVoices = { 'en-GB': /\b(?:Daniel|Serena|Kate|Hazel|Sonia|Ryan|George)\b/iu,
    'en-US': /\b(?:Samantha|Ava|Allison|Alex|Tom|Zira|Jenny|Aria|Guy)\b/iu };

  function englishVoice(voices, language, strict) {
    const standard = voices.filter(voice => voice.localService && /^en(?:-|$)/u.test(voiceLocale(voice)) && !noveltyVoices.test(voice.name));
    const exact = standard.filter(voice => voiceLocale(voice) === language.toLowerCase());
    return exact.find(voice => preferredVoices[language]?.test(voice.name)) ?? exact.find(voice => voice.default) ?? exact[0]
      ?? (strict ? undefined : standard.find(voice => voice.default) ?? standard[0]);
  }

  function create({ main, store, today, icon, esc, render, statsRow, statusTabs, shortDate, toast, confirmRemoval, download }) {
    let screen = 'book', session = null, speechToken = 0, speechTimer;
    let logFilter = 'all', englishVoicesPrimed = false, englishAudio;
    const logFilters = { all: '全部', ...data.statusText };
    const spellingChecks = new WeakMap();

    function releaseEnglishAudio() {
      if (!englishAudio) return;
      const audio = englishAudio;
      englishAudio = undefined;
      audio.onended = audio.onerror = null;
      audio.pause(); audio.removeAttribute('src'); audio.load();
    }

    function stopSpeech() {
      speechToken++;
      clearTimeout(speechTimer);
      releaseEnglishAudio();
      const audio = main.querySelector('[data-hanzi-audio]');
      if (audio?.getAttribute('src')) {
        audio.pause(); audio.removeAttribute('src'); audio.load();
      }
      window.speechSynthesis?.cancel();
    }

    function playReading(src, example) {
      if (!src) { if (example) speak('chinese', example); return; }
      stopSpeech();
      const token = speechToken;
      const audio = main.querySelector('[data-hanzi-audio]');
      const status = main.querySelector('#lang-audio-status');
      if (!audio || !status) return;
      status.textContent = '';
      const reportError = () => {
        if (token === speechToken && status.isConnected) status.textContent = '音频没能播放，请再试一次。';
      };
      const clips = Array.isArray(src) ? src : [src];
      function nextClip(index) {
        if (token !== speechToken || !audio.isConnected || index === clips.length) return;
        audio.src = clips[index];
        audio.onended = () => nextClip(index + 1);
        audio.onerror = reportError;
        audio.play().catch(reportError);
      }
      nextClip(0);
    }

    function speak(subject, text, listened, accent, rate = 1) {
      stopSpeech();
      const token = speechToken, language = accent ?? data.subjects[subject].lang;
      const accentName = englishAccents[accent];
      const speed = rate === .8 ? '慢速' : '';
      const status = main.querySelector('#lang-audio-status');
      if (!status) return;
      const errorsOnly = status.hasAttribute('data-audio-errors-only');
      if (errorsOnly) status.textContent = '';
      const active = () => token === speechToken && status.isConnected;
      const reportProgress = message => { if (!errorsOnly) status.textContent = message; };
      const finish = (ok, source = '') => {
        if (!active()) return;
        clearTimeout(speechTimer);
        if (ok) {
          reportProgress(`${accentName ?? ''}${speed}${source}播放完啦，可以再听一遍。`);
          listened?.();
        } else status.textContent = errorsOnly ? '没有播出声音，请检查音量或再试一次。' : '没有播出声音。请检查音量或系统朗读声音，也可以跳过。';
      };
      const systemSpeech = () => {
        if (!active()) return;
        const source = subject === 'english' ? '系统朗读' : '';
        try {
          const synthesis = window.speechSynthesis;
          if (!synthesis || !window.SpeechSynthesisUtterance) return finish(false);
          const voices = synthesis.getVoices();
          let voice;
          if (subject === 'english') {
            voice = englishVoice(voices, language, Boolean(accentName));
            if (!voice) {
              status.textContent = accentName && voices.length
                ? `这台设备暂无${accentName}英语朗读声音。可以在系统设置中添加，或点另一种口音。`
                : '英语朗读声音可能还在加载，请稍后再点一次，或检查系统朗读设置。';
              return;
            }
          } else {
            const matching = voices.filter(voice => /^zh(?:-|$)/u.test(voiceLocale(voice)) && !/-(?:hk|mo)$/u.test(voiceLocale(voice)));
            const exact = voice => voiceLocale(voice) === language.toLowerCase();
            voice = matching.find(voice => voice.localService && exact(voice)) ?? matching.find(voice => voice.localService)
              ?? matching.find(exact) ?? matching[0];
            if (voices.length && !voice) return finish(false);
          }
          // Use the same present-tense reading as the demonstration of “read”.
          const script = subject === 'english' && text === 'read' ? 'reed' : subject === 'english' && text === 'i' ? 'I' : text;
          const utterance = new SpeechSynthesisUtterance(script);
          utterance.lang = subject === 'english' && !accentName ? voice.lang.replaceAll('_', '-') : language;
          utterance.rate = subject === 'english' ? .9 * rate : .85;
          if (voice) utterance.voice = voice;
          reportProgress(`正在播放${accentName ?? ''}${speed}${source}……`);
          utterance.onend = () => finish(true, source);
          utterance.onerror = () => finish(false);
          speechTimer = setTimeout(() => { finish(false); stopSpeech(); }, 20000);
          synthesis.speak(utterance);
        } catch { finish(false); }
      };

      if (subject !== 'english' || !englishAudioWords.has(text)) return systemSpeech();
      const region = language === 'en-GB' ? 'uk' : 'us';
      try {
        const audio = englishAudio = new Audio();
        const fallback = () => {
          if (!active() || englishAudio !== audio) return;
          clearTimeout(speechTimer);
          releaseEnglishAudio();
          systemSpeech();
        };
        audio.onended = () => { releaseEnglishAudio(); finish(true, '示范音'); };
        audio.onerror = fallback;
        audio.preservesPitch = true;
        audio.defaultPlaybackRate = rate;
        audio.src = new URL(`${region}/${text}.mp3`, englishAudioRoot);
        audio.playbackRate = rate;
        reportProgress(`正在播放${accentName ?? ''}${speed}示范音……`);
        speechTimer = setTimeout(fallback, 8000);
        audio.play().catch(fallback);
      } catch {
        clearTimeout(speechTimer);
        releaseEnglishAudio();
        systemSpeech();
      }
    }

    const btn = (action, text, extra = '', style = '') => `<button type="button" class="${style ? `button ${style}` : 'button'}" data-lang-action="${action}"${extra}>${text}</button>`;
    const listen = (action, title = '听一听') => `<button type="button" class="button lang-listen" data-lang-action="${action}">${icon('sound')}${title}</button>`;
    const tone = subject => subject === 'chinese' ? 'subject-zh' : 'subject-en';
    const previewLabel = subject => subject === 'chinese' ? '看字卡' : '看词卡';
    const removeButton = (row, compact = false) => btn('remove', `${icon('trash')}${compact ? '' : '删除错题'}`,
      ` data-id="${esc(row.id)}" aria-label="删除错题 ${esc(row.word)}" title="删除错题"`, compact ? 'danger size-middle icon-button lang-remove' : 'danger');
    const kicker = (subject, title) => `<span class="eyebrow ${tone(subject)}">${icon(subject === 'chinese' ? 'book' : 'sound')}${title}</span>`;
    const warning = () => store.temporary ? '<p class="storage-alert" role="alert">本机保存有问题，请及时导出语英错题备份。</p>' : '';
    const pinyin = word => `<span class="hanzi-readings" data-pinyin-for="${esc(word)}"></span>`;
    const banner = subject => `<img class="hero-art" src="cover-${subject}.svg" alt="" width="394" height="240">`;
    const testLabel = (subject, mode) => subject === 'chinese' ? '听音自检' : `${modeName[mode]}自检`;
    const testButton = (subject, mode, id, disabled = false) => btn('start-test', `${icon('target')}${testLabel(subject, mode)}`,
      ` data-mode="${mode}"${id ? ` data-id="${esc(id)}"` : ''}${disabled ? ' disabled' : ''}`);
    const hasTest = (rows, mode, id) => rows.some(row => data.canAssess(row, mode) && (id ? row.id === id : row.skills[mode].status === 'corrected'));

    function logGroups(entries) {
      const groups = { all: entries, pending: [], corrected: [], mastered: [] };
      for (const row of entries) groups[data.rowStatus(row)].push(row);
      return groups;
    }

    function logView(subject, rows, hasEntries) {
      const chinese = subject === 'chinese';
      if (!rows.length) return `<div class="empty"><strong class="explain-lead">${hasEntries ? `没有${logFilters[logFilter]}的${chinese ? '字' : '单词'}` : '还没有收录错题'}</strong>
        <p class="explain">${hasEntries ? '试试切换其他标签。' : `先录下第一个${chinese ? '生字' : '单词'}吧！`}</p></div>`;
      const ordered = [...rows].reverse().sort((a, b) => b.updated.localeCompare(a.updated));
      return `<ul>${ordered.map((row, i) => `<li class="record lang-record"><span class="record-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
        <div class="record-main"><div class="record-line${chinese ? '' : ' english-record-title'}">${chinese
          ? `<strong class="lang-word record-title" lang="zh-CN">${esc(row.word)}</strong>${pinyin(row.word)}`
          : `<strong class="lang-word record-title" lang="en">${esc(row.word === 'i' ? 'I' : row.word)}</strong><span class="english-record-gloss" data-english-list-word="${esc(row.word)}" data-english-summary hidden> - <span lang="zh-CN" data-english-common></span></span>`}</div>
        <div class="record-meta description"><time datetime="${row.updated}">${shortDate(row.updated)}</time></div></div>
        <div class="lang-word-status">${data.subjects[subject].skills.filter(mode => row.skills[mode]).map(mode => {
          const skill = row.skills[mode];
          return `<span class="status ${skill.status}">${data.skillLabels[mode]} · ${data.statusText[skill.status]}${assessment.passCount(skill) === 1 ? ' · 通过 1/2' : ''}</span>`;
        }).join('')}</div>
        <div class="lang-record-actions">${btn('preview', `${icon('book')}<span>${previewLabel(subject)}</span>`, ` data-id="${esc(row.id)}" aria-label="${previewLabel(subject)} ${esc(row.word)}"`, 'size-middle')}${removeButton(row, true)}</div></li>`).join('')}</ul>`;
    }

    function listView(subject) {
      const { label, modes } = data.subjects[subject];
      const entries = store.read().filter(row => row.subject === subject);
      const total = entries.length;
      const groups = logGroups(entries);
      const counts = Object.fromEntries(Object.entries(groups).map(([id, rows]) => [id, rows.length]));
      const rate = total ? `${Math.round(counts.mastered * 100 / total)}%` : '—';
      const chinese = subject === 'chinese';
      return `${warning()}<section class="hero lang-hero lang-${subject}" aria-labelledby="lang-book-title">
        <div class="hero-copy">${kicker(subject, `一年级 · ${label}`)}<h1 id="lang-book-title" tabindex="-1">${label}错题本</h1>
        <p>${chinese ? '读准拼音，认一认，跟着笔顺写一写。' : '听读音练读，听音或看中文默写。'}</p>
        <div class="hero-actions">${btn('show-practice', `${icon('play')}开始复习`, '', 'primary')}${btn('show-log', `${icon('list')}查看错题`)}</div></div>${banner(subject)}
      </section>${statsRow({ ...counts, rate }, (id, content) => id === 'rate'
        ? `<div class="stat" title="已掌握的${chinese ? '字' : '单词'}数 ÷ 收录${chinese ? '字' : '单词'}数">${content}</div>`
        : `<button type="button" class="stat" data-lang-action="show-log" data-key="${id}" aria-pressed="${logFilter === id}">${content}</button>`)}
      <section class="section lang-practice" aria-labelledby="lang-practice-title"><div class="section-heading">
        <div class="section-title"><span class="heading-icon ${tone(subject)}">${icon('sound')}</span><h2 id="lang-practice-title" tabindex="-1">${chinese ? '听音练习' : '英语练习'}</h2></div>
        <p class="section-side">每轮最多 5 题</p></div><div class="lang-modes">${modes.map(mode => {
        const candidates = mode === 'spell' ? entries : entries.filter(row => row.skills[mode]);
        const count = candidates.filter(row => row.skills[mode]?.status !== 'mastered').length;
        return `<section class="panel lang-mode"><span class="stat-icon ${tone(subject)}">${icon(mode === 'spell' ? 'pen' : 'sound')}</span><div><h3 class="explain-lead">${modeLabel(subject, mode)}</h3><p class="explain">${count ? `${count} 项尚未掌握`
          : candidates.length ? '可以温习已经掌握的字词。' : '录入错题后，就可以来这里练。'}</p></div>
          ${btn(mode === 'spell' ? 'dictation' : 'start', `${icon('play')}开始${chinese ? '选字' : modeName[mode]}`, ` data-mode="${mode}"`)}</section>`;
      }).join('')}</div><p class="lang-hint" id="lang-book-message" role="status"></p></section>
      <section class="section panel" aria-labelledby="lang-test-title"><div class="section-title"><span class="heading-icon ${tone(subject)}">${icon('target')}</span>
        <h2 id="lang-test-title">考试自检</h2></div><p class="explain">${chinese ? '订正后，同一生字连续两轮独立答对才算掌握。' : '同一单词的同一项技能连续两轮独立答对才算掌握；默写也可以直接选完整键盘挑战。'}</p>
        <div class="button-row">${modes.map(mode => testButton(subject, mode, undefined, !hasTest(entries, mode))).join('')}</div></section>
      <section class="section" aria-labelledby="lang-log-title"><div class="section-heading">
        <div class="section-title"><span class="heading-icon ${tone(subject)}">${icon('list')}</span><h2 id="lang-log-title" tabindex="-1">错题清单</h2></div>
        ${btn('add', `${icon('pen')}错题录入`, '', 'text-primary size-middle')}</div><div class="notebook">
        <div class="notebook-tools size-middle">${statusTabs(logFilters, counts, logFilter, 'data-lang-action="filter-log"')}</div>
        <div class="record-list lang-log">${logView(subject, groups[logFilter], total > 0)}</div>
      </div></section>`;
    }

    function addView(subject) {
      const chinese = subject === 'chinese';
      const title = chinese ? '生字' : '单词';
      const description = chinese ? 'hanzi-entry-reading' : 'english-spelling-status';
      return `<div class="lang-panel lang-entry"><header class="page-heading">${kicker(subject, `${data.subjects[subject].label}错题本`)}
        <h1 id="lang-title">${title}录入</h1><p>填改对的${title}，再勾选已经订正的项目。</p></header>
        <section class="panel" aria-labelledby="lang-title">
        <form id="lang-add" data-subject="${subject}" class="lang-form">
          <div class="form-field lang-entry-field"><label for="lang-entry-word">${chinese ? '正确的字' : '正确的单词'}</label>
            <div class="lang-entry-line"><input id="lang-entry-word" name="word" maxlength="${chinese ? 4 : 24}" required
              autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${chinese ? '例如：长' : '例如：cat'}" aria-describedby="${description}">
              ${listen('audition', '试听')}</div>
            ${chinese ? `<div class="hanzi-lookup description" id="${description}"><strong>拼音</strong><span class="hanzi-readings" data-hanzi-lookup role="status">填一个汉字，会自动显示拼音。</span></div>`
              : `<div class="english-spelling"><p id="${description}" class="description" role="status">输入后自动检查拼写，支持英式和美式。</p>
                <div class="button-row spelling-suggestions" data-spelling-suggestions role="group" aria-label="拼写建议" hidden></div></div>`}
            ${chinese ? `<label class="form-field hanzi-spoken-field"><span>朗读词组 <small class="description">选填，用来区分多音字</small></span><input name="spoken" maxlength="40" placeholder="例如：长大的长"></label>` : ''}
            <p id="lang-audio-status" class="lang-hint" role="status" data-audio-errors-only></p>
            <p class="error" role="alert" hidden></p>
          </div>
          <fieldset class="lang-kinds" aria-describedby="lang-mastery-hint"><legend>已经订正</legend>
            <div class="lang-mastery-tags">${data.subjects[subject].skills.map(mode =>
              `<label><input type="checkbox" name="corrected" value="${mode}">${data.skillLabels[mode]}</label>`).join('')}</div>
            <p class="description" id="lang-mastery-hint">勾选只记为已订正。连续两轮通过自检，才算已掌握。</p>
          </fieldset>
          <div class="button-row lang-entry-footer">
            <button class="button primary" type="submit" disabled>${icon('check')}保存错题</button>${btn('book', '返回错题本')}
          </div></form></section></div>`;
    }

    function dictationView() {
      const empty = !store.read().some(row => row.subject === 'english');
      return `<section class="panel lang-panel lang-dictation" aria-labelledby="lang-title"><header class="page-heading">
        ${kicker('english', '英语练习')}<h1 id="lang-title" tabindex="-1">默写</h1>
        <p>${empty ? '先录入一个单词，就可以来练默写。' : '每轮从错题本随机抽最多 5 个单词，每题随机给读音或中文释义。'}</p></header>
        <div class="lang-dictation-options">${[false, true].map(full => `<section class="lang-dictation-option">
          <h2>${full ? '直接测一测' : '先练一遍'}</h2>
          <p class="explain">${full ? '不用提示字母，直接用键盘输入单词。未订正的词先记订正，之后连续两轮通过才算掌握。' : '用提示字母拼词，练完可以挑战同一组词。'}</p>
          ${btn('start-dictation', `${icon(full ? 'target' : 'pen')}${dictationName(full)}`, ` data-key="${full ? 'full' : 'hint'}"${empty ? ' disabled' : ''}`, full ? '' : 'primary')}</section>`).join('')}</div>
        <p class="lang-hint" data-dictation-status role="status"></p><div class="button-row">${btn('book', '回错题本')}</div></section>`;
    }

    function questionView(subject) {
      const question = session.queue[session.index];
      const spell = session.mode === 'spell';
      const full = spell && session.queue[0].independent;
      const followUp = spell && !full;
      const name = session.testMode ? `考试自检 · ${testLabel(subject, session.mode)}` : spell ? `默写 · ${dictationName(full)}` : modeLabel(subject, session.mode);
      const nextTest = session.testMode && !question && hasTest(store.read().filter(row => row.subject === subject), session.mode, session.targetId);
      const challenge = spell && !session.testMode;
      if (!question) return `<section class="panel lang-panel lang-finished"><header class="page-heading">${kicker(subject, name)}<h1 id="lang-finished-title" tabindex="-1">这一轮练完啦！</h1></header>
        <p class="explain">${session.testMode ? `本轮通过 ${session.passed}` : full ? `独立答对 ${session.independent}` : `完成 ${session.correct}`} / ${session.queue.length} 题。</p>
        ${challenge ? `<p class="lang-hint">${full ? '连续两轮独立通过才算默写已掌握。' : '提示字母练习只记订正。接下来可以用完整键盘挑战同一组词。'}</p><p class="lang-hint" data-dictation-status role="status"></p>` : ''}
        <div class="button-row">${challenge ? btn('start-dictation', `${icon('target')}${followUp ? '用完整键盘挑战' : '再挑战这一组'}`, ' data-key="full"', 'primary') : ''}
          ${nextTest ? btn('start-test', `${icon('target')}开始下一轮自检`, ` data-mode="${session.mode}"${session.targetId ? ` data-id="${esc(session.targetId)}"` : ''}`, 'primary') : ''}
          ${btn('book', '回错题本', '', challenge || nextTest ? '' : 'primary')}<a class="button" href="#cat">${icon('paw')}去看小猫</a></div></section>`;
      const locked = session.feedback === 'correct';
      const title = spell ? `${question.meaning ? '看中文' : '听读音'}，默写单词` : `听一听，选出正确的${subject === 'chinese' ? '字' : '单词'}`;
      const tryAgain = question.meaning ? '还不对，再想想这个意思。' : '还不对，再听一次试试看。';
      return `${warning()}<section class="panel lang-panel lang-question" aria-labelledby="lang-title"><header class="page-heading"><div class="lang-question-head">
        ${kicker(subject, name)}<span class="description">第 ${session.index + 1} / ${session.queue.length} 题</span></div>
        <h1 id="lang-title" tabindex="-1">${title}</h1></header>
        ${question.meaning ? `<div class="lang-meaning-strip"><span class="description">中文释义</span><strong>${esc(question.meaning)}</strong></div>`
          : `<div class="lang-audio-strip">${listen('listen', '播放声音')}<p id="lang-audio-status" class="lang-hint" role="status">${session.listened ? '可以再听一遍。' : '先听一遍，再提交答案。'}</p></div>`}
        <form id="lang-answer" data-subject="${subject}">
        ${full ? `<label class="form-field lang-dictation-field">你的答案<input type="text" id="lang-dictation-answer" name="answer" lang="en" value="${esc(session.value)}"
          inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" maxlength="24" placeholder="输入英文单词"${locked ? ' readonly' : ''}></label>`
          : spell ? `<p class="lang-hint">先用提示字母练一遍，再用完整键盘测一测。</p><div class="lang-spelled" id="lang-spelled" lang="en" aria-live="polite" aria-label="已经拼出的字母">${esc(session.value.padEnd(question.row.word.length, '·'))}</div>
          <div class="lang-keyboard" aria-label="字母键盘">${question.keys.map(key => btn('letter', key,
            ` data-letter="${key}" lang="en"${locked ? ' disabled' : ''}`)).join('')}${btn('backspace', '退格', locked ? ' disabled' : '')}</div>`
          : `<div class="lang-choices" role="group" aria-label="选一个答案">${question.choices.map(word => btn('pick', esc(word),
            ` data-word="${esc(word)}" lang="${data.subjects[subject].lang}" aria-pressed="${session.value === word}"${locked ? ' disabled' : ''}`)).join('')}</div>`}
        <p id="lang-feedback" class="lang-feedback" role="status" data-result="${session.feedback}">${locked ? '答对啦！' : session.feedback === 'incorrect' ? tryAgain : ''}${session.progress ? ` ${session.progress}` : ''}</p>
        ${session.revealed || (locked && subject === 'chinese') ? `<div class="lang-reveal">正确答案：<strong lang="${data.subjects[subject].lang}">${esc(question.row.word)}</strong>${subject === 'chinese' ? pinyin(question.row.word) : ''}</div>` : ''}
        <div class="button-row lang-actions">
          ${locked ? btn('next', '下一题', '', 'primary') : `<button class="button primary" type="submit"${canSubmit(question) ? '' : ' disabled'}>${icon('check')}提交答案</button>
            ${!session.revealed && session.wrong ? btn('reveal', '看答案') : ''}${btn('next', '跳过', '', 'quiet')}`}
          ${btn('book', '回错题本')}
        </div></form></section>`;
    }

    let previewId;
    function previewView(subject) {
      const row = store.read().find(row => row.id === previewId);
      if (!row) return listView(subject);
      const canCorrect = Object.values(row.skills).some(skill => skill.status === 'pending');
      const correctButton = canCorrect ? btn('correct-preview', '已订正', '', 'primary') : '';
      const testButtons = data.subjects[subject].modes.filter(mode => data.canAssess(row, mode)).map(mode => testButton(subject, mode, row.id)).join('');
      const back = btn('back-to-log', `${icon('arrow')}返回`, ' aria-label="返回错题清单"', 'word-card-back size-middle touch-control');
      if (subject === 'chinese') return `<section class="panel lang-panel word-card hanzi-card" data-hanzi-card data-word="${esc(row.word)}" aria-labelledby="hanzi-card-title">
        <header class="word-card-head"><div class="word-card-title"><h1 id="hanzi-card-title" tabindex="-1">${esc(row.word)}</h1>${kicker(subject, '语文 · 生字卡')}</div>${back}</header>
        <div class="hanzi-card-grid"><div class="hanzi-drawing">
          <div class="hanzi-board" role="img" aria-label="${esc(row.word)}的米字格"><span aria-hidden="true">${esc(row.word)}</span></div>
          <p class="lang-hint" data-stroke-fallback>正在读取笔顺……</p>
          <div class="button-row hanzi-controls size-small" role="group" aria-label="笔顺控制" hidden>
            <button class="button quiet touch-control" type="button" data-stroke="play">播放</button>
            <button class="button quiet touch-control" type="button" data-stroke="prev">上一笔</button><button class="button quiet touch-control" type="button" data-stroke="next">下一笔</button>
          </div></div><div class="hanzi-card-info">
          <h2>拼音与用法</h2><div class="hanzi-pronunciations" data-hanzi-readings>正在查拼音……</div>
          <dl class="hanzi-meta" hidden></dl>
          ${row.spoken ? `<p class="lang-hint">录入的词组：${esc(row.spoken)}</p>${listen('hear-preview', '试听词组')}` : ''}
          <p id="lang-audio-status" class="lang-hint" role="status" data-audio-errors-only></p><audio data-hanzi-audio preload="none"></audio>
        </div></div>
        <div class="button-row word-card-actions">
          ${correctButton}${testButtons}${btn('back-to-log', '回错题本')}${removeButton(row)}
        </div></section>`;
      const display = row.word === 'i' ? 'I' : row.word;
      return `<section class="panel lang-panel word-card english-card" data-english-word="${esc(row.word)}" aria-labelledby="english-card-title">
        <header class="word-card-head"><div class="word-card-title"><h1 id="english-card-title" tabindex="-1"><span lang="en">${esc(display)}</span><span data-english-summary hidden> - <span data-english-common></span></span></h1>
          <span class="tag subject-en" data-english-summary-label hidden>常见释义</span></div>${back}</header>
        <div class="english-pronunciation" role="group" aria-label="英式与美式发音">
          ${Object.entries(englishAccents).map(([locale, title]) => `<div class="english-accent" data-english-accent="${locale}">
            ${btn('hear-preview', `<span aria-hidden="true">${title[0]}</span><span data-english-ipa></span>${icon('sound')}`, ` data-locale="${locale}" aria-label="听${title}发音" title="正常速度"`, 'english-ipa')}
            ${btn('hear-preview', '<span aria-hidden="true">慢</span>' + icon('sound'), ` data-locale="${locale}" data-slow aria-label="${title}慢速播放（0.8 倍）" title="0.8 倍速"`, 'english-slow')}
          </div>`).join('')}
        </div>
        <p id="lang-audio-status" class="lang-hint english-audio-status" role="status" data-audio-errors-only></p>
        <div class="english-meanings">
          <p class="lang-hint" data-english-dict-status role="status">正在查本地词典……</p>
          <ul class="english-senses" data-english-meanings aria-label="词性与释义" hidden></ul>
          <section class="english-detail" data-detail="examples"><h2>例句</h2><div data-english-examples class="english-detail-body"></div></section>
          <section class="english-detail" data-detail="phrases"><h2>词组</h2><div data-english-phrases class="english-detail-body"></div></section>
          <section class="english-detail" data-detail="forms"><h2>变形</h2><dl data-english-forms class="english-forms"></dl></section>
          <div class="english-dict-note description">
            <span data-english-online-status role="status"></span>
            ${btn('online-dictionary', '重试', ' data-english-online hidden aria-label="重试在线查词"', 'size-small text-primary')}
            <span data-english-attribution hidden>在线补充：<a data-english-online-source target="_blank" rel="noopener noreferrer" lang="en">Wiktionary</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" lang="en">CC BY-SA 4.0</a></span>
          </div>
        </div>
        <div class="button-row word-card-actions">
          ${correctButton}${testButtons}${btn('back-to-log', '回错题本')}${removeButton(row)}
        </div>
      </section>`;
    }

    function view(subject) {
      return ({ book: listView, add: addView, dictation: dictationView, round: questionView, preview: previewView })[screen](subject);
    }
    function repaint(subject, selector) {
      render(subject);
      if (selector) main.querySelector(selector)?.focus({ preventScroll: true });
    }
    function showBookHeading(id) {
      const heading = main.querySelector(`#${id}`);
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'start' });
    }
    function resetQuestion() {
      Object.assign(session, { value: '', listened: false, wrong: false, revealed: false, feedback: '', progress: '' });
    }
    function canSubmit(question) {
      return question && session.value.trim() && (question.meaning || session.listened) && session.feedback !== 'correct';
    }
    function questionFocus(question) {
      if (!question) return '#lang-finished-title';
      if (question.meaning || session.listened) return question.independent ? dictationInput : '#lang-title';
      return '.lang-listen';
    }
    function startRound(subject, mode, queue, { testMode = false, targetId } = {}) {
      stopSpeech();
      session = { queue, mode, testMode, targetId, index: 0, correct: 0, independent: 0, passed: 0 };
      resetQuestion(); screen = 'round';
      repaint(subject, questionFocus(queue[0])); window.scrollTo(0, 0);
    }
    async function startDictation(button, { testMode = false, targetId } = {}) {
      const full = testMode || button.dataset.key === 'full';
      const rows = store.read();
      const previous = !testMode && session?.mode === 'spell' ? new Set(session.queue.map(item => item.row.id)) : null;
      const queue = data.dictationRound(previous ? rows.filter(row => previous.has(row.id)) : rows, full, Math.random, { exam: testMode, targetId });
      const status = main.querySelector('[data-dictation-status]');
      if (!queue.length) { toast(testMode ? '请先订正这一项，再开始自检。' : '错题本里还没有可默写的单词。'); return; }
      if (queue.some(question => question.useMeaning)) {
        const buttons = button.closest('section').querySelectorAll('[data-lang-action="start-dictation"], [data-lang-action="start-test"]');
        for (const choice of buttons) choice.disabled = true;
        if (status) status.textContent = '正在准备默写题…';
        const dictionary = window.NotebookEnglishDictionary;
        const meanings = await Promise.all(queue.map(question => dictionary.dictationMeaning(question.row.word)));
        if (!button.isConnected) return;
        queue.forEach((question, i) => {
          // Use audio when the Chinese cue is missing or shared by another word in this round.
          if (question.useMeaning && meanings[i] && meanings.indexOf(meanings[i]) === meanings.lastIndexOf(meanings[i])) question.meaning = meanings[i];
        });
      }
      startRound('english', 'spell', queue, { testMode, targetId });
    }
    function showError(form, error) {
      const feedback = form.querySelector('.error');
      feedback.hidden = false;
      feedback.textContent = error.message;
    }
    function fromForm(form) {
      return data.entry(form.dataset.subject, form.elements.word.value, form.elements.spoken?.value);
    }
    function inspectSpelling(form) {
      const input = form.elements.word;
      const word = input.value.normalize('NFKC').trim().toLowerCase();
      const cached = spellingChecks.get(form);
      if (cached?.word === word) return cached.result;
      const status = form.querySelector('#english-spelling-status');
      const suggestions = form.querySelector('[data-spelling-suggestions]');
      const save = form.querySelector('[type="submit"]');
      const show = (text, state, valid, options = []) => {
        status.textContent = text;
        status.dataset.state = state;
        input.setAttribute('aria-invalid', String(state === 'invalid'));
        save.disabled = !valid;
        suggestions.replaceChildren(...options.map(option => {
          const candidate = document.createElement('button');
          candidate.type = 'button'; candidate.className = 'button'; candidate.lang = 'en';
          candidate.dataset.langAction = 'spelling-choice'; candidate.dataset.word = option;
          candidate.textContent = option;
          return candidate;
        }));
        suggestions.hidden = !options.length;
      };
      const request = { word };
      spellingChecks.set(form, request);
      const current = () => form.isConnected && spellingChecks.get(form) === request;
      if (!word || !/^[a-z]{1,24}$/u.test(word)) {
        show(word ? '请输入 1～24 个英文字母，不带空格。' : '输入后自动检查拼写，支持英式和美式。', word ? 'invalid' : '', false);
        return request.result = Promise.resolve(false);
      }
      show('正在检查拼写……', '', false);
      return request.result = window.NotebookEnglishSpelling.check(word).then(({ valid, suggestions: options }) => {
        if (!current()) return false;
        show(valid ? '拼写已通过，可以保存。' : options.length ? '这个拼写没通过。你想写的是哪个？' : '词表中没有这个词，请对照课本检查拼写。',
          valid ? 'valid' : 'invalid', valid, options);
        return valid;
      }).catch(error => {
        if (current()) { spellingChecks.delete(form); show(error.message, '', false); }
        return false;
      });
    }
    function refreshAnswer() {
      const form = main.querySelector('#lang-answer');
      if (!form || session.feedback === 'correct') return;
      const question = session.queue[session.index];
      const spelled = form.querySelector('#lang-spelled');
      if (spelled) spelled.textContent = session.value.padEnd(question.row.word.length, '·');
      for (const choice of form.querySelectorAll('[data-word]')) choice.setAttribute('aria-pressed', String(choice.dataset.word === session.value));
      form.querySelector('[type="submit"]').disabled = !canSubmit(question);
    }
    function leave({ keepFilter = false } = {}) {
      stopSpeech(); window.NotebookHanzi.unmount();
      screen = 'book'; session = null; previewId = undefined;
      if (!keepFilter) logFilter = 'all';
    }

    main.addEventListener('input', event => {
      const form = event.target.form;
      if (form?.id === 'lang-answer' && event.target.matches(dictationInput)) {
        session.value = event.target.value;
        refreshAnswer();
        return;
      }
      if (form?.id !== 'lang-add' || !['word', 'spoken'].includes(event.target.name)) return;
      form.querySelector('.error').hidden = true;
      stopSpeech(); form.querySelector('#lang-audio-status').textContent = '';
      if (form.dataset.subject === 'english') inspectSpelling(form);
      else form.querySelector('[type="submit"]').disabled = !form.elements.word.value.trim();
    });

    main.addEventListener('click', async event => {
      const button = event.target.closest('[data-lang-action]');
      if (!button || button.disabled) return;
      const action = button.dataset.langAction;
      const subject = button.closest('[data-lang-subject]')?.dataset.langSubject;
      if (action === 'export') return download(store.export(), `语英错题备份-${today()}.json`);
      if (!activeSubject(subject)) return;
      const question = session?.queue[session.index];
      switch (action) {
        case 'show-practice': showBookHeading('lang-practice-title'); break;
        case 'show-log': {
          const filter = button.dataset.key ?? 'all';
          if (filter !== logFilter) { logFilter = filter; repaint(subject); }
          showBookHeading('lang-log-title'); break;
        }
        case 'filter-log': {
          const filter = button.dataset.key;
          if (filter !== logFilter && Object.hasOwn(logFilters, filter)) {
            logFilter = filter;
            repaint(subject, `[data-lang-action="filter-log"][data-key="${filter}"]`);
          }
          break;
        }
        case 'add': screen = 'add'; repaint(subject, '[name="word"]'); window.scrollTo(0, 0); break;
        case 'spelling-choice': {
          const form = button.form;
          form.elements.word.value = button.dataset.word;
          form.elements.word.dispatchEvent(new Event('input', { bubbles: true }));
          form.elements.word.focus();
          break;
        }
        case 'book': leave(); repaint(subject, '#lang-book-title'); window.scrollTo(0, 0); break;
        case 'back-to-log': leave({ keepFilter: true }); repaint(subject); showBookHeading('lang-log-title'); break;
        case 'dictation': screen = 'dictation'; repaint(subject, '#lang-title'); window.scrollTo(0, 0); break;
        case 'start-dictation': if (subject === 'english') await startDictation(button); break;
        case 'start-test': {
          const mode = button.dataset.mode, targetId = button.dataset.id, rows = store.read();
          if (mode === 'spell' && subject === 'english') { await startDictation(button, { testMode: true, targetId }); break; }
          const options = { exam: true, targetId };
          const queue = data.round(rows, subject, mode, Math.random, options);
          if (queue.length) startRound(subject, mode, queue, { testMode: true, targetId });
          else toast('请先订正这一项，再开始自检。');
          break;
        }
        case 'start': {
          const mode = button.dataset.mode;
          const queue = data.round(store.read(), subject, mode);
          if (!queue.length) {
            main.querySelector('#lang-book-message').textContent = `还没有足够的错题出选择题。可以先录入，或点下面的「${previewLabel(subject)}」听一听。`;
            return;
          }
          startRound(subject, mode, queue); break;
        }
        case 'audition': {
          const form = button.closest('form');
          try {
            const { word, spoken } = fromForm(form);
            if (subject === 'english' && !(await inspectSpelling(form))) return;
            if (!form.isConnected || fromForm(form).word !== word) return;
            form.querySelector('.error').hidden = true; speak(subject, spoken || word);
          }
          catch (error) { showError(form, error); }
          break;
        }
        case 'listen':
          if (question) speak(subject, question.row.spoken || question.row.word, () => {
            session.listened = true; refreshAnswer();
            if (question.independent && document.activeElement === button) main.querySelector(dictationInput)?.focus();
          });
          break;
        case 'pick': session.value = button.dataset.word; refreshAnswer(); break;
        case 'letter':
          if (session.value.length < question.row.word.length) session.value += button.dataset.letter;
          refreshAnswer(); break;
        case 'backspace': session.value = session.value.slice(0, -1); refreshAnswer(); break;
        case 'reveal':
          session.revealed = true; session.value = '';
          repaint(subject, questionFocus(question)); break;
        case 'next':
          stopSpeech(); session.index++; resetQuestion(); repaint(subject, questionFocus(session.queue[session.index]));
          if (session.mode === 'spell') window.scrollTo(0, 0);
          break;
        case 'preview':
          previewId = button.dataset.id; screen = 'preview';
          repaint(subject, subject === 'chinese' ? '#hanzi-card-title' : '#english-card-title'); window.scrollTo(0, 0); break;
        case 'remove': {
          const row = store.read().find(item => item.id === button.dataset.id && item.subject === subject);
          if (!row) return;
          stopSpeech();
          confirmRemoval(row.word, button, () => {
            const removed = store.remove(row.id);
            leave(); repaint(subject); showBookHeading('lang-log-title');
            toast(!removed ? '这条错题已不在清单里。' : store.temporary ? '已在当前页移除，但本机保存失败。' : '已删除错题。');
          });
          break;
        }
        case 'hear-preview': {
          const row = store.read().find(row => row.id === previewId);
          const accent = subject === 'english' && Object.hasOwn(englishAccents, button.dataset.locale) ? button.dataset.locale : undefined;
          if (row) speak(subject, row.spoken || row.word, undefined, accent, Object.hasOwn(button.dataset, 'slow') ? .8 : 1);
          break;
        }
        case 'hear-dictionary':
          if (subject === 'english' && button.dataset.text) speak(subject, button.dataset.text);
          break;
        case 'online-dictionary':
          if (subject === 'english') window.NotebookEnglishDictionary.enrich(button.closest('[data-english-word]'));
          break;
        case 'correct-preview': {
          const modes = store.correctPending(previewId);
          if (!modes.length) break;
          stopSpeech(); repaint(subject, subject === 'chinese' ? '#hanzi-card-title' : '#english-card-title');
          toast('已订正，可以去考试自检。'); break;
        }
      }
    });

    main.addEventListener('submit', async event => {
      const form = event.target;
      const subject = form.dataset.subject;
      if (form.id === 'lang-add') {
        event.preventDefault();
        try {
          const original = form.elements.word.value;
          if (subject === 'english' && !(await inspectSpelling(form))) return;
          if (!form.isConnected || original !== form.elements.word.value) return;
          const corrected = new FormData(form).getAll('corrected');
          store.add(fromForm(form), corrected);
          leave(); repaint(subject); showBookHeading('lang-log-title');
          toast(data.subjects[subject].skills.every(mode => corrected.includes(mode)) ? '已保存为已订正' : '已保存，未勾选的项目待复习');
        }
        catch (error) { showError(form, error); }
      } else if (form.id === 'lang-answer') {
        event.preventDefault();
        const question = session?.queue[session.index];
        if (!canSubmit(question)) return;
        const correct = (question.independent ? normalizeSpelling(session.value) : session.value) === question.row.word;
        const independent = !session.wrong && !session.revealed && (question.mode !== 'spell' || question.independent);
        const outcome = store.mark(question.row.id, question.mode, correct ? independent ? 'independent' : 'guided' : 'incorrect', question.exam && !session.wrong);
        session.progress = outcome != null ? assessment.feedback(outcome)
          : correct && question.independent && !question.exam ? '这个词先记为已订正，下轮独立答对才计通过。'
          : correct && question.exam && !independent ? '这次只算订正，请开启新一轮。' : '';
        if (correct) {
          session.correct++;
          if (independent) session.independent++;
          if (outcome) session.passed++;
        } else session.wrong = true;
        session.feedback = correct ? 'correct' : 'incorrect';
        stopSpeech(); repaint(subject, correct ? '[data-lang-action="next"]' : questionFocus(question));
      } else if (form.id === 'lang-import') {
        event.preventDefault();
        try {
          const file = form.elements.file.files[0];
          if (!file || file.size > 2 * 1024 * 1024) throw new Error('请选择 2 MB 以内的语英错题 JSON。');
          const payload = JSON.parse(await file.text());
          if (!form.isConnected) return;
          const count = store.import(payload);
          render('backup'); toast(`已合并 ${count} 条语英错题${store.temporary ? '（暂未保存）' : ''}`);
        } catch (error) { if (form.isConnected) showError(form, error instanceof SyntaxError ? new Error('无法读取 JSON，请选择有效的备份文件。') : error); }
      }
    });

    function backupView() {
      return `<section class="section" aria-labelledby="lang-backup-title"><div class="section-heading"><div class="section-title">
        <span class="heading-icon subject-zh">${icon('box')}</span><h2 id="lang-backup-title">语文 · 英语错题备份</h2></div></div>${warning()}
        <div class="backup-grid"><div class="panel"><h3 class="explain-lead">导出语英错题</h3><p>一起保存语文和英语的错题内容、复习进度。</p>
        <div class="button-row">${btn('export', `${icon('download')}导出语英错题 JSON`)}</div></div>
        <form class="panel" id="lang-import"><h3 class="explain-lead">导入语英错题</h3><p id="lang-import-instructions">选择之前导出的文件。导入会合并错题，不影响数学或小猫。</p><div class="button-row">
        <input class="import-file" type="file" name="file" accept=".json,application/json" aria-label="选择语英错题备份" aria-describedby="lang-import-instructions" required>
        <button class="button" type="submit">${icon('upload')}读取语英错题</button></div><p class="error" role="alert" hidden></p></form></div></section>`;
    }
    return { view: subject => `<div class="language-page" data-lang-subject="${subject}">${view(subject)}</div>`,
      mount(subject) {
        if (subject === 'chinese') window.NotebookHanzi.mount(main, playReading);
        else if (subject === 'english') {
          if (!englishVoicesPrimed) {
            englishVoicesPrimed = true;
            // On some browsers the first request just starts populating the voice list.
            try { window.speechSynthesis?.getVoices(); } catch { /* Some device voices are unavailable. */ }
          }
          window.NotebookEnglishDictionary.mount(main);
        }
      }, backupView, leave };
  }

  window.NotebookLanguage = { create, activeSubject };
})();
