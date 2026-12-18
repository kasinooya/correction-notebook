// Published seed data is fictional. Do not add personal study records here.
window.NOTEBOOK_DATA = {
  edition: 'demo',
  updated: '2026-12-18',
  versions: [
    {
      id: 'demo',
      date: '2026-12-18',
      label: '原创示例',
      description: '演示数据，不代表真实错题',
      records: [
        { id: 'demo-apples', date: '2026-12-18', category: 'reading', title: '盒子里还剩几个苹果？', question: '盒子里有 16 个苹果，其中 4 个是绿色的。拿出了 5 个苹果，盒子里还剩几个？', answer: '16－5＝11（个）。', hint: '题目问还剩几个。颜色不是这道题要用的条件。', source: '原创示例' },
        { id: 'demo-missing', date: '2026-12-18', category: 'calc', title: '□＋5－2＝12', question: '□＋5－2＝12，方框里填几？', answer: '9。', hint: '从 12 往回走：先加 2，再减 5。填回原式验算。', source: '原创示例' },
        { id: 'demo-tens', date: '2026-12-18', category: 'numbers', title: '15 里面有几个十？', question: '15 是由几个十和几个一组成的？', answer: '1 个十和 5 个一。', hint: '左边是十位，右边是个位。', source: '原创示例' },
        { id: 'demo-queue', date: '2026-12-17', category: 'position', title: '两个小朋友之间有几人？', question: '小雨排第 3，小田排第 8。他们之间有几个人？', answer: '8－3－1＝4（人）。', hint: '第 4、5、6、7 个小朋友在中间，不数两头。', source: '原创示例' },
        { id: 'demo-pattern', date: '2026-12-17', category: 'logic', title: '接着画一个图形', question: '○、△、△、○、△、△，下一个图形是什么？', answer: '○。', hint: '三个图形一组，找出重复的小队伍。', source: '原创示例' },
        { id: 'demo-sum', date: '2026-12-16', category: 'calc', title: '凑成 10 再相加', question: '8＋5 等于多少？试着把 5 分成两个数。', answer: '13。8＋2＝10，10＋3＝13。', hint: '8 还差 2 就是 10，所以把 5 分成 2 和 3。', source: '原创示例' }
      ]
    }
  ]
};
window.NOTEBOOK_LEARNING = {
  app: 'little-math-notebook-learning',
  version: 1,
  updated: '2026-12-18',
  states: {
    'demo-tens': { status: 'mastered', note: '' },
    'demo-pattern': { status: 'mastered', note: '' }
  }
};
