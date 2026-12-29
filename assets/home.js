'use strict';
document.querySelector('.header-inner').innerHTML = SiteUI.brand('home');
SiteUI.footer();
SiteUI.localPreview('home');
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
const plurals = new Intl.PluralRules('ru');
function count(value, one, few, many) {
  const form = { one, few, many }[plurals.select(value)];
  return value.toLocaleString('ru') + ' ' + form;
}
async function summary(file, render) {
  if (location.protocol === 'file:') return;
  try {
    const response = await fetch('data/' + file);
    if (response.ok)
      render(file.endsWith('.csv') ? KusurSearch.parseCSV(await response.text()) : await response.json());
  } catch (error) {
    console.warn('Не удалось получить статистику', file, error);
  }
}
summary('Kusur_dict.csv', (data) => {
  document.getElementById('entries').textContent = count(data.length, 'статья', 'статьи', 'статей');
});
summary('static-corpus.json', ({ stats }) => {
  const texts = count(stats.texts, 'текст', 'текста', 'текстов');
  const sentences = count(stats.sentences, 'предложение', 'предложения', 'предложений');
  document.getElementById('sentences').textContent = texts + ', ' + sentences;
});
