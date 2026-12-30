"""Generate the offline Russian aspect table from an OpenRussian verbs.csv export."""
import argparse
import csv
import re
import unicodedata
from pathlib import Path

OUTPUT = Path(__file__).resolve().parent / 'resources' / 'ru-aspect.tsv'


def clean(form):
    form = unicodedata.normalize('NFD', form.strip().casefold())
    return unicodedata.normalize('NFC', re.sub(r"['\u0300\u0301]", '', form))


def reciprocal_pairs(rows):
    # Keep only explicit links in both directions. A single verb can
    # have several partners, which are not equivalent to each other.
    links = {'imperfective': set(), 'perfective': set()}
    for row in rows:
        aspect = row['aspect']
        if aspect not in links:
            continue
        head = clean(row['bare'])
        if not re.fullmatch('[а-яё]+', head):
            continue
        for item in re.split('[;,]', row['partner']):
            partner = clean(item)
            if partner != head and re.fullmatch('[а-яё]+', partner):
                links[aspect].add((head, partner) if aspect == 'imperfective' else (partner, head))
    return sorted(links['imperfective'] & links['perfective'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Tab-separated OpenRussian verbs.csv')
    args = parser.parse_args()
    with args.source.open(encoding='utf-8-sig', newline='') as f:
        rows = csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE)
        if not {'bare', 'aspect', 'partner'}.issubset(rows.fieldnames or []):
            parser.error('Expected bare, aspect and partner columns')
        pairs = reciprocal_pairs(rows)
    if not pairs:
        parser.error('No reciprocal pairs found')
    with OUTPUT.open('w', encoding='utf-8', newline='') as f:
        writer = csv.writer(f, delimiter='\t', lineterminator='\n')
        writer.writerow(['imperfective', 'perfective'])
        writer.writerows(pairs)
    print(f'{len(pairs)} pairs written to {OUTPUT}')


if __name__ == '__main__':
    main()
