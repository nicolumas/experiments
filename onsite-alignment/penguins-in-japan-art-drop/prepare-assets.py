#!/usr/bin/env python3
"""Derive the image set for the Penguins in Japan art drop.

Three kinds of asset:

1. The ARTWORK, which is pulled from the LUMAS image server at its largest
   published rendition (`showimg_rja63_full.jpg`, 1600x1200) and written out
   unchanged in geometry. It is never cropped, never sharpened, never
   letterboxed onto a ground.

2. The DELIVERED renders and photographs, from the design folder named in
   DESIGN below. Crops are stated as fractions of each master so they survive a
   re-export at a different size, and every crop that contains the hung work is
   asserted to keep that work FULLY in frame before it is written.

   Boxes were measured by eye off a 5%-grid overlay of each master, not
   detected. Automatic detection was tried and abandoned: a brightness or
   warmth mask latches onto the windows, the lamp shades and the candles, all
   of which are brighter or cooler than the wall the work hangs on.

3. PLACEHOLDERS for what is still missing. Flat bone panels carrying the slot
   name and the exact pixel size the real asset should arrive at. The markup
   marks each one `data-standin` and `audit.js` asserts that exact set.

Run:  python3 prepare-assets.py
"""

import io
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
DESIGN = Path('/Users/nicolatracey/LUMAS ART Dropbox/Grafik/01_Gestaltung/02_Web/'
              '1_LUMAS/07_Website/Landingpages/2026/12-2026/art drop rja')
STILLS = DESIGN / 'Stills'

# ---------------------------------------------------------------- the artwork
ARTWORK_URL = 'https://img.lumas.com/showimg_rja63_full.jpg'
ARTWORK_OUT = 'work-penguins.jpg'

# ------------------------------------------------------------------ the hangs
# (file, measured artwork box as fractions of the master: x0, y0, x1, y1)
#
# images/ is the second delivery, 07.12.2026, and it replaces every earlier
# render. These are photographic rather than generated-looking: one light
# direction per frame, the acrylic reading as acrylic, the Christmas staging
# present without being the subject. All five are 16:9, which suits the hero
# better than the 4:3 master it replaces — the 1220x686 teaser cut IS 16:9, so
# that one needs no vertical crop at all.
#
# Every box is measured slightly GENEROUS on purpose. derive() asserts the
# work survives each crop and the scrim mask has to die before the work's left
# edge, so erring outwards is the safe direction for both.
IMAGES = 'images/'

# The hero, 07.12.2026: the work above a burgundy marble sideboard, library
# through the doorway on the left, tree on the right. Copied in from
# `Refined acrylic artwork in a modern room.png`, the re-rendered version of
# `Burgundy Cabinet with Holiday Artwork-3.png` — same room, same geometry,
# cleaner acrylic. It lives in the project folder rather than the design one
# because it arrived as a download, and copying it in is what makes the build
# reproducible. Move it into the design folder when the set is finalised and
# point this at IMAGES again.
#
# 1672x941, which is 16:9, so the 1920x850 teaser cut takes a 1672x740 band
# and the 500x667 phone cut a 705x941 window; the work clears both with room.
HERO_MASTER = str(HERE / 'hero-master-burgundy.png')
HERO_ART_BOX = (0.366, 0.095, 0.639, 0.482)

ROOM_KITCHEN = IMAGES + 'Warm winter kitchen with penguin artwork.png'
ROOM_KITCHEN_BOX = (0.533, 0.116, 0.840, 0.530)

ROOM_HALL = IMAGES + 'Seven penguins above the stone bench.png'     # entrance, console
ROOM_HALL_BOX = (0.306, 0.166, 0.536, 0.493)

# Leaning against the wall beside the opened box: a hanging shot and the gift
# story at once, so it earns a place in the rail rather than the gift band.
ROOM_LEANING = IMAGES + 'Warm minimalist Christmas room with snowy window.png'
ROOM_LEANING_BOX = (0.405, 0.375, 0.652, 0.720)

# The gift band: the work lifted clear of the tissue, two hands on it, ribbon
# on the floor and the tree behind. The moment, not the aftermath.
UNWRAP = IMAGES + 'Hands holding a frameless penguin print.png'
UNWRAP_BOX = (0.237, 0.066, 0.789, 0.803)

# The certificate that ships with the edition, photographed at an angle: the
# hologram, the hand signature and "Piece No. 01/400". Unlike `290x290.jpg`,
# which is rejected below, this one carries THIS edition's own numbers —
# RJA63, 60 x 80 cm, Limited Edition of 400 Pieces — so nothing on the card
# contradicts the page. It is only 500x500, so the 3:2 cut is 500x333 and it
# is the one card image that is not retina-sharp; a larger export would fix it.
CERTIFICATE = IMAGES + 'certificate-500x500.jpg'

PORTRAIT = 'RJA_Portrait 1.jpg'
PORTRAIT_HEAD = (0.240, 0.030, 0.740, 0.780)

