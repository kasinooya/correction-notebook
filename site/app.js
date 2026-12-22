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
  const statusText = { pending: '待复习', corrected: '已订正', mastered: '已掌握' };
  function svgFigure(body, width, height, label) {
    return `<svg class="figure-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><g font-family="inherit">${body}</g></svg>`;
  }
  function tenFrame(x, y, count, color = '#e9a23b') {
    const grid = 'M0 42h190 M38 0v84 M76 0v84 M114 0v84 M152 0v84';
    return `<g transform="translate(${x} ${y})"><rect width="190" height="84" rx="6" fill="#fff" stroke="#8aa089" stroke-width="2"/>
      <path d="${grid}" fill="none" stroke="#8aa089" stroke-width="2"/>
      ${dotRow(19, 21, Math.min(5, count), color, 11, 38)}${dotRow(19, 63, Math.max(0, count - 5), color, 11, 38)}</g>`;
  }
  function dotRow(x, y, count, color = '#f0a04b', radius = 11, gap = 32) {
    return Array.from({ length: count }, (_, i) =>
      `<circle cx="${x + i * gap}" cy="${y}" r="${radius}" fill="${color}" stroke="#7a5b21" stroke-width="2"/>`).join('');
  }
  function cross(x, y) {
    return `<path d="M${x - 8} ${y - 8} L${x + 8} ${y + 8} M${x + 8} ${y - 8} L${x - 8} ${y + 8}" stroke="#b4462e" stroke-width="3" stroke-linecap="round"/>`;
  }
  function shape(x, y, type, color = '#e7a13b', size = 17) {
    if (type === 'circle') return `<circle cx="${x}" cy="${y}" r="${size}" fill="${color}" stroke="#7a5b21" stroke-width="2"/>`;
    if (type === 'triangle') return `<path d="M${x} ${y - size} L${x + size} ${y + size} L${x - size} ${y + size} Z" fill="${color}" stroke="#7a5b21" stroke-width="2"/>`;
    if (type === 'square') return `<rect x="${x - size}" y="${y - size}" width="${size * 2}" height="${size * 2}" rx="4" fill="${color}" stroke="#7a5b21" stroke-width="2"/>`;
    if (type === 'star') {
      const points = Array.from({ length: 10 }, (_, i) => {
        const angle = i * Math.PI / 5;
        const radius = size * (i % 2 ? 0.45 : 1);
        return `${(x + radius * Math.sin(angle)).toFixed(1)},${(y - radius * Math.cos(angle)).toFixed(1)}`;
      }).join(' ');
      return `<polygon points="${points}" fill="${color}" stroke="#7a5b21" stroke-width="2"/>`;
    }
    return '';
  }
  function shapeRow(x, y, count, type, color = '#e7a13b', size = 17, gap = 42) {
    return Array.from({ length: count }, (_, i) => shape(x + i * gap, y, type, color, size)).join('');
  }
  function face(x, y, color = '#f2b879') {
    return `<g><circle cx="${x}" cy="${y}" r="17" fill="${color}" stroke="#8a5a2b" stroke-width="2"/><circle cx="${x - 5}" cy="${y - 3}" r="2.2" fill="#213329"/><circle cx="${x + 5}" cy="${y - 3}" r="2.2" fill="#213329"/><path d="M${x - 5} ${y + 6} Q${x} ${y + 10} ${x + 5} ${y + 6}" fill="none" stroke="#8a5a2b" stroke-width="1.8" stroke-linecap="round"/></g>`;
  }
  function bird(x, y, color = '#6aa7d8') {
    return `<g transform="translate(${x} ${y})"><circle r="12" fill="${color}"/><circle cx="7" cy="-4" r="2.4" fill="#213329"/><path d="M11 1 20 -1 11 5Z" fill="#f2b84b"/><path d="M-6 -9 Q0 -15 7 -10" stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
  }
  function vBird(x, y, color = '#6aa7d8') {
    return `<path d="M${x - 10} ${y + 5} Q${x} ${y - 8} ${x + 10} ${y + 5}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`;
  }
  function pencil(x, y, color = '#e7a13b') {
    return `<g><rect x="${x - 4}" y="${y}" width="8" height="26" fill="${color}" stroke="#7a5b21" stroke-width="1.5"/><path d="M${x - 4} ${y} L${x} ${y - 9} L${x + 4} ${y} Z" fill="#f6d9a0" stroke="#7a5b21" stroke-width="1.5"/></g>`;
  }
  function chair(x, y) {
    return `<g transform="translate(${x} ${y})" stroke="#7a5b21" stroke-width="2.5" stroke-linecap="round"><path d="M-8 6v10 M8 6v10" fill="none"/><rect x="-10" y="-14" width="20" height="15" rx="4" fill="#f2b879"/><rect x="-12" y="1" width="24" height="6" rx="2" fill="#d9a06b"/></g>`;
  }
  function numberBox(x, y, text, blank = false) {
    return `<g><rect x="${x}" y="${y}" width="64" height="52" rx="10" fill="${blank ? '#fff' : '#eef4ea'}" stroke="#8aa089" stroke-width="2"/><text x="${x + 32}" y="${y + 34}" font-size="22" text-anchor="middle" fill="#213329">${text}</text></g>`;
  }
  const quantity = (value, unit, ...expressions) => ({ value, unit, expressions });
  const analogBank = {
    calc: [
      { title: '凑十算一算', prompt: '看图想一想怎样凑成 10，再填得数：8＋5＝□。', checks: [{ value: 13 }],
        figure: svgFigure(tenFrame(18, 20, 8) + tenFrame(218, 20, 5), 440, 150, '两个十格框：第一框 8 个圆，第二框 5 个圆'),
        answer: '13。8＋2＝10，10＋3＝13。', hint: '8 还差 2 个凑成 10，把 5 分成 2 和 3。' },
      { title: '看图列式', prompt: '树枝上原来有 5 只小鸟，又飞来 3 只。现在一共有几只？', checks: [quantity(8, '只', '5+3', '3+5')],
        figure: svgFigure(`<path d="M20 128 Q210 144 400 116" fill="none" stroke="#8a6a2f" stroke-width="8" stroke-linecap="round"/>${[50, 95, 140, 185, 230].map((x, i) => bird(x, 108 + (i % 2) * 5)).join('')}${vBird(296, 62)}${vBird(338, 46)}${vBird(380, 64)}`, 440, 170, '树枝上有 5 只小鸟，又飞来 3 只小鸟'),
        answer: '5＋3＝8（只）。', hint: '“又飞来”是把两部分合起来，用加法。' },
      { title: '画图算减法', prompt: '9 个橙子，拿走 4 个，还剩几个？先看图再列式。', checks: [quantity(5, '个', '9-4')],
        figure: svgFigure(dotRow(30, 82, 9, '#f0a04b', 15, 40) + [30, 70, 110, 150].map(x => cross(x, 82)).join(''), 430, 150, '9 个圆，其中 4 个被划掉'),
        answer: '9－4＝5（个）。', hint: '从 9 个里去掉 4 个，剩下 5 个。' },
      { title: '方框里填几', prompt: '□＋6－2＝13，方框里填几？', checks: [{ value: 9 }],
        figure: svgFigure(numberBox(20, 27, '□', true) + numberBox(173, 27, '', true) + numberBox(326, 27, '13') +
          '<path d="M95 53h65l-7 -5m7 5-7 5 M248 53h65l-7 -5m7 5-7 5" fill="none" stroke="#52745c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<text x="127" y="42" font-size="19" text-anchor="middle" fill="#213329">＋6</text><text x="280" y="42" font-size="19" text-anchor="middle" fill="#213329">－2</text>',
          410, 102, '从左到右：方框里的数加 6 得到中间的数，再减 2 得到 13。'),
        answer: '9。', hint: '从 13 倒着算：13＋2＝15，15－6＝9。验算：9＋6－2＝13。' },
      { title: '凑十再相加', prompt: '看图想一想怎样凑成 10，再填得数：9＋4＝□。', checks: [{ value: 13 }],
        figure: svgFigure(tenFrame(18, 20, 9) + tenFrame(218, 20, 4), 440, 150, '两个十格框：第一框 9 个圆，第二框 4 个圆'),
        answer: '13。9＋1＝10，10＋3＝13。', hint: '9 还差 1 个凑成 10，把 4 分成 1 和 3。' }
    ],
    reading: [
      { title: '一共送了几张', prompt: '小南先送给同学 4 张贴纸，又送了 5 张。一共送了几张？', checks: [quantity(9, '张', '4+5', '5+4')],
        figure: svgFigure(shapeRow(100, 58, 4, 'star', '#f2c14b', 17, 42) + shapeRow(100, 123, 5, 'star', '#f2c14b', 17, 42) +
          '<text x="30" y="63" font-size="17" fill="#586359">第一次</text><text x="30" y="128" font-size="17" fill="#586359">第二次</text>', 320, 150, '两行五角星，上面 4 个，下面 5 个'),
        answer: '4＋5＝9（张）。', hint: '问“一共送了几张”，把两次送的合起来。' },
      { title: '盒子里还剩几支', prompt: '盒子里有 9 支铅笔，拿出了 3 支。盒子里还剩几支？', checks: [quantity(6, '支', '9-3')],
        figure: svgFigure(`<rect x="20" y="20" width="350" height="64" rx="10" fill="#fff" stroke="#8aa089" stroke-width="2"/>
          ${Array.from({ length: 9 }, (_, i) => pencil(51 + i * 36, 42) + (i >= 6 ? cross(51 + i * 36, 52) : '')).join('')}`, 390, 104, '一盒铅笔，最后 3 支被划掉，表示拿走。'),
        answer: '9－3＝6（支）。', hint: '“拿出”是去掉，用减法。' },
      { title: '每人一把够吗', prompt: '8 个小朋友要坐下来画画，教室里有 5 把椅子。每人一把，还缺几把？', checks: [quantity(3, '把', '8-5')],
        figure: svgFigure(Array.from({ length: 8 }, (_, i) => face(42 + i * 44, 35) + (i < 5 ? chair(42 + i * 44, 87) : '')).join(''), 392, 118, '8 个小朋友，下面 5 把椅子'),
        answer: '8－5＝3（把），还缺 3 把。', hint: '人比椅子多，缺的部分用减法。' },
      { title: '又放进去几块', prompt: '盘子里有 6 块饼干，又放进去 4 块。现在盘子里有几块？', checks: [quantity(10, '块', '6+4', '4+6')],
        figure: svgFigure(dotRow(90, 37, 6, '#c98a4b', 13, 36) + dotRow(90, 86, 4, '#c98a4b', 13, 36) +
          '<text x="29" y="42" font-size="17" fill="#586359">原来</text><text x="29" y="91" font-size="17" fill="#586359">又放</text>', 310, 120, '两行圆点饼干，上面 6 块，下面 4 块'),
        answer: '6＋4＝10（块）。', hint: '“又放进去”是增加，用加法。' },
      { title: '还剩几个气球', prompt: '草地上有 11 个气球，飞走了 4 个。还剩几个？', checks: [quantity(7, '个', '11-4')],
        figure: svgFigure(dotRow(30, 82, 11, '#e8764d', 14, 34) + [30, 64, 98, 132].map(x => cross(x, 82)).join(''), 420, 150, '11 个气球，其中 4 个被划掉'),
        answer: '11－4＝7（个）。', hint: '“飞走”是去掉，用减法。' }
    ],
    numbers: [
      { title: '几个十几个一', prompt: '15 是由几个十和几个一组成的？看图说一说。',
        checks: [{ label: '有几个十', value: 1 }, { label: '有几个一', value: 5 }],
        figure: svgFigure(tenFrame(18, 18, 10, '#6aa7d8') + dotRow(256, 60, 5, '#f0a04b', 12, 32), 420, 120, '一个满十格框，旁边有 5 个单独的圆'),
        answer: '1 个十和 5 个一。', hint: '10 个凑成一捆是 1 个十，剩下 5 个是 5 个一。' },
      { title: '按顺序填数', prompt: '看小火车，写出空白车厢里应该填的数。', checks: [{ value: 16 }],
        figure: svgFigure(numberBox(22, 56, '14') + numberBox(112, 56, '15') + numberBox(202, 56, '□', true) + numberBox(292, 56, '17') + numberBox(382, 56, '18'), 470, 140, '数字小火车：14、15、方框、17、18'),
        answer: '16。', hint: '从小到大，一个数比一个数大 1。' },
      { title: '比一比', prompt: '看图比一比：17 和 14，哪个数大？', checks: [{ value: 17 }],
        figure: svgFigure(dotRow(22, 44, 10, '#6aa7d8', 9, 20) + dotRow(22, 76, 7, '#6aa7d8', 9, 20) + dotRow(252, 44, 10, '#e7a13b', 9, 20) + dotRow(252, 76, 4, '#e7a13b', 9, 20) +
          '<text x="112" y="116" font-size="20" text-anchor="middle" fill="#213329">17</text><text x="342" y="116" font-size="20" text-anchor="middle" fill="#213329">14</text>', 460, 132, '两组圆点，左边表示 17，右边表示 14'),
        answer: '17 大。', hint: '十位都是 1，再比个位：7 比 4 大。' },
      { title: '找邻居', prompt: '19 前面的一个数是几？后面的一个数是几？',
        checks: [{ label: '前面的数', value: 18 }, { label: '后面的数', value: 20 }],
        figure: svgFigure(numberBox(32, 25, '□', true) + numberBox(128, 25, '19') + numberBox(224, 25, '□', true), 320, 102, '三张数字卡片，中间是 19，两边留空'),
        answer: '前面 18，后面 20。', hint: '前面的数比它小 1，后面的数比它大 1。' },
      { title: '看数位写一写', prompt: '18 是由几个十和几个一组成的？看图说一说。',
        checks: [{ label: '有几个十', value: 1 }, { label: '有几个一', value: 8 }],
        figure: svgFigure(tenFrame(18, 18, 10, '#6aa7d8') + dotRow(256, 39, 4, '#f0a04b', 11, 38) + dotRow(256, 81, 4, '#f0a04b', 11, 38), 410, 120, '一个满十格框，旁边两行各有 4 个单独的圆'),
        answer: '1 个十和 8 个一。', hint: '十位上是 1，表示 1 个十；个位上是 8，表示 8 个一。' }
    ],
    position: [
      { title: '他们中间有几人', prompt: '小南排第 3，小北排第 9。他们中间有几人？', checks: [quantity(5, '人', '9-3-1', '9-4', '8-3', '8-4+1')],
        figure: svgFigure([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => face(44 + i * 42, 66, i === 2 ? '#f08a4b' : i === 8 ? '#6aa7d8' : '#f2b879')).join('') +
          '<text x="128" y="122" font-size="12" text-anchor="middle" fill="#586359">小南 · 第3</text><text x="380" y="122" font-size="12" text-anchor="middle" fill="#586359">小北 · 第9</text>', 440, 145, '一排 9 个小朋友，第 3 个和第 9 个被标出'),
        answer: '9－3－1＝5（人）。', hint: '从第 4 数到第 8，一共 5 人，两头都不数。' },
      { title: '从左往右数', prompt: '从左往右数，★ 排第几？从右往左数呢？',
        checks: [{ label: '从左往右排第几', value: 3 }, { label: '从右往左排第几', value: 3 }],
        figure: svgFigure(shape(40, 78, 'circle', '#e7a13b') + shape(112, 78, 'triangle', '#6aa7d8') + shape(184, 78, 'star', '#f2c14b') + shape(256, 78, 'square', '#e8764d') + shape(328, 78, 'circle', '#9cbf6b') +
          '<text x="40" y="126" font-size="12" text-anchor="middle" fill="#586359">左起第1</text><text x="328" y="126" font-size="12" text-anchor="middle" fill="#586359">右起第1</text>', 420, 145, '一排图形，中间是五角星'),
        answer: '从左往右第 3 个，从右往左第 3 个。', hint: '先找到起点，再一一点数。' },
      { title: '她排第几', prompt: '排队时，小云前面有 4 人。小云排第几？', checks: [{ value: 5 }],
        figure: svgFigure([0, 1, 2, 3].map(i => face(42 + i * 44, 66, '#d8d0c2')).join('') + face(218, 66, '#f08a4b') +
          '<text x="130" y="122" font-size="12" text-anchor="middle" fill="#586359">前面 4 人</text><text x="218" y="122" font-size="12" text-anchor="middle" fill="#586359">小云</text>', 360, 145, '小云前面有 4 个小朋友'),
        answer: '第 5。', hint: '前面有 4 人，自己再数 1。' },
      { title: '这排有几人', prompt: '从前往后数，小海排第 6；从后往前数，他排第 4。这排一共有几人？', checks: [quantity(9, '人', '6+4-1', '4+6-1', '6+3', '3+6', '5+4', '4+5')],
        figure: svgFigure([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => face(40 + i * 42, 66, i === 5 ? '#6aa7d8' : '#f2b879')).join('') +
          '<text x="250" y="122" font-size="12" text-anchor="middle" fill="#586359">小海 · 前起第6，后起第4</text>', 440, 145, '一排 9 个小朋友，小海被标出'),
        answer: '6＋4－1＝9（人）。', hint: '小海被数了两次，要减去 1。' },
      { title: '她前面有几人', prompt: '从左边数，小方排第 5。她前面有几人？', checks: [quantity(4, '人', '5-1')],
        figure: svgFigure([0, 1, 2, 3, 4].map(i => face(42 + i * 44, 66, i === 4 ? '#f08a4b' : '#d8d0c2')).join('') +
          '<text x="218" y="122" font-size="12" text-anchor="middle" fill="#586359">小方 · 左起第5</text>', 360, 145, '一排 5 个小朋友，第 5 个被标出'),
        answer: '4 人。', hint: '排第 5，说明前面有 5－1＝4 人。' }
    ],
    logic: [
      { title: '图形算式', prompt: '△＋○＝8，△＋○＋○＝11。△ 和 ○ 各表示几？',
        checks: [{ label: '△ 表示几', value: 5 }, { label: '○ 表示几', value: 3 }],
        figure: svgFigure(`<g>${shape(52, 48, 'triangle', '#e7a13b')}<text x="88" y="56" font-size="20" text-anchor="middle" fill="#586359">＋</text>${shape(122, 48, 'circle', '#6aa7d8')}<text x="158" y="56" font-size="20" text-anchor="middle" fill="#586359">＝</text><text x="196" y="56" font-size="20" text-anchor="middle" fill="#213329">8</text></g><g>${shape(52, 104, 'triangle', '#e7a13b')}<text x="88" y="112" font-size="20" text-anchor="middle" fill="#586359">＋</text>${shape(122, 104, 'circle', '#6aa7d8')}<text x="158" y="112" font-size="20" text-anchor="middle" fill="#586359">＋</text>${shape(192, 104, 'circle', '#6aa7d8')}<text x="228" y="112" font-size="20" text-anchor="middle" fill="#586359">＝</text><text x="266" y="112" font-size="20" text-anchor="middle" fill="#213329">11</text></g>`, 340, 145, '两行图形算式'),
        answer: '○＝3，△＝5。', hint: '第二行多了一个 ○：11－8＝3；再算 8－3＝5。' },
      { title: '找规律接着填', prompt: '按顺序写出接下来的两个图形，可以写图形的名字。',
        checks: [{ label: '第一个图形', value: ['圆形', '圆', '圆圈', '○', '◯', '●'] }, { label: '第二个图形', value: ['三角形', '三角', '△', '▲'] }],
        figure: svgFigure(['circle', 'triangle', 'triangle', 'circle', 'triangle', 'triangle'].map((type, i) =>
          shape(30 + i * 53, 45, type, type === 'circle' ? '#6aa7d8' : '#e7a13b', 15)).join('') +
          '<rect x="331" y="29" width="34" height="32" rx="6" fill="#fff" stroke="#8aa089" stroke-width="2" stroke-dasharray="4 3"/><rect x="384" y="29" width="34" height="32" rx="6" fill="#fff" stroke="#8aa089" stroke-width="2" stroke-dasharray="4 3"/>',
          432, 90, '圆形、三角形、三角形、圆形、三角形、三角形，后面有两个空格'),
        answer: '○、△。', hint: '三个图形一组：○△△，重复出现。' },
      { title: '谁多出来的', prompt: '▲＋●＝9，▲＋●＋▲＝13。▲ 和 ● 各表示几？',
        checks: [{ label: '▲ 表示几', value: 4 }, { label: '● 表示几', value: 5 }],
        figure: svgFigure(`<g>${shape(52, 48, 'triangle', '#f08a4b')}<text x="88" y="56" font-size="20" text-anchor="middle" fill="#586359">＋</text>${shape(122, 48, 'circle', '#6aa7d8')}<text x="158" y="56" font-size="20" text-anchor="middle" fill="#586359">＝</text><text x="196" y="56" font-size="20" text-anchor="middle" fill="#213329">9</text></g><g>${shape(52, 104, 'triangle', '#f08a4b')}<text x="88" y="112" font-size="20" text-anchor="middle" fill="#586359">＋</text>${shape(122, 104, 'circle', '#6aa7d8')}<text x="158" y="112" font-size="20" text-anchor="middle" fill="#586359">＋</text>${shape(192, 104, 'triangle', '#f08a4b')}<text x="228" y="112" font-size="20" text-anchor="middle" fill="#586359">＝</text><text x="266" y="112" font-size="20" text-anchor="middle" fill="#213329">13</text></g>`, 340, 145, '两行图形算式'),
        answer: '▲＝4，●＝5。', hint: '第二行多了一个 ▲：13－9＝4；再算 9－4＝5。' },
      { title: '换一换', prompt: '1 个西瓜可以换 2 个苹果。3 个西瓜可以换几个苹果？', checks: [quantity(6, '个', '2+2+2', '2×3', '3×2')],
        figure: svgFigure(`<g><circle cx="52" cy="58" r="24" fill="#5f9e58" stroke="#2f6b38" stroke-width="2"/><path d="M42 46 Q52 40 62 46" fill="none" stroke="#2f6b38" stroke-width="2"/>${shape(128, 58, 'circle', '#e8764d', 14)}${shape(164, 58, 'circle', '#e8764d', 14)}<text x="88" y="110" font-size="13" text-anchor="middle" fill="#586359">1 换 2</text></g><g><circle cx="292" cy="52" r="22" fill="#5f9e58" stroke="#2f6b38" stroke-width="2"/><circle cx="340" cy="52" r="22" fill="#5f9e58" stroke="#2f6b38" stroke-width="2"/><circle cx="388" cy="52" r="22" fill="#5f9e58" stroke="#2f6b38" stroke-width="2"/><text x="340" y="96" font-size="13" text-anchor="middle" fill="#586359">3 个西瓜换几个苹果？</text></g>`, 460, 130, '左边一个西瓜换两个苹果，右边三个西瓜'),
        answer: '2＋2＋2＝6（个）。', hint: '1 个换 2 个，3 个就换 3 个 2。' },
      { title: '先求一个', prompt: '△＋△＝10，△＋○＝7。△ 和 ○ 各表示几？',
        checks: [{ label: '△ 表示几', value: 5 }, { label: '○ 表示几', value: 2 }],
        figure: svgFigure(`<g>${shape(52, 48, 'triangle', '#e7a13b')}<text x="88" y="56" font-size="20" text-anchor="middle" fill="#586359">＋</text>${shape(122, 48, 'triangle', '#e7a13b')}<text x="158" y="56" font-size="20" text-anchor="middle" fill="#586359">＝</text><text x="196" y="56" font-size="20" text-anchor="middle" fill="#213329">10</text></g><g>${shape(52, 104, 'triangle', '#e7a13b')}<text x="88" y="112" font-size="20" text-anchor="middle" fill="#586359">＋</text>${shape(122, 104, 'circle', '#6aa7d8')}<text x="158" y="112" font-size="20" text-anchor="middle" fill="#586359">＝</text><text x="196" y="112" font-size="20" text-anchor="middle" fill="#213329">7</text></g>`, 340, 145, '两行图形算式'),
        answer: '△＝5，○＝2。', hint: '两个 △ 合起来是 10，先求一个 △ 是 5；再算 7－5＝2。' }
    ]
  };
  const routes = { overview: '数学错题本', garden: '知识园地', practice: '错题重练', extension: '举一反三', assessment: '考试自检', cat: '我的小猫', analysis: '错题分析', backup: '数据备份', chinese: '语文错题本', english: '英语错题本' };
  const mathRoutes = new Set(['overview', 'garden', 'practice', 'extension', 'assessment', 'analysis']);
  const fields = { title: 90, question: 1200, answer: 800, hint: 1000, source: 110, note: 280 };
  const maxRecords = 500;
  const paperPrefix = 'data:image/webp;base64,';
  const paperBudget = 1400000; // Keep inline pictures within the browser storage budget.
  const pageSize = 8;
  const data = window.NOTEBOOK_DATA ?? { edition: 'demo', versions: [] };
  const learningSeed = window.NOTEBOOK_LEARNING ?? { app: 'little-math-notebook-learning', version: 1, states: {} };
  const local = data.edition === 'local';
  const key = `little-math-notebook.${data.edition || 'demo'}.v2`;
  // A separate key makes the first multi-version load start on the configured
  // stable snapshot instead of inheriting an older single-version selection.
  const activeVersionKey = `${key}.versionSelection`;
  const learningKey = `${key}.learning`;
  const examHistoryKey = `${key}.examHistory`;
  const petKey = `${key}.cat`;
  const petTestKey = `${petKey}.test`;
  const petTestModeKey = `${petKey}.testMode`;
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
  const cat = window.NotebookCat.createStore(petKey, today);
  const testCat = window.NotebookCat.createStore(petTestKey, today, { test: true });
  let petTesting = false;
  try { petTesting = localStorage.getItem(petTestModeKey) === '1'; } catch {}
  // Math earns into the real wallet; only the cat screen switches to the sandbox.
  const displayedCat = () => petTesting ? testCat : cat;
  const languageData = window.NotebookLanguageData;
  const languageStore = languageData.createStore(`${key}.language`, today);
  const language = window.NotebookLanguage.create({ main, store: languageStore, today, icon, esc,
    render: renderRoute,
    statsRow, statusTabs, shortDate, toast, confirmRemoval, download: downloadJSON });
  const extensionBank = window.NotebookExtension;
  const assessment = window.NotebookAssessment;
  const twoStepTopic = { id: extensionBank.TWO_STEP_TOPIC, label: '20 以内两步运算', tone: 'sage' };
  const extensionTopics = [topics[0], twoStepTopic, ...topics.slice(1)];
  const reviewAnswers = window.NOTEBOOK_REVIEW_ANSWERS;
  const reviewChecks = item => item && owns(reviewAnswers, item.id) ? reviewAnswers[item.id] : null;

  function validatePaper(paper, id, fail) {
    if (!paper || typeof paper !== 'object' || typeof paper.src !== 'string'
        || ![paper.width, paper.height].every(size => Number.isInteger(size) && size > 0 && size <= 2500)
        || !Number.isInteger(paper.page) || paper.page < 1 || paper.page > 999
        || typeof paper.text !== 'string' || !paper.text.trim() || paper.text.length > 1200
        || typeof (paper.scope ?? '') !== 'string' || (paper.scope ?? '').length > 280) return fail();
    const { src } = paper;
    if (local) {
      if (!src.startsWith(paperPrefix) || src.length > 150000) return fail();
      const contents = src.slice(paperPrefix.length);
      if (contents.length < 20 || contents.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(contents)) return fail();
      const header = atob(contents.slice(0, 16));
      if (header.slice(0, 4) !== 'RIFF' || header.slice(8, 12) !== 'WEBP') return fail();
    } else if (!src.startsWith(`paper-crops/${id}-`) || !/^[a-f0-9]{12}\.webp$/.test(src.slice(`paper-crops/${id}-`.length))) return fail();
    return { src, width: paper.width, height: paper.height, page: paper.page, text: paper.text.trim(), scope: (paper.scope ?? '').trim() };
  }

  function validate(input) {
    if (!Array.isArray(input) || input.length > maxRecords) throw new Error(`最多保存 ${maxRecords} 道题。`);
    const ids = new Set();
    let paperSize = 0;
    return input.map((item, index) => {
      const fail = () => { throw new Error(`第 ${index + 1} 道题格式不正确。`); };
      if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(item.id)
          || ids.has(item.id) || !validDate(item.date) || !owns(byTopic, item.category)) fail();
      const status = item.status === 'verify' ? 'pending' : item.status ?? 'pending';
      if (!owns(statusText, status)) fail();
      ids.add(item.id);
      const record = { id: item.id, date: item.date, category: item.category, status };
      for (const [name, limit] of Object.entries(fields)) {
        const raw = item[name] ?? '';
        if (typeof raw !== 'string' || raw.length > limit || (['title', 'question', 'answer'].includes(name) && !raw.trim())) fail();
        record[name] = raw.trim();
      }
      if (item.paper != null) {
        record.paper = validatePaper(item.paper, item.id, () => { throw new Error(`第 ${index + 1} 道题的原题图格式不正确。`); });
        if (local) paperSize += record.paper.src.length;
        if (paperSize > paperBudget) throw new Error('原题图总大小超出本地保存上限。');
      }
      return record;
    });
  }

  function parseVersions() {
    const fallback = Array.isArray(data.records) && data.records.length
      ? [{ id: 'default', date: data.updated ?? today(), label: '全部错题', description: '', records: data.records }]
      : [];
    const source = Array.isArray(data.versions) && data.versions.length ? data.versions : fallback;
    return source.map((version, index) => {
      const records = validate(Array.isArray(version.records) ? version.records : []);
      const fallbackDate = records[0]?.date ?? data.updated ?? today();
      return {
        id: typeof version.id === 'string' && version.id ? version.id : `version-${index + 1}`,
        date: validDate(version.date) ? version.date : fallbackDate,
        label: typeof version.label === 'string' && version.label ? version.label : shortDate(fallbackDate),
        description: typeof version.description === 'string' ? version.description : '',
        records
      };
    }).filter(version => version.records.length);
  }

  const versions = parseVersions();
  const versionById = new Map(versions.map(version => [version.id, version]));
  const latestVersionId = versions.length ? versions[versions.length - 1].id : 'default';
  const defaultVersionId = versionById.has(data.defaultVersion) ? data.defaultVersion : latestVersionId;

  function validateStates(states) {
    const result = {};
    if (!states || typeof states !== 'object') return result;
    for (const [id, state] of Object.entries(states)) {
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || !state || typeof state !== 'object') continue;
      const passes = extensionBank.validAssessmentVariant(id, state.lastVariant) ? assessment.passCount(state) : 0;
      const status = state.status === 'mastered' && !passes ? 'corrected'
        : owns(statusText, state.status) ? state.status : 'pending';
      const note = typeof state.note === 'string' ? state.note.trim().slice(0, fields.note) : '';
      if (status !== 'pending' || note) result[id] = { status, note, ...(passes ? { passes, lastVariant: state.lastVariant } : {}) };
    }
    return result;
  }

  function loadActiveVersion() {
    try {
      const saved = localStorage.getItem(activeVersionKey);
      if (versionById.has(saved)) return saved;
    } catch {}
    return defaultVersionId;
  }

  function loadLearning() {
    try {
      const saved = JSON.parse(localStorage.getItem(learningKey));
      if (saved && typeof saved === 'object') return validateStates(saved.states ?? saved);
    } catch {}
    return validateStates(learningSeed.states ?? learningSeed);
  }

  function loadExamHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(examHistoryKey));
      return new Map(Object.entries(saved ?? {}).flatMap(([id, shown]) => {
        if (!Array.isArray(shown)) return [];
        const valid = [...new Set(shown.filter(variant => extensionBank.validAssessmentVariant(id, variant)))];
        return valid.length ? [[id, valid]] : [];
      }));
    } catch { return new Map(); }
  }

  let storageError = '';
  let activeVersion = loadActiveVersion();
  let pendingVersion = activeVersion;
  let learning = loadLearning();
  const examHistory = loadExamHistory();

  function applyLearning(record) {
    const state = learning[record.id];
    return { ...record, status: state?.status ?? 'pending', note: state?.note ?? '' };
  }

  function currentRecords() {
    const version = versionById.get(activeVersion);
    return (version?.records ?? []).map(applyLearning);
  }

  let records = currentRecords();

  function persist() {
    records = currentRecords();
    try {
      localStorage.setItem(activeVersionKey, activeVersion);
      localStorage.setItem(learningKey, JSON.stringify({ app: 'little-math-notebook-learning', version: 1, states: learning }));
    } catch {
      storageError = '本地存储写入失败。本次修改仅在当前页面有效，请在关闭前导出学习数据。';
    }
  }

  let route;
  let filters = { status: 'all', q: '', category: 'all', limit: pageSize };
  let practice = null;
  let extension = null;
  let mathExam = null;
  const batchLastRound = new Map();
  let batchRound = 0;
  let extensionChoices = defaultExtensionChoices();
  let choosingExtension = true;
  let modalTrigger;
  let toastTimer;
  let petPlayCount = 0;
  let stopPetAnimation = () => {};

  function toast(text) {
    const box = $('#toast');
    box.textContent = text;
    box.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('visible'), 3200);
  }

  function recordAttempt(id, correct, notify = correct) {
    const result = cat.attempt('math', id, correct);
    if (notify) toast({
      earned: `答对啦！数学积分 +${window.NotebookCat.POINTS_PER_CORRECT}${cat.temporary ? '（暂未保存）' : ''}`,
      duplicate: '答对啦！这道题今天已经拿过积分。',
      practice: '答对啦！这次是订正，不计积分。',
      retried: '答对啦！这次是订正或重练，不重复计积分。',
      limit: '答对啦！今天的数学积分已攒满。'
    }[result]);
    return result;
  }

  function catView() {
    const store = displayedCat();
    const state = store.sync();
    return window.NotebookCat.view(state, { icon, esc, temporary: store.temporary,
      correctToday: (petTesting ? cat.sync() : state).earned.length });
  }

  function setPetTesting(enabled) {
    petTesting = enabled;
    try { localStorage.setItem(petTestModeKey, enabled ? '1' : '0'); } catch {}
  }

  function refreshPetTestCounts() {
    const counts = dialog.open && $('#pet-test-counts', dialog);
    if (counts) counts.textContent = window.NotebookCat.testCounts(testCat.sync());
  }

  function saveLearning(next, message) {
    learning = next;
    persist();
    if (message) toast(storageError ? `${message}（当前页面，建议立即导出学习数据）` : message);
  }

  function saveActiveVersion(id, message) {
    activeVersion = id;
    pendingVersion = id;
    persist();
    toast(storageError ? `${message}（当前页面）` : message);
  }

  function counts(items = records) {
    const result = { all: items.length, pending: 0, corrected: 0, mastered: 0, rate: '—' };
    for (const item of items) result[item.status]++;
    if (result.all) result.rate = `${Math.round(result.mastered * 100 / result.all)}%`;
    return result;
  }

  function ordered() { return [...records].sort((a, b) => b.date.localeCompare(a.date)); }
  const categoryOptions = (selected, all = false) => (all ? `<option value="all">全部考点</option>` : '') + topics.map(topic =>
    `<option value="${topic.id}"${topic.id === selected ? ' selected' : ''}>${topic.label}</option>`).join('');
  const tag = id => {
    const topic = id === twoStepTopic.id ? twoStepTopic : byTopic[id];
    return `<span class="tag ${topic.tone}">${topic.label}</span>`;
  };
  const sectionTitle = (title, glyph, id) => `<div class="section-title"><span class="heading-icon sage">${icon(glyph)}</span><h2 id="${id}">${title}</h2></div>`;
  const pageHeading = (title, desc, glyph) => `<header class="page-heading">${mathRoutes.has(route) && route !== 'overview'
    ? `<a class="button text-primary size-middle page-back math-back" href="#overview">${icon('left')} 数学错题本</a>` : `<span class="eyebrow">${icon(glyph)}本机存档</span>`}<h1>${title}</h1><p>${desc}</p></header>`;
  const paperImage = (item, lazy = false) => `<img class="paper-image" src="${item.paper.src}" width="${item.paper.width}" height="${item.paper.height}" alt="${esc(item.title)}：原卷题区"${lazy ? ' loading="lazy"' : ''}>`;

  function questionView(item, practice = false) {
    const illustrated = practice ? window.NotebookReviewFigures.get(item.id) : null;
    const fallback = `<p class="${practice ? 'practice-question ' : ''}long-text">${esc(illustrated?.prompt ?? item.question)}</p>`
      + (illustrated ? `<figure class="figure-box review-figure">${illustrated.figure}</figure>` : '');
    if (!item.paper) return fallback;
    return `<figure class="paper-card" aria-label="原卷题目">
        <figcaption class="paper-caption"><strong class="explain-lead">原卷题目</strong><span class="description">${item.source ? `${esc(item.source)} · ` : ''}第 ${item.paper.page} 页</span></figcaption>
        <div class="paper-sheet"><div class="paper-toolbar"><button class="button size-small float-target" data-action="view-paper" data-key="${item.id}"><span class="float-face">${icon('zoom')}放大原题</span></button></div>${paperImage(item, !practice)}</div>
        ${item.paper.scope ? `<p class="paper-scope">${esc(item.paper.scope)}</p>` : ''}
        <details class="paper-text"><summary>查看文字题干</summary><p class="long-text">${esc(item.paper.text)}</p></details>
      </figure><div class="paper-fallback" hidden>${fallback}</div>`;
  }

  function statsRow(values, card) {
    return `<div class="stats" role="group" aria-label="错题统计">${[
      ['pending', '待复习', 'clock', 'amber'], ['corrected', '已订正', 'pen', 'slate'],
      ['mastered', '已掌握', 'check', 'mint'], ['all', '收录错题', 'list', 'sage'], ['rate', '掌握率', 'target', 'violet']
    ].map(([id, label, glyph, tone]) => {
      const content = `<span class="stat-icon ${tone}">${icon(glyph)}</span><span class="stat-copy"><strong class="stat-value">${values[id]}</strong><span class="stat-label">${label}</span></span>`;
      return card(id, content);
    }).join('')}</div>`;
  }

  function statusTabs(labels, counts, current, action) {
    return `<div class="tabs" role="group" aria-label="按状态筛选">${Object.entries(labels).map(([id, label]) =>
      `<button type="button" aria-pressed="${current === id}" ${action} data-key="${id}">${label}<span class="count">${counts[id]}</span></button>`
    ).join('')}</div>`;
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
      <div class="hero-copy"><span class="eyebrow">${icon('leaf')} 一年级 · 数学</span>
        <h1 id="hero-title">数学错题本</h1><p>把做错的题弄明白，下次就做对。</p>
        <div class="hero-actions"><button class="button primary" data-action="start">${icon('play')}开始复习</button><button class="button" data-action="stat" data-key="all">${icon('list')}查看错题</button></div>
      </div>
    </section>
    ${statsRow(c, (id, content) => id === 'rate' ? `<a href="#analysis" class="stat" title="查看掌握率计算口径">${content}</a>`
      : `<button class="stat" data-action="stat" data-key="${id}">${content}</button>`)}
    <section class="section math-workbench" aria-labelledby="math-workbench-title"><div class="section-heading">
      ${sectionTitle('数学练习', 'pen', 'math-workbench-title')}
    </div><div class="math-shortcuts">${[
      ['practice', 'pen', 'sage', '错题重练', '原来做错的题，再试一次'],
      ['extension', 'spark', 'amber', '举一反三', '换一道同类题，多练一练'],
      ['assessment', 'target', 'mint', '考试自检', `从已订正错题批量出题，每轮最多 ${extensionBank.ROUND_SIZE} 道`],
      ['analysis', 'chart', 'slate', '错题分析', '看看哪些考点还需要练']
    ].map(([link, glyph, tone, title, copy]) => `<a class="math-shortcut" href="#${link}">
      <span class="stat-icon ${tone}">${icon(glyph)}</span><span><strong>${title}</strong><small>${copy}</small></span>${icon('chevron')}</a>`).join('')}</div></section>
    <section class="section" aria-labelledby="garden-heading"><div class="section-heading">
      ${sectionTitle('数学知识园地', 'leaf', 'garden-heading')}<a class="text-link" href="#garden">查看全部知识 ${icon('arrow')}</a>
    </div><div class="garden-grid">${topics.slice(0, 2).map(knowledgeCard).join('')}</div></section>
    <section class="section" id="mistakes" aria-labelledby="list-heading"><div class="section-heading">
      ${sectionTitle('错题清单', 'list', 'list-heading')}<p class="section-side">按记录日期倒序</p>
    </div><div class="notebook">
      <div class="notebook-tools size-middle">${statusTabs({ all: '全部', ...statusText }, c, filters.status, 'data-action="status-filter"')}
      <div class="filters">
        <label class="control">${icon('search')}<input id="query" type="search" maxlength="90" aria-label="搜索错题" aria-description="可搜索题目、考点或试卷来源" placeholder="搜索错题" value="${esc(filters.q)}"></label>
        <label class="control">${icon('filter')}<select id="category" aria-label="按考点筛选">${categoryOptions(filters.category, true)}</select>${icon('down')}</label>
      </div></div>
      <div class="record-list" id="record-list"></div><div id="list-footer"></div>
    </div></section>`;
  }

  function recordRow(item, i, open, solved) {
    const readyToTest = canTest(item);
    return `<details class="record" data-record="${item.id}"${open ? ' open' : ''}><summary>
      <span class="record-num">${String(i + 1).padStart(2, '0')}</span>
      <span class="record-main"><span class="record-line">${tag(item.category)}<strong class="record-title">${esc(item.title)}</strong></span>
        <span class="record-meta description">${item.source ? `<span>${esc(item.source)}</span>` : ''}<span><time datetime="${item.date}">${shortDate(item.date)}</time></span></span>
      </span><span class="status ${item.status}">${statusText[item.status]}</span>${icon('down')}
    </summary><div class="record-detail">${questionView(item)}
      ${item.note ? `<p class="record-note">${esc(item.note)}</p>` : ''}
      <div class="answer-block long-text" data-answer${solved ? '' : ' hidden'}><strong>参考答案</strong><p>${esc(item.answer)}</p>${item.hint ? `<p>怎么想：${esc(item.hint)}</p>` : ''}</div>
      <div class="button-row">
        ${readyToTest ? `<button class="button primary" data-action="start-exam" data-key="${item.id}">${icon('target')}单题自检</button>` : ''}
        <button class="button${readyToTest ? '' : ' primary'}" data-action="start-one" data-key="${item.id}">${icon('pen')}重做这题</button>
        ${item.status === 'pending' ? `<button class="button" data-action="correct-one" data-key="${item.id}">${icon('check')}已订正</button>` : ''}
        <button class="button text-primary" data-action="show-row" aria-expanded="${solved}">${icon('eye')}${solved ? '收起解析' : '查看解析'}</button>
      </div>${assessment.passCount(learning[item.id]) === 1 ? '<p class="form-note">自检已连续通过 1 / 2 次。</p>' : ''}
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
      ? `<div class="list-footer"><button class="button size-middle" data-action="more">加载更多（还有 ${items.length - filters.limit} 道）${icon('down')}</button></div>` : '';
    const totals = counts();
    each('[data-action="status-filter"]', button => {
      button.setAttribute('aria-pressed', String(button.dataset.key === filters.status));
      $('.count', button).textContent = totals[button.dataset.key];
    }, main);
    each('.stats .stat', card => { $('.stat-value', card).textContent = totals[card.dataset.key ?? 'rate']; }, main);
  }

  function garden() {
    return pageHeading('数学知识园地', '从错题里找方法，再做一道同类题试试看。', 'leaf') +
      `<div class="garden-grid">${topics.map(knowledgeCard).join('')}</div>`;
  }

  function analysis() {
    const c = counts();
    return pageHeading('错题分析', '看看哪些考点最需要再练一遍。', 'chart') + `<div class="panel practice-shell">
      <h2>各考点复习进度</h2><p>待复习 ${c.pending} 道，已订正 ${c.corrected} 道，已掌握 ${c.mastered} / ${c.all} 道。掌握率为 ${c.rate}。</p>
      <div class="analysis-grid">${topics.map(topic => {
        const count = counts(records.filter(item => item.category === topic.id));
        const total = count.all;
        return `<div class="analysis-row"><strong class="explain-lead">${topic.label}</strong><progress aria-label="${topic.label}：${count.mastered} / ${total} 已掌握" max="${Math.max(1, total)}" value="${count.mastered}"></progress>
          <span class="description">待复习 ${count.pending} 道 · 已订正 ${count.corrected} 道</span><button class="button text-primary size-middle" data-action="filter-category" data-key="${topic.id}">看错题 ${icon('arrow')}</button></div>`;
      }).join('')}</div>
    </div>`;
  }

  function versionRow(version) {
    const selected = pendingVersion === version.id;
    const active = activeVersion === version.id;
    const papers = version.records.filter(item => item.paper);
    const materials = papers.length ? local ? `<p class="version-local-materials">原卷题图 · ${papers.length} 张（本地内嵌）</p>` : `<details class="version-materials">
      <summary>原卷题图 · ${papers.length} 张</summary>
      <ul>${papers.map(item => `<li><span class="version-material-topic">${esc(byTopic[item.category].label)}</span>
        <a href="${esc(item.paper.src)}" target="_blank" rel="noopener">${esc(item.title)} ${icon('arrow')}</a></li>`).join('')}</ul></details>` : '';
    return `<div><label class="version-item${selected ? ' selected' : ''}${active ? ' active' : ''}">
      <input type="radio" name="notebook-version" data-action="select-version" data-key="${version.id}"${selected ? ' checked' : ''}>
      <span class="version-copy"><strong>${esc(version.label)}</strong><small>${esc(version.description) || `${shortDate(version.date)} · ${version.records.length} 道`}</small></span>
      <span class="version-count">${version.records.length} 道${active ? ' · 当前生效' : ''}</span>
    </label>${materials}</div>`;
  }

  function versionSwitchSummary(target) {
    const current = versionById.get(activeVersion);
    const currentIds = new Set((current?.records ?? []).map(item => item.id));
    const targetIds = new Set(target.records.map(item => item.id));
    const states = Object.entries(learning);
    const newQuestions = target.records.filter(item => !currentIds.has(item.id));
    return {
      current,
      target,
      stateCount: states.length,
      matchedStates: states.filter(([id]) => targetIds.has(id)).length,
      keptStates: states.filter(([id]) => !targetIds.has(id)).length,
      newQuestions: newQuestions.length,
      newQuestionsWithProgress: newQuestions.filter(item => learning[item.id]).length,
      hiddenQuestions: (current?.records ?? []).filter(item => !targetIds.has(item.id)).length,
    };
  }

  function openVersionSwitchDialog(targetId) {
    const target = versionById.get(targetId);
    if (!target || target.id === activeVersion) return;
    pendingVersion = target.id;
    renderRoute('backup');
    const summary = versionSwitchSummary(target);
    const notes = summary.stateCount
      ? [`本机已保存 ${summary.stateCount} 条学习记录：其中 ${summary.matchedStates} 条能对应目标版本，将按题目 ID 融合；${summary.keptStates ? `${summary.keptStates} 条不在目标版本里，仍保留在本机，不会删除。` : '没有记录会被删除。'}`]
      : ['本机暂无学习记录。切换后仍按题目 ID 融合已有进度，不会清空学习数据。'];
    if (summary.newQuestions) {
      notes.push(summary.newQuestionsWithProgress
        ? `目标版本比当前多 ${summary.newQuestions} 道题，其中 ${summary.newQuestionsWithProgress} 道已有本机进度，会一并带入。`
        : `目标版本比当前多 ${summary.newQuestions} 道题，新题先显示为待复习。`);
    }
    if (summary.hiddenQuestions) notes.push(`当前版本有 ${summary.hiddenQuestions} 道题不在目标版本中，切换后暂不显示；它们的进度仍保留在本机。`);
    modal('切换版本并融合数据？', `<p class="explain">从「${esc(summary.current?.label ?? '当前版本')}」切换到「${esc(target.label)}」，需要先把本机学习数据与目标版本融合。</p>
      <ul class="topic-steps">${notes.map(note => `<li>${esc(note)}</li>`).join('')}</ul>
      <p class="form-note">同题会保留已订正、已掌握、测验标记和笔记。融合不会删除本机任何学习记录。</p>
      <div class="button-row"><button type="button" class="button" data-action="close" autofocus>取消</button>
      <button type="button" class="button primary" id="confirm-version-switch">${icon('check')}融合并切换</button></div>`, $(`.version-item input[data-key="${target.id}"]`));
    $('#confirm-version-switch', dialog).addEventListener('click', () => {
      const next = validateStates(learning);
      const count = Object.keys(next).length;
      learning = next;
      saveActiveVersion(target.id, count ? `已融合 ${count} 条本机学习记录，切换到「${target.label}」` : `已切换到「${target.label}」`);
      practice = null;
      extension = null;
      mathExam = null;
      extensionChoices = defaultExtensionChoices();
      choosingExtension = true;
      dialog.close();
      renderRoute('backup');
    }, { once: true });
  }

  function backup() {
    const active = versionById.get(activeVersion);
    return pageHeading('数据备份', '管理数学错题版本，或用 JSON 文件备份、迁移学习进度。', 'box') + `<section class="panel" aria-labelledby="version-title">
      ${sectionTitle('数学错题数据版本', 'book', 'version-title')}<p>每个版本保留截至当天的累计错题、知识考点和原题图。点选其他版本时，会先说明并融合本机学习记录，再切换生效。</p>
      <div class="version-list">${[...versions].reverse().map(versionRow).join('')}</div>
      <p class="backup-note">当前生效：${active ? `${esc(active.label)} · ${active.records.length} 道` : '无'}。本机学习记录单独保存；切换版本不会删除原有进度。</p>
    </section><section class="section" aria-labelledby="math-backup-title"><div class="section-heading">${sectionTitle('数学学习进度', 'box', 'math-backup-title')}</div>
    <div class="backup-grid"><div class="panel">
      <h3 class="explain-lead">导出学习数据</h3><p>单独保存每道数学错题的复习状态，不包含原题图片。</p>
      <div class="button-row"><button class="button" data-action="export-learning">${icon('download')}导出学习数据 JSON</button></div>
    </div><form class="panel" id="learning-import-form">
      <h3 class="explain-lead">导入学习数据</h3><p id="learning-import-instructions">选择之前导出的文件。导入会合并进度，不会覆盖已学会的状态。</p>
      <div class="button-row"><input class="import-file" type="file" name="file" aria-label="选择学习数据备份" aria-describedby="learning-import-instructions" accept=".json,application/json" required>
      <button class="button" type="submit">${icon('upload')}读取学习数据</button></div><p class="error" role="alert" hidden></p>
    </form></div></section>` + language.backupView();
  }

  function practiceItem() {
    const id = practice.ids[practice.index];
    return practice.mode === 'sample' ? byTopic[id] : records.find(item => item.id === id);
  }

  function practiceView() {
    const heading = pageHeading('错题重练', '用原题练习订正；订正后，连续两轮通过考试自检才算掌握。', 'pen');
    const cta = extensionCta();
    const mode = practice.mode;
    const item = practiceItem();
    if (!item) {
      const hasSession = practice.ids.length > 0;
      const canReviewMastered = records.some(item => item.status === 'mastered' && reviewChecks(item));
      return heading + `<div class="panel practice-shell"><h2>${hasSession ? '这一轮练完啦！' : '暂时没有待复习的题'}</h2>
        <p>${hasSession ? `这一轮已完成 ${practice.finished} 道。${mode === 'sample' ? '同类练习不会改动错题掌握状态。' : '订正好的题可以去考试自检。'}` : '可以自检订正过的错题，或从知识园地挑一道同类题。'}</p>
        <div class="button-row">${counts().pending ? `<button class="button primary" data-action="start">${icon('play')}开始新一轮</button>` : ''}
          ${canReviewMastered ? `<button class="button" data-action="review-mastered">${icon('pen')}再练已掌握的题</button>` : ''}
          <a class="button" href="#overview">${icon('left')}返回错题总览</a><a class="button" href="#garden">去知识园地</a></div></div>${cta}`;
    }
    const checks = mode === 'sample' ? null : reviewChecks(item);
    const work = checks && !practice.revealed ? answerForm(checks, practice, 'review-response', 'review-work') : '';
    const notes = (!practice.revealed || practice.response.trim()) && (!checks || checks.some(check => check.explain)) ? `<label class="review-notes">我的想法（选填）
      <textarea id="attempt" maxlength="500" rows="2" placeholder="也可以在练习纸上算一算">${esc(practice.response)}</textarea></label>` : '';
    const skip = `<button class="text-link" data-action="skip">${icon('arrow')}跳过这题</button>`;
    const mark = mode === 'sample' ? `<button class="button primary" data-action="next-sample">${icon('check')}完成这题</button>`
      : `<button class="button primary" data-action="${item.status === 'pending' ? 'correct-review' : 'next-sample'}">${icon('check')}${item.status === 'pending' ? '已订正' : '下一题'}</button><button class="button" data-action="review-again">${icon('clock')}继续巩固</button>`;
    const correct = practice.result === 'correct' ? `<p class="extension-feedback practice-correct" role="status" data-result="correct">${extensionFeedback.correct}</p>` : '';
    const result = practice.revealed ? `<section id="practice-result" aria-labelledby="practice-answer-title" tabindex="-1">
      <div class="answer-block long-text" id="practice-answer">${correct}<strong id="practice-answer-title">参考答案</strong><p>${esc(item.answer)}</p>${item.hint ? `<p>怎么想：${esc(item.hint)}</p>` : ''}</div>
      <div class="button-row">${mark}${skip}</div></section>`
      : `<div class="button-row"><button class="button${checks ? '' : ' primary'}" data-action="reveal">${icon('eye')}查看答案</button>${skip}</div>`;
    const help = !checks ? '这道题需要自主核对，不计积分。' : !practice.revealed ? '先提交再看答案；看过后，本轮这道题不计积分。'
      : practice.result === 'correct' ? '订正后，可以去「考试自检」检验是否掌握。' : '已查看答案，本轮这道题不计积分。';
    return heading + `<div class="panel practice-shell">
      <div class="practice-head">${tag(mode === 'sample' ? item.id : item.category)}<span class="description">${mode === 'sample' ? '同类练习' : '错题'} · 第 ${practice.index + 1} / ${practice.ids.length} 道</span></div>
      ${questionView(item, true)}
      ${work}${notes}${result}
      <p class="review-tools">${help} <a class="text-link" href="#cat">去看小猫 ${icon('paw')}</a></p></div>${cta}`;
  }

  function extensionCta() {
    return `<section class="panel extension-cta"><div class="extension-cta-copy"><span class="stat-icon amber">${icon('spark')}</span>
      <div><h2>举一反三</h2><p>选知识点或错题范围，每轮练 ${extensionBank.ROUND_SIZE} 道同类新题。</p></div></div>
      <div class="button-row"><button class="button" data-action="start-extension">${icon('spark')}去举一反三</button><a class="button primary" href="#assessment">${icon('target')}去考试自检</a></div></section>`;
  }

  function defaultExtensionChoices() {
    const papers = extensionBank.scopePapers(records);
    const paperIds = new Set(papers.map(paper => paper.title));
    const hasReview = records.some(item => item.status !== 'mastered' && paperIds.has(extensionBank.paperOf(item)));
    return { mode: hasReview ? 'mistakes' : 'topics', statuses: new Set(['pending', 'corrected']),
      topicIds: new Set(extensionTopics.map(item => item.id)), manual: false, selected: new Set(), paperIds };
  }

  const extensionStatuses = Object.keys(statusText);

  function extensionCandidates() {
    const { statuses, topicIds, paperIds } = extensionChoices;
    return ordered().filter(item => statuses.has(item.status) && paperIds.has(extensionBank.paperOf(item))
      && (topicIds.has(item.category) || (topicIds.has(twoStepTopic.id) && extensionBank.isTwoStep(item))));
  }

  function extensionSources(candidates) {
    const { manual, selected } = extensionChoices;
    return manual ? candidates.filter(item => selected.has(item.id)) : candidates;
  }

  function extensionSetupStatus(candidates) {
    const { mode, statuses, topicIds, paperIds } = extensionChoices;
    const size = extensionBank.ROUND_SIZE;
    if (!topicIds.size) return { hint: '至少选择一个知识点。', ready: false };
    if (mode === 'topics') return { hint: `已选 ${topicIds.size} 个知识点，将出 ${size} 道题。`, ready: true };
    if (!statuses.size) return { hint: '至少选择一个错题范围。', ready: false };
    if (!paperIds.size) return { hint: '至少选择一份试卷。', ready: false };
    if (!candidates.length) return { hint: '所选试卷、错题范围和知识点没有匹配的错题，请调整标签或按知识点出题。', ready: false };
    const sources = extensionSources(candidates);
    return sources.length ? { hint: `已选 ${sources.length} 道错题，将按这些题的考法出 ${size} 道新题。`, ready: true }
      : { hint: '至少勾选一道错题。', ready: false };
  }

  function extensionPickGroup(name, title, content, extraActions = '') {
    return `<fieldset class="extension-pick" data-extension-picks="${name}"><legend class="visually-hidden">${title}</legend>
      <div class="extension-pick-head"><h3 aria-hidden="true">${title}</h3>
      <div class="extension-pick-actions">
        <button type="button" class="text-link" data-action="extension-select-all">全选</button>
        <button type="button" class="text-link" data-action="extension-invert">反选</button>
        ${extraActions}
      </div></div>${content}</fieldset>`;
  }

  function extensionTags(name, options) {
    return `<div class="extension-tags">${options.map(([value, label, tone, note]) =>
      `<label class="tag-control ${tone}"><input class="visually-hidden" type="checkbox" name="${name}" value="${esc(value)}"${extensionChoices[name].has(value) ? ' checked' : ''}>
        <span class="tag tag-selectable"><span>${esc(label)}${note ? `<small class="extension-tag-note">${esc(note)}</small>` : ''}</span>${icon('check')}</span></label>`).join('')}</div>`;
  }

  function paperScopeLabel(papers) {
    const { paperIds } = extensionChoices;
    if (papers.every(paper => paperIds.has(paper.title) === extensionBank.inExamRange(paper))) return '下周考试范围';
    return paperIds.size === papers.length ? '全部原始试卷' : `已选 ${paperIds.size} 份`;
  }

  function extensionPaperPicker() {
    const papers = extensionBank.scopePapers(records);
    const sections = [
      ['数学乐园', papers.filter(paper => paper.park), 'sage'],
      ['单元练习单', papers.filter(paper => paper.unit), 'mint']
    ];
    const tags = sections.filter(([, items]) => items.length).map(([title, items, tone]) =>
      `<div class="extension-paper-section"><p>${title}</p>${extensionTags('paperIds', items.map(paper =>
        [paper.title, paper.title, tone, paper.count ? '' : '未收录错题']))}</div>`).join('');
    const choices = extensionPickGroup('paperIds', '试卷范围', `<div class="extension-paper-shortcuts">
      <button type="button" class="button size-middle" data-action="extension-week-papers">${icon('calendar')}选下周考试范围</button>
      <p>《数学乐园》8–16 ＋ 单元练习单（一）、（二）</p>
      </div>${tags}`, '<button type="button" class="text-link" data-action="extension-clear-papers">清空</button>');
    return `<details class="extension-paper-scope"${extensionChoices.paperIds.size !== papers.length ? ' open' : ''}>
      <summary>${icon('book')}<strong>按原始试卷筛选</strong><span class="tag sage" id="extension-paper-summary">${paperScopeLabel(papers)}</span>${icon('chevron')}</summary>
      <div class="extension-paper-content">${choices}</div></details>`;
  }

  function extensionRecordPicker(candidates) {
    if (!extensionChoices.manual || !candidates.length) return '';
    return extensionPickGroup('selected', '指定错题', `<div class="extension-records">${candidates.map(item =>
      `<label class="extension-record-option"><input type="checkbox" name="selected" value="${item.id}"${extensionChoices.selected.has(item.id) ? ' checked' : ''}>
      <span class="extension-record-copy"><strong>${esc(item.title)}</strong><span class="extension-record-meta">${tag(item.category)}<small>${statusText[item.status]} · ${esc(extensionBank.paperOf(item))}</small></span></span></label>`).join('')}</div>`);
  }

  function extensionSetup() {
    const { mode, manual } = extensionChoices;
    const byMistake = mode === 'mistakes';
    const candidates = byMistake ? extensionCandidates() : [];
    const { hint, ready } = extensionSetupStatus(candidates);
    return `<form class="panel extension-setup" id="extension-setup" aria-labelledby="extension-setup-title">
      <header class="extension-panel-head"><span class="heading-icon sage">${icon('filter')}</span>
        <div><h2 id="extension-setup-title" tabindex="-1">选择出题范围</h2><p>圈出这次想练的内容。</p></div>
        <span class="tag sage extension-round-badge">每轮 ${extensionBank.ROUND_SIZE} 题</span></header>
      <fieldset class="extension-modes"><legend>先选怎么练</legend>
        <div class="extension-mode-options">${[['mistakes', '按错题出题', 'list', '从错过的题里练同类变式'], ['topics', '按知识点出题', 'target', '选一个或多个知识点专项练']].map(([value, label, glyph, desc]) =>
          `<label class="extension-mode"><input class="visually-hidden" type="radio" id="extension-mode-${value}" name="mode" value="${value}"${mode === value ? ' checked' : ''}>
            <span class="extension-mode-card"><span class="heading-icon sage">${icon(glyph)}</span>
            <span class="extension-mode-copy"><strong>${label}</strong><small aria-hidden="true">${desc}</small></span><span class="extension-mode-check">${icon('check')}</span></span></label>`).join('')}</div>
      </fieldset>
      ${byMistake ? extensionPickGroup('statuses', '错题范围', extensionTags('statuses', extensionStatuses.map(status => [status, statusText[status], { pending: 'amber', corrected: 'slate', mastered: 'mint' }[status]]))) : ''}
      ${byMistake ? extensionPaperPicker() : ''}
      ${extensionPickGroup('topicIds', '知识点', extensionTags('topicIds', extensionTopics.map(topic => [topic.id, topic.label, topic.tone])))}
      ${byMistake ? `<label class="extension-manual"><input type="checkbox" name="manual"${manual ? ' checked' : ''}>只练手动勾选的错题</label>
        <div id="extension-record-picker">${extensionRecordPicker(candidates)}</div>` : ''}
      <div class="extension-setup-footer"><p class="extension-setup-hint" id="extension-setup-hint" data-ready="${ready}" role="status">${hint}</p>
        <div class="button-row"><button type="submit" class="button primary"${ready ? '' : ' disabled'}>${icon('spark')}生成 ${extensionBank.ROUND_SIZE} 道题</button>
        ${extension ? `<button type="button" class="button" data-action="extension-resume">继续本轮</button>` : ''}</div>
      </div>
    </form>`;
  }

  function refreshExtensionSetup(form, updateRecords) {
    const candidates = extensionChoices.mode === 'mistakes' ? extensionCandidates() : [];
    const picker = $('#extension-record-picker', form);
    if (updateRecords && picker) picker.innerHTML = extensionRecordPicker(candidates);
    const paperSummary = $('#extension-paper-summary', form);
    if (paperSummary) paperSummary.textContent = paperScopeLabel(extensionBank.scopePapers(records));
    const { hint, ready } = extensionSetupStatus(candidates);
    const status = $('#extension-setup-hint', form);
    status.textContent = hint;
    status.dataset.ready = ready;
    $('button[type="submit"]', form).disabled = !ready;
  }

  function setExtensionPick(control) {
    const selection = extensionChoices[control.name];
    if (control.checked) selection.add(control.value);
    else selection.delete(control.value);
  }

  function bulkExtensionPick(button, invert) {
    const group = button.closest('[data-extension-picks]');
    const name = group.dataset.extensionPicks;
    each('input[type="checkbox"]', control => {
      control.checked = !invert || !control.checked;
      setExtensionPick(control);
    }, group);
    refreshExtensionSetup(button.form, name !== 'selected');
  }

  function chooseExtensionPapers(button, pick) {
    const papers = new Set(extensionBank.scopePapers(records).filter(pick).map(paper => paper.title));
    each('input[name="paperIds"]', control => { control.checked = papers.has(control.value); }, button.form);
    extensionChoices.paperIds = papers;
    refreshExtensionSetup(button.form, true);
  }

  function selectedExtensionScope() {
    const { mode, statuses, topicIds, manual, paperIds } = extensionChoices;
    if (!topicIds.size) return null;
    const selectedTopics = extensionTopics.filter(item => topicIds.has(item.id)).map(item => item.id);
    if (mode === 'topics') return { label: '按知识点出题', topics: selectedTopics };
    const sources = extensionSources(extensionCandidates());
    const label = manual ? '指定错题' : extensionStatuses.filter(status => statuses.has(status)).map(status => statusText[status]).join('、');
    const spreadPapers = paperIds.size < extensionBank.scopePapers(records).length;
    const paperLabels = spreadPapers ? [...new Set(sources.map(extensionBank.paperOf))] : [];
    return sources.length ? { label: `${label} · ${sources.length} 道错题`, topics: selectedTopics, sources, spreadPapers, paperLabels } : null;
  }

  function startExtensionRound(scope) {
    if (!scope) return;
    const avoid = extension?.questions.map(item => item.rewardId);
    const earned = cat.sync().earned;
    const questions = extensionBank.createRound({ ...scope, avoid, earned: Array.isArray(earned) ? earned : earned.math }, analogBank)
      .map(item => ({ ...item, responses: [], result: '', peeked: false }));
    extension = { scope, questions };
    choosingExtension = false;
    showExtensionSection('#extension-round-title');
  }

  function showExtensionSection(selector) {
    renderRoute('extension');
    $(selector)?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  const extensionFeedback = {
    '': '', empty: '还有答案没填，填好再提交。', correct: '答对啦！', incorrect: '还不对，再想一想。改好可以再提交。'
  };

  function isCorrectResponse(response, check) {
    const text = response.normalize('NFKC').trim().replace(/[。.!！]+$/u, '').trim().replace(/[−–]/g, '-');
    if (check.numbers) {
      const parts = text.split(check.ordered ? /[>、,;\s]+/u : /[、,;\s]+/u);
      if (parts.length !== check.numbers.length || !parts.every(part => /^\d+$/.test(part))) return false;
      const numbers = parts.map(Number);
      if (!check.ordered) numbers.sort((a, b) => a - b);
      return numbers.every((value, i) => value === check.numbers[i]);
    }
    if (Array.isArray(check.value)) return check.value.includes(text.replace(/\s+/g, ''));
    const isNumber = value => /^\d+$/.test(value) && Number(value) === check.value;
    if (!check.unit) return isNumber(text);

    const expression = text.replace(/^答:\s*/u, '').replace(/\s+/g, '').replace(/[xX*]/g, '×');
    const isQuantity = value => isNumber(value.replace(new RegExp(`(?:${check.unit}|\\(${check.unit}\\))$`, 'u'), ''));
    const sides = expression.split('=');
    if (sides.length === 1) return (!check.equationOnly && isQuantity(expression)) || check.expressions.includes(expression);
    if (sides.length !== 2) return false;
    const [left, right] = sides;
    return (check.expressions.includes(left) && isQuantity(right)) || (check.expressions.includes(right) && isQuantity(left));
  }

  function answerForm(checks, attempt, prefix, className, promptId, worksheet) {
    const blankPattern = worksheet?.lines.some(line => line.includes('＿')) ? /(＿)/
      : worksheet?.lines.some(line => line.includes('□')) ? /(□)/ : /(○)/;
    const placeholders = worksheet?.lines.flatMap(line => line.split(blankPattern).filter(token => blankPattern.test(token))) ?? [];
    const field = (check, part, shape, lineIndex) => {
      const id = `${prefix}-${part}`;
      if (check.options) {
        const values = (attempt.responses[part] || '').split('、');
        return `<fieldset class="review-choices"><legend>${esc(check.label)}</legend><div class="review-choice-list">${check.options.map(([value, label]) =>
          `<label><input type="${check.numbers ? 'checkbox' : 'radio'}" class="review-choice" name="${id}" value="${esc(value)}"${values.includes(value) ? ' checked' : ''}>${esc(label)}</label>`).join('')}</div></fieldset>`;
      }
      const numeric = typeof check.value === 'number' && !check.unit;
      const placeholder = numeric ? '填数字' : check.numbers ? '填数字，用标点隔开' : check.equationOnly ? '填算式' : check.unit ? '填数字或算式' : '在这里填答案';
      const inline = shape ? ` worksheet-input${shape === '○' ? ' is-circle' : ''}` : '';
      const contextId = shape ? `${promptId} ${prefix}-line-${lineIndex}-reading` : promptId;
      const textbox = `<input id="${id}" class="extension-response${inline}" type="text"${numeric ? ' inputmode="numeric"' : ''}${contextId ? ` aria-describedby="${contextId}"` : ''}
          autocomplete="off" maxlength="${shape === '○' ? 1 : numeric ? 3 : 80}"${shape ? ` aria-label="${esc(check.label ?? placeholder)}"` : ` placeholder="${placeholder}"`} value="${esc(attempt.responses[part])}">`;
      if (shape) {
        const style = shape === '○' ? ' is-circle' : shape === '＿' ? ` is-line${check.numbers ? ' is-list' : ''}` : '';
        return `<span class="worksheet-slot${style}">${textbox}<span class="worksheet-blank" aria-hidden="true"></span></span>`;
      }
      return `<div class="extension-field"><label for="${id}">${check.label ?? '我的答案'}</label>
        ${textbox}<span class="answer-line" aria-hidden="true"></span></div>`;
    };
    const validShapes = placeholders.length === checks.length && placeholders.every((shape, i) =>
      shape === '○' ? Array.isArray(checks[i].value)
        : typeof checks[i].value === 'number' || (shape === '＿' && checks[i].numbers));
    let part = 0;
    const worksheetMarkup = worksheet && `<div class="worksheet-lines">${worksheet.lines.map((line, lineIndex) =>
      `<div class="worksheet-line">${validShapes ? `<span class="visually-hidden" id="${prefix}-line-${lineIndex}-reading">${esc(line.replace(/□/g, '空格').replace(/○/g, '空圈').replace(/＿/g, '横线'))}</span>` : ''}${line.split(validShapes ? blankPattern : /(□)/g).map(token => {
        if (validShapes && blankPattern.test(token)) return field(checks[part], part++, token, lineIndex);
        if (token === '□') return '<span class="worksheet-static-blank" aria-label="方框"></span>';
        return token ? `<span>${esc(token)}</span>` : '';
      }).join('')}</div>`).join('')}</div>`;
    const fields = validShapes ? '' : checks.map((check, i) => field(check, i)).join('');
    return `<form class="extension-work${className ? ` ${className}` : ''}">
      ${worksheetMarkup || ''}
      ${validShapes ? '' : checks.length === 1 ? fields : `<fieldset><legend>我的答案</legend><div class="extension-fields">${fields}</div></fieldset>`}
      <div class="extension-submit"><button class="button primary" type="submit">${icon('check')}提交答案</button>
        <p class="extension-feedback" role="status" data-result="${attempt.result}">${extensionFeedback[attempt.result]}</p></div>
    </form>`;
  }

  function extensionQuestion(question, index, exam = false) {
    const promptId = `extension-prompt-${index}`;
    const answer = `<details class="extension-answer"><summary>看答案与思路</summary><div class="answer-block"><strong>参考答案</strong><p>${esc(question.answer)}</p><p>怎么想：${esc(question.hint)}</p>${exam ? '' : '<p class="form-note">看过答案后再做对，不计积分。</p>'}</div></details>`;
    return `<article class="panel extension-card"${question.source ? ` data-source-id="${esc(question.source.id)}"` : ''}><div class="extension-head"><span class="extension-num">${String(index + 1).padStart(2, '0')}</span><strong>${esc(question.title)}</strong>${tag(question.topicId)}</div>
      ${question.source ? `<p class="extension-source"><span>参考错题：${esc(question.source.title)}</span><small class="tag slate extension-source-paper">${esc(extensionBank.paperOf(question.source))}</small></p>` : ''}
      <p class="extension-prompt" id="${promptId}">${esc(question.worksheet?.instructions ?? question.prompt)}</p>
      ${question.figure ? `<figure class="figure-box${question.figure.includes('worksheet-figure') ? ' is-worksheet' : ''}">${question.figure}</figure>` : ''}
      <div data-extension-question="${index}">${exam && question.skipped
        ? '<p class="explain" role="status" tabindex="-1">已跳过，不影响连续通过次数。</p>'
        : exam && question.outcome != null
        ? `<p class="extension-feedback" tabindex="-1" role="status" data-result="${question.outcome ? 'correct' : 'incorrect'}">${assessment.feedback(question.outcome)}${question.outcome ? '' : ' 请先订正，再开启新一轮。'}</p>${answer}`
        : `${answerForm(question.checks, question, `extension-response-${index}`, '', promptId, question.worksheet)}${exam
          ? `<button class="text-link" data-action="skip-exam" data-key="${index}">跳过这题</button>` : answer}`}</div>
    </article>`;
  }

  function updateAnswer(form, { attempt, checks, rewardId, guided }, submitted) {
    const fields = [...form.querySelectorAll('.extension-response, .review-choices')];
    attempt.responses = fields.map(field => field.matches('input') ? field.value
      : [...field.querySelectorAll(':checked')].map(input => input.value).join('、'));
    const empty = submitted ? attempt.responses.findIndex(response => !response.trim()) : -1;
    if (!submitted) attempt.result = '';
    else if (empty >= 0) attempt.result = 'empty';
    else attempt.result = checks.every((check, i) => isCorrectResponse(attempt.responses[i], check)) ? 'correct' : 'incorrect';
    const feedback = $('.extension-feedback', form);
    feedback.dataset.result = attempt.result;
    feedback.textContent = extensionFeedback[attempt.result];
    if (empty >= 0) (fields[empty].querySelector('input') ?? fields[empty]).focus();
    if (attempt.result === 'correct' || attempt.result === 'incorrect') {
      const correct = attempt.result === 'correct';
      const independent = correct && !guided && !attempt.missed;
      if (!correct) attempt.missed = true;
      recordAttempt(rewardId, independent, correct);
    }
    return attempt.result;
  }

  function answerContext(form) {
    if (route === 'practice' && form.matches('.review-work') && !practice.revealed) {
      const item = practiceItem();
      const checks = reviewChecks(item);
      if (checks) return { attempt: practice, checks, rewardId: `review:${item.id}` };
    }
    if (route === 'extension' || route === 'assessment') {
      const wrapper = form.closest('[data-extension-question]');
      const index = wrapper?.dataset.extensionQuestion;
      const item = (route === 'assessment' ? mathExam : extension)?.questions[index];
      if (item && !item.skipped && item.outcome == null) return { attempt: item, checks: item.checks, rewardId: item.rewardId, index,
        guided: item.peeked || $('.extension-answer', wrapper)?.open };
    }
    return null;
  }

  function extensionView() {
    const heading = pageHeading('举一反三', `首次独立提交答对，每道题可攒 ${window.NotebookCat.POINTS_PER_CORRECT} 数学积分。`, 'spark');
    if (choosingExtension || !extension) return heading + extensionSetup();
    const { scope, questions } = extension;
    const chapters = [...new Set(questions.map(item => item.topicId))];
    return heading + `<div class="panel extension-tools"><header class="extension-panel-head"><span class="heading-icon sage">${icon('list')}</span>
      <div><h2 id="extension-round-title" tabindex="-1">本轮 ${questions.length} 道题</h2><p>${esc(scope.label)} · 练习不改变原错题状态</p></div></header>
      <div class="extension-summary"><span class="chips">${chapters.map(tag).join('')}</span>
      <a class="text-link" href="#cat">去看小猫 ${icon('paw')}</a></div>
      ${scope.paperLabels?.length ? `<div class="extension-round-papers"><strong>本轮错题范围</strong><span class="chips">${scope.paperLabels.map(paper => `<span class="tag slate">${esc(paper)}</span>`).join('')}</span></div>` : ''}
      <div class="button-row size-middle"><button class="button" data-action="extension-setup">${icon('filter')}调整出题范围</button><button class="button" data-action="extension-refresh">${icon('spark')}重新出题</button><button class="button" data-action="extension-print">${icon('download')}打印 / 存为 PDF</button></div></div>
      <div class="extension-list">${questions.map((question, i) => extensionQuestion(question, i)).join('')}</div>`;
  }

  const canTest = item => item.status !== 'pending' && extensionBank.canAssess(item);
  const batchExamCandidates = () => ordered().filter(item => item.status === 'corrected' && canTest(item));

  function startMathExam(targetId) {
    const sources = targetId ? records.filter(item => item.id === targetId && canTest(item)) : batchExamCandidates()
      .sort((a, b) => (batchLastRound.get(a.id) ?? 0) - (batchLastRound.get(b.id) ?? 0)
        || assessment.passCount(learning[b.id]) - assessment.passCount(learning[a.id]));
    const questions = extensionBank.assessmentRound(sources, id => ({ shown: examHistory.get(id), lastPassed: learning[id]?.lastVariant }))
      .map(item => ({ ...item, responses: [], result: '' }));
    if (!targetId) batchRound++;
    for (const { source, rewardId } of questions) {
      if (!targetId) batchLastRound.set(source.id, batchRound);
      const previous = examHistory.get(source.id) ?? [];
      examHistory.set(source.id, [rewardId, ...previous.filter(id => id !== rewardId)]);
    }
    if (questions.length) {
      try { localStorage.setItem(examHistoryKey, JSON.stringify(Object.fromEntries(examHistory))); } catch {}
    }
    mathExam = { targetId, questions };
    if (route === 'assessment') renderRoute('assessment');
    else go('assessment');
    $('#math-exam-title')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function mathAssessmentView() {
    const questions = mathExam?.questions ?? [];
    const ready = batchExamCandidates().length;
    const targetId = mathExam?.targetId;
    const target = targetId ? records.find(item => item.id === targetId) : null;
    const canContinue = targetId ? target && canTest(target) : ready > 0;
    const unfinished = questions.some(item => !item.skipped && item.outcome == null);
    const skipped = questions.filter(item => item.skipped).length;
    const submitted = questions.filter(item => item.outcome != null).length;
    const heading = pageHeading('考试自检', '同一错题每轮只考一次。连续两轮首次独立答对，才算掌握。', 'target');
    const copy = targetId ? `单题自检 · 本轮 ${questions.length} 道`
      : questions.length ? `批量自检 · 本轮 ${questions.length} 道` : `批量自检 · 可考 ${ready} 道`;
    return heading + `<section class="panel extension-tools"><h2 id="math-exam-title" tabindex="-1">${copy}</h2>
      ${questions.length ? `<p class="explain" id="math-exam-progress">已提交 ${submitted} / ${questions.length} 道${skipped ? ` · 跳过 ${skipped} 道` : ''}</p>` : ''}
      <p class="explain">${target ? `只考「${esc(target.title)}」。` : ''}${questions.length ? '先独立提交，再看答案。答错会回到待复习；没提交不影响通过次数。'
        : ready ? `从当前版本的已订正错题出题，每轮最多 ${extensionBank.ROUND_SIZE} 道。` : '还没有需要自检的已订正错题。先从原题开始吧。'}</p>
      <div class="button-row">${canContinue ? `<button class="button${unfinished ? '' : ' primary'}" data-action="start-exam" data-key="${esc(targetId)}">${icon('target')}${unfinished ? '换一轮自检' : questions.length ? '开始下一轮自检' : '开始批量自检'}</button>` : ''}
      ${targetId ? '<button class="button" data-action="setup-batch-exam">返回批量自检</button>' : ''}
      <a class="button" href="#overview">${icon('left')}回错题清单</a><button class="button" data-action="start">错题重练</button></div></section>
      <div class="extension-list">${questions.map((item, i) => extensionQuestion(item, i, true)).join('')}</div>`;
  }

  function newPractice(ids, mode = 'review') {
    practice = { ids: ids ?? ordered().filter(item => item.status === 'pending').map(item => item.id), mode, index: 0, finished: 0, revealed: false, response: '', responses: [], result: '', missed: false };
  }

  function revealPractice() {
    practice.revealed = true;
    renderRoute('practice');
    const result = $('#practice-result');
    result.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'nearest' });
  }

  function nextQuestion(completed) {
    practice.index++;
    if (completed) practice.finished++;
    practice.revealed = false;
    practice.missed = false;
    practice.response = '';
    practice.responses = [];
    practice.result = '';
    renderRoute('practice');
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function renderRoute(name) {
    if (name !== 'cat' && dialog.open && $('#pet-test-counts', dialog)) dialog.close();
    stopPetAnimation();
    stopPetAnimation = () => {};
    if (route !== name && window.NotebookLanguage.activeSubject(route)) language.leave();
    // Leaving the exam ends the open paper. A normal #assessment link always enters batch setup.
    if (route === 'assessment' && name !== route) mathExam = null;
    route = name;
    $('#crumb').textContent = routes[name];
    const badge = mathRoutes.has(name)
      ? validDate(data.updated) ? `资料更新 · ${shortDate(data.updated)}` : local ? '本地错题' : '错题本'
      : name === 'cat' || name === 'backup' ? '本机存档' : '本机错题';
    $('#edition').innerHTML = `${icon(mathRoutes.has(name) && local ? 'calendar' : 'book')}<span>${badge}</span>`;
    each('[data-route]', link => {
      const active = link.dataset.route === name ? 'page' : link.dataset.route === 'overview' && mathRoutes.has(name) ? 'location' : '';
      if (active) link.setAttribute('aria-current', active);
      else link.removeAttribute('aria-current');
    });
    if (name === 'practice' && !practice) newPractice();
    main.innerHTML = (storageError ? `<div class="storage-alert" role="alert">${esc(storageError)}</div>` : '')
      + (window.NotebookLanguage.activeSubject(name) ? language.view(name)
        : ({ overview, garden, practice: practiceView, extension: extensionView, assessment: mathAssessmentView, cat: catView, analysis, backup })[name]());
    if (name === 'overview') renderList();
    if (window.NotebookLanguage.activeSubject(name)) language.mount(name);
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
      <button class="button size-middle icon-button" data-action="close" aria-label="关闭">${icon('close')}</button></div>${content}</div>`;
    if (!dialog.open) dialog.showModal();
  }

  function confirmRemoval(word, trigger, remove) {
    modal('删除错题？', `<p class="explain">将从当前错题本删除「<strong>${esc(word)}</strong>」及其复习进度。</p>
      <div class="button-row"><button type="button" class="button" data-action="close" autofocus>取消</button>
      <button type="button" class="button danger" id="confirm-remove-word">${icon('trash')}确认删除</button></div>`, trigger);
    $('#confirm-remove-word', dialog).addEventListener('click', () => {
      const stillHere = trigger.isConnected;
      dialog.close();
      if (stillHere) remove();
    }, { once: true });
  }

  function viewPaper(item, trigger) {
    modal('查看原卷题目', `<div class="paper-view-tools">
      <p class="description">${item.source ? `${esc(item.source)} · ` : ''}第 ${item.paper.page} 页</p>
      <div class="paper-zoom size-middle" role="group" aria-label="原题图缩放">
        <button class="button" data-action="zoom-paper" data-key="fit" aria-pressed="true">适合屏幕</button>
        <button class="button" data-action="zoom-paper" data-key="plus" aria-pressed="false">放大</button>
        <button class="button" data-action="zoom-paper" data-key="extra" aria-pressed="false">再放大</button>
      </div></div>
      <div class="paper-viewport" data-zoom="fit" tabindex="0" role="region" aria-label="原卷图片，可滑动查看放大区域">${paperImage(item)}</div>
      <p class="form-note">放大后可上下、左右滑动查看完整题图。</p>`, trigger, true);
  }

  function topicModal(topic) {
    modal(topic.title, `<p>${topic.description}</p><ol class="topic-steps">${topic.steps.map(([title, text]) => `<li><strong>${title}：</strong>${text}</li>`).join('')}</ol>
      <div class="button-row"><button class="button primary" data-action="sample" data-key="${topic.id}">${icon('pen')}做一道同类题</button>
      <button class="button" data-action="filter-category" data-key="${topic.id}">${icon('list')}查看相关错题</button></div>`);
  }

  function setStatus(id, status, message) {
    const previous = learning[id];
    if ((previous?.status ?? 'pending') === status) return;
    const next = { ...learning };
    const note = previous?.note ?? '';
    if (status === 'pending' && !note) delete next[id];
    else next[id] = { status, note };
    saveLearning(next, message);
  }

  function exportLearning() {
    const payload = { app: 'little-math-notebook-learning', version: 1, updated: today(), states: learning };
    downloadJSON(payload, `数学错题本学习数据-${today()}.json`);
  }

  function downloadJSON(payload, filename) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function showCatCare(kind) {
    stopPetAnimation();
    const scene = $('.pet-scene');
    $('#pet-speech').textContent = window.NotebookCat.supplies[kind].line;
    scene.scrollIntoView({ block: 'nearest' });
    stopPetAnimation = window.NotebookCat.playCareAnimation(scene, kind);
  }

  function careForCat(kind) {
    const outcome = displayedCat().care(kind);
    renderRoute('cat');
    if (!outcome) return;
    const { moodGain, xpGain, bonus } = outcome;
    toast(`${moodGain ? `心情 +${moodGain}` : '心情已满'} · 成长经验 +${xpGain}${bonus ? '（含本周奖励）' : ''}`);
    showCatCare(kind);
    $('[data-action="pet-play"]').focus({ preventScroll: true });
  }

  function playWithCat(button) {
    const store = displayedCat();
    if (!window.NotebookCat.wake(store.sync())) {
      store.pet(); renderRoute('cat'); button = $('[data-action="pet-play"]'); button.focus({ preventScroll: true });
    }
    stopPetAnimation();
    const lines = ['咕噜咕噜～好喜欢被摸摸！', '喵！今天也一起加油吧。', '伸个懒腰，再给你击个掌！'];
    const art = $('.pet-cat-art:not([hidden])', button);
    art.classList.remove('is-playing');
    void art.getBoundingClientRect();
    art.classList.add('is-playing');
    $('#pet-speech').textContent = lines[petPlayCount++ % lines.length];
  }

  const actions = {
    close: () => dialog.close(),
    start: () => { newPractice(); if (route === 'practice') renderRoute(route); else go('practice'); },
    'review-mastered': () => {
      newPractice(ordered().filter(item => item.status === 'mastered' && reviewChecks(item)).map(item => item.id));
      renderRoute('practice');
      main.focus();
      window.scrollTo(0, 0);
    },
    'start-one': id => { newPractice([id]); go('practice'); },
    'start-exam': id => startMathExam(id),
    'setup-batch-exam': () => {
      mathExam = null;
      renderRoute('assessment');
      $('#math-exam-title').focus({ preventScroll: true });
    },
    'skip-exam': index => {
      const question = mathExam?.questions[index];
      if (!question || question.skipped || question.outcome != null) return;
      question.skipped = true;
      renderMathExamResult(index);
    },
    'correct-one': id => {
      if (records.find(item => item.id === id)?.status !== 'pending') return;
      setStatus(id, 'corrected', '已订正，可以去考试自检。');
      renderList();
      ($(`[data-record="${id}"] > summary`) ?? $('.tabs [aria-pressed="true"]'))?.focus({ preventScroll: true });
    },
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
    'start-extension': () => go('extension'),
    'extension-setup': () => { choosingExtension = true; showExtensionSection('#extension-setup-title'); },
    'extension-select-all': (_, button) => bulkExtensionPick(button, false),
    'extension-invert': (_, button) => bulkExtensionPick(button, true),
    'extension-clear-papers': (_, button) => chooseExtensionPapers(button, () => false),
    'extension-week-papers': (_, button) => chooseExtensionPapers(button, extensionBank.inExamRange),
    'extension-resume': () => { choosingExtension = false; showExtensionSection('#extension-round-title'); },
    'extension-refresh': () => startExtensionRound(extension?.scope),
    'extension-print': () => window.print(),
    'pet-care': careForCat,
    'pet-replay': kind => { if (displayedCat().sync().unlocked.includes(kind)) showCatCare(kind); },
    'pet-play': (_, button) => playWithCat(button),
    'pet-test-off': () => {
      if (!petTesting || !dialog.open || !$('#pet-test-counts', dialog)) return;
      setPetTesting(false);
      dialog.close();
      renderRoute('cat');
      main.focus({ preventScroll: true });
    },
    'pet-test-add': kind => {
      if (!petTesting || !dialog.open || !$('#pet-test-counts', dialog) || !testCat.addTestReward(kind)) return;
      renderRoute('cat');
      refreshPetTestCounts();
    },
    'pet-test-reset': () => {
      if (!petTesting || !dialog.open || !$('#pet-test-counts', dialog)) return;
      testCat.resetTest();
      renderRoute('cat');
      refreshPetTestCounts();
    },
    'pet-rename': (_, button) => modal('给小猫改名', `<form id="pet-name-form" data-pet-mode="${petTesting ? 'test' : 'regular'}">
      <label class="form-field">小猫的名字<input name="name" type="text" required maxlength="12" value="${esc(displayedCat().sync().name)}" autofocus></label>
      <div class="button-row"><button class="button primary" type="submit">${icon('check')}保存名字</button></div></form>`, button),
    reveal: () => {
      const item = practiceItem();
      if (practice.mode !== 'sample' && reviewChecks(item)) cat.attempt('math', `review:${item.id}`, false);
      revealPractice();
    },
    'correct-review': () => {
      const item = practiceItem();
      if (practice.revealed && practice.mode !== 'sample' && item?.status === 'pending') {
        setStatus(item.id, 'corrected', '已订正，可以去考试自检。');
        nextQuestion(true);
      }
    },
    'review-again': () => { setStatus(practice.ids[practice.index], 'pending', '已加入待复习'); nextQuestion(true); },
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
    'export-learning': exportLearning
  };

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (button && owns(actions, button.dataset.action)) actions[button.dataset.action](button.dataset.key, button);
  });

  document.addEventListener('input', event => {
    if (event.target.id === 'query') { filters.q = event.target.value; filters.limit = pageSize; renderList(); }
    if (event.target.id === 'attempt' && practice) practice.response = event.target.value;
    if (event.target.matches('.extension-response, .review-choice')) {
      const form = event.target.form;
      const context = answerContext(form);
      if (context) updateAnswer(form, context, false);
    }
  });
  document.addEventListener('toggle', event => {
    if (route !== 'extension' || !event.target.matches('.extension-answer') || !event.target.open) return;
    const item = extension?.questions[event.target.closest('[data-extension-question]').dataset.extensionQuestion];
    if (item) { item.peeked = true; cat.attempt('math', item.rewardId, false); }
  }, true);
  document.addEventListener('change', event => {
    const control = event.target;
    if (control.form?.id === 'extension-setup') {
      if (control.name === 'mode') {
        extensionChoices.mode = control.value;
        const id = control.id;
        renderRoute('extension');
        document.getElementById(id)?.focus({ preventScroll: true });
      } else if (control.name === 'manual') {
        extensionChoices.manual = control.checked;
        refreshExtensionSetup(control.form, true);
      } else if (control.closest('[data-extension-picks]')) {
        setExtensionPick(control);
        refreshExtensionSetup(control.form, control.name !== 'selected');
      }
      return;
    }
    if (event.target.id === 'category') { filters.category = event.target.value; filters.limit = pageSize; renderList(); }
    if (event.target.dataset.action === 'select-version') {
      openVersionSwitchDialog(event.target.dataset.key);
    }
  });

  function showError(form, error) {
    const node = $('.error', form);
    node.textContent = error.message;
    node.hidden = false;
  }

  function renderMathExamResult(index) {
    renderRoute('assessment');
    $(`[data-extension-question="${index}"] [role="status"]`)?.focus({ preventScroll: true });
  }

  function mergeLearning(current, incoming) {
    const priority = { pending: 0, corrected: 1, mastered: 2 };
    const result = { ...current };
    for (const [id, state] of Object.entries(incoming)) {
      const previous = result[id];
      if (!previous) { result[id] = state; continue; }
      const rank = status => priority[status] ?? 0;
      const progress = rank(state.status) > rank(previous.status) || assessment.passCount(state) > assessment.passCount(previous) ? state : previous;
      result[id] = { ...progress, note: previous.note || state.note };
    }
    return result;
  }

  document.addEventListener('submit', async event => {
    const form = event.target;
    if (form.id === 'extension-setup') {
      event.preventDefault();
      startExtensionRound(selectedExtensionScope());
      return;
    }
    if (form.matches('.extension-work')) {
      event.preventDefault();
      const context = answerContext(form);
      if (!context) return;
      const result = updateAnswer(form, context, true);
      if (route === 'assessment' && ['correct', 'incorrect'].includes(result)) {
        const { attempt, index } = context;
        const id = attempt.source.id;
        const before = learning[id];
        const next = assessment.record(before, result === 'correct' && before && before.status !== 'pending');
        if (next.passes) saveLearning({ ...learning, [id]: { ...next, note: before?.note ?? '', lastVariant: attempt.rewardId } });
        else setStatus(id, 'pending');
        attempt.outcome = next.passes;
        renderMathExamResult(index);
      } else if (result === 'correct' && form.matches('.review-work')) revealPractice();
      return;
    }
    if (form.id === 'pet-name-form') {
      event.preventDefault();
      if (form.dataset.petMode !== (petTesting ? 'test' : 'regular')) {
        dialog.close();
        return;
      }
      const input = form.elements.name;
      if (!input.value.trim()) { input.value = ''; input.reportValidity(); return; }
      displayedCat().rename(input.value);
      dialog.close();
      renderRoute('cat');
      $('[data-action="pet-rename"]').focus({ preventScroll: true });
      return;
    }
    if (form.id === 'learning-import-form') {
      event.preventDefault();
      try {
        const file = form.elements.file.files[0];
        if (!file || file.size > 2 * 1024 * 1024) throw new Error('请选择 2 MB 以内的学习数据 JSON。');
        const imported = JSON.parse(await file.text());
        if (imported?.app !== 'little-math-notebook-learning') throw new Error('这不是此错题本导出的学习数据。');
        const incoming = validateStates(imported.states ?? imported);
        if (!form.isConnected) return;
        $('.error', form).hidden = true;
        saveLearning(mergeLearning(learning, incoming), `已合并 ${Object.keys(incoming).length} 条学习状态`);
        renderRoute('backup');
      } catch (error) { showError(form, error instanceof SyntaxError ? new Error('无法读取 JSON，请选择有效的学习数据文件。') : error); }
    }
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (pendingVersion !== activeVersion) {
      pendingVersion = activeVersion;
      if (route === 'backup') renderRoute('backup');
    }
    if (modalTrigger?.isConnected) modalTrigger.focus({ preventScroll: true });
    dialogContent.replaceChildren();
  });

  window.addEventListener('hashchange', () => {
    if (location.hash === '#main-content') return;
    const name = location.hash.slice(1);
    go(owns(routes, name) ? name : 'overview');
  });
  function refreshCatDay() {
    if (route === 'cat' && $('.pet-page').dataset.petDay !== today()) renderRoute('cat');
  }

  function scheduleCatDay() {
    const next = new Date();
    next.setHours(24, 0, 0, 100);
    setTimeout(() => { refreshCatDay(); scheduleCatDay(); }, next.getTime() - Date.now());
  }

  window.addEventListener('focus', refreshCatDay);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshCatDay(); });
  window.addEventListener('storage', event => {
    const modeChanged = event.key === petTestModeKey || event.key === null;
    if (modeChanged) {
      petTesting = event.newValue === '1';
      if (!petTesting && dialog.open && $('#pet-test-counts', dialog)) dialog.close();
    }
    if (route === 'cat' && (modeChanged || event.key === petKey || (petTesting && event.key === petTestKey))) renderRoute('cat');
    if (petTesting && (modeChanged || event.key === petTestKey)) refreshPetTestCounts();
  });
  main.addEventListener('error', event => {
    const image = event.target;
    if (image.matches('img.paper-image')) {
      const card = image.closest('.paper-card');
      if (card?.nextElementSibling?.matches('.paper-fallback')) {
        card.hidden = true;
        card.nextElementSibling.hidden = false;
      }
      return;
    }
    if (!image.matches('img[data-pet-art-fallback]')) return;
    image.hidden = true;
    image.nextElementSibling.removeAttribute('hidden');
  }, true);
  const entry = new URL(location.href);
  const testMode = entry.searchParams.get('pet-test');
  const initial = entry.hash.slice(1);
  if (initial === 'cat' && (testMode === '1' || testMode === '0')) {
    setPetTesting(testMode === '1');
    entry.searchParams.delete('pet-test');
    try { history.replaceState(history.state, '', entry); } catch {}
  }
  renderRoute(owns(routes, initial) ? initial : 'overview');
  if (initial === 'cat' && testMode === '1') modal('小猫测试工具', window.NotebookCat.testView(testCat.sync()), main);
  scheduleCatDay();
})();
