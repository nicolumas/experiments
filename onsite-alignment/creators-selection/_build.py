"""Build the creators selection page from the shop's product feeds (DE and US).

Inputs (_source/): feed-de.json and feed-us.json (the shop's /feed/product-json/ for www.lumas.de and
www.lumas.com, fetched with --refresh), lovable-options.json (the works and frames of the Lovable page),
rooms.json (approved room renders).
Output: index.html (template.html with both markets' works injected) and assets/rooms/*.jpg.

Rules (LUMAS-16965, Nele 8 Dec 2026):
  Works      the works of the Lovable page plus the October 2026 releases ("Inspired")
  Sizes      orderable limited sizes with a longest side of 80 cm or more and a shop price of at most
             2,000 in the market currency; a work without such a size is left out
  Excluded   Masters, sculptures and everything that is not wall art
  New        first published in October 2026
  Favourite  shop bestseller flag, or at least 10 limited copies sold in 90 days
  Large      at least one size with a longest side of 130 cm or more
  From price lowest price over the sizes shown
Only public fields go into the page: never purchase prices or sales counts.
On the live /lp/ page each work's sizes and prices are re-checked against the shop when it scrolls into view.
"""
import datetime
import json
import pathlib
import re
import subprocess
import sys
import urllib.request
import zoneinfo

ROOT = pathlib.Path(__file__).parent
MARKETS = {'de': 'https://www.lumas.de', 'us': 'https://www.lumas.com'}
BERLIN = zoneinfo.ZoneInfo('Europe/Berlin')
RELEASE_START = int(datetime.datetime(2026, 10, 1, tzinfo=BERLIN).timestamp())
RELEASE_END = int(datetime.datetime(2026, 11, 1, tzinfo=BERLIN).timestamp())
ORDERABLE = {'normal', 'bestseller', 'is_new', 'last_prints'}
WALL_CATEGORIES = {'Wall Picture', 'XXL', 'Special Finishing'}
MIN_LONG_SIDE_MM = 800
MAX_PRICE_PER_SIZE = 2000
LARGE_CM = 130
FAVOURITE_SALES_90D = 10

FINISHES = {  # first id of a shop default configuration -> finish code shared with the Lovable options
    '1': 'A',   # under acrylic glass
    '3': 'L',   # on Lumabond
    '7': 'P',   # frame with passe-partout
    '8': 'F',   # frame with shadow gap
    '11': 'X',  # LUMAS Artbox
}
COLOUR_GROUPS = {
    'blackwhite': 'bw', 'colorful': 'colour', 'blue': 'blue', 'sky': 'blue', 'green': 'green',
    'red': 'warm', 'orange': 'warm', 'yellow': 'warm', 'brown': 'warm', 'purple': 'violet',
}
ROMAN_NUMERAL = re.compile(r'^[IVXLC]+$')


def feed_path(market):
    return ROOT / '_source' / f'feed-{market}.json'