# --------------------------------------------------- the studio photographs
# Stills/ holds photographs of the edition as actually produced: the work hung
# in two real rooms, macros of the acrylic surface and its frameless edge, and
# the piece being handled in LUMAS gloves. They take precedence over the
# renders wherever both would serve, because they are the thing itself.
STILL_GLOSS = 'Stills/5.jpg'            # the acrylic catching the light
STILL_EDGE = 'Stills/7.jpg'             # macro of the frameless edge
STILL_GLOVES = 'Stills/9.jpg'           # handled in LUMAS cotton gloves


# (output, source, target w, h, crop mode, artwork box or None)
# crop modes: 'whole' = the master as delivered; 'ratio' = a centred crop to the
# target ratio; 'centre-on-art' = a crop to the target ratio centred on the
# work; 'bottom' = pushed to the bottom of the master, which buys the most wall
# BELOW the work; 'top' = pushed to the top.
DERIVED = [
    # Not used by the page any more: both are the INPUT to bake-hero.js, which
    # renders the four finished teasers with the lockup baked in.
    # Both cuts come from the one master now, centred on the work: with no
    # type baked in there is no band to keep clear, so the only thing the crop
    # has to do is keep the work whole and let the room read around it.
    ('hero-room.jpg',           HERO_MASTER,      1672,  740, 'centre-on-art', HERO_ART_BOX),
    ('hero-room-portrait.jpg',  HERO_MASTER,       705,  941, 'centre-on-art', HERO_ART_BOX),
    ('room-02.jpg',             ROOM_KITCHEN,     1448,  965, 'centre-on-art', ROOM_KITCHEN_BOX),
    ('room-03.jpg',             ROOM_HALL,        1448,  965, 'centre-on-art', ROOM_HALL_BOX),
    ('room-04.jpg',             ROOM_LEANING,     1448,  965, 'centre-on-art', ROOM_LEANING_BOX),
    # Craft macros of the physical edition. A detail shot of the object is a
    # deliberate treatment, not a crop of the artwork: the work itself is shown
    # complete in the buy box and in every hanging.
    ('detail-acrylic.jpg',      STILL_GLOSS,      2337, 1558, 'ratio',  None),
    ('detail-edge.jpg',         STILL_EDGE,       2337, 1558, 'ratio',  None),
    ('detail-craft.jpg',        STILL_GLOVES,     2337, 1558, 'ratio',  None),
    ('detail-certificate.jpg',  CERTIFICATE,       500,  333, 'ratio',  None),
    # The gift band. 'centre-on-art' because the work sits high in this square
    # frame and a centred 3:2 crop cut 59px off its top; the guard caught it.
    ('gift-unwrap.jpg',         UNWRAP,           1254,  836, 'centre-on-art', UNWRAP_BOX),
    ('artist-portrait.jpg',     PORTRAIT,         1600, 1200, 'top',    None),
    ('artist-portrait-tall.jpg', PORTRAIT,        1100, 1650, 'centre-on-art', PORTRAIT_HEAD),
]

# ------------------------------------------------------------- placeholder set
# (filename, width, height, label, dark)
#
# None left. `290x290.jpg` in the design folder is still NOT used: its legible
# text reads "RJA59 / Limited Edition of 300 Pieces / 60 x 88 cm / Piece No.
# 01/300", a different edition, contradicting this page in four places at once.
# A certificate shot for RJA63 would still be worth having; the page states the
# signature and the certificate in the specs and the trust row instead of
# claiming them with the wrong picture.
PLACEHOLDERS = []

BONE = (244, 237, 226)
CHARCOAL = (28, 26, 24)
HAIRLINE = (199, 195, 190)
DARK = (58, 55, 51)
DARK_RULE = (72, 68, 63)
DARK_HAIRLINE = (96, 92, 86)

FONT_CANDIDATES = [
    '/System/Library/Fonts/Supplemental/Arial.ttf',
    '/System/Library/Fonts/Helvetica.ttc',
    '/Library/Fonts/Arial.ttf',
]


def load_font(size):
    for path in FONT_CANDIDATES:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default()


def fetch_artwork():
    req = urllib.request.Request(ARTWORK_URL, headers={'User-Agent': 'art-drop-build'})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read()
    im = Image.open(io.BytesIO(data)).convert('RGB')
    out = HERE / ARTWORK_OUT
    im.save(out, 'JPEG', quality=92, subsampling=0, optimize=True)
    print(f'  {ARTWORK_OUT:28s} {im.width}x{im.height}  ratio {im.width / im.height:.3f}  '
          f'{out.stat().st_size // 1024} KB   real artwork, uncropped')


def crop_box(mode, mw, mh, ratio, art):
    """Return the crop rectangle in master pixels."""
    if mode == 'whole':
        return (0, 0, mw, mh)

    # the largest rectangle of the target ratio that fits inside the master
    if mw / mh > ratio:
        ch = mh
        cw = round(mh * ratio)
    else:
        cw = mw
        ch = round(mw / ratio)

    if mode == 'top':
        return (round((mw - cw) / 2), 0, round((mw - cw) / 2) + cw, ch)

    if mode == 'bottom':
        return (round((mw - cw) / 2), mh - ch, round((mw - cw) / 2) + cw, mh)

    if mode == 'centre-on-art':
        cx = (art[0] + art[2]) / 2 * mw
        cy = (art[1] + art[3]) / 2 * mh
        x0 = min(max(0, round(cx - cw / 2)), mw - cw)
        y0 = min(max(0, round(cy - ch / 2)), mh - ch)
        return (x0, y0, x0 + cw, y0 + ch)

    # 'ratio' — centred
    return (round((mw - cw) / 2), round((mh - ch) / 2),
            round((mw - cw) / 2) + cw, round((mh - ch) / 2) + ch)


