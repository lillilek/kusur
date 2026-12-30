'use strict';
importScripts('search.js');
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
      const hits = {};
      const ids = KusurSearch.search(index, query, options, hits);
      postMessage({ type: 'result', id: data.id, ids, hits });
    } catch (e) {
      postMessage({ type: 'result', id: data.id, error: e.message });
    }
  }
};
