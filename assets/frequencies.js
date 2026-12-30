'use strict';
function isLexicalBase(morph) {
  return morph.type === 'root' || morph.type === 'stem';
}

function frequencyValues(word, field) {
  if (field === 'w') return [word.f];
  const morphs = word.a.flat();
  if (field === 'lexeme') return morphs.filter(isLexicalBase).map((m) => m.l);
  return morphs.map((m) => m[field]);
}

// Each token contributes at most once to each value, including ambiguous analyses.
function frequencies(sentences, field) {
  const counts = new Map();
  let tokens = 0;
  for (const sentence of sentences) {
    for (const word of sentence.w) {
      if (word.punct) continue;
      tokens++;
      const values = frequencyValues(word, field);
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
if (typeof module !== 'undefined') {
  module.exports = frequencies;
  module.exports.isLexicalBase = isLexicalBase;
}
