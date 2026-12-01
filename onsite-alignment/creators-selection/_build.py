"""Build the creators selection page from catalog snapshots.

Inputs (_source/): catalog-page.json (works on the Lovable page), catalog-october.json
(works first published in October 2026), rooms.json (approved room renders),
lovable-options.json (sizes and finishes the Lovable page offers per work, height x width).
Output: index.html (template.html with the work data injected) and assets/rooms/*.jpg.

Rules (LUMAS-16965):
  New        first publication of the work is in the latest release (1 Oct 2026, Berlin)
  Favourite  shop bestseller flag, or at least 10 limited-edition copies sold in 90 days
  Large      at least one orderable limited size with a long side of 130 cm or more
  Options    sizes and finishes from the Lovable page where it lists the work, else every
             orderable limited size and its shop finish
  From price lowest framed price over the orderable limited sizes that match an offered size
Only labels and prices go into the page, never sales counts.
"""
import json
import pathlib
import re
import subprocess
import urllib.request

ROOT = pathlib.Path(__file__).parent
LATEST_RELEASE = 1790805600  # 2026-10-01 00:00 Europe/Berlin
ORDERABLE = {'normal', 'bestseller', 'is_new', 'last_prints'}
WALL_CATEGORIES = {'Wall Picture', 'XXL', 'Special Finishing', None}
FAVOURITE_SALES_90D = 10
LARGE_CM = 130

FINISHES = {  # first id of a shop default configuration -> finish code shared with the Lovable options
    '1': 'A',   # under acrylic glass
    '3': 'L',   # on Lumabond
    '7': 'P',   # frame with passe-partout
    '8': 'F',   # frame with shadow gap
    '11': 'X',  # LUMAS Artbox
}
SIZE_TOLERANCE_CM = 6  # Lovable sometimes lists the outer size of a framed work
COLOUR_GROUPS = {
    'blackwhite': 'bw', 'colorful': 'colour', 'blue': 'blue', 'sky': 'blue', 'green': 'green',
    'red': 'warm', 'orange': 'warm', 'yellow': 'warm', 'brown': 'warm', 'purple': 'violet',
}

# variant: [sku, w_mm, h_mm, price_framed, copies, signature, status, online, edition, sold90, published, configs, category?]


def load_rows(name):
    raw = (ROOT / '_source' / name).read_text()
    return json.loads(raw[raw.find('{'):])['rows']


def load_lovable_options():
    return json.loads((ROOT / '_source' / 'lovable-options.json').read_text())


def same_size(a, b):
    return all(abs(x - y) <= SIZE_TOLERANCE_CM for x, y in zip(sorted(a), sorted(b)))


def orderable_limited(variant):
    return variant[8] == 1 and variant[7] and variant[6] in ORDERABLE


ROMAN_NUMERAL = re.compile(r'^[IVXLC]+$')