def refresh_feeds():
    for market, origin in MARKETS.items():
        request = urllib.request.Request(f'{origin}/feed/product-json/', headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(request, timeout=300) as response:
            feed_path(market).write_bytes(response.read())


def load_products(market):
    feed = json.loads(feed_path(market).read_text())
    print(f"{market}: feed of {feed['generated_at']}, {feed['count']} works")
    return feed['products']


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


def path_of(product):
    return product['url'].split('/pictures/', 1)[-1]


def orderable_limited(variant):
    attributes = variant['attributes']
    return (attributes.get('edition_id') == 1 and variant['is_online'] and variant['status_name'] in ORDERABLE
            and attributes.get('category_intern') in WALL_CATEGORIES)


def size_price(variant):
    return variant['prices'].get('DefaultCompleteBruttoBase') or 0


def fits_rules(variant):
    attributes = variant['attributes']
    long_side = max(attributes.get('width') or 0, attributes.get('height') or 0)
    return long_side >= MIN_LONG_SIDE_MM and 0 < size_price(variant) <= MAX_PRICE_PER_SIZE


def first_published(product):
    dates = [v['attributes'].get('published_at') for v in product['variants'] if v['attributes'].get('edition_id') == 1]
    return min((d for d in dates if d), default=0)


def build_work(product, lovable_options):
    path = path_of(product)
    released = first_published(product)
    is_release = RELEASE_START <= released < RELEASE_END
    offered = lovable_options.get(path.strip('/'))
    if not offered and not is_release:
        return None
    variants = product['variants']
    if any(v['attributes'].get('category_intern') in ('Master', 'Sculptures') for v in variants):
        return None
    orderable = [v for v in variants if orderable_limited(v)]
    shown = sorted((v for v in orderable if fits_rules(v)), key=lambda v: v['attributes']['width'] * v['attributes']['height'])
    if not shown:
        return None
    attributes = product['attributes']
    largest = shown[-1]['attributes']
    ratio = largest['height'] / largest['width']
    is_round = bool(attributes.get('is_round'))
    orientation = 'square' if is_round or 0.87 < ratio < 1.15 else ('landscape' if ratio < 0.87 else 'portrait')
    sizes = [[round(v['attributes']['width'] / 10), round(v['attributes']['height'] / 10), size_price(v), v['sku']] for v in shown]
    if offered:
        finishes = offered['finishes']
    else:
        finishes = []
        for v in shown:
            for key in ('default_config_1_options', 'default_config_2_options'):
                finish = FINISHES.get(str(v['attributes'].get(key) or '').split(',')[0])
                if finish and finish not in finishes:
                    finishes.append(finish)
    sold90 = sum(v['attributes'].get('soldCounter90days') or 0 for v in orderable)
    creation, publication = attributes.get('year_creation'), attributes.get('year_publication')
    year = str(creation) if not publication or str(publication) == str(creation) else f'{creation}/{publication}'
    return {
        'id': product['abstract_sku'],
        'path': path,
        'artist': product['artist'],
        'title': tidy_title(product['name']),
        'year': year,
        'img': attributes['image_filename'],
        'sizes': sizes,
        'ratio': 1 if is_round else round(ratio, 3),
        'orientation': orientation,
        'from': min(s[2] for s in sizes),
        'new': is_release,
        'fav': any(v['status_name'] == 'bestseller' for v in orderable) or sold90 >= FAVOURITE_SALES_90D,
        'large': any(max(s[0], s[1]) >= LARGE_CM for s in sizes),
        'finishes': finishes,
        'copies': sorted({v['attributes'].get('copies_total') for v in shown if v['attributes'].get('copies_total')}),
        'signed': all(v['attributes'].get('edition_signature') == 'signatur' for v in shown),
        'colours': sorted({COLOUR_GROUPS[c] for c in (attributes.get('colors') or []) if c in COLOUR_GROUPS}),
        'topics': [t['translation'][0] for t in (attributes.get('topic') or {}).values() if t.get('translation')],
        'released': released,
        '_rank': sold90,
        '_skus': [v['sku'] for v in variants],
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
        room = next((by_sku[s.upper()] for s in work['_skus'] if s.upper() in by_sku), None)
        if not room:
            continue
        target = folder / f"{room['sku'].lower()}.jpg"
        if not target.exists():
            urllib.request.urlretrieve(room['download_url'], target)
            subprocess.run(['sips', '-Z', '1600', '-s', 'format', 'jpeg', '-s', 'formatOptions', '78', str(target)],
                           check=True, capture_output=True)
        work['room'] = {'src': f"assets/rooms/{target.name}", 'w': room['width_px'], 'h': room['height_px']}


def build_market(market, lovable_options):
    works = [w for w in (build_work(p, lovable_options) for p in load_products(market)) if w]
    for position, work in enumerate(sorted(works, key=lambda w: -w['_rank'])):
        work['pop'] = position
    attach_rooms(works)
    for work in works:
        del work['_rank'], work['_skus']
    works.sort(key=lambda w: (not w['new'], w['pop']))
    missing = len(lovable_options) - sum(1 for w in works if w['path'].strip('/') in lovable_options)
    print(f"{market}: {len(works)} works · new {sum(w['new'] for w in works)} · favourites {sum(w['fav'] for w in works)}"
          f" · large {sum(w['large'] for w in works)} · rooms {sum('room' in w for w in works)}"
          f" · Lovable works left out {missing}")
    return works


def main():
    if '--refresh' in sys.argv or not all(feed_path(m).exists() for m in MARKETS):
        refresh_feeds()
    lovable_options = json.loads((ROOT / '_source' / 'lovable-options.json').read_text())
    data = {market: build_market(market, lovable_options) for market in MARKETS}
    template = (ROOT / 'template.html').read_text()
    payload = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    (ROOT / 'index.html').write_text(template.replace('/*__DATA__*/{}', payload))


if __name__ == '__main__':
    main()
