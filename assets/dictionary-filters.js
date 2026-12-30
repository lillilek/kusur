'use strict';

function sourceNames(value) {
  const sources = new Set();
  for (const raw of value.split(/\r?\n|;/)) {
    const label = raw.trim();
    if (!label) continue;
    if (/^Исаков(?:,|$)/iu.test(label)) sources.add('Исаков');
    else if (/^Саидова(?:,|$)/iu.test(label)) sources.add('Саидова');
    else if (/^kus_\d{4}_|^полевые данные(?:,|$)/iu.test(label)) sources.add('Полевые данные');
    else sources.add(label);
  }
  if (!sources.size) sources.add('Без источника');
  return [...sources];
}

function DictionaryFilters(rows, corpus) {
  const { $ } = KusurUI;
  const params = new URLSearchParams(location.search);
  const scripts = [...document.querySelectorAll('input[name=script]')];
  const script = () => scripts.find((c) => c.checked).value;
  const selectScript = (value) => {
    const radio = scripts.find((c) => c.value === value);
    if (radio) radio.checked = true;
  };
  selectScript(params.get('script'));

  const areas = [
    [
      'Слово',
      [
        ['cyrillic,latin', 'Заголовочное слово'],
        ['variant', 'Варианты'],
      ],
    ],
    [
      'Значения',
      [
        ['russian', 'Русский перевод'],
        ['english', 'Английский перевод'],
      ],
    ],
    [
      'Грамматика',
      [
        ['grammar', 'Часть речи и глосса'],
        ['forms', 'Формы'],
      ],
    ],
    [
      'Примеры',
      [
        ['exampleText', 'Кусурский текст'],
        ['exampleTranslation', 'Русский перевод'],
      ],
    ],
    [
      'Другие поля',
      [
        ['comment', 'Примечания'],
        ['literary', 'Литературный вариант'],
        ['origin', 'Происхождение'],
        ['sources', 'Текст источника'],
      ],
    ],
  ];
  const presets = {
    word: ['cyrillic,latin', 'variant'],
    meaning: ['russian', 'english'],
  };
  presets.default = [...presets.word, ...presets.meaning];
  $('areas').innerHTML = areas
    .map(
      ([heading, items]) =>
        '<fieldset><legend>' +
        heading +
        '</legend>' +
        items
          .map(
            ([id, label]) =>
              '<label><input type="checkbox" class="search-field" value="' +
              id +
              '" ' +
              (presets.default.includes(id) ? 'checked' : '') +
              '>' +
              label +
              '</label>'
          )
          .join('') +
        '</fieldset>'
    )
    .join('');
  const fields = [...$('areas').querySelectorAll('input')];
  function restoreArea(area) {
    if (area.includes('examples')) area.push('exampleText', 'exampleTranslation');
    for (const c of fields) c.checked = c.value.split(',').some((key) => area.includes(key));
    // Older links encoded the alphabet as an individual search field.
    if (!params.has('script') && area.includes('cyrillic') !== area.includes('latin'))
      selectScript(area.includes('cyrillic') ? 'cyrillic' : 'latin');
  }

  const tags = {
    noun: 'Существительное',
    verb: 'Глагол',
    adj: 'Прилагательное',
    adv: 'Наречие',
    pro: 'Местоимение',
    num: 'Числительное',
    ptcl: 'Частица',
    PN: 'Имя собственное',
    placename: 'Топоним',
    'verb.PTCP': 'Причастие',
    intj: 'Междометие',
    ideoph: 'Идеофон',
    _: 'Без пометы',
  };
  const features = {
    corpus: 'Примеры из корпуса',
    examples: 'Словарные примеры',
    forms: 'Формы',
    variant: 'Варианты',
    literary: 'Литературный вариант',
  };
  const facets = rows.map((r) => ({
    'pos-filter': r.pos.trim() ? r.pos.split('/').map((s) => s.trim()) : ['_'],
    'source-filter': sourceNames(r.sources || ''),
    'list-filter': r.swadesh_number?.trim() || r.swadesh_concept?.trim() ? ['swadesh'] : [],
    'content-filter': [
      corpus?.examples[r.entry_id]?.length && 'corpus',
      (r.example_1_cyr || r.example_1_rus || r.example_2_cyr || r.example_2_rus) && 'examples',
      r.forms.trim() && 'forms',
      r.variant.trim() && 'variant',
      r['в лит.варианте'].trim() && 'literary',
    ].filter(Boolean),
  }));
  const groups = new Map();
  function menu(id, names = {}, hint = '') {
    const counts = new Map();
    for (const row of facets)
      for (const value of new Set(row[id])) counts.set(value, (counts.get(value) || 0) + 1);
    const panel = $(id).querySelector('.picker-panel');
    if (hint) {
      const note = document.createElement('small');
      note.textContent = hint;
      panel.append(note);
    }
    const items = [];
    const values = [...new Set([...counts.keys(), ...Object.keys(names)])].sort(
      (a, b) => (counts.get(b) || 0) - (counts.get(a) || 0)
    );
    for (const value of values) {
      const count = counts.get(value) || 0;
      const title = Object.hasOwn(names, value) ? names[value] : value;
      const label = document.createElement('label');
      const c = document.createElement('input');
      c.type = 'checkbox';
      c.value = value;
      c.name = id;
      c.disabled = !count;
      c.checked = !!count && params.getAll(id).includes(value);
      const n = document.createElement('span');
      n.textContent = count.toLocaleString('ru');
      label.append(c, title, n);
      panel.append(label);
      items.push({ c, title });
    }
    groups.set(id, items);
  }
  menu('pos-filter', tags);
  menu('source-filter', {}, 'Достаточно одного из выбранных источников.');
  menu(
    'list-filter',
    { swadesh: 'Стословник' },
    facets.some((f) => f['list-filter'].length) ? '' : 'Разметка стословника пока не добавлена.'
  );
  menu('content-filter', features, 'В статье есть все отмеченные поля.');

  let active = [];
  function matches(i) {
    return active.every(([id, values]) => {
      const has = (value) => facets[i][id].includes(value);
      return id === 'content-filter' ? values.every(has) : values.some(has);
    });
  }
  function reset() {
    for (const items of groups.values()) for (const { c } of items) c.checked = false;
    selectScript('both');
  }
  function sync(params) {
    const checked = fields.filter((c) => c.checked);
    const preset = Object.keys(presets).find(
      (p) => presets[p].length === checked.length && checked.every((c) => presets[p].includes(c.value))
    );
    const summary =
      { default: 'Слово и значения', word: 'Слово и варианты', meaning: 'Значения' }[preset] ||
      (checked.length === fields.length
        ? 'Все поля'
        : checked.length === 1
          ? checked[0].parentNode.textContent
          : 'Выбрано полей · ' + checked.length);
    $('scope-name').textContent = summary;
    $('area-picker')
      .querySelector('summary')
      .setAttribute('aria-label', 'Область поиска · ' + summary);
    $('query').placeholder = preset === 'default' ? 'Слово, вариант или перевод' : 'Поиск по выбранным полям';
    $('simple-hint').hidden = $('regex').checked;
    $('regex-hint').hidden = !$('regex').checked;
    $('match').disabled = $('regex').checked;
    $('options-picker').classList.toggle('applied', $('regex').checked || $('ignore-marks').checked);
    if (script() === 'both') params.delete('script');
    else params.set('script', script());
    active = [];
    $('active-filters').replaceChildren();
    for (const [id, items] of groups) {
      params.delete(id);
      const selected = items.filter(({ c }) => c.checked);
      $(id).classList.toggle('applied', selected.length > 0);
      if (!selected.length) continue;
      active.push([id, selected.map(({ c }) => c.value)]);
      for (const { c, title } of selected) {
        params.append(id, c.value);
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.textContent = title + ' ×';
        chip.setAttribute('aria-label', 'Убрать фильтр ' + title);
        chip.onclick = () => {
          c.checked = false;
          c.dispatchEvent(new Event('change', { bubbles: true }));
        };
        $('active-filters').append(chip);
      }
    }
    return active.length > 0 || script() !== 'both';
  }

  function bind(update) {
    for (const c of scripts) c.onchange = update;
    for (const items of groups.values()) for (const { c } of items) c.onchange = update;
    for (const b of document.querySelectorAll('[data-preset]'))
      b.onclick = () => {
        for (const c of fields) c.checked = presets[b.dataset.preset].includes(c.value);
        $('area-picker').open = false;
        update();
      };
    const menus = [...document.querySelectorAll('.picker')];
    function closeOutside(target) {
      for (const m of menus) if (m.open && !m.contains(target)) m.open = false;
    }
    document.addEventListener('click', (e) => closeOutside(e.target));
    document.addEventListener('focusin', (e) => closeOutside(e.target));
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      for (const m of menus)
        if (m.open) {
          m.open = false;
          m.querySelector('summary').focus();
        }
    });
  }
  return { bind, script, restoreArea, matches, sync, reset };
}
if (typeof module !== 'undefined') module.exports = { sourceNames };
