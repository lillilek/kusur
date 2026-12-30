'use strict';
(function (root) {
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  function mount(mode) {
    const spec = KusurSearch.fields(mode);
    $('site-header').innerHTML = `<div class="header-inner">
 ${SiteUI.brand(mode === 'corpus' ? 'texts' : mode)}
 <div class="search-row"><label class="sr-only" for="query">Поиск по выбранным столбцам</label><input id="query" type="search" autocomplete="off" spellcheck="false" placeholder="${mode === 'dictionary' ? 'Слово, вариант или перевод' : 'Латиница, кириллица, перевод или примечание'}"><button id="clear" type="button">Очистить</button></div>
${
  mode === 'dictionary'
    ? $('dictionary-controls').innerHTML
    : ` <div class="filter-row"><span class="filter-title" id="field-label">Искать в:</span><div class="field-options" role="group" aria-labelledby="field-label">${spec.map((f) => `<label><input class="search-field" type="checkbox" value="${f.id}" ${f.default ? 'checked' : ''}> ${f.label}</label>`).join('')}</div><button class="small" id="select-all" type="button">Все</button><button class="small" id="select-none" type="button">Снять все</button></div>
 <div class="settings-row"><div class="settings"><label title="á = a, š = s; й и и остаются разными. Отображаемый текст не меняется."><input id="ignore-marks" type="checkbox"> Не учитывать диакритику</label><label><input id="regex" type="checkbox"> Регулярное выражение</label><button class="help-button" id="open-help" type="button" aria-haspopup="dialog" aria-label="Подсказки по поиску и регулярным выражениям">?</button></div><label class="scope"><span class="sr-only">Фильтр по тексту</span><select id="file-filter"></select></label></div>`
}
 <div class="status-row"><span id="status" role="status" aria-live="polite">Загрузка…</span>
 <div class="exports"><button id="reset-filters" hidden>Сбросить фильтры</button>
 <button id="download-results" disabled>Скачать выдачу CSV</button>
 <a id="download" href="${mode === 'dictionary' ? 'data/Kusur_dict.csv' : 'data/corpus.json'}" download>${mode === 'dictionary' ? 'Весь словарь CSV' : 'Все тексты JSON'}</a></div></div></div>`;

    $('search-help').innerHTML =
      `<div class="dialog-heading"><h2>Поиск и регулярные выражения</h2><button id="close-help" type="button" aria-label="Закрыть подсказки">Закрыть</button></div>
 <p>Отмечайте столбцы, в которых нужно искать. Чтобы искать только в одном, нажмите «Снять все» и отметьте нужный. Если выбрано несколько, достаточно совпадения в любом из них. Снятие галочки не скрывает столбец в таблице.</p>
 <p>В обычном поиске регистр и ударения не учитываются. В русских значениях и переводе <b>ё = е</b>. В заголовках словаря также игнорируются дефисы, скобки и апострофы, <b>1 = Ӏ = ӏ</b>; буквы <b>ь, ъ, й</b> сохраняются.</p>
 <p>«Не учитывать диакритику» дополнительно приравнивает, например, <b>š / s</b> и <b>č / c</b>. Буквы <b>й / и</b> и специальные символы вроде <b>ʕ, ħ</b> остаются разными.</p>
 <h3>Как пользоваться регулярками</h3><p>Включите «Регулярное выражение» и вводите шаблон <b>без внешних /…/</b>. Регистр не учитывается. Шаблон применяется отдельно к каждой ячейке; в словаре результаты идут в исходном порядке.</p>
 <table class="help-table"><thead><tr><th>Шаблон</th><th>Что ищет</th></tr></thead><tbody>
 <tr><td><code>^б</code></td><td>Начало ячейки на б</td></tr><tr><td><code>зе$</code></td><td>Конец ячейки на зе</td></tr><tr><td><code>^дом$</code></td><td>Ячейку целиком: дом</td></tr><tr><td><code>б.*зе</code></td><td>б, затем любые символы и зе</td></tr><tr><td><code>(дом|house)</code></td><td>дом или house</td></tr><tr><td><code>[аоу]</code></td><td>Любую из букв а, о, у</td></tr><tr><td><code>[1Ӏӏ]</code></td><td>Цифру 1 или палочку</td></tr><tr><td><code>\\p{L}+</code></td><td>Одну или несколько букв любого алфавита</td></tr><tr><td><code>\\.</code></td><td>Буквальную точку</td></tr><tr><td><code>\\s+</code></td><td>Один или несколько пробельных символов</td></tr></tbody></table>
 <p>В режиме регулярных выражений дефисы, скобки, апострофы, ударения и палочка сохраняются. Если включено игнорирование диакритики, знаки снимаются <b>только с текста</b>: вводите шаблон без них (например, <code>s</code> для <code>š</code>). Сам шаблон не изменяется, чтобы сохранялся смысл скобок и других операторов.</p>
 <p><code>^</code> и <code>$</code> обозначают границы всей ячейки; <code>.</code> не включает перенос строки (для любых символов используйте <code>[\\s\\S]</code>). <code>\\b</code> ненадёжно для кириллицы: для отдельного слова можно использовать <code>(?&lt;!\\p{L})дом(?!\\p{L})</code>. Слишком долгий поиск автоматически останавливается.</p>`;
    if (mode === 'dictionary') {
      $('search-help').querySelector('p').outerHTML = `
      <p>Вводите шаблон прямо в строку поиска. Для проверки выберите «Только слово».</p>
      <table class="help-table"><tbody>
        <tr><td><code>аб.и</code></td><td>Один символ между «аб» и «и», например «абзи».</td></tr>
        <tr><td><code>а*и</code></td><td>Между «а» и «и» может быть сколько угодно символов, в том числе ни одного.</td></tr>
        <tr><td><code>аб*</code> / <code>*зи</code></td><td>Начало на «аб» или конец на «зи». Крайняя звёздочка задаёт границу в режиме «Содержит».</td></tr>
        <tr><td><code>\\.</code> / <code>\\*</code></td><td>Сама точка или звёздочка, например в «гьар***».</td></tr>
      </tbody></table>
      <p>Графика ограничивает поиск по кусурским написаниям. Переводы остаются доступны. Тип совпадения применяется к целому полю.</p>
      <p>Можно оставить строку пустой. Внутри фильтра части речи или источника достаточно одного выбранного значения. Разные фильтры применяются вместе.</p>`;
    }
    $('open-help').onclick = () => $('search-help').showModal();
    $('close-help').onclick = () => $('search-help').close();
    $('search-help').addEventListener('click', (e) => {
      if (e.target === $('search-help')) {
        const r = e.target.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          e.target.close();
      }
    });
    SiteUI.observe();
    SiteUI.footer();
    return spec;
  }
  // Regex runs off the main thread. The worker is terminated on timeout or cancellation.
  class SearchClient {
    constructor(rows, mode) {
      this.rows = rows;
      this.mode = mode;
      this.serial = 0;
      this.worker = null;
      this.pending = null;
    }
    cancel() {
      this.serial++;
      clearTimeout(this.timer);
      if (this.pending) {
        this.pending.resolve(null);
        this.pending = null;
        this.worker?.terminate();
        this.worker = null;
      }
    }
    submit(query, options) {
      this.cancel();
      const id = this.serial;
      return new Promise((resolve, reject) => {
        this.pending = { id, resolve, reject, query, options };
        if (!this.worker) {
          this.ready = false;
          this.worker = new Worker('assets/search-worker.js');
          this.worker.onmessage = ({ data }) => {
            if (data.type === 'ready') {
              this.ready = true;
              this.dispatch();
              return;
            }
            if (data.type === 'initError') {
              this.fail(new Error(data.error));
              return;
            }
            if (!this.pending || data.id !== this.pending.id) return;
            clearTimeout(this.timer);
            const job = this.pending;
            this.pending = null;
            data.error ? job.reject(new Error(data.error)) : job.resolve(data);
          };
          this.worker.onerror = () =>
            this.fail(
              new Error(
                'Не удалось запустить поиск. Проверьте наличие assets/search-worker.js и assets/search.js.'
              )
            );
          this.worker.postMessage({ type: 'init', rows: this.rows, mode: this.mode });
        } else if (this.ready) this.dispatch();
        this.timer = setTimeout(
          () =>
            this.fail(
              new Error(
                'Поиск остановлен: обработка заняла слишком много времени. Упростите регулярное выражение или очистите запрос.'
              )
            ),
          2500
        );
      });
    }
    dispatch() {
      if (this.pending)
        this.worker.postMessage({
          type: 'search',
          id: this.pending.id,
          query: this.pending.query,
          options: this.pending.options,
        });
    }
    fail(error) {
      clearTimeout(this.timer);
      this.worker?.terminate();
      this.worker = null;
      const job = this.pending;
      this.pending = null;
      job?.reject(error);
    }
  }
  function bindSearch(rows, mode, onResults, facets) {
    const client = new SearchClient(rows, mode);
    const fields = [...document.querySelectorAll('.search-field')];
    const controls = ['query', 'ignore-marks', 'regex', 'file-filter', 'match'].map($).filter(Boolean);
    const params = new URLSearchParams(location.search);
    const initial = new Map(controls.map((c) => [c, c.type === 'checkbox' ? c.checked : c.value]));
    for (const c of controls) {
      if (!params.has(c.id)) continue;
      const v = params.get(c.id);
      if (c.type === 'checkbox') c.checked = v === '1';
      else if (!c.options || Array.from(c.options).some((o) => o.value === v)) c.value = v;
    }
    if (params.has('fields')) {
      const area = params.get('fields').split(',');
      if (facets) facets.restoreArea(area);
      else for (const c of fields) c.checked = area.includes(c.value);
    }
    let timer,
      generation = 0,
      results = [];
    const download = $('download-results');
    download.onclick = () => {
      const keys = Object.keys(rows[0]);
      SiteUI.csv(
        'kusur-' + (mode === 'dictionary' ? 'dictionary' : 'texts') + '.csv',
        keys,
        results.map((i) => keys.map((k) => rows[i][k]))
      );
    };
    function syncURL() {
      const url = new URL(location.href);
      let custom = false;
      for (const [c, def] of initial) {
        const value = c.type === 'checkbox' ? c.checked : c.value;
        if (value === def) url.searchParams.delete(c.id);
        else {
          url.searchParams.set(c.id, c.type === 'checkbox' ? Number(value) : value);
          if (c.id !== 'query') custom = true;
        }
      }
      const selected = fields.filter((c) => c.checked).flatMap((c) => c.value.split(','));
      if (facets?.sync(url.searchParams)) custom = true;
      if (fields.some((c) => c.checked !== c.defaultChecked)) {
        url.searchParams.set('fields', selected.join(','));
        custom = true;
      } else url.searchParams.delete('fields');
      $('reset-filters').hidden = !custom;
      history.replaceState(null, '', url);
      return selected;
    }
    function error(message) {
      $('error').textContent = message;
      $('error').hidden = !message;
      $('query').setAttribute('aria-invalid', String(!!message));
    }
    async function run() {
      const mine = ++generation;
      error('');
      const options = {
        mode,
        selected: syncURL(),
        match: $('match')?.value,
        script: facets?.script(),
        ignoreMarks: $('ignore-marks').checked,
        regex: $('regex').checked,
        fileId: $('file-filter')?.value || '*',
      };
      $('status').textContent = 'Поиск…';
      download.disabled = true;
      try {
        const data = await client.submit($('query').value, options);
        if (!data || mine !== generation) return;
        results = facets ? data.ids.filter((i) => facets.matches(i)) : data.ids;
        onResults(results, data.hits);
        download.disabled = !results.length;
        if (!options.selected.length) $('status').textContent = 'Выберите хотя бы одно поле поиска.';
      } catch (e) {
        if (mine !== generation) return;
        onResults([], {});
        $('empty').hidden = true;
        error(e.message);
        $('status').textContent = 'Поиск не выполнен';
      }
    }
    function update(delay = 0) {
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      generation++;
      client.cancel();
      clearTimeout(timer);
      download.disabled = true;
      $('status').textContent = 'Поиск…';
      timer = setTimeout(run, delay);
    }
    function reset(clear) {
      for (const [c, def] of initial) {
        if (c.type === 'checkbox') c.checked = def;
        else if (clear || c.id !== 'query') c.value = def;
      }
      fields.forEach((c) => (c.checked = c.defaultChecked));
      facets?.reset();
      update();
    }
    facets?.bind(() => update());
    $('reset-filters').onclick = () => reset(false);
    $('reset').onclick = () => reset(true);
    $('clear').onclick = () => {
      $('query').value = '';
      update();
      $('query').focus();
    };
    $('query').oninput = () => update(150);
    for (const c of [...controls, ...fields]) if (c.id !== 'query') c.onchange = () => update();
    for (const id of ['select-all', 'select-none'])
      $(id).onclick = () => {
        fields.forEach((c) => (c.checked = id === 'select-all'));
        update();
      };
    run();
  }
  async function load(url, type = 'text') {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw Error(`HTTP ${response.status}: ${url}`);
    return type === 'json' ? response.json() : response.text();
  }
  function loadError(e) {
    $('status').textContent = 'Не удалось загрузить данные';
    $('error').hidden = false;
    $('error').textContent =
      `${e.message}. Проверьте, что все файлы обновления загружены. Для просмотра на компьютере используйте локальный HTTP-сервер (см. README.md).`;
  }
  root.KusurUI = { $, esc, mount, bindSearch, load, loadError, SearchClient };
})(globalThis);
