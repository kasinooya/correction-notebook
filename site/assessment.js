(() => {
  'use strict';

  const REQUIRED = 2;
  const passCount = state => state?.status === 'mastered' && state.passes === REQUIRED ? REQUIRED
    : state?.status === 'corrected' && state.passes === 1 ? 1 : 0;

  function record(state, correct) {
    const passes = correct ? Math.min(REQUIRED, passCount(state) + 1) : 0;
    return { status: passes === REQUIRED ? 'mastered' : passes ? 'corrected' : 'pending', passes };
  }

  const feedback = passes => passes === REQUIRED ? '连续通过 2 次，已掌握！'
    : passes ? '连续通过 1 / 2 次，再通过一轮就掌握啦！' : '这次没有通过，连续次数已清零。';

  window.NotebookAssessment = { REQUIRED, passCount, record, feedback };
})();
