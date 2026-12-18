(() => {
  'use strict';

  const ink = '#304637', green = '#58795d', pale = '#edf4e8', gold = '#e3a84d';
  const esc = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const svg = (kind, detail, w, h, label, body) => `<svg class="figure-svg worksheet-figure" data-figure="${kind}" data-layout="${detail}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" font-family="inherit">${body}</svg>`;
  const label = (x, y, content, size = 15, color = ink) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" fill="${color}">${esc(content)}</text>`;
  const line = (x1, y1, x2, y2, color = green, width = 2) => `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  const arrow = (x1, y1, x2, y2) => line(x1, y1, x2, y2) + `<path d="M${x2 - 7} ${y2 - 5}l7 5-7 5" fill="none" stroke="${green}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rect = (x, y, w, h, fill, stroke = green, radius = 4, attrs = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${stroke}" ${attrs}/>`;
  const sequence = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');

  const art = {
    bird: '<path d="M-13 9l7-3 6 2-9 3z" fill="#658b8b"/><ellipse cx="-3" cy="1" rx="9" ry="7" fill="#8cb4ba"/><circle cx="5" cy="-5" r="6" fill="#405b5d"/><circle cx="7" cy="-6" r="1" fill="#fff"/><path d="M10-5l5 2-5 2z" fill="#e2a641"/><path d="M-5 7v4m6-4v4" stroke="#805b36" stroke-linecap="round"/>',
    flying: '<path d="M-12 8q5-7 11-9 0-8-7-12 10 3 13 10l7-1 4 3-6 2Q0 11-12 8Z" fill="#527b8d"/><circle cx="10" cy="-2" r="1" fill="#fff"/>',
    apple: '<path d="M0-7c-9-5-14 2-10 10 3 8 8 9 10 6 3 3 8 2 10-6 4-8-1-15-10-10Z" fill="#e8785a" stroke="#a44832"/><path d="M0-7q0-5 3-7m-2 3q4-5 8-2-4 5-8 2" fill="#74a36b" stroke="#597950"/>',
    book: '<rect x="-9" y="-11" width="18" height="22" rx="2" fill="#a6c7df" stroke="#4c7291"/><path d="M-5-10v20m4-15h6m-6 4h6" fill="none" stroke="#4c7291"/>',
    card: '<rect x="-10" y="-8" width="20" height="16" rx="2" fill="#f4d977" stroke="#8e7543"/><path d="M-5-3h10M-5 1h6" stroke="#8e7543" stroke-linecap="round"/>',
    block: '<path d="m-10-5 10-5 10 5v11L0 12l-10-6z" fill="#b8d1a9" stroke="#5e8055"/><path d="m-10-5 10 5 10-5M0 0v12" fill="none" stroke="#5e8055"/>',
    chair: '<rect x="-7" y="-12" width="14" height="13" rx="2" fill="#d8a76c" stroke="#916337"/><path d="M-10 2H10M-7 2v10M7 2v10" stroke="#916337" stroke-width="2" stroke-linecap="round"/>',
    person: '<circle cy="-7" r="4.5" fill="#f6c9a4" stroke="#764f37"/><path d="M-4-2h8l2 9H-6ZM-3 8v4m6-4v4" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    circle: '<circle r="9" fill="#bdd8ed" stroke="#517b9a" stroke-width="1.6"/>',
    stick: '<path d="M-9 10L8-10" stroke="#a16a38" stroke-width="3" stroke-linecap="round"/><path d="M-7 7L7-9" stroke="#e5b776" stroke-width="1.1" stroke-linecap="round"/>',
    weight: '<path d="M-7 7l2-8h10l2 8z" fill="#a9b7ae" stroke="#647d6d"/><path d="M-2-1v-3h4v3" fill="none" stroke="#647d6d"/>',
    tomato: '<circle cy="1" r="9" fill="#e87c60" stroke="#a34632"/><path d="m0-7 2-4 1 4 5-2-4 4H-4l-3-4 5 2z" fill="#658c55"/>',
    eggplant: '<path d="M5-8C16-3 6 9-3 10c-9 1-9-9-3-12l7-4Z" fill="#a289bc" stroke="#655083"/><path d="M1-6l3-6 5 4-3 3z" fill="#789a61"/>',
    carrot: '<path d="M-7-5Q0-12 7-5L0 12Z" fill="#efa854" stroke="#a26532"/><path d="M0-7l-4-6m4 6 4-6" stroke="#638c54" stroke-width="2"/>',
    cabbage: '<circle r="10" fill="#aed095" stroke="#557d49"/><path d="M-6-5Q4-7 6 5M-8 0Q-1 0 0 8M2-8q2 5 7 6" fill="none" stroke="#71965d"/>'
  };
  const item = (name, x, y, color = green) => `<g data-object="${name}" color="${color}" transform="translate(${x} ${y})">${art[name]}</g>`;
  const grid = (name, count, x, y, cols = 6, step = 26, color) => sequence(count, i => item(name, x + i % cols * step, y + Math.floor(i / cols) * step, color));
  const brace = (x1, x2, y, text) => {
    const mid = (x1 + x2) / 2;
    return `<path d="M${x1} ${y - 6}v6H${mid - 5}l5 5 5-5H${x2}v-6" fill="none" stroke="${green}" stroke-width="1.5"/>` + label(mid, y + 22, text, 13);
  };

  function objectStory({ type, a, b, stage, theme, caption, style }) {
    const pane = (x, text) => rect(x, 12, 190, 98, '#f9fbf7', '#e2e9dc', 8) + label(x + 95, 103, text, 13);
    let body;
    if (type === 'arrive') {
      if (theme === 'bird') {
        body = sequence(Math.ceil(a / 8), i => line(17, 57 + i * 29, 274, 57 + i * 29, style === 'branch' ? '#876645' : '#547072', style === 'branch' ? 3 : 1.8))
          + grid('bird', a, 32, 46, 8, 29) + grid('flying', b, 307, 47, 6, 27)
          + label(120, 119, '原来停着', 14) + label(391, 119, '又飞来', 14);
        if (style === 'branch') body += '<path d="M251 57q12-9 23-11m-6 2q10-13 21-10-4 11-21 10Z" fill="#b4ce9e" stroke="#779366"/>';
      } else body = '<path d="M29 82q96 31 192 0" fill="#dce9d2" stroke="#6d8e62" stroke-width="2"/>'
        + grid(theme, a, 48, 43) + grid(theme, b, 292, 69) + label(125, 119, '盘里', 14) + label(360, 119, '盘外', 14);
      body += brace(26, 452, 130, '一共多少？');
    } else if (type === 'depart') {
      body = pane(22, '第一次飞走') + pane(268, '第二次飞走') + grid('flying', a, 45, 38, 6, 26)
        + grid('flying', b, 295, 39) + arrow(224, 55, 257, 55) + brace(26, 452, 130, '一共飞走多少？');
    } else if (type === 'hide') {
      body = pane(22, '小雨负责找') + pane(268, '已经找到的') + item('person', 112, 48, '#ba8650')
        + grid('person', b, 297, 51, 6, 24) + label(240, 139, `共 ${a} 人玩，没找到的还有几人？`, 14);
    } else if (type === 'transfer') {
      body = pane(22, '小熊原来有') + pane(268, '送给小兔') + grid(theme, a, 44, 28, 8, 20)
        + grid(theme, b, 294, 47) + arrow(224, 55, 257, 55) + label(240, 139, '送完后，两人相差多少？', 14);
    } else if (type === 'part') {
      const bar = style === 'bar';
      body = grid(theme, b, 54, bar ? 47 : 62, 6, 27);
      if (theme === 'book') body += rect(310, bar ? 19 : 30, 98, 62, '#eab46c', '#98713c', 12)
        + `<path d="M344 ${bar ? 19 : 30}v-6q14-10 28 0v6" fill="none" stroke="#98713c" stroke-width="3"/>`
        + rect(323, bar ? 46 : 57, 72, 24, '#efbf7c', '#98713c', 6) + label(357, bar ? 42 : 53, '？', 20);
      else body += rect(267, bar ? 28 : 39, 155, 46, bar ? '#edf4e8' : 'none', green, 5, 'stroke-dasharray="5 4"') + label(345, bar ? 56 : 68, '？', 22);
      body += label(107, bar ? 95 : 109, caption[0], 14) + label(347, bar ? 95 : 109, caption[1], 14);
      if (bar) body += rect(31, 103, 126, 14, '#c4debb', green, 1) + rect(157, 103, 291, 14, 'none', green, 1, 'stroke-dasharray="4 3"');
      body += brace(31, 448, 130, `一共 ${a + b} ${theme === 'book' ? '本' : '张'}`);
    } else if (type === 'compare') {
      const spacing = 24;
      body = label(27, 46, caption[0], 13) + grid(theme, a, 71, 40, 16, spacing)
        + label(27, 111, caption[1], 13);
      const span = Math.max(116, a * spacing);
      body += rect(61, 82, span, 42, 'none', green, 5, 'stroke-dasharray="5 4"')
        + label(61 + span / 2, 108, `比上面${stage === 'more' ? '多' : stage === 'less' ? '少' : '相差'} ${b} 个`, 13);
    }
    return svg('objects', `${type}-${theme ?? 'people'}${style ? `-${style}` : ''}`, 480, 160, caption[2] ?? caption[0], body);
  }

  function lineup({ type, left, right, total, first, last, mode }) {
    const isPeople = mode === 'people';
    const marker = (x, y, special = false) => isPeople ? item('person', x, y, special ? '#b46537' : '#628a75')
      : `<circle cx="${x}" cy="${y}" r="8" fill="${special ? gold : pale}" stroke="${special ? '#8e6035' : green}"/>`;
    let body = '';
    if (type === 'between') {
      body = marker(75, 45, true) + marker(405, 45, true) + '<path d="M99 46h282" stroke="#a9b8a9" stroke-dasharray="4 6"/>'
        + label(75, 79, `小雨 · 第 ${first} 名`, 14) + label(405, 79, `小乐 · 第 ${last} 名`, 14) + brace(94, 386, 91, '中间有几人？');
    } else {
      const step = Math.min(26, 279 / left), center = 45 + left * step, gap = type === 'total' ? Math.min(26, (438 - center) / (right + 1)) : 0;
      body = sequence(left, i => marker(37 + i * step, 47)) + marker(center, 47, true) + label(center, 80, '小雨', 14);
      if (type === 'total') body += sequence(right, i => marker(center + (i + 1) * gap, 47)) + brace(24, 456, 92, '一共多少人？');
      else body += `<path d="M${center + 20} 49H446" stroke="#a9b8a9" stroke-dasharray="4 6"/>`
        + label((center + 446) / 2, 43, '？', 18) + brace(23, 456, 92, `一共 ${total} 人`);
    }
    const desc = type === 'between' ? `两端标出小雨第 ${first} 名、小乐第 ${last} 名` : `小雨左边有 ${left} 个标记${type === 'total' ? `，右边有 ${right} 个` : '，右边待求'}`;
    return svg('lineup', `${type}-${mode}`, 480, 121, desc, body);
  }

  const shapeNames = { '○': '空心圆', '△': '空心三角形', '□': '空心正方形', '◇': '菱形', '♥': '爱心', '▲': '实心三角形', '■': '实心正方形', '●': '实心圆', '★': '五角星' };
  function shapeRow({ shapes, colors }) {
    const colorset = [ink, '#5f829b', '#a46443', '#446e53', '#825e8c'];
    return svg('shapes', colors ? 'colored' : 'outline', 480, 76, `从左到右：${shapes.map(shape => shapeNames[shape]).join('、')}`,
      shapes.map((shape, i) => label(35 + i * 51, 53, shape, 32, colors ? colorset[i % colorset.length] : ink)).join(''));
  }

  function dotCards({ counts }) {
    return svg('objects', 'dot-cards', 480, 127, `从左到右 4 张点卡，各有 ${counts.join('、')} 个点`, counts.map((n, i) => {
      const x = 13 + i * 117;
      const dots = sequence(n, j => `<circle cx="${x + 16 + j % 5 * 17}" cy="${28 + Math.floor(j / 5) * 18}" r="5" fill="${green}"/>`);
      return rect(x, 11, 104, 86, '#f8faf5', '#dce7d8', 7) + dots + label(x + 52, 117, `第 ${i + 1} 张`, 14);
    }).join(''));
  }

  function numberLine({ values, from, to }) {
    const valuesText = values.join('、');
    if (to - from > 26) return '';
    const space = Math.min(56, 416 / Math.max(1, to - from));
    const x = n => 30 + (n - from) * space;
    return svg('number-line', 'marked', 480, 100, `从 ${from} 到 ${to} 的数轴，标有 ${valuesText}`,
      arrow(23, 50, x(to) + 14, 50) + sequence(to - from + 1, i => {
        const n = from + i, marked = values.includes(n);
        return line(x(n), 45, x(n), 56, marked ? '#9a5d3b' : green, 1.6)
          + ((to - from <= 12 || marked || n % 5 === 0 || n === to) ? label(x(n), 75, n, 13) : '');
      }) + values.map(n => `<circle cx="${x(n)}" cy="50" r="4" fill="${gold}" stroke="#986c42"/>`).join(''));
  }

  function tens({ digit, mode }) {
    let body;
    if (mode === 'sticks') {
      body = sequence(10, i => line(71 + 9 * i, 21, 71 + 9 * i, 77, '#a47745', 3))
        + rect(66, 44, 91, 10, '#ecd491', '#9b7649', 3) + label(113, 104, '一捆是 10 根', 13)
        + sequence(digit, i => line(246 + 13 * i, 21, 246 + 13 * i, 77, '#a47745', 3)) + label(288, 104, '散着的', 13);
    } else {
      const cells = x => sequence(10, i => rect(x + i % 5 * 27, 17 + Math.floor(i / 5) * 28, 27, 28, 'none', '#9aab9a', 0));
      body = cells(45) + cells(246) + grid('circle', 10, 58.5, 31, 5, 27) + grid('circle', digit, 259.5, 31, 5, 27)
        + label(112, 103, '一整框是 10 个', 13) + label(313, 103, '另一个十格框', 13);
    }
    return svg('tens', mode, 480, 116, `1 个十和 ${digit} 个一`, body);
  }

  function seats({ children, adults, chairs }) {
    return svg('objects', 'seats', 480, 150, `${children} 个小朋友、${adults} 个大人和 ${chairs} 把椅子`,
      label(46, 38, '小朋友', 14) + grid('person', children, 94, 35, 16, 23, '#64837b')
      + label(46, 81, '大人', 14) + grid('person', adults, 94, 78, 16, 23, '#ba8650')
      + label(46, 123, '椅子', 14) + grid('chair', chairs, 94, 121, 16, 23));
  }

  function chopsticks({ groups, count }) {
    if (groups) return svg('objects', 'chopstick-options', 480, 132, groups.map((n, i) => `第 ${i + 1} 组 ${n} 根`).join('，'), groups.map((n, i) => {
      const x = 13 + i * 155;
      return rect(x, 10, 146, 83, '#f8faf5', '#dde8db', 7) + grid('stick', n, x + 15, 27, 7, 19) + label(x + 73, 118, `第 ${i + 1} 组`, 14);
    }).join(''));
    return svg('objects', 'chopsticks', 480, 100, `桌上有 ${count} 根筷子`, grid('stick', count, 40, 34, 14, 27));
  }

  function balance({ names, weights }) {
    const glyphs = ['tomato', 'eggplant', 'carrot', 'cabbage'];
    const row = (i, x, y) => {
      const plates = (left, right) => line(x + 28, y + 46, x + 184, y + 46, green, 2)
        + `<path d="M${x + 106} ${y + 45}l-13 22h26z" fill="#d8e5d3" stroke="${green}"/>`
        + line(x + 22, y + 31, x + 75, y + 31) + line(x + 137, y + 31, x + 191, y + 31)
        + line(x + 48, y + 31, x + 48, y + 46) + line(x + 164, y + 31, x + 164, y + 46) + left + right;
      const weightsArt = sequence(weights[i], j => item('weight', x + 144 + j % 4 * 13, y + 24 - Math.floor(j / 4) * 9));
      return plates(item(glyphs[i], x + 48, y + 17), weightsArt)
        + label(x + 106, y + 85, `${names[i]} · ${weights[i]} 个砝码`, 17);
    };
    return svg('balance', 'scale', 480, 184, names.map((n, i) => `${n}和 ${weights[i]} 个砝码一样重`).join('，'), names.map((_, i) => row(i, 5 + (i % 2) * 240, Math.floor(i / 2) * 91)).join(''));
  }

  function subtractionOptions({ total, removed, correct, theme }) {
    const icons = ['apple', 'bird', 'circle'];
    if (theme) icons.push(...icons.splice(0, icons.indexOf(theme)));
    const styles = icons.map((icon, i) => ({ icon, count: total, minus: [removed, 0, removed - 1][i] }));
    const order = styles.map((_, i) => styles[(i + 3 - correct) % 3]);
    return svg('objects', `subtraction-options-${theme ?? 'apple'}`, 480, 130, order.map(({ icon, count, minus }, i) => `第 ${i + 1} 幅 ${count} 个${{ apple: '苹果', bird: '小鸟', circle: '圆片' }[icon]}，划去 ${minus} 个`).join('；'),
      order.map(({ icon, count, minus }, i) => {
        const x = 12 + i * 155;
        const marks = sequence(count, j => `<g transform="translate(${x + 18 + j % 6 * 21} ${27 + Math.floor(j / 6) * 20}) scale(.75)">${item(icon, 0, 0)}</g>`);
        return rect(x, 9, 145, 82, '#f9fbf7', '#dce7d8', 7) + marks
          + sequence(minus, j => { const cx = x + 18 + j % 6 * 21, cy = 27 + Math.floor(j / 6) * 20; return line(cx - 7, cy + 7, cx + 7, cy - 7, '#ac443b', 2.4); })
          + label(x + 72, 114, `第 ${i + 1} 幅`, 14);
      }).join(''));
  }

  function render(kind, data) {
    return { objects: objectStory, lineup, shapes: shapeRow, 'dot-cards': dotCards, 'number-line': numberLine, tens, seats, chopsticks, balance, 'subtraction-options': subtractionOptions }[kind](data);
  }

  window.NotebookExtensionFigures = { render };
})();
