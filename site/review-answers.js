(() => {
  'use strict';

  // Keys are shared by the published notebook and local versions (including paper crops).
  // Open-ended, drawing and picture-dependent items without enough context stay self-checked.
  const n = (label, value, unit, ...expressions) => ({ label, value, unit, expressions });
  const text = (label, ...value) => ({ label, value });
  const list = (label, numbers, ordered = false) => ({ label, numbers, ordered });
  const equation = (value, unit, ...expressions) => ({ ...n('我的算式', value, unit, ...expressions), equationOnly: true });
  const choices = (check, options) => ({ ...check, options });
  const fruitChoices = (value, options) => choices(list('勾选所有合适的个数', value), options.map(n => [String(n), `${n} 个`]));

  window.NOTEBOOK_REVIEW_ANSWERS = {
    'park6-b1-1': [n('梨代表几', 7)],
    'park6-b1-2': [n('苹果代表几', 1)],
    'park6-b3-1': [list('可以填哪些数', [0, 1, 2, 3])],
    'park6-b3-3-2': [n('最大填几', 9), n('最小填几', 3)],
    'park7-q7-1-2': [n('括号里填几', 7)],
    'park7-q7-2-1': [n('括号里填几', 8)],
    'park8-q5-1': [list('可以填哪些数', [0, 1, 2, 3, 4, 5]), n('最大填几', 5)],
    'park8-b3': [fruitChoices([2, 8], [2, 3, 7, 8])],
    'park8-b4': [text('从轻到重排列（用 ＜ 隔开）', '青椒<茄子<胡萝卜<白菜', '青椒、茄子、胡萝卜、白菜', '青椒,茄子,胡萝卜,白菜')],
    'park9-q1-1-4': [text('圆圈里填什么', '>')],
    'park9-q2-2': [text('圆圈里填什么', '-')],
    'park9-q2-8': [text('左边的圆圈', '+'), text('右边的圆圈', '+')],
    'park9-q4-1': [equation(7, '只', '4+3', '3+4')],
    'park9-q4-6': [equation(5, '本', '6-1')],
    'park9-q5-3-4': [text('正中间的图形', '◇', '菱形'), n('☆ 右边有几个', 2, '个')],
    'park9-q5-4': [n('5 比几小 2', 7), n('8 和 10 相差几', 2)],
    'park9-q5-5': [n('最大填几', 8), n('最小填几', 5)],
    'park9-q5-6': [n('第一行第一格', 0), n('第二行第一格', 5)],
    'self2-a4-2': [text('正中间的图形', '◇', '菱形'), n('★ 右边有几个', 5, '个')],
    'self2-b1': [fruitChoices([4, 8], [3, 4, 8, 9])],
    'variant68-q2-1': [list('可以填哪些数', [0, 1, 2, 3, 4])],
    'variant68-q3-2': [fruitChoices([4, 8], [3, 4, 8, 9])],
    'variant9-q1-3-4': [n('方框里填几', 9)],
    'variant9-q6-2': [choices(text('选哪一组', '2'), [['1', '第 1 组'], ['2', '第 2 组'], ['3', '第 3 组']])],
    'comprehensive1-c2-4': [text('正中间的图形', '△', '三角形'), n('☆ 左边有几个', 2, '个')],
    'park10-b1-count': [n('一共有几人', 9, '人', '3+1+5', '5+1+3', '3+5+1', '5+3+1', '1+3+5', '1+5+3')],
    'park11-a6-3-3': [n('括号里填几', 10)],
    'park11-b2': [n('还有几人没找到', 5, '人', '9-1-3', '9-3-1', '9-(1+3)', '9-(3+1)')],
    'park12-a6-3-3': [n('方框里填几', 4)],
    'unit2-b2': [n('下一个数', 17)],
    'park16-a8-4': [{ ...choices(text('够不够？', 'A'), [['A', 'A. 够了'], ['B', 'B. 不够']]), explain: true }],
    'park16-a10': [equation(18, '只', '15+3', '3+15')],
    'park13-a9-2': [list('从大到小排列（用 ＞ 隔开）', [19, 17, 12, 6], true)],
    'park13-a8': [n('14 和 3 的差', 11), n('17 和 2 的差', 15), n('1 和 18 的差', 17)],
    'park13-a3-5': [n('最小的两位数', 10), n('比最大的一位数大多少', 1)],
    'park13-a3-4': [n('几个十', 1), n('几个一', 7), n('前一个数', 16), n('后一个数', 18)],
    'park13-a3-3': [list('所有符合条件的数', [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]), n('一共有几个', 10, '个')],
    'park13-a3-2': [n('大多少', 9)],
    'park16-b4-1': [n('☆ 代表几', 2), n('□ 代表几', 4)],
    'park16-b4-2': [n('△ 代表几', 4), n('▲ 代表几', 1), n('■ 代表几', 2)],
    'park14-a1-1-2': [n('方框里填几', 10)],
    'park14-a1-1-3': [n('方框里填几', 20)],
    'park14-a1-2-2': [n('方框里填几', 10)],
    'park14-a1-3-3': [n('方框里填几', 18)],
    'park14-a2-7': [n('和是多少', 18)],
    'park14-a2-10': [n('这个数是多少', 12)],
    'park14-a2-11': [n('第二空填几', 6)],
    'park14-a4-4': [n('小华右边有几人', 11, '人', '15-3-1', '15-1-3', '15-(3+1)', '15-(1+3)')],
    'park14-b2': [n('还剩几只没折', 10, '只', '18-8')],
    'park14-b3-2': [n('小白兔比小灰兔多几个', 8, '个', '13-5', '18-5-5', '(18-5)-5')],
    'park15-b3': [n('他们之间有几人', 12, '人', '18-5-1', '18-1-5', '18-(5+1)', '18-(1+5)')],
    'park17-a1-1-1': [n('括号里填几', 10)],
    'park17-a2-3-max': [n('最大填几', 11)],
    'park17-a2-3-min': [n('最小填几', 0)],
    'park17-a5-7': [equation(10, '条', '11+3-4', '11-(4-3)', '11-4+3', '14-4', '11-1')],
    'park17-b2-2': [text('最小的小朋友（写全名字）', '阳阳')]
  };
})();
