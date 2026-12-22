(() => {
  'use strict';

  const MIN_MOOD = 50;
  const MAX_MOOD = 100;
  const DAILY_DROP = 10;
  const CARE_COST = 10;
  const CARE_GAIN = 10;
  const POINTS_PER_CORRECT = 2;
  const DAILY_CORRECT_LIMIT = 5;
  const GROW_MOOD = 80;
  const DAILY_XP = 3;
  const TEST_POINTS = CARE_COST;
  const TEST_XP = 5;
  const DEFAULT_NAME = '小橘子';
  const DAY_MS = 86400000;
  const artwork = new Set(window.NOTEBOOK_CAT_ARTWORK ?? []);
  const greeting = '小可爱，今天也要开心哦！';
  const stages = [
    { name: '团子幼猫', xp: 0, icon: 'moon' },
    { name: '活力小猫', xp: 30, icon: 'paw' },
    { name: '元气大猫', xp: 75, icon: 'spark' }
  ];

  const supplies = {
    play: { title: '陪玩', label: '陪玩换好心情', still: 6, line: '小猫扑向毛线球，把球拨走啦！' },
    feed: { title: '喂饭', label: '喂饭加好心情', still: 10, line: '小猫吃完小鱼饭，开心地舔舔嘴。' },
    bath: { title: '洗澡', label: '洗澡加好心情', still: 6, line: '小猫洗好澡，甩掉身上的泡泡！' }
  };
  const careKinds = Object.keys(supplies);
  const legacyKinds = { math: 'play', chinese: 'feed', english: 'bath' };
  const duration = 2000;
  const feedHolds = [150, 130, 135, 145, 170, 135, 145, 130, 150, 275, 245, 190];
  const weekOf = day => {
    const date = new Date(day);
    date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
    return date.toISOString().slice(0, 10);
  };
  const initialState = day => ({ version: 3, name: DEFAULT_NAME, day, week: weekOf(day), xp: 0, greeted: false,
    mood: MIN_MOOD, points: 0, earned: [], attempted: [], cared: [], weekly: [], unlocked: [], grownToday: false });
  const nameOf = value => typeof value === 'string' ? value.trim().slice(0, 12) || DEFAULT_NAME : DEFAULT_NAME;
  const integer = (value, fallback, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value)
    ? Math.min(max, Math.max(min, value)) : fallback;
  const wake = state => state.mood > MIN_MOOD || state.greeted || state.cared.length > 0;
  const unique = (value, filter) => Array.isArray(value) ? [...new Set(value.filter(filter))] : [];
  const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 160;
  const grow = state => state.grownToday || state.mood < GROW_MOOD ? state
    : { ...state, grownToday: true, xp: Math.min(Number.MAX_SAFE_INTEGER, state.xp + DAILY_XP) };

  function restore(value, day) {
    if (!value || typeof value !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(value.day) || !Number.isFinite(Date.parse(value.day))) {
      return initialState(day);
    }
    const splitWallet = value.version === 2;
    const legacy = !splitWallet && value.version !== 3;
    const state = initialState(value.day);
    state.name = nameOf(value.name);
    state.xp = integer(value.xp, 0, 0);
    state.mood = integer(splitWallet ? value.meters?.math : value.mood, MIN_MOOD, MIN_MOOD, MAX_MOOD);
    // Existing balances are already earned. Consolidate them once, then only math earns points.
    state.points = splitWallet ? Math.min(Number.MAX_SAFE_INTEGER, Object.keys(legacyKinds)
      .reduce((sum, subject) => sum + integer(value.points?.[subject], 0, 0), 0)) : integer(value.points, 0, 0);
    state.earned = unique(splitWallet ? value.earned?.math : value.earned, validId);
    state.attempted = [...new Set([...state.earned, ...unique(splitWallet ? value.attempted?.math : value.attempted, validId)])];
    const restoreKinds = items => value.version === 3 ? unique(items, id => careKinds.includes(id))
      : unique(items, id => typeof id === 'string' && Object.hasOwn(legacyKinds, id)).map(id => legacyKinds[id]);
    state.cared = legacy && value.cared === true ? ['play'] : restoreKinds(value.cared);
    state.greeted = value.greeted === true;
    // The previous rules already granted experience on each recorded care.
    state.grownToday = typeof value.grownToday === 'boolean' ? value.grownToday
      : legacy ? value.grown === true : state.cared.length > 0;
    const oldWeekly = restoreKinds(value.weekly);
    state.weekly = value.week === state.week ? oldWeekly : [];
    state.unlocked = [...new Set([...restoreKinds(value.unlocked), ...state.cared, ...oldWeekly])];
    return state;
  }

  function createStore(key, today, { test = false } = {}) {
    let state = initialState(today());
    let temporary = false;

    function save(next) {
      state = next;
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
        temporary = false;
      } catch { temporary = true; }
    }

    function sync() {
      const day = today();
      if (!temporary) {
        try { state = restore(JSON.parse(window.localStorage.getItem(key)), day); } catch {}
      }
      // Compare calendar days, not 24-hour periods, so daylight saving time is irrelevant.
      const elapsed = (Date.parse(day) - Date.parse(state.day)) / DAY_MS;
      let next = state;
      if (elapsed > 0) {
        const week = weekOf(day);
        next = { ...state, day, week, mood: Math.max(MIN_MOOD, state.mood - elapsed * DAILY_DROP),
          earned: [], attempted: [], cared: [], greeted: false, grownToday: false,
          weekly: week === state.week ? state.weekly : [] };
      }
      // Check today's mood after decay. Don't award growth for days the app was not used.
      next = grow(next);
      if (next !== state) save(next);
      return state;
    }

    return {
      sync,
      get temporary() { return temporary; },
      attempt(subject, id, correct, attemptId = id) {
        if (subject !== 'math' || !validId(id) || !validId(attemptId)) return 'practice';
        const current = sync();
        if (current.earned.includes(id)) return 'duplicate';
        if (current.attempted.includes(attemptId)) return 'retried';
        const atLimit = current.earned.length >= DAILY_CORRECT_LIMIT;
        const earned = correct && !atLimit;
        save({ ...current, attempted: [...current.attempted, attemptId],
          earned: earned ? [...current.earned, id] : current.earned,
          points: earned ? Math.min(Number.MAX_SAFE_INTEGER, current.points + POINTS_PER_CORRECT) : current.points });
        return earned ? 'earned' : correct ? 'limit' : 'practice';
      },
      care(kind) {
        const current = sync();
        if (!careKinds.includes(kind) || current.points < CARE_COST || current.cared.includes(kind)) return null;
        const mood = Math.min(MAX_MOOD, current.mood + CARE_GAIN);
        const weekly = current.weekly.includes(kind) ? current.weekly : [...current.weekly, kind];
        const next = grow({ ...current, mood, points: current.points - CARE_COST, cared: [...current.cared, kind], weekly,
          unlocked: [...new Set([...current.unlocked, kind])] });
        save(next);
        return { moodGain: mood - current.mood, xpGain: next.xp - current.xp };
      },
      pet() { const current = sync(); if (!wake(current)) save({ ...current, greeted: true }); },
      rename(value) { save({ ...sync(), name: nameOf(value) }); },
      ...(test ? {
        addTestReward(kind) {
          if (kind !== 'points' && kind !== 'xp') return 0;
          const current = sync();
          const next = Math.min(Number.MAX_SAFE_INTEGER, current[kind] + (kind === 'points' ? TEST_POINTS : TEST_XP));
          save({ ...current, [kind]: next });
          return next - current[kind];
        },
        resetTest() { save(initialState(today())); }
      } : {})
    };
  }

  function playCareAnimation(scene, kind) {
    const filename = `cat-lv${scene.dataset.level}-${kind}.webp`;
    if (!artwork.has(filename)) return () => {};
    const clip = scene.querySelector('.pet-care-animation');
    const sheet = new Image();
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let stopped = false, run = 0, hold = 0;

    function stop() {
      stopped = true;
      window.cancelAnimationFrame(run);
      window.clearTimeout(hold);
      motion.removeEventListener('change', stop);
      clip.hidden = true;
      delete scene.dataset.effect;
      delete clip.dataset.frame;
      clip.style.removeProperty('--pet-sheet');
    }

    function draw(frame) {
      if (clip.dataset.frame === String(frame)) return;
      clip.dataset.frame = frame;
      clip.style.setProperty('--pet-x', `${(frame % 4) * 100 / 3}%`);
      clip.style.setProperty('--pet-y', `${Math.floor(frame / 4) * 50}%`);
    }

    sheet.src = filename;
    sheet.decode().then(() => {
      if (stopped || !scene.isConnected) return;
      clip.style.setProperty('--pet-sheet', `url(${filename})`);
      scene.dataset.effect = kind;
      clip.hidden = false;
      motion.addEventListener('change', stop);
      if (motion.matches) {
        draw(supplies[kind].still);
        hold = window.setTimeout(stop, duration);
        return;
      }
      let start;
      draw(0);
      function tick(now) {
        start ??= now;
        const elapsed = now - start;
        if (elapsed >= duration) { stop(); return; }
        let frame = Math.floor(elapsed * 12 / duration);
        if (kind === 'feed') {
          let remaining = elapsed;
          frame = feedHolds.findIndex(ms => (remaining -= ms) < 0);
        }
        draw(frame);
        run = window.requestAnimationFrame(tick);
      }
      run = window.requestAnimationFrame(tick);
    }, () => { /* The still portrait stays visible if the clip cannot load. */ });
    return stop;
  }

  function testView(state) {
    return `<p id="pet-test-counts" role="status">${testCounts(state)}</p>
      <div class="button-row size-middle">
        <button type="button" class="button primary" data-action="pet-test-add" data-key="points">+${TEST_POINTS} 积分</button>
        <button type="button" class="button primary" data-action="pet-test-add" data-key="xp">+${TEST_XP} 经验</button>
        <button type="button" class="button" data-action="pet-test-reset">重置测试数据</button>
        <button type="button" class="button" data-action="pet-test-off">关闭测试模式</button>
      </div>`;
  }

  const testCounts = ({ points, xp }) => `积分 ${points} · 经验 ${xp}`;

  function view(state, { icon, esc, temporary, correctToday = state.earned.length }) {
    const { mood, points, xp, cared, weekly, unlocked, grownToday } = state;
    const goalCount = Math.min(correctToday, DAILY_CORRECT_LIMIT);
    const missing = Math.max(0, CARE_COST - points);
    const name = esc(state.name);
    const awake = wake(state);
    const level = xp >= stages[2].xp ? 2 : xp >= stages[1].xp ? 1 : 0;
    const goal = stages[level + 1];
    const pose = awake ? 'awake' : 'asleep';
    const portrait = `cat-lv${level + 1}-${pose}.webp`;
    const hasPortrait = artwork.has(portrait);
    const hasLettering = artwork.has('cat-hero-lettering.webp');
    const hasBackground = artwork.has('cat-hero-bg.webp');
    const cat = `${hasPortrait ? `<img class="pet-cat-art pet-cat-portrait" data-pet-art-fallback src="${portrait}" width="512" height="512" alt="">` : ''}
      <svg class="pet-cat-art pet-cat-fallback" viewBox="0 0 400 300" aria-hidden="true"${hasPortrait ? ' hidden' : ''}><use href="cat-art.svg#${pose}"/></svg>`;
    const speech = awake ? '喵～点点我，跟我打个招呼吧！' : '我在打盹，可以轻轻摸摸我。';
    return `<div class="pet-page" data-pet-day="${state.day}">
      <header class="page-heading pet-heading">
        <div><span class="eyebrow pet-kicker">${icon('paw')} 学习小伙伴</span>
          <h1>我的小猫</h1><p>练一练，攒积分来陪我玩、喂饭或洗澡。</p></div>
        <button class="button size-middle pet-rename" data-action="pet-rename">${icon('pen')}给小猫改名</button>
      </header>
      ${temporary ? '<p class="storage-alert" role="alert">小猫进度保存失败，暂时只在此页面有效。</p>' : ''}
      <section class="pet-hero${hasBackground ? ' has-painted-background' : ''}" aria-labelledby="pet-name">
        ${hasBackground ? '' : `<span class="pet-hero-mark" aria-hidden="true">${icon('paw')}</span>`}
        <div class="pet-scene" data-level="${level + 1}">
          <button class="pet-cat-button" data-action="pet-play" aria-label="摸摸${name}">${cat}</button>
          <span class="pet-care-animation" aria-hidden="true" hidden></span>
        </div>
        <div class="pet-hero-copy">
          <h2 id="pet-name">${name}</h2>
          <div class="pet-hero-meta">
            <p class="pet-stage-label">${stages[level].name} <span>·</span> Lv.${level + 1}</p>
            <span class="pet-status${awake ? ' is-awake' : ''}">${icon(awake ? 'spark' : 'moon')}${awake ? '醒来啦' : '睡觉中'}</span>
          </div>
          ${goal ? `<div class="pet-hero-progress"><progress class="pet-meter" aria-label="下一阶段需要 ${goal.xp} 经验" value="${xp}" max="${goal.xp}"></progress><span>${xp} / ${goal.xp} 经验</span></div>`
            : `<p class="pet-hero-progress">${xp} 经验 · 已达最高阶段</p>`}
          <div class="pet-speech" id="pet-speech" role="status">${speech}</div>
        </div>
        <div class="pet-lettering">
          ${hasLettering ? `<img class="pet-lettering-art" data-pet-art-fallback src="cat-hero-lettering.webp" alt="${greeting}">` : ''}
          <span class="pet-lettering-copy"${hasLettering ? ' hidden' : ''}>${greeting} ${icon('heart')}</span>
        </div>
      </section>
      <div class="section pet-overview">
        <section class="surface pet-card" aria-labelledby="pet-mood-title">
          <header class="pet-card-head"><span class="pet-icon pet-icon-heart">${icon('heart')}</span><div>
            <h2 id="pet-mood-title">小猫心情</h2><p>用积分换心情，照顾小猫一会儿</p></div><strong class="pet-number">${mood}<small> / ${MAX_MOOD}</small></strong></header>
          <progress class="pet-meter pet-mood-meter" value="${mood}" max="${MAX_MOOD}" aria-label="小猫心情"></progress>
          <div class="pet-mood-labels"><span>${icon('moon')} 最低 ${MIN_MOOD}</span><span>${icon('spark')} 心情到 ${GROW_MOOD} 开始成长</span></div>
          <div class="pet-care-group" role="group" aria-labelledby="pet-care-title">
            <div class="pet-care-heading"><h3 id="pet-care-title">${icon('heart')} 换好心情</h3><span>${CARE_COST} 积分 · +${CARE_GAIN} 心情</span></div>
            <div class="pet-care-options">${careKinds.map(kind => {
              const care = supplies[kind], done = cared.includes(kind), canReplay = unlocked.includes(kind);
              return `<div class="pet-care-row" data-care-kind="${kind}">
                <button class="button primary" data-action="pet-care" data-key="${kind}"${missing || done ? ' disabled' : ''}>${done ? '今天已' + care.title : care.label}</button>
                ${canReplay ? `<button class="button" data-action="pet-replay" data-key="${kind}">重播${care.title}</button>` : ''}
              </div>`;
            }).join('')}</div>
            ${missing || unlocked.length ? `<p class="pet-caption description">${missing ? `还差 ${missing} 积分就能换一次。` : ''}${unlocked.length ? '兑换过的动画可免费重播。' : ''}</p>` : ''}
          </div>
        </section>
        <section class="surface pet-card pet-points-card" aria-labelledby="pet-points-title">
          <header class="pet-card-head"><span class="pet-icon amber">${icon('coin')}</span><div>
            <h2 id="pet-points-title">我的积分</h2><p>独立答对 1 道数学题，得 ${POINTS_PER_CORRECT} 积分</p></div><strong class="pet-number pet-balance">${points}<small> 分</small></strong></header>
          <div class="pet-goal"><div><strong>今日小目标</strong><span>${goalCount >= DAILY_CORRECT_LIMIT ? '已完成 · ' : ''}${goalCount} / ${DAILY_CORRECT_LIMIT} 道答对</span></div>
            <progress class="pet-meter" value="${goalCount}" max="${DAILY_CORRECT_LIMIT}" aria-label="今日答题目标"></progress></div>
          <div class="pet-practice-links"><a class="button" href="#practice">${icon('pen')}错题重练</a><a class="button" href="#extension">${icon('spark')}举一反三</a></div>
        </section>
      </div>
      <section class="surface section pet-card pet-growth" aria-labelledby="pet-growth-title">
        <header class="pet-card-head"><span class="pet-icon sage">${icon('leaf')}</span><div><h2 id="pet-growth-title">小猫成长记</h2>
          <p>心情达到 ${GROW_MOOD}，当天加 ${DAILY_XP} 经验，每天只加一次。${grownToday ? '今天已获得成长经验。' : ''}</p></div>
          <strong class="pet-number">${xp}<small> 经验</small></strong></header>
        <div class="pet-week"><strong>本周照顾 ${weekly.length} / 3</strong>${careKinds.map(kind => `<span class="tag ${weekly.includes(kind) ? 'mint' : 'slate'}">${supplies[kind].title} · ${weekly.includes(kind) ? '已完成' : '待体验'}</span>`).join('')}</div>
        <ol class="pet-stages">${stages.map((stage, i) => `<li${i === level ? ' aria-current="step"' : ''} class="${i <= level ? 'reached' : ''}"><span class="pet-stage-icon">${icon(stage.icon)}</span><strong>${stage.name}</strong><small>Lv.${i + 1}${i === level ? ' · 当前' : ` · ${stage.xp} 经验`}</small></li>`).join('')}</ol>
      </section>
      <p class="pet-daily-note">${icon('moon')} 小猫休息时心情每天回落 ${DAILY_DROP}，最低 ${MIN_MOOD}。积分不清零，成长不倒退。</p>
    </div>`;
  }

  window.NotebookCat = { createStore, view, testView, testCounts, wake, supplies, playCareAnimation, POINTS_PER_CORRECT };
})();
