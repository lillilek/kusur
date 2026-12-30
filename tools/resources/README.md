# Видовые пары русских глаголов

Файл [ru-aspect.tsv](ru-aspect.tsv) подготовлен из [verbs.csv](https://github.com/Badestrand/russian-dictionary/blob/50e210c4803237779cb562bc1abcea529066031c/verbs.csv) проекта [OpenRussian.org](https://en.openrussian.org/dictionary-data). Авторы исходной базы — команда OpenRussian и участники проекта. Исходная база и производная таблица распространяются по лицензии [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Скрипт [build_aspect_pairs.py](../build_aspect_pairs.py) берёт столбцы `bare`, `aspect` и `partner`, снимает знаки ударения и разделяет перечисления партнёров. В таблицу попадают только однословные пары НСВ и СВ, для которых в источнике есть ссылки в обе стороны. Сохраняются все такие партнёры. Связи через третье слово не выводятся. Нет гарантии, что пара подходит для всех значений многозначного глагола.

В репозитории хранится готовая таблица. При сборке корпуса интернет не требуется. Чтобы воспроизвести таблицу из той же версии источника, из корня проекта выполните команды ниже.

```sh
mkdir -p .private
curl -fsSL https://raw.githubusercontent.com/Badestrand/russian-dictionary/50e210c4803237779cb562bc1abcea529066031c/verbs.csv -o .private/openrussian-verbs.csv
python3 tools/build_aspect_pairs.py .private/openrussian-verbs.csv
python3 tools/build_static_corpus.py --relink
```

Контрольная сумма SHA-256 исходного CSV — `8659de6799b949fb35f080b08088fb7d347ed300490954ebb380a31642646e1d`.
