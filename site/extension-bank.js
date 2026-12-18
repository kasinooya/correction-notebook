(() => {
  'use strict';

  const ROUND_SIZE = 10;
  const variants = 24;
  const TWO_STEP_TOPIC = 'two-step';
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
    numbers: ['range', 'compare', 'order', 'tens'],
    position: ['figures', 'line-total', 'line-other', 'line-between'],
    logic: ['sequence', 'symbols', 'balance']
  };
  // Keep a specific skill for each archived mistake, not just its broad topic.
  const recordPattern = new Map(Object.entries({
    missing: 'park6-b1-1 park6-b1-2 park7-q7-1-2 park7-q7-2-1 variant9-q1-3-4 park14-a2-11',
    [TWO_STEP_TOPIC]: 'park11-a6-3-3 park12-a6-3-3 park14-a1-1-2 park14-a1-1-3 park14-a1-2-2 park14-a1-3-3',
    bound: 'park9-q1-2-4 park9-q5-5',
    sign: 'park9-q2-2 park9-q2-8', same: 'park16-a4', 'sum-diff': 'park13-a8',
    join: 'park9-q4-1 park16-a10', part: 'park6-b2-2 park9-q4-6 park14-b2',
    difference: 'park9-q5-4 mixed1-q8-1 mixed1-q8-2', addend: 'park14-a2-7',
    either: 'park8-b3 self2-b1 variant68-q3-2', supply: 'park16-a8-4', pairs: 'variant9-q6-2', hidden: 'park11-b2', share: 'park14-b3-2',
    range: 'park6-b3-1 park6-b3-3-2 park8-q5-1 variant68-q2-1', compare: 'park8-q3-2-4 park9-q1-1-4',
    order: 'park13-a9-2 park13-a2', tens: 'park13-a3-5 park13-a3-4 park13-a3-3 park13-a3-2 park14-a2-10',
    figures: 'park9-q5-3-4 self2-a4-2 comprehensive1-c2-4', 'line-total': 'park10-b1-count park10-b1-draw',
    'line-other': 'park14-a4-4', 'line-between': 'park15-b3',
    sequence: 'park9-q5-6 unit2-b2', symbols: 'park16-b4-1 park16-b4-2', balance: 'park8-b4'
  }).flatMap(([pattern, ids]) => ids.split(' ').map(id => [id, pattern])));
  const isTwoStep = record => record.category === 'calc' && recordPattern.get(record.id) === TWO_STEP_TOPIC;

  const number = (value, label = '我的答案') => ({ label, value });
  const text = (label, ...value) => ({ label, value });
  const list = (label, numbers) => ({ label, numbers, ordered: true });
  const quantity = (value, unit, ...expressions) => ({ value, unit, expressions });

  function diagram(rows) {
    return `<svg class="figure-svg" viewBox="0 0 480 ${rows.length * 52 + 16}" role="img" aria-label="题干图示" font-family="inherit">${rows.map((row, y) => {
      const cells = Array.isArray(row) ? row : [row];
      const width = 448 / cells.length;
      return cells.map((cell, x) => `<g transform="translate(${16 + x * width} ${9 + y * 52})">
        <rect width="${width - 6}" height="42" rx="8" fill="${x % 2 ? '#fff3dd' : '#edf4e8'}" stroke="#d6e3d4"/>
        <text x="${(width - 6) / 2}" y="28" text-anchor="middle" fill="#294737" font-size="${cells.length > 8 ? 16 : 20}">${cell}</text></g>`).join('');
    }).join('')}</svg>`;
  }

  function make(id, n) {
    const a = 4 + n % 8, b = 2 + Math.floor(n / 8), lower = a - b, sum = a + b;
    const build = (title, prompt, checks, answer, hint, ...rows) => ({ title, prompt, checks, answer, hint, figure: diagram(rows) });
    switch (id) {
      case TWO_STEP_TOPIC: {
        const kind = n % 4, variant = Math.floor(n / 4);
        const [op1, op2] = [['＋', '＋'], ['－', '－'], ['＋', '－'], ['－', '＋']][kind];
        const x = 8 + variant, y = 2 + variant % 3, z = 1 + (variant + kind) % 3;
        const middle = x + (op1 === '＋' ? y : -y), result = middle + (op2 === '＋' ? z : -z);
        const values = [x, y, z, result];
        const blankAt = [3, 0, 1, 2, 3, 0][variant];
        const terms = values.map((value, i) => i === blankAt ? '□' : value);
        const equation = `${terms[0]}${op1}${terms[1]}${op2}${terms[2]}＝${terms[3]}`;
        const hint = blankAt === 3 ? '先算前两个数，再用得数做第二步。' : '先想缺的是哪一个数，可以倒着推算，最后填回原式检查。';
        return build(blankAt === 3 ? '两步算得数' : '两步算式填空', `${equation}，方框里填几？`, [number(values[blankAt])],
          `${values[blankAt]}。先算 ${x}${op1}${y}＝${middle}，再算 ${middle}${op2}${z}＝${result}。`, hint, equation);
      }
      case 'missing': {
        const forms = [
          [`□＋${b}－1＝${sum - 1}`, a, `${sum - 1}＋1－${b}＝${a}`],
          [`${a + 1}－□－1＝${lower}`, b, `${a + 1}－1－${lower}＝${b}`],
          [`${lower}＝□－${b}－1`, a + 1, `${lower}＋${b}＋1＝${a + 1}`]
        ];
        const [equation, value, explain] = forms[n % forms.length];
        return build('方框里的数', `${equation}，方框里填几？`, [number(value)], `${value}。${explain}。`, '先找空格的位置，用逆运算求出，再填回原式检查。', equation);
      }
      case 'sign': {
        const add = n % 2 === 0, total = add ? sum : lower;
        return build('选加号还是减号', `在圆圈里填 ＋ 或 －：${a} ○ ${b} ＝ ${total + 1}－1。`, [text('圆圈里的符号', add ? '+' : '-')], `${add ? '＋' : '－'}。${a}${add ? '＋' : '－'}${b}＝${total}。`, '先算等号右边，再想左边用什么符号才能得到一样的数。', `${a} ○ ${b} ＝ ${total + 1}－1`);
      }
      case 'bound':
        return build('找最大和最小', `使 ${a}－□＜${b}，方框里可以填 0 到 ${a} 的整数，最大能填几？最小能填几？`, [number(a, '最大填'), number(lower + 1, '最小填')], `最大 ${a}，最小 ${lower + 1}。`, `填 ${lower} 时得数刚好是 ${b}，要更小就得多减 1。`, `${a}－□ ＜ ${b}`);
      case 'same':
        return build('一样的和', `${a}＋${b} 与 （${a - 1}＋□）的和相同。方框里填几？`, [number(b + 1)], `${b + 1}。两边的和都是 ${sum}。`, '第一个数少了 1，第二个数就要多 1，和才不变。', [`${a}＋${b}`, `${a - 1}＋□`]);
      case 'sum-diff':
        return build('算和与差', `比一比 ${a} 和 ${b}。它们的和与差分别是多少？`, [number(sum, '和'), number(lower, '差')], `和是 ${sum}，差是 ${lower}。`, '求和用加法；求差时用大数减小数。', [a, b]);
      case 'join':
        return build('两部分合起来', `小树上停着 ${a} 只小鸟，又飞来了 ${b} 只。现在一共有几只？`, [quantity(sum, '只', `${a}+${b}`, `${b}+${a}`)], `${a}＋${b}＝${sum}（只）。`, '把原来的和又飞来的合起来。', [`原来 ${a} 只`, `飞来 ${b} 只`, '一共？']);
      case 'part':
        return build('总数减去一部分', `一共要做 ${sum} 张卡片，已经做了 ${b} 张${n % 2 ? `，其中有 ${b - 1} 张是黄色的` : ''}。还有几张没做？`, [quantity(a, '张', `${sum}-${b}`)], `${sum}－${b}＝${a}（张）。`, '只需要知道一共要做多少、已经做了多少。', [`总共 ${sum} 张`], [`已经做了 ${b} 张`, '还没做？']);
      case 'difference': {
        const more = n % 2 === 0, value = more ? sum : lower, relation = more ? '多' : '少';
        return build('谁比谁多或少', `桌上有 ${a} 个圆片，三角片比圆片${relation} ${b} 个。三角片有多少个？`, [quantity(value, '个', `${a}${more ? '+' : '-'}${b}`, ...(more ? [`${b}+${a}`] : []))], `${a}${more ? '＋' : '－'}${b}＝${value}（个）。`, `要求三角片，从圆片的数量出发，${relation}用${more ? '加' : '减'}法。`, [`圆片 ${a} 个`, `三角片${relation} ${b} 个`]);
      }
      case 'addend':
        return build('求两个加数的和', `第一个加数是 ${a}，第二个比它少 ${b}。这两个数的和是多少？`, [number(a + lower)], `第二个加数是 ${lower}，两数的和是 ${a + lower}。`, '先求第二个加数，再求两个加数的和。', [`第一个 ${a}`, `第二个少 ${b}`, '和是？']);
      case 'either':
        return build('相差有两种可能', `有 ${a} 个苹果，梨和苹果相差 ${b} 个。梨最少有几个？最多有几个？`, [number(lower, '最少'), number(sum, '最多')], `最少 ${lower} 个，最多 ${sum} 个。`, '相差只告诉你差多少，梨可以多，也可以少。', [`苹果 ${a} 个`, `梨相差 ${b} 个`]);
      case 'supply': {
        const seats = b * 2 + 1 + n % 3;
        return build('每人一份够不够', `有 ${a} 个小朋友和 ${b} 个大人，要每人一把椅子，现有 ${seats} 把，够吗？`, [text('填「够」或「不够」', ...(seats >= sum ? ['够', '够了'] : ['不够']))], `一共 ${sum} 人，${seats} 把椅子${seats >= sum ? '够' : '不够'}。`, '先合计人数，再比较椅子的把数。', [`小朋友 ${a} 人`, `大人 ${b} 人`], [`椅子 ${seats} 把`]);
      }
      case 'pairs': {
        const people = n % 8 + 2, spare = b - 2;
        const needed = people * 2, onTable = needed + spare;
        return build('给每人一双筷子', `${people} 人一起吃饭。桌上有 ${onTable} 根筷子，每人拿两根。大家都拿好后，还剩几根？`, [number(spare)], `要用 ${needed} 根，还剩 ${spare} 根。`, '每人两根，先求一共要几根，再用桌上的根数减去要用的。', [`${people} 人`, '每人 2 根', `共有 ${onTable} 根`]);
      }
      case 'hidden':
        return build('捉迷藏要算谁', `一共有 ${sum + 1} 人玩捉迷藏，小雨负责找，已经找到了 ${b} 人。还有几个人没被找到？`, [number(a)], `${sum + 1}－1－${b}＝${a}（人）。`, '负责找的那个人没有藏起来，先减掉他。', [`共 ${sum + 1} 人`], ['找人 1 人', `已找到 ${b} 人`, '没找到？']);
      case 'share':
        return build('送完后比一比', `小熊有 ${a + 2 * b} 块积木，小兔原来没有。小熊送给小兔 ${b} 块后，小熊比小兔多几块？`, [number(a)], `小熊有 ${sum} 块，小兔有 ${b} 块，相差 ${a} 块。`, '先求两人现在各有多少，再求差。', [`原来：小熊 ${a + 2 * b} 块`, '小兔 0 块'], [`送给小兔 ${b} 块`]);
      case 'range': {
        const min = b - 2;
        if (n % 2 === 0) {
          const allowed = Array.from({ length: a - min }, (_, i) => min + i);
          return build('写全能填的数', `从 ${min} 到 20 里找比 ${a} 小的整数，把能填的数都写出来。`, [{ label: '所有能填的数', numbers: allowed }], `${allowed.join('、')}。`, `从 ${min} 开始数，到 ${a - 1} 停。`, [min, '…', a, '…', 20]);
        }
        return build('找能填的数', `在 ${min} 到 20 里找比 ${a} 小的整数，其中最小是多少？最大是多少？`, [number(min, '最小'), number(a - 1, '最大')], `最小 ${min}，最大 ${a - 1}。`, `从 ${min} 开始数，不把 ${a} 本身算进去。`, [min, '…', a, '…', 20]);
      }
      case 'compare': {
        const c = a + n % 3 - 1, symbol = a > c ? '>' : a < c ? '<' : '=';
        return build('比较两个算式', `在圆圈里填 ＞、＜ 或 ＝：${a}－${b} ○ ${c}－${b}。`, [text('圆圈里的符号', symbol)], `${lower} ${symbol} ${c - b}，填 ${symbol}。`, '两边减去同一个数，比较减之前的两个数就行。', `${a}－${b} ○ ${c}－${b}`);
      }
      case 'order': {
        const row = [sum + 1, a, sum + 4, b - 1];
        const up = n % 2 === 0, sorted = [...row].sort((x, y) => up ? x - y : y - x);
        const label = up ? '从小到大' : '从大到小';
        return build('给四个数排队', `把这四个数${label}排列：${row.join('、')}。`, [list(label, sorted)], `${sorted.join('、')}。`, '先找最小或最大的数，再一个一个比较。', row);
      }
      case 'tens': {
        const digit = n % 8 + 1, place = 10 + digit;
        if (b === 2) return build('看十位与个位', `${place} 有几个十、几个一？`, [number(1, '几个十'), number(digit, '几个一')], `1 个十，${digit} 个一。`, '两位数的左边是十位，右边是个位。', ['十位', '个位'], [1, digit]);
        if (b === 3) return build('写出两位数', `1 个十和 ${digit} 个一组成几？`, [number(place)], `${place}。`, '一个十表示 10，把几个一加进去。', ['1 个十', `${digit} 个一`]);
        return build('找相邻的数', `${place} 的前一个数和后一个数各是多少？`, [number(place - 1, '前一个数'), number(place + 1, '后一个数')], `前面是 ${place - 1}，后面是 ${place + 1}。`, '往前退 1，往后进 1。', ['□', place, '□']);
      }
      case 'figures': {
        const shapes = ['○', '△', '□', '◇', '♥', '▲', '■', '●'];
        const at = n % 8, left = b === 3;
        const row = shapes.map((_, i) => shapes[(i + at + b) % 8]);
        row.splice(at, 0, '★');
        return build('看清图形的位置', `这一排是 ${row.join(' ')}。中间是什么？★ 的${left ? '左' : '右'}边有几个图形？`, [text('中间的图形', row[4], ({ '○': '圆形', '△': '三角形', '□': '正方形', '◇': '菱形', '♥': '心形', '▲': '三角形', '■': '正方形', '●': '圆形', '★': '星星' })[row[4]]), number(left ? at : 8 - at, '有几个')], `中间是 ${row[4]}，有 ${left ? at : 8 - at} 个。`, '第 5 个在正中间；数左右时不算星星。', row);
      }
      case 'line-total':
        return build('队伍一共有几人', `小雨排在队伍里，前面有 ${a} 人，后面有 ${b} 人。这一排一共有几人？`, [number(sum + 1)], `一共 ${sum + 1} 人。`, '前面、后面加起来，再把小雨自己算进去。', [`前面 ${a} 人`, '小雨', `后面 ${b} 人`]);
      case 'line-other':
        return build('队伍另一边的人', `${sum + 1} 人排成一排，小雨左边有 ${a} 人。小雨右边有几人？`, [number(b)], `${sum + 1}－${a}－1＝${b}（人）。`, '先减去左边，再减去小雨。', [`左边 ${a} 人`, '小雨', '右边？']);
      case 'line-between':
        return build('两人中间隔几个', `从左往右数，小雨排第 ${b}，小乐排第 ${sum + 1}。他们中间有几人？`, [number(a)], `${sum + 1}－${b}－1＝${a}（人）。`, '只数在两人中间的，不算小雨也不算小乐。', [`第 ${b} 名`, '中间？', `第 ${sum + 1} 名`]);
      case 'sequence': {
        const start = n % 8, step = b - 1;
        const sequence = [0, 1, 2, 3, 4].map(i => step === 1 ? start + i : step === 2 ? 19 - start - 2 * i : start + i * (i + 1) / 2);
        const [next] = sequence.splice(-1);
        const hint = step === 1 ? '每次多 1。' : step === 2 ? '每次少 2。' : '依次多 1、2、3，接下来多 4。';
        return build('找出数列规律', `继续填一个数：${sequence.join('、')}、□。`, [number(next)], `${next}。`, hint, [...sequence, '□']);
      }
      case 'symbols':
        return build('多出来一个图形', `○＋△＝${sum}，○＋○＋△＝${sum + b}。○ 和 △ 各表示几？`, [number(b, '○ 表示几'), number(a, '△ 表示几')], `○＝${b}，△＝${a}。`, '第二行只多了一个 ○，用两个和相减。', [`○＋△＝${sum}`], [`○＋○＋△＝${sum + b}`]);
      case 'balance': {
        const names = ['红盒', '蓝盒', '绿盒'];
        const weights = names.map((_, i) => [b, a + 1, sum + 1][(i + n) % 3]);
        const sorted = [...names].sort((x, y) => weights[names.indexOf(x)] - weights[names.indexOf(y)]);
        return build('给盒子按重量排序', `用同样大的砝码称重：${names.map((name, i) => `${name}和 ${weights[i]} 个砝码一样重`).join('，')}。从轻到重给盒子排队。`, sorted.map((name, i) => text(`第 ${i + 1} 个`, name, name[0])), `${sorted.join('、')}。`, '砝码都一样大，从数量最少的盒子开始排。', names.map((name, i) => `${name} ${weights[i]} 个`));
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
    const generated = pattern => {
      const indices = Array.from({ length: variants }, (_, n) => n);
      const order = pattern === TWO_STEP_TOPIC
        ? shuffle([0, 1, 2, 3], random).map(kind => shuffle(indices.filter(n => n % 4 === kind), random)) : null;
      const slots = order ? Array.from({ length: variants / 4 }, (_, i) => order.map(group => group[i])).flat() : shuffle(indices, random);
      return slots.map(n => ({ id: `extension:v:${pattern}:${n}`, build: () => make(pattern, n) }));
    };
    const arrange = choices => choices.sort((a, b) => priority(a.id) - priority(b.id));
    const shuffled = shuffle(sources, random);
    const buckets = sources.length
      ? (spreadPapers ? interleavePapers(shuffled) : shuffled).map(source => {
        const pattern = recordPattern.get(source.id);
        const topic = topics?.includes(TWO_STEP_TOPIC) && isTwoStep(source) ? TWO_STEP_TOPIC : source.category;
        return { topic, source, choices: arrange((pattern ? [pattern] : topicPatterns[source.category]).flatMap(generated)) };
      })
      : topics.map(topic => ({ topic, choices: arrange([
        ...shuffle((classic[topic] ?? []).map((item, i) => ({ id: `extension:${topic}:${i}`, build: () => item })), random),
        ...(topic === TWO_STEP_TOPIC ? generated(topic) : shuffle(topicPatterns[topic].flatMap(generated), random))
      ]) }));
    const result = [], seen = new Set(), prompts = new Set();
    // Alternate sources or topics within each priority, instead of filling the round from just one.
    for (let rank = 0; rank <= 3 && result.length < ROUND_SIZE; rank++) {
      for (let progressed = true; progressed && result.length < ROUND_SIZE;) {
        progressed = false;
        for (const { topic, source, choices } of buckets) {
          while (choices.length && priority(choices[0].id) <= rank) {
            const candidate = choices.shift();
            if (seen.has(candidate.id)) continue;
            const item = candidate.build();
            if (prompts.has(item.prompt)) continue;
            seen.add(candidate.id);
            prompts.add(item.prompt);
            result.push({ ...item, topicId: topic, source, rewardId: candidate.id });
            progressed = true;
            break;
          }
          if (result.length === ROUND_SIZE) break;
        }
      }
    }
    return result;
  }

  window.NotebookExtension = { ROUND_SIZE, TWO_STEP_TOPIC, createRound, paperOf, scopePapers, inExamRange, isTwoStep };
})();
