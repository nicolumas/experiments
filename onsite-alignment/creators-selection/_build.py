"""Build the creators selection page from the shop's product feeds and product pages (DE and US).

Inputs (_source/, fetched with --refresh): feed-de.json and feed-us.json (the shop's /feed/product-json/ for
www.lumas.de and www.lumas.com), pdp-de/ and pdp-us/ (each candidate work's product page as JSON, ?format=json),
lovable-options.json (the works of the Lovable page), rooms.json (approved room renders).
Output: index.html (template.html with both markets' works injected) and assets/rooms/*.jpg.

Rules (LUMAS-16965, Nele 8 Dec 2026):
  Works      the works of the Lovable page plus the October 2026 releases ("Inspired")
  Sizes      orderable limited sizes with a longest side of 80 cm or more
  Finishes   per size the shop's two default finishes (default configuration 1 and 2), with the product page's
             own name, price and outer size; only finishes that cost at most 2,000 in the market currency
  Left out   sizes without such a finish, works without such a size, Masters, sculptures, non-wall art
  New        first published in October 2026
  Favourite  shop bestseller flag, or at least 10 limited copies sold in 90 days
  Large      at least one size with a longest side of 130 cm or more
  From price lowest finish price over the sizes shown
Only public fields go into the page: never purchase prices or sales counts.
On the live /lp/ page each work's prices are re-checked against its product page when it scrolls into view.
"""
import concurrent.futures
import datetime
import json
import pathlib
import re
import subprocess
import sys
import urllib.error
import urllib.request
import zoneinfo

ROOT = pathlib.Path(__file__).parent
MARKETS = {'de': 'https://www.lumas.de', 'us': 'https://www.lumas.com'}
BERLIN = zoneinfo.ZoneInfo('Europe/Berlin')
RELEASE_START = int(datetime.datetime(2026, 10, 1, tzinfo=BERLIN).timestamp())
RELEASE_END = int(datetime.datetime(2026, 11, 1, tzinfo=BERLIN).timestamp())
ORDERABLE = {'normal', 'bestseller', 'is_new', 'last_prints'}
WALL_CATEGORIES = {'Wall Picture', 'XXL', 'Special Finishing'}
DEFAULT_CONFIGS = ('default_config_1_options', 'default_config_2_options')
MIN_LONG_SIDE_MM = 800
MAX_PRICE = 2000
LARGE_CM = 130
FAVOURITE_SALES_90D = 10
ROMAN_NUMERAL = re.compile(r'^[IVXLC]+$')
USER_AGENT = {'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json'}


def feed_path(market):
    return ROOT / '_source' / f'feed-{market}.json'


def pdp_path(market, path):
    return ROOT / '_source' / f'pdp-{market}' / (path.strip('/').replace('/', '__') + '.json')


def fetch(url, timeout=60):
    with urllib.request.urlopen(urllib.request.Request(url, headers=USER_AGENT), timeout=timeout) as response:
        return response.read()


def refresh_feeds():
    for market, origin in MARKETS.items():
        feed_path(market).write_bytes(fetch(f'{origin}/feed/product-json/', timeout=300))


def fetch_pdps(market, paths, refresh):
    """The product page's JSON: the same names, prices and outer sizes a buyer sees on that page."""
    folder = ROOT / '_source' / f'pdp-{market}'
    folder.mkdir(parents=True, exist_ok=True)

    def one(path):
        target = pdp_path(market, path)
        if target.exists() and not refresh:
            return
        try:
            target.write_bytes(fetch(f'{MARKETS[market]}/pictures/{path}?format=json'))
        except urllib.error.HTTPError as error:
            target.write_text(json.dumps({'error': error.code}))

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(one, paths))


def load_pdp(market, path):
    data = json.loads(pdp_path(market, path).read_text())
    return None if 'error' in data else data['product']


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


def long_enough(variant):
    attributes = variant['attributes']
    return max(attributes.get('width') or 0, attributes.get('height') or 0) >= MIN_LONG_SIDE_MM


def first_published(product):
    dates = [v['attributes'].get('published_at') for v in product['variants'] if v['attributes'].get('edition_id') == 1]
    return min((d for d in dates if d), default=0)


def candidate(product, lovable_paths):
    """Works on the Lovable page or first published in October, wall art only, with a size of 80 cm or more."""
    released = first_published(product)
    if path_of(product).strip('/') not in lovable_paths and not RELEASE_START <= released < RELEASE_END:
        return False
    if any(v['attributes'].get('category_intern') in ('Master', 'Sculptures') for v in product['variants']):
        return False
    return any(orderable_limited(v) and long_enough(v) for v in product['variants'])


def frame_key(options):
    return '_'.join(str(options or '').split(','))


def short_label(label):
    """'Rahmen Basel mit Schattenfuge, Profilbreite 15 mm mit Acrylglas glänzend' -> 'Rahmen Basel mit Schattenfuge, glänzend'.
    The surface stays in the name: glossy and matt versions of one finish are often both a size's defaults."""
    base = ' '.join(label.split(',')[0].split())
    surface = next((w for w in ('matte', 'matt', 'glossy', 'glänzend') if re.search(rf'\b{w}\b', label.lower())), None)
    return f'{base}, {surface}' if surface else base


def outer_cm(value):
    return float(str(value).replace(',', '.'))