def tidy_title(title):
    """Title-case titles the feed has in all caps; keep acronyms like I.N.F.P. and Roman numerals."""
    title = ' '.join(title.split())
    if title != title.upper() or not re.search(r'[A-ZÄÖÜ]{4,}', title):
        return title
    small = {'a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'over', 'the', 'to', 'with'}
    words = []
    for position, word in enumerate(title.split(' ')):
        if ROMAN_NUMERAL.match(word) or any(ch.isdigit() for ch in word):
            words.append(word)
        elif position and word.lower() in small:
            words.append(word.lower())
        else:
            words.append(word.capitalize())
    return ' '.join(words)


def build_work(row, lovable_options):
    variants = row['variants'] or []
    limited = [v for v in variants if orderable_limited(v)]
    if not limited:
        return None
    if not row['on_page'] and not any(len(v) < 13 or v[12] in WALL_CATEGORIES for v in limited):
        return None
    shop_sizes = {(round(v[1] / 10), round(v[2] / 10)): v for v in limited}
    offered = lovable_options.get(row['path'].strip('/'))
    if offered:
        sizes = [(width, height) for height, width in offered['sizes']]
        finishes = offered['finishes']
        priced = [v for size, v in shop_sizes.items() if any(same_size(size, o) for o in sizes)] or limited
    else:
        sizes = sorted(shop_sizes, key=lambda s: s[0] * s[1])
        finishes = []
        for v in limited:
            for config in (v[11] or '').split('|'):
                finish = FINISHES.get(config.split(',')[0])
                if finish and finish not in finishes:
                    finishes.append(finish)
        priced = limited
    largest = max(limited, key=lambda v: v[1] * v[2])
    ratio = largest[1] / largest[2]
    is_round = row['round'] == 'true'
    orientation = 'square' if is_round or 0.87 < ratio < 1.15 else ('landscape' if ratio >= 1.15 else 'portrait')
    first_published = min(v[10] for v in variants if v[10])
    sold90 = sum(v[9] for v in limited)
    copies = sorted({v[4] for v in limited if v[4]})
    colours = sorted({COLOUR_GROUPS[c] for c in (row['colors'] or []) if c in COLOUR_GROUPS})
    return {
        'id': row['abstract_sku'],
        'path': row['path'],
        'artist': row['artist'],
        'title': tidy_title(row['name']),
        'year': (row['year'] or '').replace(' ', ''),
        'img': row['img'],
        'skus': [v[0] for v in variants],
        'sizes': sizes,
        'ratio': 1 if orientation == 'square' and is_round else round(largest[2] / largest[1], 3),
        'orientation': orientation,
        'from': min(v[3] for v in priced if v[3]),
        'new': first_published >= LATEST_RELEASE,
        'fav': any(v[6] == 'bestseller' for v in variants) or sold90 >= FAVOURITE_SALES_90D,
        'large': max(max(s) for s in sizes) >= LARGE_CM,
        'finishes': finishes,
        'copies': copies,
        'signed': all(v[5] == 'signatur' for v in limited),
        'colours': colours,
        'topics': row['topics'] or [],
        'released': first_published,
        '_rank': sold90,
    }


def attach_rooms(works):
    raw = (ROOT / '_source' / 'rooms.json').read_text()
    rooms = json.loads(raw[raw.find('{'):])['rooms']
    by_sku = {}
    for room in rooms:
        name = room['download_url'].split('/')[-1].split('?')[0]
        if 'empty' in name or room['status'] != 'approved':
            continue
        by_sku.setdefault(room['sku'].upper(), room)
    folder = ROOT / 'assets' / 'rooms'
    folder.mkdir(parents=True, exist_ok=True)
    for work in works:
        room = next((by_sku[s.upper()] for s in work['skus'] if s.upper() in by_sku), None)
        if not room:
            continue
        target = folder / f"{room['sku'].lower()}.jpg"
        if not target.exists():
            urllib.request.urlretrieve(room['download_url'], target)
            subprocess.run(['sips', '-Z', '1600', '-s', 'format', 'jpeg', '-s', 'formatOptions', '78', str(target)],
                           check=True, capture_output=True)
        work['room'] = {'src': f"assets/rooms/{target.name}", 'w': room['width_px'], 'h': room['height_px']}


def main():
    works = {}
    lovable_options = load_lovable_options()
    for row in load_rows('catalog-page.json') + load_rows('catalog-october.json'):
        work = build_work(row, lovable_options)
        if work and work['path'] not in works:
            works[work['path']] = work
    works = list(works.values())
    for position, work in enumerate(sorted(works, key=lambda w: -w['_rank'])):
        work['pop'] = position
    attach_rooms(works)
    for work in works:
        del work['_rank'], work['skus']
    works.sort(key=lambda w: (not w['new'], w['pop']))
    template = (ROOT / 'template.html').read_text()
    data = json.dumps(works, ensure_ascii=False, separators=(',', ':'))
    (ROOT / 'index.html').write_text(template.replace('/*__WORKS__*/[]', data))
    print(f"{len(works)} works · new {sum(w['new'] for w in works)} · favourites {sum(w['fav'] for w in works)}"
          f" · large {sum(w['large'] for w in works)} · rooms {sum('room' in w for w in works)}")


if __name__ == '__main__':
    main()
