'use strict';
importScripts('search.js', 'static-search.js');
let index = [];
onmessage = ({ data }) => {
  if (data.type === 'init') {
    try {
      index = KusurSearch.prepare(data.rows, data.mode);
      postMessage({ type: 'ready' });
    } catch (e) {
      postMessage({ type: 'initError', error: e.message });
    }
    return;
  }
  if (data.type === 'search') {
    try {
      const { query, options } = data;
      const ids = KusurSearch.search(index, query, options),
        hits = {};
      const term = options.regex ? query : query.trim();
      const groups = KusurSearch.fields(options.mode).filter((g) => options.selected.includes(g.id));
      if (term)
        for (const i of ids) {
          const row = index[i].row;
          const ranges = {};
          for (const group of groups)
            for (const key of group.keys) {
              if (!row[key]) continue;
              const spans = KusurCorpusSearch.spans(row[key], group, term, {
                marks: options.ignoreMarks,
                regex: options.regex,
              });
              if (spans?.length) ranges[key] = spans;
            }
          hits[i] = ranges;
        }
      postMessage({ type: 'result', id: data.id, ids, hits });
    } catch (e) {
      postMessage({ type: 'result', id: data.id, error: e.message });
    }
  }
};