def finishes_of(variant, pdp_concrete, frames, language):
    """The size's default finishes as [key, price, outer width cm, outer height cm], cheapest first."""
    options = {frame_key(o['frame_key'].replace('-', ',')): o for o in pdp_concrete.get('frontend_configurator_options') or []}
    out = []
    for config in DEFAULT_CONFIGS:
        key = frame_key(variant['attributes'].get(config))
        option = options.get(key)
        if not key or not option or key in [f[0] for f in out]:
            continue
        price = round(option['price'] / 100)
        frames.setdefault(key, {})[language] = short_label(option['label'])
        if 0 < price <= MAX_PRICE:
            out.append([key, price, outer_cm(option['outer_dimension_width']), outer_cm(option['outer_dimension_height'])])
    return sorted(out, key=lambda f: f[1])


def build_work(product, pdp, frames, language, outer_from):
    concretes = {c['sku']: c for c in (pdp or {}).get('product_concrete_collection') or []}
    variants = product['variants']
    orderable = [v for v in variants if orderable_limited(v)]
    sizes = []
    for v in sorted((v for v in orderable if long_enough(v)), key=lambda v: v['attributes']['width'] * v['attributes']['height']):
        concrete = concretes.get(v['sku'])
        if not concrete or not concrete.get('is_buyable'):
            continue
        finishes = finishes_of(v, concrete, frames, language)
        if outer_from:   # US: outer sizes in cm from the German page, so both markets convert the same numbers
            for f in finishes:
                f[2], f[3] = outer_from.get((v['sku'], f[0]), (round(f[2] * 2.54, 1), round(f[3] * 2.54, 1)))   # US pages give inches
        if finishes:
            a = v['attributes']
            sizes.append([round(a['width'] / 10), round(a['height'] / 10), finishes[0][1], v['sku'], finishes])
    if not sizes:
        return None
    attributes = product['attributes']
    largest = next(v for v in orderable if v['sku'] == sizes[-1][3])['attributes']
    ratio = largest['height'] / largest['width']
    is_round = bool(attributes.get('is_round'))
    orientation = 'round' if is_round else 'square' if 0.87 < ratio < 1.15 else ('landscape' if ratio < 0.87 else 'portrait')
    shown = [v for v in orderable if v['sku'] in {s[3] for s in sizes}]
    sold90 = sum(v['attributes'].get('soldCounter90days') or 0 for v in orderable)
    creation, publication = attributes.get('year_creation'), attributes.get('year_publication')
    year = str(creation) if not publication or str(publication) == str(creation) else f'{creation}/{publication}'
    released = first_published(product)
    return {
        'id': product['abstract_sku'],
        'path': path_of(product),
        'artist': product['artist'],
        'title': tidy_title(product['name']),
        'year': year,
        'img': attributes['image_filename'],
        'sizes': sizes,
        'ratio': 1 if is_round else round(ratio, 3),
        'orientation': orientation,
        'from': min(s[2] for s in sizes),
        'new': RELEASE_START <= released < RELEASE_END,
        'fav': any(v['status_name'] == 'bestseller' for v in orderable) or sold90 >= FAVOURITE_SALES_90D,
        'large': any(max(s[0], s[1]) >= LARGE_CM for s in sizes),
        'copies': sorted({v['attributes'].get('copies_total') for v in shown if v['attributes'].get('copies_total')}),
        'signed': all(v['attributes'].get('edition_signature') == 'signatur' for v in shown),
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


def build_market(market, products, lovable_paths, frames, refresh, outer_from=None):
    picked = [p for p in products if candidate(p, lovable_paths)]
    fetch_pdps(market, [path_of(p) for p in picked], refresh)
    language = 'de' if market == 'de' else 'en'
    works = [w for w in (build_work(p, load_pdp(market, path_of(p)), frames, language, outer_from) for p in picked) if w]
    for position, work in enumerate(sorted(works, key=lambda w: -w['_rank'])):
        work['pop'] = position
    attach_rooms(works)
    for work in works:
        del work['_rank'], work['_skus']
    works.sort(key=lambda w: (not w['new'], w['pop']))
    left_out = len(lovable_paths) - sum(1 for w in works if w['path'].strip('/') in lovable_paths)
    finishes = sum(len(s[4]) for w in works for s in w['sizes'])
    print(f"{market}: {len(works)} works · {sum(len(w['sizes']) for w in works)} sizes · {finishes} finishes · new {sum(w['new'] for w in works)}"
          f" · favourites {sum(w['fav'] for w in works)} · large {sum(w['large'] for w in works)} · rooms {sum('room' in w for w in works)}"
          f" · Lovable works left out {left_out}")
    return works


def main():
    refresh = '--refresh' in sys.argv
    if refresh or not all(feed_path(m).exists() for m in MARKETS):
        refresh_feeds()
    lovable_paths = set(json.loads((ROOT / '_source' / 'lovable-options.json').read_text()))
    frames = {}
    data = {'de': build_market('de', json.loads(feed_path('de').read_text())['products'], lovable_paths, frames, refresh)}
    outer_de = {(s[3], f[0]): (f[2], f[3]) for w in data['de'] for s in w['sizes'] for f in s[4]}
    data['us'] = build_market('us', json.loads(feed_path('us').read_text())['products'], lovable_paths, frames, refresh, outer_de)
    data['frames'] = frames
    template = (ROOT / 'template.html').read_text()
    payload = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    (ROOT / 'index.html').write_text(template.replace('/*__DATA__*/{}', payload))


if __name__ == '__main__':
    main()
