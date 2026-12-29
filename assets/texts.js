'use strict';
(() => {
  if (SiteUI.localPreview('texts')) return;
  const { $, esc, mount, bindSearch, load, loadError } = KusurUI;
  mount('corpus');
  let hits = {},
    linked = new Map(),
    rows = [],
    files = [],
    results = [],
    shown = 0,
    lastFile = null,
    counts = {};
  function rowHTML(s, ranges = {}) {
    const info = `<div class="segment-info">${esc(s.number)} · ${esc(s.startLabel)}–${esc(s.endLabel)}</div>`;
    const note = s.review
      ? '<div class="review" title="Границы перевода или примечания не полностью совпали с транскрипцией">Границы требуют проверки</div>'
      : '';
    const kind =
      s.kind === 'annotation' ? '<div class="annotation-label">Примечание вне транскрипции</div>' : '';
    return (
      `<tr class="${s.kind === 'annotation' ? 'annotation-row' : ''}">` +
      ['latin', 'cyrillic', 'translation', 'comment']
        .map(
          (key, i) =>
            `<td data-label="${['Латиница', 'Кириллица', 'Перевод', 'Примечания'][i]}">${i === 0 ? info + kind : ''}${s[key] ? `<div class="corpus-value">${CorpusRender.mark(s[key], ranges[key])}</div>` : s.latinMissing && i === 0 ? '<span class="missing">Нет в латинском источнике</span>' : ''}${i === 3 ? note : ''}</td>`
        )
        .join('') +
      '</tr>'
    );
  }
  function append() {
    let html = '';
    const batch = results.slice(shown, shown + 150);
    for (const id of batch) {
      const s = rows[id];
      if (s.fileId !== lastFile) {
        const f = files.find((f) => f.id === s.fileId);
        html += `<tr class="file-heading"><td colspan="4">${esc(f.name)}<span>${counts[f.id]} из ${f.segments.length} строк</span>${linked.has(f.id) ? `<a href="corpus.html?scope=${encodeURIComponent(linked.get(f.id))}">Разбор в корпусе →</a>` : ''}</td></tr>`;
        lastFile = s.fileId;
      }
      html += rowHTML(s, hits[id]);
    }
    $('rows').insertAdjacentHTML('beforeend', html);
    shown += batch.length;
    $('more').hidden = shown >= results.length;
    $('shown').textContent = results.length
      ? `Показано ${shown} из ${results.length} строк. Поиск охватывает все тексты.`
      : '';
  }
  function render(ids, ranges) {
    hits = ranges;
    results = ids;
    shown = 0;
    lastFile = null;
    counts = {};
    for (const id of ids) counts[rows[id].fileId] = (counts[rows[id].fileId] || 0) + 1;
    $('rows').innerHTML = '';
    $('status').textContent =
      `Найдено ${ids.length} из ${rows.length} строк · текстов ${Object.keys(counts).length} из ${files.length}`;
    $('empty').hidden = ids.length !== 0;
    append();
  }
  $('more').onclick = append;
  Promise.all([load('data/corpus.json', 'json'), load('data/static-corpus.json', 'json').catch(() => null)])
    .then(([data, corpus]) => {
      linked = new Map(corpus?.texts.map((t) => [t.title, t.id]));
      files = data.files;
      rows = files.flatMap((f) => f.segments.map((s) => ({ ...s, fileId: f.id })));
      $('file-filter').innerHTML =
        '<option value="*">Все тексты</option>' +
        files.map((f) => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('');
      $('data-summary').textContent =
        `${files.length} текстов · ${data.stats.transcribedSegments} сегмента · ${data.stats.annotationOnly} отдельных примечания`;
      bindSearch(rows, 'corpus', render);
      SiteUI.keyboard($('query'), [], SiteUI.letters(rows.flatMap((r) => [r.latin, r.cyrillic])));
    })
    .catch(loadError);
})();
