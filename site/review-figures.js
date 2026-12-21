(() => {
  'use strict';

  // The public review uses redrawn diagrams, never worksheet scans or variant numbers.
  const ink = '#304637', green = '#58795d', pale = '#eef5eb';
  const text = (x, y, value, size = 21) => `<text x="${x}" y="${y}" text-anchor="middle" fill="${ink}" font-size="${size}">${value}</text>`;
  const path = (d, stroke = green, width = 2) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const box = (x, y, w, h, fill = 'white', rx = 5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${green}"/>`;
  const dot = (x, y, r, fill = 'white', stroke = green) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}"/>`;
  const repeat = (length, draw) => Array.from({ length }, (_, i) => draw(i)).join('');
  const figure = (kind, w, h, description, body) => `<svg class="figure-svg" viewBox="0 0 ${w} ${h}" data-figure="${kind}" role="img" aria-label="${description}">${body}</svg>`;
  const art = {
    chair: '<rect x="-10" y="-17" width="20" height="17" rx="3" fill="#e6b675" stroke="#92663c"/><path d="M-13 2h26M-9 2v14M9 2v14" fill="none" stroke="#92663c" stroke-width="3" stroke-linecap="round"/>',
    swan: '<path d="M-23 9q4-9 12-6L2 6Q-3-8 4-15q7-6 12 1l8 3-8 3Q7-15 11 4q11 13-8 15-19 2-26-10" fill="#fcf9f0" stroke="#608590"/><path d="M-13 10q10 5 20 1" fill="none" stroke="#608590"/><path d="m16-13 8 2-8 3" fill="#e5a247"/>',
    perched: '<path d="M-17 10l10-8 34 4-29 2z" fill="#557685"/><ellipse cx="0" cy="1" rx="13" ry="8" fill="#7394a2"/><circle cx="-9" cy="-6" r="6" fill="#3b5969"/><path d="m-15-7-6 3 6 1M-5 8l-2 4m7-4-1 4" fill="none" stroke="#3b5969" stroke-linecap="round"/>',
    flying: '<path d="M-22-4q13-2 21 5 3-13 16-16l-8 14 14 2-9 3 8 8-15-5-13 4-8-3 7-4z" fill="#557685"/>',
    book: '<rect x="-10" y="-14" width="20" height="28" rx="2" fill="#aed3e5" stroke="#547e99"/><path d="M-6-13v26m4-19h7m-7 5h7" fill="none" stroke="#547e99"/>',
    bag: '<path d="M-9-19v-6q9-6 18 0v6" fill="none" stroke="#946538" stroke-width="3"/><rect x="-23" y="-20" width="46" height="45" rx="9" fill="#f1b976" stroke="#946538"/><rect x="-17" y="5" width="34" height="14" rx="4" fill="#ffe3b6" stroke="#946538"/>',
    peach: '<path d="M0 10c-6-2-12-7-10-13 1-4 6-5 10-2 4-3 9-2 10 2 2 6-4 11-10 13Z" fill="#f5ac91" stroke="#a96254"/><path d="M0-5q0-6 6-7-1 5-6 7" fill="#7fa772"/>',
    strawberry: '<path d="M0 12C-5 8-12 1-9-5q4-6 9-3 5-3 9 3C12 1 5 8 0 12" fill="#e68375" stroke="#ab594b"/><path d="m-6-6 6-5 6 5-6-1z" fill="#739b67"/><path d="M-4 0h1m5 0h1m-4 4h1" stroke="#ffe8ad" stroke-linecap="round"/>',
    apple: '<path d="M0 9C-7 13-14-1-9-6q4-4 9-1 5-3 9 1c5 5-2 19-9 15z" fill="#e68375" stroke="#ab594b"/><path d="M0-7q0-6 6-6-1 5-6 6" fill="#7fa772"/>',
    cabbage: '<circle r="11" fill="#bad795" stroke="#688854"/><path d="M-8 2q5-8 10-5t5-4M-6 7q4-3 9 0m1-10q4 4 2 10" fill="none" stroke="#688854"/>',
    carrot: '<path d="M-6-6q3-5 9-2l5 4Q7 2-9 10Z" fill="#f4aa70" stroke="#a56541"/><path d="m3-7 2-5 1 3 5-2-4 5" fill="#81aa73"/>',
    pepper: '<path d="M-4 10q-5-1-4-8l1-8q3-4 7-1 5-3 7 2l1 10q0 7-6 5-2 2-6 0" fill="#9cc68c" stroke="#608256"/><path d="M0-7v-4m0 5q-3 7 0 15" fill="none" stroke="#608256"/>',
    eggplant: '<path d="M4-8q10 4 1 15-7 7-13 2t0-10l7-4z" fill="#bba4ca" stroke="#715b83"/><path d="M-1-5l5-7 4 4-3 4z" fill="#7fa772"/>',
    chick: '<ellipse rx="10" ry="8" fill="#f5d98a" stroke="#ae8b46"/><circle cx="5" cy="-8" r="6" fill="#fae3a1" stroke="#ae8b46"/><path d="m11-9 6 2-6 2m-15 12-2 5m7-5v5" fill="none" stroke="#ae8b46"/>',
    bottle: '<path d="M-4-10h8v4l3 4v9q0 3-7 3t-7-3v-9l3-4z" fill="#e1ebf4" stroke="#688595"/><path d="M-5 1h10m-10 4h10" stroke="#688595"/>'
  };
  const object = (kind, x, y, scale = 1) => `<g data-object="${kind}" transform="translate(${x} ${y}) scale(${scale})">${art[kind]}</g>`;

  function balance() {
    const scales = [['cabbage', 1, 'carrot', 2, 10], ['pepper', 4, 'eggplant', 1, -10], ['carrot', 2, 'eggplant', 3, 0]];
    return figure('balance', 510, 120, '白菜比两根胡萝卜重；四个青椒比一个茄子轻；两根胡萝卜与三个茄子一样重。',
      scales.map(([left, a, right, b, tilt], i) => {
        const x = 85 + i * 170;
        const side = (kind, n, center, y) => repeat(n, j => object(kind, center + (j % 2 - (n === 1 ? 0 : .5)) * 20, y - Math.floor(j / 2) * 20));
        return path(`M${x - 66} ${81 + tilt}L${x + 66} ${81 - tilt}`, ink, 3)
          + `<path d="M${x} 81l-15 24h30z" fill="${ink}"/>`
          + side(left, a, x - 41, 66 + tilt / 2) + side(right, b, x + 41, 66 - tilt / 2);
      }).join(''));
  }

  function subtractionChoices() {
    return figure('subtraction-choices', 520, 168, '第 1 幅：9 个圆圈划去 5 个。第 2 幅：桌上有桃和桃核，问还剩几个桃。第 3 幅：一共 9 只小鸡，看得见 3 只。第 4 幅：8 个瓶子，框住 3 个。',
      repeat(9, i => {
        const x = 31 + i % 5 * 18, y = 52 + Math.floor(i / 5) * 23;
        return dot(x, y, 7) + (i < 5 ? path(`M${x - 5} ${y + 9}l10-18`, '#a9584c') : '');
      }) + '<ellipse cx="193" cy="71" rx="47" ry="24" fill="#fff4df" stroke="#c6a879"/>'
      + repeat(4, i => object('peach', 166 + i % 2 * 18, 62 + Math.floor(i / 2) * 18, .85))
      + repeat(5, i => dot(200 + i % 3 * 12, 62 + Math.floor(i / 3) * 14, 3, '#c68a66', '#a67152')) + text(193, 38, '还剩几个桃？', 17)
      + repeat(3, i => object('chick', 274 + i * 20, 72, .7)) + path('M327 80q0-11 10-11 3-12 11-12 8 0 10 12 10 0 12 11z')
      + text(348, 53, '？只', 17) + path('M265 91h48l6 4 6-4h48') + text(319, 119, '9 只', 17)
      + repeat(8, i => object('bottle', 412 + i % 4 * 24, 52 + Math.floor(i / 4) * 28))
      + '<rect x="424" y="67" width="73" height="25" fill="none" stroke="#58795d" stroke-dasharray="4 3"/>'
      + repeat(4, i => box(54 + i * 129, 133, 21, 21, 'white', 1)));
  }

  function chairs() {
    const chair = `<svg class="review-story-icon" viewBox="0 0 40 40" role="img" aria-label="椅子">${object('chair', 20, 20)}</svg>`;
    return `<dl class="review-dialogue" data-figure="chair-dialogue">
      <div><dt>老师</dt><dd>还缺 14 把${chair}。</dd></div>
      <div><dt>小朋友</dt><dd>我们小组有 9 名男生和 6 名女生，一人搬一把，够吗？</dd></div>
    </dl>`;
  }

  function swans() {
    return figure('swan-pond', 310, 84, '湖面上的天鹅。',
      '<ellipse cx="155" cy="52" rx="137" ry="22" fill="#e7f3f6"/>' + object('swan', 153, 40, 1.4)
      + path('M61 54q12 6 24 0m107 7q13 6 26 0m21-17q11 5 22 0', '#8bb1bc'));
  }

  function swallows() {
    return figure('swallows', 440, 109, '左边飞来 3 只燕子，右边电线上停着 4 只燕子。',
      path('M178 81q123-4 246 0', '#789194') + repeat(4, i => object('perched', 210 + i * 59, 66))
      + repeat(3, i => object('flying', 39 + i * 50, 35 + i % 2 * 33)));
  }

  function books() {
    return figure('bookbag', 390, 119, '书包外有 1 本书，放在书包里的看不见。一共有 6 本书。',
      object('book', 79, 44, 1.35) + object('bag', 301, 42, 1.3) + text(301, 43, '？', 24)
      + path('M50 77v10h137l8 6 8-6h137V77') + text(195, 114, '一共有 6 本', 19));
  }

  function fruit(kind, name, count) {
    return figure('fruit', 320, 67, `${count} 个${name}。`,
      repeat(count, i => object(kind, 160 + (i - (count - 1) / 2) * 45, 33, 1.45)));
  }

  function shapes(items) {
    const names = { '□': '空心方形', '○': '空心圆', '■': '实心方形', '●': '实心圆', '★': '实心五角星', '◇': '空心菱形', '△': '空心三角形', '▲': '实心三角形', '☆': '空心五角星', '◆': '实心菱形', '◎': '双圆环', '♥': '爱心' };
    return figure('shape-row', 480, 70, `从左到右：${items.map(shape => names[shape]).join('、')}。`,
      items.map((shape, i) => text(20 + i * 440 / (items.length - 1), 46, shape, 33)).join(''));
  }

  function numberRows() {
    const rows = [[null, 2, null, null, 8], [null, 4, null, 2, null, null]];
    return figure('number-rows', 364, 112, '第一行：空格、2、空格、空格、8。第二行：空格、4、空格、2、空格、空格。',
      rows.map((row, i) => row.map((n, j) => {
        const x = 8 + j * 58, y = 7 + i * 54;
        return box(x, y, 50, 42, j === 0 ? pale : 'white') + (n === null ? '' : text(x + 25, y + 30, n, 25));
      }).join('')).join(''));
  }

  function letterLine() {
    const letters = { 6: 'A', 12: 'C', 17: 'D', 19: 'B' };
    return figure('letter-number-line', 500, 101, '从 0 到 20 的数轴，每小格是 1。A 在 5 右边第 1 格，C 在 10 右边第 2 格，D 在 15 右边第 2 格，B 在 20 左边第 1 格。',
      path('M20 57h463m-7-6 7 6-7 6') + repeat(21, i => {
        const x = 24 + i * 22;
        const major = i % 5 === 0;
        return path(`M${x} ${major ? 45 : 51}v${major ? 15 : 9}`)
          + (major ? text(x, 84, i, 19) : '') + (letters[i] ? dot(x, 57, 4, green) + text(x, 41, letters[i], 20) : '');
      }));
  }

  function connect() {
    const points = [[28, 99], [28, 217], [74, 217], [74, 172], [135, 172], [135, 217], [181, 217], [181, 152], [275, 176], [252, 176], [220, 176], [219, 109], [176, 49], [114, 40], [79, 40]];
    return figure('connect-dots', 309, 246, '带编号 6 到 20 的散点连线图，请按从小到大的顺序连线。',
      path('M28 99Q40 55 79 40M114 40Q162 14 176 49M114 40Q67 114 152 130M181 152Q201 257 258 217Q278 207 275 176M220 176Q232 221 252 176', '#b8c5b7')
      + points.map(([x, y], i) => dot(x, y, 3, ink) + text(x - 2, y - 9, i + 6, 16)).join(''));
  }

  function addBranches() {
    return figure('equal-sums', 470, 153, '左边：4 加 7，示例 5 加 6，另有两道空白加法。右边：5 加 9，示例 4 加 10，另有两道空白加法。',
      [[0, '4＋7', '5＋6'], [235, '5＋9', '4＋10']].map(([x, root, example]) =>
        box(x + 9, 62, 82, 33, pale) + text(x + 50, 86, root, 23)
        + path(`M${x + 91} 78l40-47m-40 47h40m-40 0 40 47`)
        + box(x + 131, 14, 90, 32) + text(x + 176, 36, example, 22)
        + [61, 108].map(y => box(x + 131, y, 32, 32) + text(x + 176, y + 24, '＋', 22) + box(x + 189, y, 32, 32)).join('')).join(''));
  }

  const original = (prompt, draw) => () => ({ prompt, figure: draw() });
  const redrawn = {
    'park6-b2-2': original('在可以用 9－5＝4 表示的图下面打 √。这次重点判断第 2 幅图。', subtractionChoices),
    'park8-b3': original('香蕉和草莓相差 3 个。香蕉画几个？勾选所有合适的答案。', () => fruit('strawberry', '草莓', 5)),
    'park8-b4': original('看三个天平，从轻到重给四种蔬菜排次序。', balance),
    'park9-q4-1': original('看图列式：现在一共有几只燕子？', swallows),
    'park9-q4-6': original('看图列式：书包里有几本书？', books),
    'park9-q5-3-4': original('正中间的图形是什么？☆ 的右边有几个图形？', () => shapes([...'□○■●★◇△▲☆◆◎'])),
    'park9-q5-6': original('按顺序填数。这次重练两行的第一个格。', numberRows),
    'self2-a4-2': original('正中间的图形是什么？★ 的右边有几个图形？', () => shapes([...'○△□★◇♥▲■○'])),
    'self2-b1': original('梨和苹果相差 2 个。梨画几个？勾选所有合适的答案。', () => fruit('apple', '苹果', 6)),
    'variant68-q3-2': original('梨和苹果相差 2 个。梨画几个？勾选所有合适的答案。', () => fruit('apple', '苹果', 6)),
    'variant9-q6-2': original('乐乐和爸爸、妈妈准备吃饭，选哪一组筷子正合适？', () => window.NotebookExtensionFigures.render('chopsticks', { groups: [4, 6, 8] })),
    'mixed1-q8-1': original('画 △，让 △ 比图中的 ○ 多 2 个。', () => figure('circle-row', 302, 61, '一排 5 个圆。', repeat(5, i => dot(43 + i * 54, 30, 13)))),
    'mixed1-q8-2': original('画 □，让 □ 比图中的 ○ 少 3 个。', () => figure('circle-row', 302, 61, '一排 6 个圆。', repeat(6, i => dot(31 + i * 48, 30, 13)))),
    'comprehensive1-c2-4': original('正中间的图形是什么？☆ 的左边有几个图形？', () => shapes([...'★◇☆▲△◆◎□○'])),
    'park16-a8-4': original('选一选：够不够？', chairs),
    'park16-a10': original('湖里有一些天鹅，第一次游走 15 只，第二次又游走 3 只。一共游走多少只？', swans),
    'park16-a4': original('算一算，再照样子分别写两道和相同的加法算式。', addBranches),
    'park13-a9-2': original('看数轴，把 A、B、C、D 对应的数从大到小排一排。', letterLine),
    'park13-a2': original('从 6 开始，按 6、7、8……的顺序连到 20。', connect)
  };

  window.NotebookReviewFigures = { get: id => Object.hasOwn(redrawn, id) ? redrawn[id]() : null, ids: Object.keys(redrawn) };
})();