def derive(name, src, tw, th, mode, art):
    path = DESIGN / src
    if not path.exists():
        sys.exit(f'master not found: {path}')
    im = Image.open(path).convert('RGB')
    mw, mh = im.size
    box = crop_box(mode, mw, mh, tw / th, art)

    if art is not None:
        ax0, ay0, ax1, ay1 = (art[0] * mw, art[1] * mh, art[2] * mw, art[3] * mh)
        if not (box[0] <= ax0 and box[1] <= ay0 and box[2] >= ax1 and box[3] >= ay1):
            sys.exit(f'{name}: the crop {box} would cut the work '
                     f'({ax0:.0f},{ay0:.0f})-({ax1:.0f},{ay1:.0f}) out of {mw}x{mh}. '
                     f'Never crop the artwork.')

    im = im.crop(box)
    if im.size != (tw, th):
        im = im.resize((tw, th), Image.LANCZOS)
    out = HERE / name
    im.save(out, 'JPEG', quality=86, subsampling=0, optimize=True)

    note = {'whole': 'as delivered', 'ratio': 'centred crop',
            'centre-on-art': 'crop centred on the work', 'top': 'top-aligned crop',
            'bottom': 'bottom-aligned crop'}[mode]
    print(f'  {name:28s} {tw}x{th}  ratio {tw / th:.3f}  '
          f'{out.stat().st_size // 1024} KB   {note} of {src[:34]}')


def draw_placeholder(name, w, h, label, dark=False):
    ground = DARK if dark else BONE
    ink = BONE if dark else CHARCOAL
    sub = HAIRLINE if dark else (90, 87, 82)
    rule = DARK_RULE if dark else (236, 228, 215)
    edge = DARK_HAIRLINE if dark else HAIRLINE

    im = Image.new('RGB', (w, h), ground)
    d = ImageDraw.Draw(im)

    inset = max(10, round(min(w, h) * 0.025))
    d.rectangle([inset, inset, w - inset - 1, h - inset - 1], outline=edge, width=2)

    step = max(60, round(min(w, h) / 10))
    for x in range(-h, w, step):
        d.line([(x, h - inset), (x + h, inset)], fill=rule, width=1)

    size = max(18, round(min(w, h) * 0.045))
    font = load_font(size)
    small = load_font(max(13, round(size * 0.62)))

    dims = f'{w} x {h} px'
    lb = d.textbbox((0, 0), label, font=font)
    db = d.textbbox((0, 0), dims, font=small)
    gap = round(size * 0.7)
    total = (lb[3] - lb[1]) + gap + (db[3] - db[1])
    y = (h - total) / 2

    d.text(((w - (lb[2] - lb[0])) / 2 - lb[0], y - lb[1]), label, font=font, fill=ink)
    d.text(((w - (db[2] - db[0])) / 2 - db[0], y + (lb[3] - lb[1]) + gap - db[1]),
           dims, font=small, fill=sub)

    out = HERE / name
    im.save(out, 'JPEG', quality=80, optimize=True)
    print(f'  {name:28s} {w}x{h}  ratio {w / h:.3f}  {out.stat().st_size // 1024} KB   PLACEHOLDER')


# room-01 was Stills/1: the work on a bare wall, no room around it and no
# light to speak of. Dropped 07.12.2026 with the second image delivery —
# the rail is about the work in a home, and three frames now do that.
RETIRED = ['room-01.jpg', 'room-05.jpg', 'detail-signature.jpg']


def main():
    print('Artwork')
    try:
        fetch_artwork()
    except Exception as exc:                                  # noqa: BLE001
        sys.exit(f'could not fetch {ARTWORK_URL}: {exc}')

    print('\nDelivered (design folder, 01.12.2026)')
    for entry in DERIVED:
        derive(*entry)

    if PLACEHOLDERS:
        print('\nStill missing')
        for entry in PLACEHOLDERS:
            draw_placeholder(*entry)

    produced = {ARTWORK_OUT} | {d[0] for d in DERIVED} | {p[0] for p in PLACEHOLDERS}
    clash = sorted(produced & set(RETIRED))
    if clash:
        sys.exit(f'these names are produced AND retired: {clash}')
    gone = []
    for name in RETIRED:
        p = HERE / name
        if p.exists():
            p.unlink()
            gone.append(name)
    if gone:
        print('\nRetired: ' + ', '.join(gone))

    print(f'\n{len(produced)} files in {HERE}')
    print('Placeholders: ' + (', '.join(p[0] for p in PLACEHOLDERS) if PLACEHOLDERS else 'none'))


if __name__ == '__main__':
    main()
