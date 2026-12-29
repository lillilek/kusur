'use strict';
// Each token contributes at most once to each value, including ambiguous analyses.
function frequencies(sentences, field) {
  const counts = new Map();
  let tokens = 0;
  for (const sentence of sentences) {
    for (const word of sentence.w) {
      if (word.punct) continue;
      tokens++;
      const values = field === 'w' ? [word.f] : word.a.flat().map((m) => m[field]);
      const unique = new Set(
        values.map((value) => {
          const term = (value || '').normalize('NFC').trim();
          return field === 'g' ? term.replace(/^[-=]+|[-=]+$/g, '') : term;
        })
      );
      for (const term of unique) {
        if (term && term !== '?') counts.set(term, (counts.get(term) || 0) + 1);
      }
    }
  }
  return { counts, tokens };
}
if (typeof module !== 'undefined') module.exports = frequencies;
