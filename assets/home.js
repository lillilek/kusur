'use strict';
document.querySelector('.header-inner').innerHTML = SiteUI.brand('home');
SiteUI.footer();
const where = document.getElementById('where');
function setTarget() {
  where.form.action = where.value;
  where.form.elements.query.placeholder = [
    'Слово или перевод',
    'Словоформа, лемма или глосса',
    'Транскрипция или перевод',
    'Глосса или пояснение',
  ][where.selectedIndex];
}
where.onchange = setTarget;
window.addEventListener('pageshow', setTarget);
const count = (id, label, value) => {
  document.getElementById(id).textContent = label + ' · ' + value.toLocaleString('ru');
};
async function summary(file, render) {
  try {
    const response = await fetch('data/' + file);
    if (response.ok)
      render(file.endsWith('.csv') ? KusurSearch.parseCSV(await response.text()) : await response.json());
  } catch (error) {
    console.warn('Не удалось получить статистику', file, error);
  }
}
summary('Kusur_dict.csv', (data) => count('entries', 'Статьи', data.length));
summary('corpus.json', (data) => count('texts', 'Транскрипции', data.files.length));
summary('static-corpus.json', (data) => {
  document.getElementById('sentences').textContent =
    `Тексты · ${data.stats.texts} / Предложения · ${data.stats.sentences}`;
  count('labels', 'Обозначения', data.glossary.length);
});
