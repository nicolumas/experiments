#!/usr/bin/env python3
"""Judge the finished hero graphics, not the page that shows them.

    node bake-hero.js && python3 check-baked-hero.py

Replaces check-hero-scrim.py. That script measured a CSS scrim the page drew
over a photograph; the PIM set-up bakes the lockup into the asset, so there is
nothing left in the page to measure. The two things that mattered are
unchanged, and both are now properties of the delivered file:

  1. Every line of type clears WCAG AA against the pixels actually behind it.
     The ink is the brand ivory the lockup is set in. The ground is read from
     the scrim-only render of the same crop, inside the line's own glyph box,
     at the 95th percentile — the brightest thing the type has to survive, not
     the average.

     The bar is 4.5:1, not the 3:1 large-text bar the CSS version used. An
     image scales with its container, so one file is shown at many sizes: the
     500x667 cut is 272px wide in a 320px window and 711px wide in a 759px
     one, which puts its 24px lines anywhere from 13px to 34px. There is no
     single rendered size to claim "large text" for, so the strict bar applies.

  2. No darkening lands on the artwork. bake-hero.js renders a control of each
     crop with no scrim and no type, so this is a pixel comparison inside the
     measured artwork rect rather than a model of the gradient.

Reads hero-bake-report.json, which bake-hero.js writes. Exits non-zero if any
line misses 4.5:1, or if the artwork is darkened beyond codec noise.

As of 07.12.2026 nothing is baked in: no motif on hand put ivory type over
4.5:1 anywhere without a scrim, and a scrim was not wanted, so the hero is a
photograph and the campaign wording lives in the page's own markup. The report
then carries an empty `lines` list per file and this script says so rather than
passing quietly. Everything below is kept for when a lockup comes back.
"""
import json
import pathlib
import sys

try:
    from PIL import Image
except ImportError:
    sys.exit('check-baked-hero.py needs Pillow:  python3 -m pip install Pillow')

HERE = pathlib.Path(__file__).parent
REPORT = HERE / 'hero-bake-report.json'

AA = 4.5                # see the docstring: the asset is shown at many sizes
ART_TOLERANCE = 0.5     # per-cent mean darkening; the tail is allowed 4x that


def srgb_to_lin(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def luminance(px):
    r, g, b = px[:3]
    return 0.2126 * srgb_to_lin(r) + 0.7152 * srgb_to_lin(g) + 0.0722 * srgb_to_lin(b)


def contrast(a, b):
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)


def clamp_box(box, img):
    x0, y0, x1, y1 = box
    return (max(0, x0), max(0, y0), min(img.width, x1), min(img.height, y1))


def ground_under(scrim, box):
    """The brightest ground the glyphs have to sit on, p95 inside their box."""
    x0, y0, x1, y1 = clamp_box(box, scrim)
    if x1 - x0 < 2 or y1 - y0 < 2:
        return None
    lums = sorted(luminance(p) for p in scrim.crop((x0, y0, x1, y1)).convert('RGB').getdata())
    return lums[int(len(lums) * 0.95)]


def artwork_darkening(final, photo, box):
    """Mean and p99 darkening inside the artwork, in per cent.

    A scrim is a uniform multiply, so it shows in the MEAN. The tail is read at
    p99 rather than at the single worst pixel: both files are JPEGs at the same
    quality, but one carries a scrim and type and one does not, so the encoder
    still allocates bits slightly differently and a few pixels swing either way.
    """
    x0, y0, x1, y1 = clamp_box(box, final)
    a = final.crop((x0, y0, x1, y1)).convert('RGB')
    b = photo.crop((x0, y0, x1, y1)).convert('RGB')
    drops = sorted((1 - (x / y)) * 100
                   for x, y in zip((luminance(p) for p in a.getdata()),
                                   (luminance(p) for p in b.getdata()))
                   if y > 0.02)
    if not drops:
        return 0.0, 0.0
    return drops[int(len(drops) * 0.99)], sum(drops) / len(drops)


def main():
    if not REPORT.exists():
        sys.exit(f'{REPORT.name} is missing. Run:  node bake-hero.js')
    report = json.loads(REPORT.read_text())
    files = report['files']

    # The heroes carry no type at the moment, so there is no contrast to
    # measure and nothing is laid over the artwork. Saying so is the honest
    # result: a silent pass would read exactly like a checked one. The
    # machinery below stays for when a lockup is baked in again.
    if not any(info.get('lines') for info in files.values()):
        print('\n  BAKED HERO — nothing is baked in')
        print(f'  {len(files)} files, photograph only: no type, no scrim, '
              'so there is no contrast to measure.')
        missing = [name for name in files if not (HERE / name).exists()]
        for name in files:
            if (HERE / name).exists():
                im = Image.open(HERE / name)
                print(f'    {name:28s} {im.width}x{im.height}')
        if missing:
            print('  FAILED: missing ' + ', '.join(missing) + ' — re-run bake-hero.js\n')
            return 1
        print()
        return 0

    ink_hex = report['ink'].lstrip('#')
    ink = luminance(tuple(int(ink_hex[i:i + 2], 16) for i in (0, 2, 4)))

    print(f'\n  BAKED HERO — the type is in the asset, so the asset is measured')
    print(f'  ink {report["ink"]} (luminance {ink:.3f}) · bar {AA}:1 · '
          f'{len(files)} files')
    print('  ' + '=' * 72)

    failures = []
    for name, info in files.items():
        path, scrim_path, photo_path = (HERE / name, HERE / info['scrim'], HERE / info['photo'])
        missing = [p.name for p in (path, scrim_path, photo_path) if not p.exists()]
        if missing:
            failures.append(f'{name}: missing {", ".join(missing)} — re-run bake-hero.js')
            continue

        final, scrim, photo = Image.open(path), Image.open(scrim_path), Image.open(photo_path)
        print(f'\n  {name}  ({final.width}x{final.height})')

        for i, box in enumerate(info['lines'], 1):
            ground = ground_under(scrim, box)
            if ground is None:
                failures.append(f'{name}: line {i} has no measurable box')
                print(f'      line {i}: NO BOX')
                continue
            ratio = contrast(ink, ground)
            ok = ratio >= AA
            if not ok:
                failures.append(f'{name}: line {i} is {ratio:.2f}:1, needs {AA}:1')
            print(f'      line {i}: {ratio:5.2f}:1  {"OK  " if ok else "FAIL"}'
                  f'  (ground p95 {ground:.3f}, box {box[2] - box[0]}x{box[3] - box[1]})')

        p99, mean = artwork_darkening(final, photo, info['artwork'])
        ok = mean <= ART_TOLERANCE and p99 <= ART_TOLERANCE * 4
        if not ok:
            failures.append(f'{name}: {mean:.2f}% mean / {p99:.2f}% p99 darkening on the artwork')
        print(f'      artwork: mean {mean:5.2f}%, p99 {p99:5.2f}%  '
              f'{"OK  — the work carries no scrim" if ok else "FAIL"}')

    print('\n  ' + '=' * 72)
    if failures:
        print('  FAILED:')
        for f in failures:
            print(f'    - {f}')
        print()
        return 1
    print(f'  All {len(files)} baked heroes clear {AA}:1 and leave the artwork untouched.\n')
    return 0


if __name__ == '__main__':
    sys.exit(main())
