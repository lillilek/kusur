'use strict';
(async () => {
  if (SiteUI.localPreview('statistics')) return;
  const el = (id) => document.getElementById(id);
  document.querySelector('.header-inner').innerHTML = SiteUI.brand('statistics');
  SiteUI.footer();
  SiteUI.observe();
  const params = new URLSearchParams(location.search);
  const labels = { w: 'Словоформа', lexeme: 'Лексема', l: 'Лемма', g: 'Глосса' };
  const sides = ['left', 'right'];
  let rows, views, shown, scale;
  const number = new Intl.NumberFormat('ru', { maximumFractionDigits: 1 });
  const rate = (count, tokens) => (tokens ? (count * 1000) / tokens : 0);
  function cell(row, label) {
    const td = row.insertCell();
    td.dataset.label = label;
    return td;
  }
  function append() {
    const field = el('unit').value;
    for (const item of rows.slice(shown, shown + 60)) {
      const row = el('rows').insertRow();
      cell(row, labels[field]).textContent = item.term;
      for (const side of sides) {
        const view = views[side],
          count = item[side],
          value = rate(count, view.tokens);
        const td = cell(row, view.title);
        const link = document.createElement(count ? 'a' : 'span');
        if (count) {
          const search = new URLSearchParams({ query: item.term, fields: field, whole: '1' });
          if (el(side).value) search.set('scope', el(side).value);
          link.href = 'corpus.html?' + search;
        }
        link.textContent = String(count);
        const bar = document.createElement('div');
        bar.style.width = (100 * value) / scale + '%';
        td.append(link, ' · ' + number.format(value) + ' на 1000', bar);
      }
      shown++;
    }
    el('more').hidden = shown >= rows.length;
  }
  function render() {
    const field = el('unit').value,
      order = el('sort').value;
    const query = el('query').value.trim().normalize('NFC').toLowerCase();
    const terms = new Set(sides.flatMap((side) => [...views[side].counts.keys()]));
    rows = Array.from(terms)
      .filter((term) => term.toLowerCase().includes(query))
      .map((term) => ({
        term,
        left: views.left.counts.get(term) || 0,
        right: views.right.counts.get(term) || 0,
      }));
    rows.sort((a, b) => (order === 'abc' ? 0 : b[order] - a[order]) || a.term.localeCompare(b.term, 'ru'));
    scale = rows.reduce(
      (max, item) => Math.max(max, ...sides.map((side) => rate(item[side], views[side].tokens))),
      1
    );
    shown = 0;
    el('term').textContent = labels[field];
    el('rows').replaceChildren();
    el('status').textContent = 'Найдено ' + rows.length + ' из ' + terms.size;
    el('csv').disabled = !rows.length;
    for (const id of ['query', 'unit', 'sort', ...sides]) params.set(id, el(id).value);
    history.replaceState(null, '', '?' + params);
    append();
  }
  el('csv').onclick = () => {
    const header = [
      labels[el('unit').value],
      ...sides.flatMap((side) => [views[side].title, views[side].title + ' на 1000 слов']),
    ];
    SiteUI.csv(
      'kusur-frequencies.csv',
      header,
      rows.map((row) => [
        row.term,
        ...sides.flatMap((side) => [row[side], rate(row[side], views[side].tokens).toFixed(2)]),
      ])
    );
  };
  try {
    const response = await fetch('data/static-corpus.json', { cache: 'no-cache' });
    if (!response.ok) throw Error('HTTP ' + response.status);
    const { texts } = await response.json();
    const all = texts.flatMap((t) => t.sentences);
    const choices = new Map([['', { title: 'Весь корпус', sentences: all }], ...texts.map((t) => [t.id, t])]);
    for (const side of sides) for (const [id, t] of choices) el(side).add(new Option(t.title, id));
    if (texts.length) el('right').value = texts[0].id;
    function compare() {
      views = {};
      for (const side of sides) {
        const text = choices.get(el(side).value);
        const view = frequencies(text.sentences, el('unit').value);
        views[side] = { ...view, title: text.title };
        el('head-' + side).textContent = text.title + ' · слов ' + view.tokens;
      }
      render();
    }
    for (const id of ['unit', 'sort', ...sides]) {
      if ([...el(id).options].some((o) => o.value === params.get(id))) el(id).value = params.get(id);
      el(id).onchange = compare;
    }
    el('query').value = params.get('query') || '';
    el('query').oninput = render;
    el('clear').onclick = () => {
      el('query').value = '';
      render();
    };
    el('more').onclick = append;
    SiteUI.keyboard(el('query'), [], SiteUI.letters(all.flatMap((s) => s.w.map((w) => w.f))));
    document.querySelector('.comparisons').hidden = false;
    compare();
  } catch (e) {
    el('status').textContent = 'Не удалось загрузить статистику. ' + e.message;
  }
})();
