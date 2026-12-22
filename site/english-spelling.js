(() => {
  'use strict';

  const source = new URL('english-spelling/words.generated.js', document.currentScript.src);
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  const wordPattern = /^[a-z]{1,24}$/u;
  let loading;
  let words;

  function load() {
    if (words) return Promise.resolve(words);
    loading ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      function fail() {
        script.remove(); loading = undefined;
        reject(new Error('没能加载拼写词表，请再试一次。'));
      }
      script.src = source.href;
      script.onload = () => {
        const data = window.NOTEBOOK_ENGLISH_SPELLINGS;
        if (typeof data !== 'string' || !data) return fail();
        words = new Set(data.split(' '));
        delete window.NOTEBOOK_ENGLISH_SPELLINGS;
        script.remove(); resolve(words);
      };
      script.onerror = fail;
      document.head.append(script);
    });
    return loading;
  }

  function neighbors(word, visit) {
    for (let i = 0; i <= word.length; i++) {
      const left = word.slice(0, i), right = word.slice(i);
      for (const letter of alphabet) {
        visit(left + letter + right);
        if (right && letter !== right[0]) visit(left + letter + right.slice(1));
      }
      if (right) visit(left + right.slice(1));
      if (right.length > 1 && right[0] !== right[1]) visit(left + right[1] + right[0] + right.slice(2));
    }
  }

  // Damerau-style distance for suggestions from the small primary-school word list.
  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    const table = [Array.from({ length: b.length + 1 }, (_, i) => i)];
    for (let i = 1; i <= a.length; i++) {
      const row = [i], prior = table[i - 1];
      for (let j = 1; j <= b.length; j++) {
        let cost = Math.min(prior[j] + 1, row[j - 1] + 1, prior[j - 1] + (a[i - 1] !== b[j - 1]));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, table[i - 2][j - 2] + 1);
        row.push(cost);
      }
      table.push(row);
    }
    return table[a.length][b.length];
  }

  async function check(word) {
    if (!wordPattern.test(word)) return { valid: false, suggestions: [] };
    const dictionary = await load();
    if (dictionary.has(word)) return { valid: true, suggestions: [] };
    const familiar = new Set(window.NOTEBOOK_ENGLISH_AUDIO_WORDS);
    const matches = new Map();
    if (word.length > 1) neighbors(word, candidate => {
      if (dictionary.has(candidate)) matches.set(candidate, 1);
    });
    if (word.length >= 4 && ![...matches.keys()].some(candidate => familiar.has(candidate))) {
      for (const candidate of familiar) if (distance(word, candidate) === 2 && dictionary.has(candidate)) matches.set(candidate, 2);
    }
    const rank = ([candidate, cost]) => cost + (familiar.has(candidate) ? 0 : 1.5);
    const suggestions = [...matches].sort((a, b) => rank(a) - rank(b) || a[0].localeCompare(b[0])).slice(0, 5).map(([candidate]) => candidate);
    return { valid: false, suggestions };
  }

  window.NotebookEnglishSpelling = { check };
})();
