(() => {
  'use strict';

  const MIN_MOOD = 50;
  const MAX_MOOD = 100;
  const WAKE_MOOD = 60;
  const GROW_MOOD = 80;
  const DAILY_DROP = 20;
  const CARE_COST = 10;
  const CARE_GAIN = 10;
  const POINTS_PER_CORRECT = 2;
  const DAILY_CORRECT_GOAL = Math.ceil(CARE_COST / POINTS_PER_CORRECT);
  const GROW_XP = 5;
  const DEFAULT_NAME = '小橘子';
  const DAY_MS = 86400000;
  const artwork = new Set(window.NOTEBOOK_CAT_ARTWORK ?? []);
  const greeting = '小可爱，今天也要开心哦！';
  const stages = [
    { name: '团子幼猫', xp: 0, icon: 'moon' },
    { name: '活力小猫', xp: 30, icon: 'paw' },
    { name: '元气大猫', xp: 75, icon: 'spark' }
  ];

  const initialState = day => ({ name: DEFAULT_NAME, day, mood: MIN_MOOD, points: 0, xp: 0, cared: false, grown: false, earned: [] });
  const nameOf = value => typeof value === 'string' ? value.trim().slice(0, 12) || DEFAULT_NAME : DEFAULT_NAME;
  const integer = (value, fallback, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value)
    ? Math.min(max, Math.max(min, value)) : fallback;
  const wake = state => state.cared && state.mood >= WAKE_MOOD;

  function restore(value, day) {
    if (!value || typeof value !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(value.day) || !Number.isFinite(Date.parse(value.day))) {
      return initialState(day);
    }
    return {
      name: nameOf(value.name), day: value.day, mood: integer(value.mood, MIN_MOOD, MIN_MOOD, MAX_MOOD),
      points: integer(value.points, 0, 0), xp: integer(value.xp, 0, 0), cared: value.cared === true, grown: value.grown === true,
      earned: Array.isArray(value.earned) ? [...new Set(value.earned.filter(id => typeof id === 'string' && id.length <= 160))] : []
    };
  }

  function createStore(key, today) {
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
      if (elapsed > 0) save({ ...state, day, mood: Math.max(MIN_MOOD, state.mood - elapsed * DAILY_DROP), cared: false, grown: false, earned: [] });
      return state;
    }

    return {
      sync,
      get temporary() { return temporary; },
      reward(id) {
        const current = sync();
        if (current.earned.includes(id)) return false;
        save({ ...current, points: current.points + POINTS_PER_CORRECT, earned: [...current.earned, id] });
        return true;
      },
      care() {
        const current = sync();
        if (current.points < CARE_COST || current.mood === MAX_MOOD) return null;
        const mood = Math.min(MAX_MOOD, current.mood + CARE_GAIN);
        const grew = !current.grown && mood >= GROW_MOOD;
        const next = { ...current, mood, points: current.points - CARE_COST, cared: true, grown: current.grown || grew,
          xp: current.xp + (grew ? GROW_XP : 0) };
        save(next);
        return { moodGain: mood - current.mood, grew, woke: !wake(current) && wake(next) };
      },
      rename(value) { save({ ...sync(), name: nameOf(value) }); }
    };
  }

  function view(state, { icon, esc, temporary }) {
    const { mood, points, xp, earned, grown } = state;
    const name = esc(state.name);
    const awake = wake(state);
    const level = xp >= stages[2].xp ? 2 : xp >= stages[1].xp ? 1 : 0;
    const goal = stages[level + 1];
    const missing = Math.max(0, CARE_COST - points);
    const pose = awake ? 'awake' : 'asleep';
    const portrait = `cat-lv${level + 1}-${pose}.webp`;
    const hasPortrait = artwork.has(portrait);
    const hasLettering = artwork.has('cat-hero-lettering.webp');
    const hasBackground = artwork.has('cat-hero-bg.webp');
    const cat = `${hasPortrait ? `<img class="pet-cat-art pet-cat-portrait" data-pet-art-fallback src="${portrait}" width="512" height="512" alt="">` : ''}
      <svg class="pet-cat-art pet-cat-fallback" viewBox="0 0 400 300" aria-hidden="true"${hasPortrait ? ' hidden' : ''}><use href="cat-art.svg#${pose}"/></svg>`;
    const speech = awake ? '喵～点点我，跟我打个招呼吧！' : '嘘……换一点好心情，就能叫醒我。';
    return `<div class="pet-page" data-pet-day="${state.day}">
      <header class="pet-heading">
        <div><span class="eyebrow pet-kicker">${icon('paw')} 学习小伙伴</span>
          <h1>我的小猫</h1><p>做对一道题，攒一份好心情。</p></div>
        <button class="button pet-rename" data-action="pet-rename">${icon('pen')}给小猫改名</button>
      </header>
      ${temporary ? '<p class="storage-alert" role="alert">小猫进度保存失败，暂时只在此页面有效。</p>' : ''}
      <section class="pet-hero${hasBackground ? ' has-painted-background' : ''}" aria-labelledby="pet-name">
        ${hasBackground ? '' : `<span class="pet-hero-mark" aria-hidden="true">${icon('paw')}</span>`}
        <div class="pet-scene">
          ${awake ? `<button class="pet-cat-button" data-action="pet-play" aria-label="摸摸${name}">${cat}</button>`
            : `<div class="pet-cat-still" role="img" aria-label="${name}在睡觉">${cat}</div>`}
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
      <div class="pet-grid">
        <section class="pet-card pet-mood-card" aria-labelledby="pet-mood-title">
          <header class="pet-card-head"><span class="pet-icon pet-icon-heart">${icon('heart')}</span><div><h2 id="pet-mood-title">小猫心情</h2>
            <p>用积分换心情，陪小猫玩一会儿</p></div><strong class="pet-number">${mood}<small> / 100</small></strong></header>
          <progress class="pet-meter pet-mood-meter" value="${mood}" max="${MAX_MOOD}" aria-label="小猫心情"></progress>
          <div class="pet-mood-labels"><span>${icon('moon')} ${WAKE_MOOD} 可以互动</span><span>${icon('spark')} ${GROW_MOOD} 开始成长</span></div>
          <button class="button pet-care" data-action="pet-care"${missing || mood === MAX_MOOD ? ' disabled' : ''}>
            ${icon('heart')} ${mood === MAX_MOOD ? '心情满满啦' : '换好心情'} <span>${CARE_COST} 积分 · +${CARE_GAIN} 心情</span></button>
          <p class="pet-caption">${mood === MAX_MOOD ? '今天的好心情已经装满了。' : missing ? `还差 ${missing} 积分就能换一次。` : awake ? '让小猫的心情再好一点吧！' : '今天还没叫醒小猫，试试换一次吧。'}</p>
        </section>
        <section class="pet-card pet-points-card" aria-labelledby="pet-points-title">
          <header class="pet-card-head"><span class="pet-icon pet-icon-coin">${icon('coin')}</span><div><h2 id="pet-points-title">我的积分</h2>
            <p>独立答对 1 道题，得 ${POINTS_PER_CORRECT} 积分</p></div><strong class="pet-number">${points}<small> 分</small></strong></header>
          <div class="pet-goal"><div><strong>今日小目标</strong><span>${earned.length >= DAILY_CORRECT_GOAL ? '已完成 · ' : ''}${earned.length} / ${DAILY_CORRECT_GOAL} 道答对</span></div>
            <progress class="pet-meter" value="${Math.min(earned.length, DAILY_CORRECT_GOAL)}" max="${DAILY_CORRECT_GOAL}" aria-label="今日答题目标"></progress></div>
          <div class="pet-practice-links"><a class="button" href="#practice">${icon('pen')}错题重练</a><a class="button" href="#extension">${icon('spark')}举一反三</a></div>
        </section>
      </div>
      <section class="pet-card pet-growth" aria-labelledby="pet-growth-title">
        <header class="pet-card-head"><span class="pet-icon pet-icon-leaf">${icon('leaf')}</span><div><h2 id="pet-growth-title">小猫成长记</h2>
          <p>${grown ? `今天已长大一点点 · +${GROW_XP} 经验` : `每天心情到 ${GROW_MOOD}，就能长大一点点 · +${GROW_XP} 经验`}</p></div>
          <strong class="pet-number">${xp}<small> 经验</small></strong></header>
        <ol class="pet-stages">${stages.map((stage, i) => `<li${i === level ? ' aria-current="step"' : ''} class="${i <= level ? 'reached' : ''}"><span class="pet-stage-icon">${icon(stage.icon)}</span><strong>${stage.name}</strong><small>Lv.${i + 1}${i === level ? ' · 当前' : ` · ${stage.xp} 经验`}</small></li>`).join('')}</ol>
      </section>
      <p class="pet-daily-note">${icon('moon')} 每天小猫会先睡觉，心情 −${DAILY_DROP}，最低 ${MIN_MOOD}。同一道题每天只计一次积分。</p>
    </div>`;
  }

  window.NotebookCat = { createStore, view, wake, POINTS_PER_CORRECT };
})();
