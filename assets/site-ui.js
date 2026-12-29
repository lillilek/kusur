/* Shared site identity and keyboard, adapted from lillilek/itelmen SiteUI. */
'use strict';
window.SiteUI = (() => {
  const pages = [
    ['dictionary', 'dictionary.html', 'Словарь'],
    ['static-corpus', 'corpus.html', 'Корпус'],
    ['texts', 'texts.html', 'Тексты'],
    ['glossary', 'glossary.html', 'Глоссы'],
    ['statistics', 'statistics.html', 'Статистика'],
    ['about', 'about.html', 'О нас'],
  ];
  const brand = (mode) => `<div class="brand-row">
  <a class="brand" href="index.html" aria-label="Главная" title="Главная">
   <img width="48" height="36" src="assets/logo.svg" alt=""></a>
  <nav aria-label="Разделы сайта">${pages.map(([id, url, title]) => `<a href="${url}" ${mode === id ? 'aria-current="page"' : ''}>${title}</a>`).join('')}</nav>
 </div>`;
  function footer() {
    document.querySelector('footer').innerHTML =
      '<a href="index.html">Кусурский диалект аварского языка</a><a href="https://github.com/lillilek/kusur">Проект на GitHub ↗</a>';
  }
  // Browsers block fetch and search workers on file:// pages.
  function localPreview(mode) {
    if (location.protocol !== 'file:') return false;
    const base = 'http://127.0.0.1:8767/';
    const file = pages.find(([id]) => id === mode)?.[1] || 'index.html';
    const url = base + file + location.search + location.hash;
    const main = document.querySelector('main');
    if (mode !== 'home') {
      document.getElementById('site-header').innerHTML = `<div class="header-inner">${brand(mode)}</div>`;
      footer();
      main.replaceChildren();
    }
    const note = document.createElement('p');
    note.setAttribute('role', 'status');
    note.textContent = 'Проверяем локальный сервер…';
    main.prepend(note);
    fetch(base + 'kusur-preview', { cache: 'no-store', signal: AbortSignal.timeout(2500) })
      .then(async (response) => {
        if (!response.ok || (await response.text()) !== 'kusur-preview') throw Error();
        location.replace(url);
      })
      .catch(() => {
        const link = document.createElement('a');
        link.href = url;
        link.textContent = 'Открыть страницу на локальном сервере';
        note.textContent = 'Для поиска запустите в папке проекта OPEN-STATIC-CORPUS.command на Mac или OPEN-STATIC-CORPUS.cmd в Windows. ';
        note.append(link);
      });
    return true;
  }
  function observe() {
    const header = document.getElementById('site-header');
    const filter = header.querySelector('.filter-row');
    if (filter) {
      const toggle = document.createElement('button');
      toggle.className = 'mobile-options small';
      toggle.textContent = 'Настройки поиска';
      toggle.setAttribute('aria-expanded', 'false');
      toggle.onclick = () =>
        toggle.setAttribute('aria-expanded', String(header.classList.toggle('expanded')));
      filter.before(toggle);
    }
    const resize = () =>
      document.documentElement.style.setProperty(
        '--header-height',
        (getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0) + 'px'
      );
    new ResizeObserver(resize).observe(header);
    window.addEventListener('resize', resize);
  }
  function keyboard(input, extra = [], characters = []) {
    const row = input.closest('.search-row'),
      toggle = document.createElement('button'),
      panel = document.createElement('div');
    toggle.type = 'button';
    toggle.textContent = 'Клавиатура';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'letter-panel');
    panel.id = 'letter-panel';
    panel.className = 'letter-panel';
    panel.hidden = true;
    row.append(toggle);
    row.after(panel);
    let target = input;
    for (const el of [input, ...extra])
      el.addEventListener('focus', () => {
        target = el;
      });
    // Symbols witnessed in current corpus/dictionary; stress is a combining mark.
    for (const letter of [...new Set(characters)].sort()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = /^\p{M}$/u.test(letter) ? '◌' + letter : letter;
      button.setAttribute('aria-label', 'Вставить ' + button.textContent);
      button.onmousedown = (e) => e.preventDefault();
      button.onclick = () => {
        target.focus();
        target.setRangeText(letter, target.selectionStart, target.selectionEnd, 'end');
        target.dispatchEvent(new Event('input', { bubbles: true }));
      };
      panel.append(button);
    }
    toggle.onclick = () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
    };
  }
  function csv(filename, headers, rows) {
    const cell = (value) => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    const content = [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob(['\uFEFF', content, '\r\n'], { type: 'text/csv;charset=utf-8' })
    );
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function letters(values) {
    const chars = new Set(['Ӏ', 'ӏ', '\u0301']);
    for (const value of values)
      for (const c of (value || '').normalize('NFC'))
        if ((/[\p{L}\p{M}]/u.test(c) && !/[a-zа-яё]/i.test(c)) || /[ʼ’]/.test(c)) chars.add(c);
    return [...chars];
  }
  return { brand, footer, localPreview, observe, keyboard, csv, letters };
})();
