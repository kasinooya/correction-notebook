(() => {
  'use strict';

  const topics = [
    { id: 'calc', label: '加减计算', title: '20 以内两步计算', tone: 'sage', icon: 'pen',
      description: '先找到空格在哪里，再从已知的一边往回想。', chips: ['从左往右', '反向推算', '代回检查'],
      steps: [ ['先看方框', '方框在开头时，可以从得数倒着走。'], ['加减反过来', '倒着走时，原来加几就减几，原来减几就加几。'], ['填回去算', '把答案放回算式，看看等号两边是不是一样。'] ],
      question: '□－4＋3＝12，方框里应该填几？', answer: '13。', hint: '从 12 倒着走：12－3＝9，9＋4＝13。检验：13－4＋3＝12。' },
    { id: 'reading', label: '读题理解', title: '读题三步法', tone: 'amber', icon: 'light',
      description: '“还缺”不是“已经有”，先说清题目在问什么。', chips: ['圈问题', '找条件', '说关系'],
      steps: [ ['圈问题', '说一遍要算的是“一共”“还剩”，还是“够不够”。'], ['找条件', '找出有用的数字和单位。不确定的数字先别急着写进算式。'], ['说关系', '先把数量关系说清楚，再列式；最后用一句话读出答案。'] ],
      question: '桌上有一些贴纸。先送给同学 6 张，又送了 7 张，一共送了几张？', answer: '13 张。', hint: '问的是一共送了多少，合在一起是 6＋7＝13。“一些”不用来列式。' },
    { id: 'numbers', label: '数的认识', title: '十位、个位和数的顺序', tone: 'slate', icon: 'home',
      description: '左边数几个十，右边数几个一。', chips: ['数的组成', '相邻数', '比大小'],
      steps: [ ['看数位', '例如 16 表示 1 个十和 6 个一。'], ['找邻居', '比它小 1 的是前一个数，比它大 1 的是后一个数。'], ['比大小', '先比十位，十位相同才比个位；10 比每个一位数都大。'] ],
      question: '18 和 16 谁大？把 9、18、16 从大到小排列。', answer: '18＞16＞9。', hint: '18 和 16 的十位都是 1，再比个位。9 是一位数，比它们都小。' },
    { id: 'position', label: '排队与位置', title: '画圈圈解决排队题', tone: 'mint', icon: 'list',
      description: '先把题目点名的人标出来，再数谁该算进去。', chips: ['标出自己', '数左右', '不数两端'],
      steps: [ ['画一排圈', '用不同的颜色标出题目点名的人。'], ['区分第几个与前面几个', '排第 5，前面有 4 人；问左边或右边，不数自己。'], ['只数中间', '问两人之间有几个，两头的人都不数。'] ],
      question: '一排小朋友中，小南排第 4，小北排第 11。他们中间有几人？', answer: '11－4－1＝6（人）。', hint: '从第 5 数到第 10，一共 6 人。第 4 和第 11 都不数。' },
    { id: 'logic', label: '规律与推理', title: '找出多出来的那一个', tone: 'violet', icon: 'target',
      description: '把相同的部分划出来，看看还差什么。', chips: ['观察差别', '先求一个', '检查规律'],
      steps: [ ['找相同', '把两条算式里相同的图形圈在一起。'], ['找不同', '看哪一行多出一个图形，用两个得数相减。'], ['代回验证', '把求出来的数代回题目，每个等式都要算对。'] ],
      question: '△＋○＝7，△＋○＋○＝12。△ 和 ○ 各表示几？', answer: '○＝5，△＝2。', hint: '第二行多了一个 ○，12－7＝5。再算 7－5＝2。' }
  ];
  const byTopic = Object.fromEntries(topics.map(topic => [topic.id, topic]));
  const statusText = { pending: '待复习', mastered: '已掌握', verify: '待核对' };
  const routes = { overview: '错题总览', garden: '知识园地', practice: '错题重练', analysis: '错题分析', backup: '数据备份' };
  const fields = { title: 90, question: 1200, answer: 800, hint: 1000, source: 110, note: 280 };
  const maxRecords = 500;
  const paperPrefix = 'data:image/webp;base64,';
  const paperBudget = 1400000; // Keep inline pictures within the browser storage budget.
  const pageSize = 8;
  const data = window.NOTEBOOK_DATA ?? { edition: 'demo', records: [] };
  const local = data.edition === 'local';
  const key = `little-math-notebook.${local ? 'local' : 'demo'}.v1`;
  const main = document.getElementById('main-content');
  const dialog = document.getElementById('dialog');
  const dialogContent = document.getElementById('dialog-content');
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const each = (selector, callback, scope = document) => scope.querySelectorAll(selector).forEach(callback);
  const owns = (object, value) => typeof value === 'string' && Object.hasOwn(object, value);
  const esc = (value = '') => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  const shortDate = iso => `${Number(iso.slice(5, 7))} 月 ${Number(iso.slice(8, 10))} 日`;
  const today = () => {
    const date = new Date();
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  };

  function validatePaper(paper, fail) {
    if (!paper || typeof paper !== 'object' || typeof paper.src !== 'string' || !paper.src.startsWith(paperPrefix)
        || paper.src.length > 150000 || ![paper.width, paper.height].every(size => Number.isInteger(size) && size > 0 && size <= 2500)
        || !Number.isInteger(paper.page) || paper.page < 1 || paper.page > 999
        || typeof paper.text !== 'string' || !paper.text.trim() || paper.text.length > 1200
        || typeof (paper.scope ?? '') !== 'string' || (paper.scope ?? '').length > 280) fail();
    const contents = paper.src.slice(paperPrefix.length);
    if (contents.length < 20 || contents.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(contents)) fail();
    const header = atob(contents.slice(0, 16));
    if (header.slice(0, 4) !== 'RIFF' || header.slice(8, 12) !== 'WEBP') fail();
    return { src: paper.src, width: paper.width, height: paper.height, page: paper.page, text: paper.text.trim(), scope: (paper.scope ?? '').trim() };
  }

  function validate(input) {
    if (!Array.isArray(input) || input.length > maxRecords) throw new Error(`最多保存 ${maxRecords} 道题。`);
    const ids = new Set();
    let paperSize = 0;
    return input.map((item, index) => {
      const fail = () => { throw new Error(`第 ${index + 1} 道题格式不正确。`); };
      if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(item.id)
          || ids.has(item.id) || !validDate(item.date) || !owns(byTopic, item.category)) fail();
      const status = item.status ?? 'pending';
      if (!owns(statusText, status)) fail();
      ids.add(item.id);
      const record = { id: item.id, date: item.date, category: item.category, status };
      for (const [name, limit] of Object.entries(fields)) {
        const raw = item[name] ?? '';
        if (typeof raw !== 'string' || raw.length > limit || (['title', 'question', 'answer'].includes(name) && !raw.trim())) fail();
        record[name] = raw.trim();
      }
      if (item.paper != null) {
        record.paper = validatePaper(item.paper, () => { throw new Error(`第 ${index + 1} 道题的原题图格式不正确。`); });
        paperSize += record.paper.src.length;
        if (paperSize > paperBudget) throw new Error('原题图总大小超出本地保存上限。');
      }
      return record;
    });
  }

  function supplement(current, seed) {
    const papers = new Map(seed.filter(item => item.paper).map(item => [item.id, item.paper]));
    let count = 0;
    const next = current.map(item => {
      const paper = !item.paper && papers.get(item.id);
      if (!paper) return item;
      count++;
      return { ...item, paper };
    });
    return { next, count };
  }

  function mergeBackup(current, incoming) {
    const ids = new Set(current.map(item => item.id));
    const missing = incoming.filter(item => !ids.has(item.id));
    // A full real-question backup can replace untouched starter examples. Any
    // existing work on examples and all user-created questions are retained.
    const defaults = new Map(local ? [] : validate(data.records).map(item => [item.id, JSON.stringify(item)]));
    const includesRealQuestions = incoming.some(item => !item.id.startsWith('demo-'));
    const incomingIds = new Set(incoming.map(item => item.id));
    const upgrade = supplement(current, incoming);
    const kept = upgrade.next.filter(item => !includesRealQuestions || incomingIds.has(item.id) || defaults.get(item.id) !== JSON.stringify(item));
    return { next: [...kept, ...missing], added: missing.length, pictures: upgrade.count, removedDemos: current.length - kept.length };
  }

  let storageError = '';
  function load() {
    const seed = validate(data.records);
    let current = seed;
    try {
      const saved = localStorage.getItem(key);
      const archiveKey = local && validDate(data.backfillBefore) ? `${key}.archive-before-${data.backfillBefore}` : '';
      const needsArchive = archiveKey && localStorage.getItem(archiveKey) === null;
      if (saved !== null) {
        current = validate(JSON.parse(saved));
        const upgrade = local ? supplement(current, seed) : { count: 0 };
        let next = upgrade.next ?? current;
        let changed = upgrade.count > 0;
        if (needsArchive) {
          const kept = next.filter(item => item.date >= data.backfillBefore);
          const archived = next.filter(item => item.date < data.backfillBefore);
          localStorage.setItem(archiveKey, JSON.stringify(archived));
          changed = changed || archived.length > 0;
          next = kept;
        }
        current = next;
        if (!changed) return current;
      } else if (needsArchive) {
        localStorage.setItem(archiveKey, JSON.stringify([]));
      }
      localStorage.setItem(key, JSON.stringify(current));
    } catch {
      storageError = '无法读取或写入本地存储。本次修改仅在当前页面有效，请在关闭前导出备份。';
    }
    return current;
  }

  let records = load();
  let route;
  let filters = { status: 'all', q: '', category: 'all', limit: pageSize };
  let practice = null;
  let modalTrigger;
  let toastTimer;

  function toast(text) {
    const box = $('#toast');
    box.textContent = text;
    box.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('visible'), 3200);
  }

  function save(next, message) {
    records = next;
    if (!storageError) {
      try { localStorage.setItem(key, JSON.stringify(next)); }
      catch { storageError = '本地存储写入失败。本次修改仅在当前页面有效，请在关闭前导出备份。'; }
    }
    toast(storageError ? `${message}（当前页面，建议立即导出备份）` : message);
  }

  function counts(items = records) {
    const result = { all: items.length, pending: 0, mastered: 0, verify: 0, rate: '—' };
    for (const item of items) result[item.status]++;
    if (result.all > result.verify) result.rate = `${Math.round(result.mastered * 100 / (result.all - result.verify))}%`;
    return result;
  }

  function ordered() { return [...records].sort((a, b) => b.date.localeCompare(a.date)); }
  const categoryOptions = (selected, all = false) => (all ? `<option value="all">全部考点</option>` : '') + topics.map(topic =>
    `<option value="${topic.id}"${topic.id === selected ? ' selected' : ''}>${topic.label}</option>`).join('');
  const tag = id => `<span class="tag ${byTopic[id].tone}">${byTopic[id].label}</span>`;
  const sectionTitle = (title, glyph, id) => `<div class="section-title"><span class="heading-icon sage">${icon(glyph)}</span><h2 id="${id}">${title}</h2></div>`;
  const pageHeading = (title, desc, glyph) => `<header class="page-heading"><span class="eyebrow">${icon(glyph)}一年级上学期</span><h1>${title}</h1><p>${desc}</p></header>`;
  const paperImage = (item, lazy = false) => `<img class="paper-image" src="${item.paper.src}" width="${item.paper.width}" height="${item.paper.height}" alt="${esc(item.title)}：原卷题区"${lazy ? ' loading="lazy"' : ''}>`;

  function questionView(item, practice = false) {
    if (!item.paper) return `<p class="${practice ? 'practice-question ' : ''}long-text">${esc(item.question)}</p>`;
    return `<figure class="paper-card" aria-label="原卷题目">
        <figcaption class="paper-caption"><div><strong>原卷题目</strong><span>${item.source ? `${esc(item.source)} · ` : ''}第 ${item.paper.page} 页</span></div>
          <button class="button" data-action="view-paper" data-key="${item.id}">${icon('zoom')}放大原题</button></figcaption>
        <div class="paper-sheet">${paperImage(item, !practice)}</div>
        ${item.paper.scope ? `<p class="paper-scope">${esc(item.paper.scope)}</p>` : ''}
        <details class="paper-text"><summary>查看文字题干</summary><p class="long-text">${esc(item.paper.text)}</p></details>
      </figure>`;
  }

  function stats() {
    const c = counts();
    return `<div class="stats" aria-label="错题统计">${[
      ['all', '收录错题', 'list', 'sage'], ['pending', '待复习', 'clock', 'amber'],
      ['mastered', '已掌握', 'check', 'mint'], ['rate', '掌握率', 'target', 'slate']
    ].map(([id, label, glyph, tone]) => {
      const content = `<span class="stat-icon ${tone}">${icon(glyph)}</span><span class="stat-copy"><strong class="stat-value">${c[id]}</strong><span class="stat-label">${label}</span></span>`;
      return id === 'rate' ? `<a href="#analysis" class="stat" title="查看掌握率计算口径">${content}</a>`
        : `<button class="stat" data-action="stat" data-key="${id}">${content}</button>`;
    }).join('')}</div>`;
  }

  function knowledgeCard(topic) {
    return `<button class="knowledge" data-action="topic" data-key="${topic.id}">
      <span class="knowledge-top"><span class="stat-icon ${topic.tone}">${icon(topic.icon)}</span><strong class="knowledge-title">${topic.title}</strong>${icon('chevron')}</span>
      <span class="knowledge-description">${topic.description}</span><span class="chips">${topic.chips.map(chip => `<span class="chip ${topic.tone}">${chip}</span>`).join('')}</span>
    </button>`;
  }

  function overview() {
    const c = counts();
    return `<section class="hero" aria-labelledby="hero-title">
      <img class="hero-art" src="notebook.svg" alt="" width="394" height="240">
      <div class="hero-copy"><span class="eyebrow">${icon('leaf')} 一年级上学期 · 数学</span>
        <h1 id="hero-title">数学错题本</h1><p>把做错的题弄明白，下次就做对。</p>
        <div class="hero-actions"><button class="button primary" data-action="add">${icon('plus')}录入错题</button><button class="button ghost" data-action="start">${icon('play')}开始复习</button></div>
      </div>
    </section>
    ${stats()}
    <section class="section" aria-labelledby="garden-heading"><div class="section-heading">
      ${sectionTitle('数学知识园地', 'leaf', 'garden-heading')}<a class="text-link" href="#garden">查看全部知识 ${icon('arrow')}</a>
    </div><div class="garden-grid">${topics.slice(0, 2).map(knowledgeCard).join('')}</div></section>
    <section class="section" id="mistakes" aria-labelledby="list-heading"><div class="section-heading">
      ${sectionTitle('错题清单', 'list', 'list-heading')}<p class="section-side">按记录日期倒序</p>
    </div><div class="notebook">
      <div class="notebook-tools"><div class="tabs" role="group" aria-label="按状态筛选">
        ${Object.entries({ all: '全部', ...statusText }).map(([id, text]) => `<button aria-pressed="${filters.status === id}" data-action="status-filter" data-key="${id}">${text}<span class="count">${c[id]}</span></button>`).join('')}
      </div><div class="filters">
        <label class="control">${icon('search')}<input id="query" type="search" maxlength="90" aria-label="搜索错题" aria-description="可搜索题目、考点或试卷来源" placeholder="搜索错题" value="${esc(filters.q)}"></label>
        <label class="control">${icon('filter')}<select id="category" aria-label="按考点筛选">${categoryOptions(filters.category, true)}</select>${icon('down')}</label>
      </div></div>
      <div class="record-list" id="record-list"></div><div id="list-footer"></div>
    </div></section>`;
  }

  function recordRow(item, i, open, solved) {
    const verified = item.status !== 'verify';
    return `<details class="record" data-record="${item.id}"${open ? ' open' : ''}><summary>
      <span class="record-num">${String(i + 1).padStart(2, '0')}</span>
      <span class="record-main"><span class="record-line">${tag(item.category)}<strong class="record-title">${esc(item.title)}</strong></span>
        <span class="record-meta">${item.source ? `<span>${esc(item.source)}</span>` : ''}<span><time datetime="${item.date}">${shortDate(item.date)}</time></span></span>
      </span><span class="status ${item.status}">${statusText[item.status]}</span>${icon('down')}
    </summary><div class="record-detail">${questionView(item)}
      ${item.note ? `<p class="record-note">${esc(item.note)}</p>` : ''}
      <div class="answer-block long-text" data-answer${solved ? '' : ' hidden'}><strong>参考答案</strong><p>${esc(item.answer)}</p>${item.hint ? `<p>怎么想：${esc(item.hint)}</p>` : ''}</div>
      <div class="button-row">
        ${verified ? `<button class="button primary" data-action="start-one" data-key="${item.id}">${icon('pen')}重做这题</button>` : `<button class="button primary" data-action="confirm-one" data-key="${item.id}">${icon('check')}确认收录</button>`}
        <button class="button" data-action="show-row" aria-expanded="${solved}">${icon('eye')}${solved ? '收起解析' : '查看解析'}</button>
        <button class="button" data-action="edit" data-key="${item.id}">编辑</button>
        <button class="button danger" data-action="delete" data-key="${item.id}">删除</button>
      </div>
    </div></details>`;
  }

  function renderList() {
    const list = $('#record-list');
    if (!list) return;
    const words = filters.q.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const items = ordered().filter(item => (filters.status === 'all' || item.status === filters.status)
      && (filters.category === 'all' || item.category === filters.category)
      && words.every(word => [item.title, item.question, item.paper?.text, item.source, byTopic[item.category].label].join(' ').toLocaleLowerCase().includes(word)));
    const open = new Set([...list.querySelectorAll('.record[open]')].map(row => row.dataset.record));
    const solved = new Set([...list.querySelectorAll('[data-answer]:not([hidden])')].map(answer => answer.closest('details').dataset.record));
    list.innerHTML = items.length ? items.slice(0, filters.limit).map((item, i) => recordRow(item, i, open.has(item.id), solved.has(item.id))).join('')
      : `<div class="empty"><strong>${records.length ? '没有符合条件的错题' : '还没有收录错题'}</strong>${records.length ? '换个关键词或筛选条件试试。' : '从今天做错的一道题开始吧。'}</div>`;
    $('#list-footer').innerHTML = items.length > filters.limit
      ? `<div class="list-footer"><button class="button" data-action="more">加载更多（还有 ${items.length - filters.limit} 道）${icon('down')}</button></div>` : '';
    each('[data-action="status-filter"]', button => button.setAttribute('aria-pressed', String(button.dataset.key === filters.status)), main);
  }

  function garden() {
    return pageHeading('数学知识园地', '从错题里找方法，再做一道同类题试试看。', 'leaf') +
      `<div class="garden-grid">${topics.map(knowledgeCard).join('')}</div>`;
  }

  function analysis() {
    const c = counts();
    return pageHeading('错题分析', '看看哪些考点最需要再练一遍。', 'chart') + `<div class="panel">
      <h2>各考点复习进度</h2><p>已掌握 ${c.mastered} / ${c.all - c.verify} 道。掌握率为 ${c.rate}，不包含待核对的 ${c.verify} 道题。</p>
      <div class="analysis-grid">${topics.map(topic => {
        const count = counts(records.filter(item => item.category === topic.id));
        const total = count.pending + count.mastered;
        return `<div class="analysis-row"><strong>${topic.label}</strong><progress aria-label="${topic.label}：${count.mastered} / ${total} 已掌握" max="${Math.max(1, total)}" value="${count.mastered}"></progress>
          <span>待复习 ${count.pending} 道</span><button class="text-link" data-action="filter-category" data-key="${topic.id}">看错题 ${icon('arrow')}</button></div>`;
      }).join('')}</div>
    </div>`;
  }

  function backup() {
    return pageHeading('数据备份', '记录只保存在当前浏览器和网址下，不需要注册，也不会自动上传。', 'box') + `<div class="panel">
      <h2>导出备份</h2><p>当前共有 ${records.length} 道题，其中 ${records.filter(item => item.paper).length} 道带原题图。导出的文件包含图片、题目、答案和掌握状态，请妥善保管。</p>
      <div class="button-row"><button class="button primary" data-action="export">${icon('download')}导出 JSON</button></div>
    </div><form class="panel" id="import-form">
      <h2>导入备份</h2><p id="import-instructions" class="backup-note">选择 JSON 备份。建议合并：补入缺题和原题图，保留当前题目和掌握状态。只有要恢复成某份备份时才选择替换。</p>
      <div class="button-row"><input class="import-file" type="file" name="file" aria-label="选择错题本备份" aria-describedby="import-instructions" accept=".json,application/json" required>
      <button class="button" type="submit">${icon('upload')}读取备份</button></div><p class="error" role="alert" hidden></p>
    </form>`;
  }

  function practiceView() {
    const heading = pageHeading('错题重练', '先自己做一遍，再看答案。能说清怎么想，就标记掌握。', 'pen');
    const mode = practice.mode;
    const item = mode === 'sample' ? byTopic[practice.ids[practice.index]] : records.find(r => r.id === practice.ids[practice.index]);
    if (!item) {
      const hasSession = practice.ids.length > 0;
      return heading + `<div class="panel practice-shell"><h2>${hasSession ? '这一轮练完啦！' : '暂时没有待复习的题'}</h2>
        <p>${hasSession ? `这一轮已完成 ${practice.finished} 道。${mode === 'sample' ? '同类练习不会改动错题掌握状态。' : '没掌握的题会留到下一轮。'}` : '可以从知识园地挑一道同类题，也可以先录入错题。'}</p>
        <div class="button-row">${counts().pending ? `<button class="button primary" data-action="start">${icon('play')}开始新一轮</button>` : ''}<a class="button" href="#overview">${icon('left')}返回错题总览</a><a class="button" href="#garden">去知识园地</a></div></div>`;
    }
    return heading + `<div class="panel practice-shell">
      <div class="practice-head">${tag(mode === 'sample' ? item.id : item.category)}<span>${mode === 'sample' ? '同类练习' : '错题'} · 第 ${practice.index + 1} / ${practice.ids.length} 道</span></div>
      ${questionView(item, true)}
      <label>我的想法（选填）<textarea id="attempt" maxlength="500" rows="2" placeholder="也可以在练习纸上算一算">${esc(practice.response)}</textarea></label>
      ${practice.revealed ? `<div class="answer-block long-text" id="practice-answer" tabindex="-1"><strong>参考答案</strong><p>${esc(item.answer)}</p>${item.hint ? `<p>怎么想：${esc(item.hint)}</p>` : ''}</div>` : ''}
      <div class="button-row">${!practice.revealed ? `<button class="button primary" data-action="reveal">${icon('eye')}查看答案</button>`
        : mode === 'sample' ? `<button class="button primary" data-action="next-sample">${icon('check')}完成这题</button>`
          : `<button class="button primary" data-action="mark" data-key="mastered">${icon('check')}标记已掌握</button><button class="button" data-action="mark" data-key="pending">${icon('clock')}继续巩固</button>`}
        <button class="text-link" data-action="skip">${icon('arrow')}跳过这题</button>
      </div></div>`;
  }

  function newPractice(ids, mode = 'review') {
    practice = { ids: ids ?? ordered().filter(item => item.status === 'pending').map(item => item.id), mode, index: 0, finished: 0, revealed: false, response: '' };
  }

  function nextQuestion(completed) {
    practice.index++;
    if (completed) practice.finished++;
    practice.revealed = false;
    practice.response = '';
    renderRoute('practice');
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function renderRoute(name) {
    route = name;
    $('#crumb').textContent = routes[name];
    const badge = local && validDate(data.updated) ? `资料更新 · ${shortDate(data.updated)}` : local ? '本地错题' : '演示版 · 原创示例';
    $('#edition').innerHTML = `${icon(local ? 'calendar' : 'book')}<span>${badge}</span>`;
    each('[data-route]', link => link.dataset.route === name ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current'));
    if (name === 'practice' && !practice) newPractice();
    main.innerHTML = (storageError ? `<div class="storage-alert" role="alert">${esc(storageError)}</div>` : '')
      + ({ overview, garden, practice: practiceView, analysis, backup })[name]();
    if (name === 'overview') renderList();
  }

  function go(name) {
    const hash = `#${name}`;
    if (location.hash !== hash) location.hash = hash;
    if (route !== name) {
      renderRoute(name);
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  function filterOverview(change) {
    filters = { ...filters, ...change, limit: pageSize };
    if (route !== 'overview') go('overview');
    $('#query').value = filters.q;
    $('#category').value = filters.category;
    renderList();
    $('#mistakes').scrollIntoView({ block: 'start' });
  }

  function modal(title, content, trigger = document.activeElement, wide = false) {
    modalTrigger = trigger;
    dialog.classList.toggle('wide', wide);
    dialogContent.innerHTML = `<div class="dialog-body"><div class="dialog-head"><h2 id="dialog-title">${title}</h2>
      <button class="icon-button" data-action="close" aria-label="关闭">${icon('close')}</button></div>${content}</div>`;
    if (!dialog.open) dialog.showModal();
  }

  function viewPaper(item, trigger) {
    modal('查看原卷题目', `<div class="paper-view-tools">
      <p>${item.source ? `${esc(item.source)} · ` : ''}第 ${item.paper.page} 页</p>
      <div class="paper-zoom" role="group" aria-label="原题图缩放">
        <button class="button" data-action="zoom-paper" data-key="fit" aria-pressed="true">适合屏幕</button>
        <button class="button" data-action="zoom-paper" data-key="plus" aria-pressed="false">放大</button>
        <button class="button" data-action="zoom-paper" data-key="extra" aria-pressed="false">再放大</button>
      </div></div>
      <div class="paper-viewport" data-zoom="fit" tabindex="0" role="region" aria-label="原卷图片，可滑动查看放大区域">${paperImage(item)}</div>
      <p class="form-note">放大后可上下、左右滑动查看完整题图。</p>`, trigger, true);
  }

  function edit(item) {
    if (!item && records.length >= maxRecords) { toast(`已达到 ${maxRecords} 道题上限，请先备份并整理。`); return; }
    modal(item ? '编辑错题' : '录入错题', `<form id="record-form" class="record-form" data-key="${item?.id ?? ''}">
      <label class="form-field">题目标题<input name="title" maxlength="90" required autofocus value="${esc(item?.title)}" placeholder="例如：还有几个没找到？"></label>
      <div class="field-row"><label class="form-field">考点<span class="select-shell"><select name="category">${categoryOptions(item?.category ?? filters.category)}</select>${icon('down')}</span></label>
      <label class="form-field">记录日期<input type="date" name="date" required value="${item?.date ?? today()}"></label></div>
      <label class="form-field">题干<textarea name="question" maxlength="1200" rows="2" required>${esc(item?.question)}</textarea></label>
      <label class="form-field">参考答案<textarea name="answer" maxlength="800" rows="2" required>${esc(item?.answer)}</textarea></label>
      <label class="form-field">错因或解题提示（选填）<textarea name="hint" maxlength="1000" rows="2">${esc(item?.hint)}</textarea></label>
      <label class="form-field">来源（选填）<input name="source" maxlength="110" value="${esc(item?.source)}" placeholder="例如：课堂练习，第 3 题"></label>
      ${item ? `<label class="form-field">状态<span class="select-shell"><select name="status">${Object.entries(statusText).map(([id, text]) => `<option value="${id}"${id === item.status ? ' selected' : ''}>${text}</option>`).join('')}</select>${icon('down')}</span></label>` : ''}
      <p class="form-note">学习记录仅保存在这个浏览器。建议定期到「数据备份」导出。</p><p class="error" role="alert" hidden></p>
      <div class="button-row"><button class="button primary" type="submit">${icon('check')}保存错题</button><button class="button" type="button" data-action="close">取消</button></div>
    </form>`);
  }

  function topicModal(topic) {
    modal(topic.title, `<p>${topic.description}</p><ol class="topic-steps">${topic.steps.map(([title, text]) => `<li><strong>${title}：</strong>${text}</li>`).join('')}</ol>
      <div class="button-row"><button class="button primary" data-action="sample" data-key="${topic.id}">${icon('pen')}做一道同类题</button>
      <button class="button" data-action="filter-category" data-key="${topic.id}">${icon('list')}查看相关错题</button></div>`);
  }

  function confirmModal(title, question, commit, danger = false) {
    modal(title, `<p class="long-text">${esc(question)}</p><div class="button-row">
      <button class="button" data-action="close" autofocus>取消</button><button id="confirm-button" class="button ${danger ? 'danger' : 'primary'}">${danger ? '确认删除' : '确认替换'}</button></div>`);
    $('#confirm-button').addEventListener('click', () => { dialog.close(); commit(); });
  }

  function setStatus(id, status) {
    save(records.map(item => item.id === id ? { ...item, status, note: '' } : item),
      status === 'mastered' ? '已标记为掌握' : '已加入待复习');
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify({ app: 'little-math-notebook', version: 1, records }, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `数学错题本备份-${today()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const actions = {
    add: () => edit(),
    edit: id => { const item = records.find(r => r.id === id); if (item) edit(item); },
    delete: id => {
      const item = records.find(r => r.id === id);
      if (item) confirmModal('删除这道错题？', `「${item.title}」将从这里移除，删除后不能在网页内撤销。`, () => {
        save(records.filter(r => r.id !== id), '错题已删除');
        renderRoute('overview');
      }, true);
    },
    close: () => dialog.close(),
    start: () => { newPractice(); if (route === 'practice') renderRoute(route); else go('practice'); },
    'start-one': id => { newPractice([id]); go('practice'); },
    'confirm-one': id => { setStatus(id, 'pending'); renderRoute('overview'); },
    'show-row': (_, button) => {
      const answer = $('[data-answer]', button.closest('details'));
      answer.hidden = !answer.hidden;
      button.setAttribute('aria-expanded', String(!answer.hidden));
      button.innerHTML = `${icon('eye')}${answer.hidden ? '查看解析' : '收起解析'}`;
    },
    'view-paper': (id, trigger) => { const item = records.find(r => r.id === id); if (item?.paper) viewPaper(item, trigger); },
    'zoom-paper': (level, button) => {
      const viewport = $('.paper-viewport', dialog);
      viewport.dataset.zoom = level;
      viewport.scrollTo(0, 0);
      each('.paper-zoom button', element => element.setAttribute('aria-pressed', String(element === button)), dialog);
    },
    topic: id => topicModal(byTopic[id]),
    sample: id => { dialog.close(); newPractice([id], 'sample'); go('practice'); },
    reveal: () => {
      practice.revealed = true;
      renderRoute('practice');
      const answer = $('#practice-answer');
      answer.focus({ preventScroll: true });
      answer.scrollIntoView({ block: 'nearest' });
    },
    mark: status => { setStatus(practice.ids[practice.index], status); nextQuestion(true); },
    skip: () => nextQuestion(false),
    'next-sample': () => nextQuestion(true),
    stat: status => filterOverview({ status, q: '', category: 'all' }),
    'status-filter': status => { filters.status = status; filters.limit = pageSize; renderList(); },
    'filter-category': category => { if (dialog.open) dialog.close(); filterOverview({ status: 'all', q: '', category }); },
    more: () => {
      const index = filters.limit;
      filters.limit += pageSize;
      renderList();
      document.querySelectorAll('#record-list .record > summary')[index]?.focus({ preventScroll: true });
    },
    export: exportBackup
  };

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (button && owns(actions, button.dataset.action)) actions[button.dataset.action](button.dataset.key, button);
  });

  document.addEventListener('input', event => {
    if (event.target.id === 'query') { filters.q = event.target.value; filters.limit = pageSize; renderList(); }
    if (event.target.id === 'attempt' && practice) practice.response = event.target.value;
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'category') { filters.category = event.target.value; filters.limit = pageSize; renderList(); }
  });

  function showError(form, error) {
    const node = $('.error', form);
    node.textContent = error.message;
    node.hidden = false;
  }

  document.addEventListener('submit', async event => {
    const form = event.target;
    if (form.id === 'record-form') {
      event.preventDefault();
      try {
        const values = Object.fromEntries(new FormData(form));
        const previous = records.find(item => item.id === form.dataset.key);
        const id = previous?.id ?? `entry-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
        const updated = { ...values, id, paper: previous?.paper, note: values.status === 'verify' ? previous?.note : '' };
        const next = validate(previous ? records.map(r => r.id === id ? updated : r) : [updated, ...records]);
        save(next, previous ? '错题已更新' : '已录入错题');
        dialog.close();
        const index = ordered().findIndex(r => r.id === id);
        filters = { status: 'all', q: '', category: 'all', limit: pageSize * Math.ceil((index + 1) / pageSize) };
        renderRoute('overview');
        const row = $(`details[data-record="${id}"]`);
        if (row) { row.open = true; $('summary', row).focus(); }
        else $('#list-heading').scrollIntoView();
      } catch (error) { showError(form, error); }
    } else if (form.id === 'import-form') {
      event.preventDefault();
      try {
        const file = form.elements.file.files[0];
        if (!file || file.size > 8 * 1024 * 1024) throw new Error('请选择 8 MB 以内的错题本备份文件。');
        const imported = JSON.parse(await file.text());
        if (imported?.app !== 'little-math-notebook' || imported.version !== 1) throw new Error('这不是此错题本导出的备份。');
        const next = validate(imported.records);
        if (!form.isConnected) return;
        $('.error', form).hidden = true;
        const update = (result, message) => {
          practice = null;
          save(result, message);
          renderRoute('backup');
        };
        const merged = mergeBackup(records, next);
        const difference = `补入 ${merged.added} 道缺题，给 ${merged.pictures} 道已有题补图`;
        const mergeLabel = !merged.added && merged.pictures ? '仅补充原题图' : '合并并保留进度';
        modal('选择导入方式', `<p>合并后共有 ${merged.next.length} 道：${difference}，保留已有题的修改和掌握状态。</p>
          ${merged.removedDemos ? `<p class="form-note">同时移除 ${merged.removedDemos} 道未改动的默认示例。</p>` : ''}
          <p class="form-note">如选择替换，当前的 ${records.length} 道题及进度将全部改为备份中的 ${next.length} 道。</p>
          <div class="button-row"><button class="button primary" id="merge-backup">${mergeLabel}</button>
            <button class="button" id="replace-backup">替换全部记录</button><button class="button" data-action="close">取消</button></div>`);
        $('#merge-backup').addEventListener('click', () => {
          try {
            const result = validate(merged.next);
            dialog.close();
            update(result, merged.added || merged.pictures ? `已${difference}，进度不变` : '没有缺失的题目或题图');
          } catch (error) {
            dialog.close();
            showError(form, error);
          }
        });
        $('#replace-backup').addEventListener('click', () => confirmModal('替换全部记录？', '这会替换你现有的错题和掌握状态。请确认已导出需要保留的内容。', () => update(next, `已导入 ${next.length} 道错题`)));
      } catch (error) { showError(form, error instanceof SyntaxError ? new Error('无法读取 JSON，请选择有效的备份文件。') : error); }
    }
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (modalTrigger?.isConnected) modalTrigger.focus({ preventScroll: true });
    dialogContent.replaceChildren();
  });

  window.addEventListener('hashchange', () => {
    if (location.hash === '#main-content') return;
    const name = location.hash.slice(1);
    go(owns(routes, name) ? name : 'overview');
  });
  const initial = location.hash.slice(1);
  renderRoute(owns(routes, initial) ? initial : 'overview');
})();
