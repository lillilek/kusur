'use strict';
(() => {
  if (SiteUI.localPreview('dictionary')) return;
  const { $, esc, mount, bindSearch, load, loadError } = KusurUI;
  mount('dictionary');
  let hits = {},
    rows = [],
    results = [],
    shown = 0,
    corpus = null;
  const examples = (id) => corpus?.examples[id] || [];
  function entryHTML(i) {
    const r = rows[i];
    const id = r.entry_id,
      ids = examples(id),
      html = rowHTML(r, hits[i]);
    return (
      html
        .replace('<tr>', `<tr id="${esc(id)}">`)
        .replace(
          '</td>',
          `${ids.length ? `<button class="dict-example-button" data-examples="${esc(id)}" aria-expanded="false">Корпусные примеры (${ids.length})</button>` : ''}</td>`
        ) +
      (ids.length
        ? `<tr class="dictionary-examples" id="examples-${esc(id)}" hidden><td colspan="5"><div class="example-content"></div><a href="corpus.html?entry=${encodeURIComponent(id)}">Все примеры статьи в корпусе</a></td></tr>`
        : '')
    );
  }
  function rowHTML(r, ranges = {}) {
    const field = (key, label = '', cls = '') => {
      if (!r[key]) return '';
      const content = CorpusRender.mark(r[key], ranges[key]);
      const value =
        cls === 'lemma'
          ? `<a href="#${encodeURIComponent(r.entry_id)}" title="Ссылка на статью">${content}</a>`
          : content;
      return `<div class="field ${cls}">${label ? `<span class="label">${label}</span>` : ''}${value}</div>`;
    };
    const cells = [
      field('cyrillic orthography', '', 'lemma') +
        field('latin orthography', '', 'latin') +
        field('variant', 'Варианты'),
      field('pos', 'Часть речи') + field('glossing label', 'Глосса') + field('forms', 'Формы'),
      [1, 2]
        .map((n) => {
          const value = field(`meaning_${n}_rus`) + field(`meaning_${n}_eng`, '', 'translation');
          return value
            ? `<div class="group">${r.meaning_2_rus || r.meaning_2_eng ? `<span class="number">${n}.</span>` : ''}${value}</div>`
            : '';
        })
        .join(''),
      [1, 2]
        .map((n) => {
          const value = field(`example_${n}_cyr`) + field(`example_${n}_rus`, '', 'translation');
          return value ? `<div class="group">${value}</div>` : '';
        })
        .join(''),
      field('comment', 'Комментарий') +
        field('в лит.варианте', 'Литературный вариант') +
        field('происхождение', 'Происхождение') +
        field('sources', 'Источники') +
        field('swadesh_number', 'Стословник · номер') +
        field('swadesh_concept', 'Понятие'),
    ];
    const labels = ['Слово', 'Грамматика', 'Значения', 'Примеры', 'Примечания и источники'];
    return '<tr>' + cells.map((v, i) => `<td data-label="${labels[i]}">${v}</td>`).join('') + '</tr>';
  }
  function append() {
    const batch = results.slice(shown, shown + 150);
    $('rows').insertAdjacentHTML('beforeend', batch.map(entryHTML).join(''));
    shown += batch.length;
    $('more').hidden = shown >= results.length;
    $('shown').textContent = results.length
      ? `Показано ${shown} из ${results.length}. Поиск охватывает весь словарь.`
      : '';
  }
  function anchor() {
    let id;
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch {
      return;
    }
    if (!id || !results.some((i) => rows[i].entry_id === id)) return;
    while (!$(id) && shown < results.length) append();
    $(id)?.scrollIntoView({ block: 'center' });
  }
  function render(ids, ranges) {
    hits = ranges;
    results = ids;
    shown = 0;
    $('rows').innerHTML = '';
    $('status').textContent = `Найдено ${ids.length} из ${rows.length} записей`;
    $('empty').hidden = ids.length !== 0;
    append();
    anchor();
  }
  $('more').onclick = append;
  $('rows').addEventListener('click', (e) => {
    const button = e.target.closest('[data-examples]');
    if (!button) return;
    const id = button.dataset.examples,
      row = $('examples-' + id);
    row.hidden = !row.hidden;
    button.setAttribute('aria-expanded', String(!row.hidden));
    if (!row.hidden && !row.querySelector('.corpus-example')) {
      const ids = new Set(examples(id).slice(0, 3));
      row.querySelector('.example-content').innerHTML = corpus.texts
        .flatMap((t) =>
          t.sentences
            .filter((s) => ids.has(s.id))
            .map((s) =>
              CorpusRender.article(
                { ...s, textId: t.id, title: t.title },
                CorpusRender.entryHits(s,id),
                { actions: false, idPrefix: id + '-', entry: id }
              )
            )
        )
        .join('');
    }
  });
  window.addEventListener('hashchange', anchor);
  Promise.all([load('data/Kusur_dict.csv'), load('data/static-corpus.json', 'json').catch(() => null)])
    .then(([text, data]) => {
      corpus = data;
      rows = KusurSearch.parseCSV(text);
      if (!rows.length || !('cyrillic orthography' in rows[0]))
        throw Error('Не найдены ожидаемые столбцы CSV');
      $('data-summary').textContent = `${rows.length} записей · исходные написания и примеры`;
      const facets = DictionaryFilters(rows, corpus);
      bindSearch(rows, 'dictionary', render, facets);
      SiteUI.keyboard(
        $('query'),
        [],
        SiteUI.letters(rows.flatMap((r) => [r['latin orthography'], r['cyrillic orthography']]))
      );
    })
    .catch(loadError);
})();
