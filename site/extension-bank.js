(() => {
  'use strict';

  const ROUND_SIZE = 10;
  const variants = 24;
  const TWO_STEP_TOPIC = 'two-step';
  const figures = window.NotebookExtensionFigures;
  const unitPapers = ['一上数学单元练习单（一）', '一上数学单元练习单（二）'];
  const parkPaper = /^数学乐园（(\d+)）$/u;
  const inExamRange = paper => paper.unit || (paper.park >= 8 && paper.park <= 16);

  function paperOf(record) {
    const title = (record.source ?? '').split('·', 1)[0].trim()
      .replace(/^一上\s+/u, '一上').replace(/\(/g, '（').replace(/\)/g, '）');
    return title || '未标注试卷';
  }

  function scopePapers(records) {
    const examPapers = Array.from({ length: 9 }, (_, i) => `数学乐园（${8 + i}）`);
    const counts = new Map([...examPapers, ...unitPapers].map(title => [title, 0]));
    for (const record of records) {
      const title = paperOf(record);
      if (!parkPaper.test(title) && !unitPapers.includes(title)) continue;
      counts.set(title, (counts.get(title) ?? 0) + 1);
    }
    return [...counts].map(([title, count]) => ({ title, count, park: Number(title.match(parkPaper)?.[1]) || 0, unit: unitPapers.includes(title) }))
      .sort((a, b) => Number(Boolean(b.park)) - Number(Boolean(a.park)) || Number(b.unit) - Number(a.unit)
        || a.park - b.park || unitPapers.indexOf(a.title) - unitPapers.indexOf(b.title) || a.title.localeCompare(b.title, 'zh-CN'));
  }
  const topicPatterns = {
    calc: ['missing', 'sign', 'bound', 'same', 'sum-diff'],
    [TWO_STEP_TOPIC]: [TWO_STEP_TOPIC],
    reading: ['join', 'part', 'difference', 'addend', 'either', 'supply', 'pairs', 'hidden', 'share'],
    numbers: ['range', 'compare', 'order', 'tens', 'list-by-tens'],
    position: ['figures', 'line-total', 'line-other', 'line-between'],
    logic: ['sequence', 'symbols', 'balance']
  };
  // Keep a specific skill for each archived mistake, not just its broad topic.
  const recordPattern = new Map(Object.entries({
    missing: 'park6-b1-1 park6-b1-2 park7-q7-1-2 park7-q7-2-1 variant9-q1-3-4 park14-a2-11',
    [TWO_STEP_TOPIC]: 'park11-a6-3-3 park12-a6-3-3 park14-a1-1-2 park14-a1-1-3 park14-a1-2-2 park14-a1-3-3',
    'middle-addend': 'park17-a1-1-1',
    bound: 'park9-q1-2-4 park9-q5-5',
    'sum-bound-max': 'park17-a2-3-max', 'sum-bound-min': 'park17-a2-3-min',
    sign: 'park9-q2-2 park9-q2-8', same: 'park16-a4', 'sum-diff': 'park13-a8',
    join: 'park9-q4-1 park16-a10', part: 'park6-b2-2 park9-q4-6 park14-b2',
    'undo-changes': 'park17-a5-7',
    difference: 'park9-q5-4 mixed1-q8-1 mixed1-q8-2', addend: 'park14-a2-7',
    either: 'park8-b3 self2-b1 variant68-q3-2', supply: 'park16-a8-4', pairs: 'variant9-q6-2', hidden: 'park11-b2', share: 'park14-b3-2',
    range: 'park6-b3-1 park6-b3-3-2 park8-q5-1 variant68-q2-1', compare: 'park8-q3-2-4 park9-q1-1-4',
    order: 'park13-a9-2 park13-a2', tens: 'park13-a3-5 park13-a3-4 park13-a3-2 park14-a2-10',
    'list-by-tens': 'park13-a3-3',
    figures: 'park9-q5-3-4 self2-a4-2 comprehensive1-c2-4', 'line-total': 'park10-b1-count park10-b1-draw',
    'line-other': 'park14-a4-4', 'line-between': 'park15-b3',
    sequence: 'park9-q5-6 unit2-b2', symbols: 'park16-b4-1 park16-b4-2', balance: 'park8-b4', youngest: 'park17-b2-2'
  }).flatMap(([pattern, ids]) => ids.split(' ').map(id => [id, pattern])));
  const isTwoStep = record => record.category === 'calc' && [TWO_STEP_TOPIC, 'middle-addend'].includes(recordPattern.get(record.id));

  const number = (value, label = '我的答案') => ({ label, value });
  const text = (label, ...value) => ({ label, value });
  const list = (label, numbers) => ({ label, numbers, ordered: true });
  const quantity = (value, unit, ...expressions) => ({ value, unit, expressions });

  function make(id, n, source) {
    const a = 4 + n % 8, b = 2 + Math.floor(n / 8), lower = a - b, sum = a + b;
    const build = (title, prompt, checks, answer, hint) => ({ title, prompt, checks, answer, hint });
    const pictured = (kind, data, ...parts) => ({ ...build(...parts), figure: figures.render(kind, data) });
    const inline = (instructions, lines, ...parts) => ({ ...build(...parts), worksheet: { instructions, lines: Array.isArray(lines) ? lines : [lines] } });
    const rowMode = n % 2 ? 'circles' : 'people';
    switch (id) {
      case TWO_STEP_TOPIC: {
        const kind = n % 4, variant = Math.floor(n / 4);
        const [op1, op2] = [['＋', '＋'], ['－', '－'], ['＋', '－'], ['－', '＋']][kind];
        const x = 8 + variant, y = 2 + variant % 3, z = 1 + (variant + kind) % 3;
        const middle = x + (op1 === '＋' ? y : -y), result = middle + (op2 === '＋' ? z : -z);
        const values = [x, y, z, result];
        const blankAt = [3, 0, 1, 2, 3, 0][variant];
        const terms = values.map((value, i) => i === blankAt ? '□' : value);
        const reverse = source?.id === 'park14-a1-1-3' || (blankAt !== 3 && (variant + kind) % 3 === 0);
        const left = `${terms[0]}${op1}${terms[1]}${op2}${terms[2]}`;
        const equation = reverse ? `${terms[3]}＝${left}` : `${left}＝${terms[3]}`;
        const hint = blankAt === 3 ? '先算前两个数，再用得数做第二步。' : '先想缺的是哪一个数，可以倒着推算，最后填回原式检查。';
        return inline('在方框里填上合适的数。', equation, blankAt === 3 ? '两步算得数' : '两步算式填空', `${equation}，方框里填几？`, [number(values[blankAt])],
          `${values[blankAt]}。先算 ${x}${op1}${y}＝${middle}，再算 ${middle}${op2}${z}＝${result}。`, hint);
      }
      case 'middle-addend': {
        const missing = b + 5, removed = 1 + n % 3, middle = a + missing, result = middle - removed;
        const equation = `${a}＋（□）－${removed}＝${result}`;
        return inline('在括号里填上合适的数。', equation, '两步算式填空', `${equation}，括号里填几？`, [number(missing, '括号里填几')],
          `${missing}。${result}＋${removed}＝${middle}，${middle}－${a}＝${missing}。`, '先把减掉的数加回去，求出前面相加的小得数。');
      }
      case 'missing': {
        const forms = [
          [`□＋${b}－1＝${sum - 1}`, a, `${sum - 1}＋1－${b}＝${a}`],
          [`${a + 1}－□－1＝${lower}`, b, `${a + 1}－1－${lower}＝${b}`],
          [`${lower}＝□－${b}－1`, a + 1, `${lower}＋${b}＋1＝${a + 1}`]
        ];
        const [equation, value, explain] = forms[n % forms.length];
        return inline('在方框里填上合适的数。', equation, '方框里的数', `${equation}，方框里填几？`, [number(value)], `${value}。${explain}。`, '先找空格的位置，用逆运算求出，再填回原式检查。');
      }
      case 'sign': {
        const add = n % 2 === 0, total = add ? sum : lower;
        const equation = `${a} ○ ${b} ＝ ${total + 1}－1`;
        return inline('在圆圈里填 ＋ 或 －。', equation, '选加号还是减号', `在圆圈里填 ＋ 或 －：${equation}。`, [text('圆圈里的符号', add ? '+' : '-')], `${add ? '＋' : '－'}。${a}${add ? '＋' : '－'}${b}＝${total}。`, '先算等号右边，再想左边用什么符号才能得到一样的数。');
      }
      case 'bound':
        return inline(`方框里可填 0 到 ${a}。最大和最小各能填几？`, `${a}－□＜${b}`, '找最大和最小', `使 ${a}－□＜${b}，方框里可以填 0 到 ${a} 的整数，最大能填几？最小能填几？`, [number(a, '最大填'), number(lower + 1, '最小填')], `最大 ${a}，最小 ${lower + 1}。`, `填 ${lower} 时得数刚好是 ${b}，要更小就得多减 1。`);
      case 'sum-bound-max':
      case 'sum-bound-min': {
        const max = b + a % 4, limit = a + max + 1;
        const largest = id === 'sum-bound-max', label = largest ? '最大填' : '最小填';
        const equation = `${a}＋（　）＜${limit}`, value = largest ? max : 0;
        return inline('在答案括号中填一个数。', [equation, `括号里${label}（□）。`], `找${largest ? '最大' : '最小'}`,
          `${equation}，括号里${label}几？`, [number(value, `${label}几`)], `${label} ${value}。`,
          largest ? `填 ${max + 1} 时刚好等于 ${limit}，要比它小，就少填 1。` : `从 0 试起：${a}＋0＜${limit}。`);
      }
      case 'same': {
        const equation = `${a}＋${b}＝${a - 1}＋□`;
        return inline('两边的和相同，方框里填几？', equation, '一样的和', `${equation}。方框里填几？`, [number(b + 1)], `${b + 1}。两边的和都是 ${sum}。`, '第一个数少了 1，第二个数就要多 1，和才不变。');
      }
      case 'sum-diff':
        return inline('分别算出这两个数的和与差。', [`${a}＋${b}＝□`, `${a}－${b}＝□`], '算和与差', `比一比 ${a} 和 ${b}。它们的和与差分别是多少？`, [number(sum, '和'), number(lower, '差')], `和是 ${sum}，差是 ${lower}。`, '求和用加法；求差时用大数减小数。');
      case 'undo-changes': {
        const arrived = b + 2, left = 1 + n % 3, now = a + arrived - left;
        const [where, animal, unit] = n % 2 ? ['小河里', '鸭子', '只'] : ['池塘里', '鱼', '条'];
        const story = `${where}先游来了 ${arrived} ${unit}${animal}，又游走了 ${left} ${unit}，现在有 ${now} ${unit}。`;
        const ask = `${where}原来有几${unit}${animal}？请写出算式。`;
        const check = { ...quantity(a, unit, `${now}+${left}-${arrived}`, `${now}-(${arrived}-${left})`,
          `${now}-${arrived}+${left}`, `${now + left}-${arrived}`, `${now}-${arrived - left}`), label: '我的算式', equationOnly: true };
        return inline(ask, story, '倒着推算原来的数量', `${story}${ask}`, [check],
          `${now}＋${left}－${arrived}＝${a}（${unit}）。`, '倒着想：先加回离开的，再减去后来到的。');
      }
      case 'join': {
        if (source?.id === 'park16-a10') {
          return pictured('objects', { type: 'depart', a, b, theme: 'bird', caption: [`第一次飞走 ${a} 只小鸟，第二次飞走 ${b} 只小鸟`] },
            '两次一共飞走多少', `湖边第一次飞走 ${a} 只小鸟，第二次飞走 ${b} 只。一共飞走几只？`, [quantity(sum, '只', `${a}+${b}`, `${b}+${a}`)], `${a}＋${b}＝${sum}（只）。`, '题目问一共飞走了多少，所以是把两次的数量相加，不要求还剩多少。');
        }
        const birds = n % 3 !== 1;
        const branch = n % 2 === 0;
        const prompt = birds ? `${branch ? '树枝' : '电线'}上原来停着 ${a} 只小鸟，又飞来了 ${b} 只。看图列式，现在一共有几只？`
          : `盘里有 ${a} 个苹果，盘外还有 ${b} 个。看图列式，一共有几个苹果？`;
        return pictured('objects', { type: 'arrive', a, b, theme: birds ? 'bird' : 'apple', style: birds ? (branch ? 'branch' : 'wire') : undefined,
          caption: [birds ? `原来停着 ${a} 只小鸟，又飞来 ${b} 只` : `盘里 ${a} 个苹果，盘外 ${b} 个`] },
          '两部分合起来', prompt, [quantity(sum, birds ? '只' : '个', `${a}+${b}`, `${b}+${a}`)], `${a}＋${b}＝${sum}。`, '把图中的两部分合起来，用加法。');
      }
      case 'part': {
        if (source?.id === 'park6-b2-2') {
          const correct = n % 3;
          const theme = ['apple', 'bird', 'circle'][Math.floor(n / 3) % 3];
          return pictured('subtraction-options', { total: sum, removed: b, correct, theme }, '哪幅图表示减法', `看三幅图，哪一幅能用 ${sum}－${b}＝${a} 表示？填 1、2 或 3。`,
            [number(correct + 1, '第几幅图')], `第 ${correct + 1} 幅。`, `先数一共有几个，再数划去了几个。要找一共 ${sum} 个、划去 ${b} 个的那一幅。`);
        }
        const books = source?.id === 'park9-q4-6' || (!source && n % 2 === 0);
        const unit = books ? '本' : '张';
        const prompt = books ? `看图列式：书包外有 ${b} 本书，里外一共有 ${sum} 本。书包里有几本？`
          : `一共要做 ${sum} 张卡片，已经做了 ${b} 张${n % 2 ? `，其中有 ${b - 1} 张是黄色的` : ''}。还有几张没做？`;
        return pictured('objects', { type: 'part', a, b, theme: books ? 'book' : 'card', style: n % 2 ? 'brace' : 'bar', caption: books
          ? ['书包外', '书包里', `书包外 ${b} 本书，里外一共 ${sum} 本，书包里的数量待求`] : ['已经做好', '还没有做', `一共要做 ${sum} 张，已做 ${b} 张`] },
          '总数减去一部分', prompt, [quantity(a, unit, `${sum}-${b}`)], `${sum}－${b}＝${a}（${unit}）。`, '用总数减去已知的那部分。');
      }
      case 'difference': {
        const more = source?.id === 'mixed1-q8-1' || (source?.id !== 'mixed1-q8-2' && n % 2 === 0);
        const value = more ? sum : lower, relation = more ? '多' : '少';
        return pictured('objects', { type: 'compare', stage: more ? 'more' : 'less', a, b, theme: 'circle', caption: ['圆片', '三角片', `${a} 个圆片，三角片比圆片${relation} ${b} 个`] },
          '谁比谁多或少', `桌上有 ${a} 个圆片，三角片比圆片${relation} ${b} 个。三角片有多少个？`, [quantity(value, '个', `${a}${more ? '+' : '-'}${b}`, ...(more ? [`${b}+${a}`] : []))], `${a}${more ? '＋' : '－'}${b}＝${value}（个）。`, `要求三角片，从圆片的数量出发，${relation}用${more ? '加' : '减'}法。`);
      }
      case 'addend':
        return pictured('objects', { type: 'compare', stage: 'less', a, b, theme: 'circle', caption: ['第一组', '第二组', `第一组 ${a} 个，第二组比第一组少 ${b} 个`] },
          '求两个加数的和', `第一个加数是 ${a}，第二个比它少 ${b}。这两个数的和是多少？`, [number(a + lower)], `第二个加数是 ${lower}，两数的和是 ${a + lower}。`, '先求第二个加数，再求两个加数的和。');
      case 'either':
        return pictured('objects', { type: 'compare', stage: 'either', a, b, theme: 'apple', caption: ['苹果', '梨', `有 ${a} 个苹果，梨和苹果相差 ${b} 个`] },
          '相差有两种可能', `有 ${a} 个苹果，梨和苹果相差 ${b} 个。梨最少有几个？最多有几个？`, [number(lower, '最少'), number(sum, '最多')], `最少 ${lower} 个，最多 ${sum} 个。`, '相差只告诉你差多少，梨可以多，也可以少。');
      case 'supply': {
        const seats = b * 2 + 1 + n % 3;
        return pictured('seats', { children: a, adults: b, chairs: seats }, '每人一份够不够', `有 ${a} 个小朋友和 ${b} 个大人，要每人一把椅子，现有 ${seats} 把，够吗？`, [text('填「够」或「不够」', ...(seats >= sum ? ['够', '够了'] : ['不够']))], `一共 ${sum} 人，${seats} 把椅子${seats >= sum ? '够' : '不够'}。`, '先合计人数，再比较椅子的把数。');
      }
      case 'pairs': {
        const people = n % 8 + 2, spare = b - 2;
        const needed = people * 2, onTable = needed + spare;
        if (source?.id === 'variant9-q6-2') {
          const eaters = n % 8 + 2, correct = n % 3;
          const choices = [eaters * 2, eaters * 2 - 2, eaters * 2 + 2];
          const groups = choices.map((_, i) => choices[(i + 3 - correct) % 3]);
          return pictured('chopsticks', { groups }, '选合适的一组筷子', `${eaters} 人吃饭，每人两根筷子。哪一组刚刚好？填 1、2 或 3。`,
            [number(correct + 1, '第几组')], `第 ${correct + 1} 组，正好 ${eaters * 2} 根。`, '每人两根，先求一共要几根，再对照图选一组。');
        }
        return pictured('chopsticks', { count: onTable }, '给每人一双筷子', `${people} 人一起吃饭。桌上有 ${onTable} 根筷子，每人拿两根。大家都拿好后，还剩几根？`, [number(spare)], `要用 ${needed} 根，还剩 ${spare} 根。`, '每人两根，先求一共要几根，再用桌上的根数减去要用的。');
      }
      case 'hidden':
        return pictured('objects', { type: 'hide', a: sum + 1, b, caption: [`共 ${sum + 1} 人，1 人负责找，找到 ${b} 人`] }, '捉迷藏要算谁', `一共有 ${sum + 1} 人玩捉迷藏，小雨负责找，已经找到了 ${b} 人。还有几个人没被找到？`, [number(a)], `${sum + 1}－1－${b}＝${a}（人）。`, '负责找的那个人没有藏起来，先减掉他。');
      case 'share':
        return pictured('objects', { type: 'transfer', a: a + 2 * b, b, theme: 'block', caption: [`小熊原来有 ${a + 2 * b} 块积木，送给小兔 ${b} 块`] }, '送完后比一比', `小熊有 ${a + 2 * b} 块积木，小兔原来没有。小熊送给小兔 ${b} 块后，小熊比小兔多几块？`, [number(a)], `小熊有 ${sum} 块，小兔有 ${b} 块，相差 ${a} 块。`, '先求两人现在各有多少，再求差。');
      case 'range': {
        const min = b - 2;
        if (n % 2 === 0) {
          const allowed = Array.from({ length: a - min }, (_, i) => min + i);
          return inline(`从 ${min} 到 20 里选，把方框里能填的数都写出来。`, `□＜${a}`, '写全能填的数', `从 ${min} 到 20 里找比 ${a} 小的整数，把能填的数都写出来。`, [{ label: '所有能填的数', numbers: allowed }], `${allowed.join('、')}。`, `从 ${min} 开始数，到 ${a - 1} 停。`);
        }
        return pictured('number-line', { values: [min, a], from: min, to: 20 }, '找能填的数', `在 ${min} 到 20 里找比 ${a} 小的整数，其中最小是多少？最大是多少？`, [number(min, '最小'), number(a - 1, '最大')], `最小 ${min}，最大 ${a - 1}。`, `从 ${min} 开始数，不把 ${a} 本身算进去。`);
      }
      case 'compare': {
        const c = a + n % 3 - 1, symbol = a > c ? '>' : a < c ? '<' : '=';
        const equation = `${a}－${b} ○ ${c}－${b}`;
        return inline('在圆圈里填 ＞、＜ 或 ＝。', equation, '比较两个算式', `在圆圈里填 ＞、＜ 或 ＝：${equation}。`, [text('圆圈里的符号', symbol)], `${lower} ${symbol} ${c - b}，填 ${symbol}。`, '两边减去同一个数，比较减之前的两个数就行。');
      }
      case 'order': {
        const row = [sum + 1, a, sum + 4, b - 1];
        const up = n % 2 === 0, sorted = [...row].sort((x, y) => up ? x - y : y - x);
        const label = up ? '从小到大' : '从大到小';
        if (!source && n % 3 === 1) return pictured('dot-cards', { counts: row }, '看点卡排顺序', `数一数每张点卡上的点，把四张卡上的点数${label}排列。`,
          [list(label, sorted)], `${sorted.join('、')}。`, '先数出每张卡上的点数，再按题目要求排列。');
        return pictured('number-line', { values: row, from: 0, to: 20 }, '给四个数排队', `把数轴上标出的四个数${label}排列：${row.join('、')}。`, [list(label, sorted)], `${sorted.join('、')}。`, '数轴上越靠右的数越大。');
      }
      case 'tens': {
        const digit = n % 8 + 1, place = 10 + digit;
        const data = { digit, mode: n % 2 ? 'sticks' : 'ten-frame' };
        if (b === 2) return pictured('tens', data, '看十位与个位', `${place} 有几个十、几个一？`, [number(1, '几个十'), number(digit, '几个一')], `1 个十，${digit} 个一。`, '两位数的左边是十位，右边是个位。');
        if (b === 3) return pictured('tens', data, '写出两位数', `1 个十和 ${digit} 个一组成几？`, [number(place)], `${place}。`, '一个十表示 10，把几个一加进去。');
        return inline('填出中间这个数的前一个数和后一个数。', `□　${place}　□`, '找相邻的数', `${place} 的前一个数和后一个数各是多少？`, [number(place - 1, '前一个数'), number(place + 1, '后一个数')], `前面是 ${place - 1}，后面是 ${place + 1}。`, '往前退 1，往后进 1。');
      }
      case 'list-by-tens': {
        const start = [0, 11, 12, 13, 14, 15][n % 6];
        const end = [16, 17, 18, start === 0 ? 15 : 20][Math.floor(n / 6)];
        const matching = Array.from({ length: end - start + 1 }, (_, i) => start + i).filter(value => Math.floor(value / 10) === 1);
        const instructions = `在 ${start}～${end} 中，十位上是“1”的数有：`;
        return inline(instructions, ['＿，', '数一数，一共有＿个。'], '找出十位上是 1 的数',
          `${instructions}写出所有符合条件的数，再数一数一共有几个。`,
          [{ label: '所有符合条件的数', numbers: matching }, number(matching.length, '一共有几个')],
          `${matching.join('、')}，一共有 ${matching.length} 个。`, '只在给出的范围里找十位是 1 的数。按顺序写，再数一数，别漏掉两头。');
      }
      case 'figures': {
        const shapes = ['○', '△', '□', '◇', '♥', '▲', '■', '●'];
        const at = n % 8, left = b === 3;
        const row = shapes.map((_, i) => shapes[(i + at + b) % 8]);
        row.splice(at, 0, '★');
        return pictured('shapes', { shapes: row, colors: n % 2 === 0 }, '看清图形的位置', `看这一排图形。中间是什么？★ 的${left ? '左' : '右'}边有几个图形？`, [text('中间的图形', row[4], ({ '○': '圆形', '△': '三角形', '□': '正方形', '◇': '菱形', '♥': '心形', '▲': '三角形', '■': '正方形', '●': '圆形', '★': '星星' })[row[4]]), number(left ? at : 8 - at, '有几个')], `中间是 ${row[4]}，有 ${left ? at : 8 - at} 个。`, '第 5 个在正中间；数左右时不算星星。');
      }
      case 'line-total':
        return pictured('lineup', { type: 'total', left: a, right: b, mode: rowMode }, '队伍一共有几人', `小雨排在队伍里，前面有 ${a} 人，后面有 ${b} 人。这一排一共有几人？`, [number(sum + 1)], `一共 ${sum + 1} 人。`, '前面、后面加起来，再把小雨自己算进去。');
      case 'line-other':
        return pictured('lineup', { type: 'other', left: a, total: sum + 1, mode: rowMode }, '队伍另一边的人', `${sum + 1} 人排成一排，小雨左边有 ${a} 人。小雨右边有几人？`, [number(b)], `${sum + 1}－${a}－1＝${b}（人）。`, '先减去左边，再减去小雨。');
      case 'line-between':
        return pictured('lineup', { type: 'between', first: b, last: sum + 1, mode: rowMode }, '两人中间隔几个', `从左往右数，小雨排第 ${b}，小乐排第 ${sum + 1}。他们中间有几人？`, [number(a)], `${sum + 1}－${b}－1＝${a}（人）。`, '只数在两人中间的，不算小雨也不算小乐。');
      case 'sequence': {
        const start = n % 8, step = b - 1;
        const sequence = [0, 1, 2, 3, 4].map(i => step === 1 ? start + i : step === 2 ? 19 - start - 2 * i : start + i * (i + 1) / 2);
        const [next] = sequence.splice(-1);
        const hint = step === 1 ? '每次多 1。' : step === 2 ? '每次少 2。' : '依次多 1、2、3，接下来多 4。';
        return inline('找规律，在方框里填上合适的数。', `${sequence.join('、')}、□`, '找出数列规律', `继续填一个数：${sequence.join('、')}、□。`, [number(next)], `${next}。`, hint);
      }
      case 'youngest': {
        const names = n % 2 ? ['天天', '安安', '果果'] : ['小禾', '小雨', '小满'];
        const [youngest, first, second] = [0, 1, 2].map(i => names[(i + n) % 3]);
        const clues = [`${first}比${youngest}大 ${2 + Math.floor(n / 6)} 岁。`, `${second}比${youngest}大 1 岁。`];
        if (n % 2) clues.reverse();
        const ask = '谁的年龄最小？请写全名字。';
        return inline(ask, clues, '找年龄最小的人', `${clues.join('')}${ask}`, [text('年龄最小的是', youngest)],
          `${youngest}。`, '找出两句话里都被说成更小的那个人。');
      }
      case 'symbols': {
        const shape = n % 2 ? ['★', '◇'] : ['●', '△'];
        const [first, second] = shape;
        if (source?.id === 'park16-b4-2') {
          const third = n % 2 ? '■' : '♥', c = 1 + n % 3;
          const equations = [`${first}＋${second}＋${third}＝${sum + c}`, `${first}＋${second}＋${third}＋${third}＝${sum + 2 * c}`, `${first}＋${third}＝${b + c}`];
          return inline('看三行图形算式，填出每种图形表示的数。', equations, '三个图形各表示几', `${equations.join('，')}。三种图形各表示几？`,
            [number(b, `${first} 表示几`), number(a, `${second} 表示几`), number(c, `${third} 表示几`)],
            `${first}＝${b}，${second}＝${a}，${third}＝${c}。`, `先用前两行的得数相减，找出多出来的 ${third}，再代入第三行。`);
        }
        const equations = [`${first}＋${second}＝${sum}`, `${first}＋${first}＋${second}＝${sum + b}`];
        return inline(`每个${first}、${second}都代表一个数。两个图形各表示几？`, equations, '多出来一个图形', `${equations.join('，')}。${first} 和 ${second} 各表示几？`, [number(b, `${first} 表示几`), number(a, `${second} 表示几`)], `${first}＝${b}，${second}＝${a}。`, `第二行只多了一个 ${first}，用两个和相减。`);
      }
      case 'balance': {
        const names = ['番茄', '茄子', '胡萝卜', '白菜'];
        const lightest = b - 1, heavy = 7 + Math.floor(n % 8 / 4);
        const weights = names.map((_, i) => [lightest, lightest + 1, 6, heavy][(i + n % 8) % 4]);
        const sorted = [...names].sort((x, y) => weights[names.indexOf(x)] - weights[names.indexOf(y)]);
        return pictured('balance', { names, weights }, '看天平排轻重', `天平都是平衡的，砝码同样重。从轻到重排列四种蔬菜。`, sorted.map((name, i) => text(`第 ${i + 1} 个`, name, ...(name === '番茄' ? ['西红柿'] : []))), `${sorted.join('、')}。`, '砝码都一样重，先找砝码最少的一架天平。');
      }
    }
  }

  function shuffle(items, random) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function interleavePapers(sources) {
    const groups = new Map();
    for (const source of sources) {
      const paper = paperOf(source);
      if (!groups.has(paper)) groups.set(paper, []);
      groups.get(paper).push(source);
    }
    const size = Math.max(...[...groups.values()].map(group => group.length));
    return Array.from({ length: size }, (_, i) => [...groups.values()].flatMap(group => group[i] ? [group[i]] : [])).flat();
  }

  function createRound({ topics, sources = [], avoid = [], earned = [], spreadPapers = false, random = Math.random }, classic) {
    const repeat = new Set(avoid), rewarded = new Set(earned);
    const priority = id => (rewarded.has(id) ? 2 : 0) + (repeat.has(id) ? 1 : 0);
    const generated = (pattern, source) => {
      const indices = Array.from({ length: variants }, (_, n) => n);
      const order = pattern === TWO_STEP_TOPIC
        ? shuffle([0, 1, 2, 3], random).map(kind => shuffle(indices.filter(n => n % 4 === kind), random)) : null;
      const slots = order ? Array.from({ length: variants / 4 }, (_, i) => order.map(group => group[i])).flat() : shuffle(indices, random);
      return slots.map(n => ({ id: variantId(pattern, n), build: () => make(pattern, n, source) }));
    };
    const arrange = choices => choices.sort((a, b) => priority(a.id) - priority(b.id));
    const shuffled = shuffle(sources, random);
    const buckets = sources.length
      ? (spreadPapers ? interleavePapers(shuffled) : shuffled).map(source => {
        const pattern = recordPattern.get(source.id);
        const topic = topics?.includes(TWO_STEP_TOPIC) && isTwoStep(source) ? TWO_STEP_TOPIC : source.category;
        return { topic, source, assessedSourceId: pattern ? source.id : undefined,
          choices: arrange((pattern ? [pattern] : topicPatterns[source.category]).flatMap(skin => generated(skin, source))) };
      })
      : topics.map(topic => ({ topic, choices: arrange([
        ...shuffle((classic[topic] ?? []).map((item, i) => ({ id: `extension:${topic}:${i}`, build: () => item })), random),
        ...(topic === TWO_STEP_TOPIC ? generated(topic) : shuffle(topicPatterns[topic].flatMap(pattern => generated(pattern)), random))
      ]) }));
    const result = [], seen = new Set(), prompts = new Set();
    // Alternate sources or topics within each priority, instead of filling the round from just one.
    for (let rank = 0; rank <= 3 && result.length < ROUND_SIZE; rank++) {
      for (let progressed = true; progressed && result.length < ROUND_SIZE;) {
        progressed = false;
        for (const { topic, source, assessedSourceId, choices } of buckets) {
          while (choices.length && priority(choices[0].id) <= rank) {
            const candidate = choices.shift();
            if (seen.has(candidate.id)) continue;
            const item = candidate.build();
            // Some picture questions intentionally reuse the instructions but change the picture.
            const signature = item.prompt + (item.figure ?? '');
            if (prompts.has(signature)) continue;
            seen.add(candidate.id);
            prompts.add(signature);
            result.push({ ...item, topicId: topic, source, assessedSourceId, rewardId: candidate.id });
            progressed = true;
            break;
          }
          if (result.length === ROUND_SIZE) break;
        }
      }
    }
    return result;
  }

  const canAssess = record => recordPattern.has(record.id);
  const variantId = (pattern, n) => `extension:v:${pattern}:${n}`;
  function validAssessmentVariant(sourceId, id) {
    const [, pattern, index] = typeof id === 'string' ? /^extension:v:([a-z-]+):(0|[1-9]\d?)$/u.exec(id) ?? [] : [];
    return Boolean(pattern && pattern === recordPattern.get(sourceId) && Number(index) < variants);
  }

  function assessmentRound(sources, historyOf, random = Math.random) {
    const seen = new Set();
    const signature = item => JSON.stringify([item.prompt, item.worksheet?.lines, item.figure]);
    return sources.filter(canAssess).slice(0, ROUND_SIZE).flatMap(source => {
      const pattern = recordPattern.get(source.id);
      const { shown = [], lastPassed } = historyOf(source.id) ?? {};
      const keyOf = id => signature(make(pattern, Number(id.split(':').at(-1)), source));
      const passedKey = validAssessmentVariant(source.id, lastPassed) ? keyOf(lastPassed) : '';
      const recent = new Map();
      for (const id of shown) {
        if (!validAssessmentVariant(source.id, id)) continue;
        const key = keyOf(id);
        if (!recent.has(key)) recent.set(key, shown.length - recent.size);
      }
      // Prefer never-shown questions, then the least recently shown after exhausting the pool.
      const choices = shuffle(Array.from({ length: variants }, (_, i) => i), random).map(n => {
        const item = make(pattern, n, source);
        return { item, n, key: signature(item) };
      }).filter(({ key }) => key !== passedKey && !seen.has(key));
      choices.sort((a, b) => (recent.get(a.key) ?? 0) - (recent.get(b.key) ?? 0));
      const pick = choices[0];
      if (!pick) return [];
      seen.add(pick.key);
      return [{ ...pick.item, topicId: source.category, source, rewardId: variantId(pattern, pick.n) }];
    });
  }

  window.NotebookExtension = { ROUND_SIZE, TWO_STEP_TOPIC, createRound, paperOf, scopePapers, inExamRange, isTwoStep,
    canAssess, assessmentRound, validAssessmentVariant };
})();
