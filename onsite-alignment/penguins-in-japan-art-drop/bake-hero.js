/**
 * Bake the hero lockup INTO the hero images.
 *
 *     node bake-hero.js && python3 check-baked-hero.py
 *
 * This is what moving to the PIM changes about the hero. Read from PIM Live
 * 07.12.2026, blocks 82 (`artdrop`) and 186 (`artdrop-ende`):
 *
 *   - the teaser carries NO text drawn over it. The type is part of the asset
 *     the design team delivers, so the page stops drawing a lockup over a CSS
 *     scrim and ships finished graphics instead;
 *   - it sits in `.row > .col-md-12`, i.e. container width, not full bleed;
 *   - the buy block serves four cuts, 1920x850 / 1220x686 / 900x506 /
 *     500x667, the last one portrait. ANNOUNCE and PUBLIC share them: the
 *     block's `artdrop` flag only switches the countdown label and whether the
 *     teaser is a link;
 *   - ENDED is a different block with a different asset — a shorter banner,
 *     1920x600 / 1220x450 / 900x400 / 500x320, landscape at every size — and
 *     the words "the drop is over" are real markup underneath it, not part of
 *     the picture. So the ended lockup here is the artist's name only.
 *
 * Rendering in a browser rather than with an image library is deliberate: it
 * is the only way to set the type in the real licensed Utile Display, and it
 * keeps the scrim and its horizontal mask exactly as they were measured on the
 * CSS version, so the contrast work survives the move. Three renders are made
 * per target — the finished file, the same crop with the scrim but no type,
 * and the bare photograph — so check-baked-hero.py can measure the ground
 * behind each line and the darkening over the artwork from real pixels.
 */
const path = require('path');
const fs = require('fs');
const E2E = path.resolve('/Users/nicolatracey/LUMAS ART Dropbox/Nicola Tracey/Mac (2)/Desktop/CODE/lumassprykerng/tests/e2e/node_modules/@playwright/test');
const { chromium } = require(E2E);
const LAUNCH = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};

const HERE = __dirname;
const SCRATCH = path.join(HERE, '.bake');

/* The measured artwork box of each source, as fractions of it. Same numbers
 * the page's setHeroCrop() used before the type moved into the asset. */
const LANDSCAPE = { file: 'hero-room.jpg', w: 1448, h: 815,
  art: { left: 0.478, top: 0.195, right: 0.785, bottom: 0.615 } };
const PORTRAIT  = { file: 'hero-room-portrait.jpg', w: 922, h: 1229,
  art: { left: 0.115, top: 0.106, right: 0.855, bottom: 0.522 } };

const INK = '#F4EDE2';

/* Type is sized per asset so it LANDS at the intended size once the asset is
 * displayed. An image scales with its container, so there is no single
 * rendered size to design for; check-baked-hero.py therefore holds every line
 * to the 4.5:1 small-text bar rather than the 3:1 large-text one. */
const BUY = [
  { name: 'hero-1920x850.jpg', w: 1920, h: 850, src: LANDSCAPE, eyebrow: 38, title: 113, pad: 76, gap: 28 },
  { name: 'hero-1220x686.jpg', w: 1220, h: 686, src: LANDSCAPE, eyebrow: 24, title: 72,  pad: 48, gap: 18 },
  { name: 'hero-900x506.jpg',  w: 900,  h: 506, src: LANDSCAPE, eyebrow: 20, title: 56,  pad: 38, gap: 14 },
  { name: 'hero-500x667.jpg',  w: 500,  h: 667, src: PORTRAIT,  eyebrow: 24, title: 52,  pad: 32, gap: 16, phone: true },
];
/* The ended banner is short, so it carries two lines, not four. That is the
 * live block's own split: its teaser says only ART DROP, and the headline
 * sits in an <h1> below it. */
const ENDED = [
  { name: 'hero-ende-1920x600.jpg', w: 1920, h: 600, src: LANDSCAPE, eyebrow: 34, title: 96, pad: 68, gap: 24 },
  { name: 'hero-ende-1220x450.jpg', w: 1220, h: 450, src: LANDSCAPE, eyebrow: 22, title: 62, pad: 44, gap: 16 },
  { name: 'hero-ende-900x400.jpg',  w: 900,  h: 400, src: LANDSCAPE, eyebrow: 19, title: 50, pad: 34, gap: 13 },
  { // The shortest cut of all: the work's base sits 197px down, and a phone
    // cut carries no horizontal mask, so the band may only have the 115px
    // below it. The type is set smaller here so the whole lockup fits inside
    // the gradient's strong stretch rather than trailing into its fade.
    name: 'hero-ende-500x320.jpg',  w: 500,  h: 320, src: LANDSCAPE, eyebrow: 14, title: 34, pad: 22, gap: 9,  phone: true },
];

/* Mixed case, not caps. The Website chapter is explicit for the designed image
 * surfaces of the site: "All caps is NEVER permitted, not even for single
 * words; the only exception is the brand name LUMAS." It writes that for the
 * homepage teaser carousel, and this is a campaign hero rather than a carousel
 * slide, but it is the same kind of surface and the rule costs nothing here. */
const COPY = {
  de: { suffix: '', lang: 'de',
        buy: ['Art Drop', 'Robert Jahns', 'Nur zwei Tage', '21.–22. Dezember'],
        ended: ['Art Drop', 'Robert Jahns'] },
  en: { suffix: '-en', lang: 'en',
        buy: ['Art Drop', 'Robert Jahns', 'Only two days', '21–22 December'],
        ended: ['Art Drop', 'Robert Jahns'] },
};

/* Where the work's own centre should sit in the frame. The clamps below still
 * win: the work is never cropped, whatever this asks for. */
const ALIGN = 0.5;

function objectPositionY(t) {
  const { w: nw, h: nh, art } = t.src;
  const scale = Math.max(t.w / nw, t.h / nh);
  const visible = Math.min(nh, t.h / scale);
  const cropped = nh - visible;
  if (cropped <= 0.5) return 50;
  const inset = 0.02;
  const top = (art.top - inset) * nh;
  const bottom = (art.bottom + inset) * nh;
  const upper = Math.min(1, Math.max(0, top / cropped));
  const lower = Math.min(1, Math.max(0, (bottom - visible) / cropped));
  const wanted = ((art.top + art.bottom) / 2 * nh - ALIGN * visible) / cropped;
  const py = upper >= lower ? Math.min(upper, Math.max(lower, wanted))
    : Math.min(1, Math.max(0, ((top + bottom) / 2 - visible / 2) / cropped));
  return +(py * 100).toFixed(2);
}

/* Where the artwork lands in the finished file, in its pixels. The same cover
 * maths the browser does, so the checker can look exactly there. */
function artworkRect(t) {
  const { w: nw, h: nh, art } = t.src;
  const scale = Math.max(t.w / nw, t.h / nh);
  const offY = -(objectPositionY(t) / 100) * (nh * scale - t.h);
  const offX = -0.5 * (nw * scale - t.w);
  return [art.left * nw * scale + offX, art.top * nh * scale + offY,
          art.right * nw * scale + offX, art.bottom * nh * scale + offY].map(Math.round);
}

/* The band is derived from the lockup, not picked, and so are the mask stops.
 *
 * Two rounds of measurement produced these. First: a fixed 56% ramp put the
 * eyebrow at 1920 where the gradient had faded to a fifth of its strength,
 * against a sunlit window, at 2.40:1. Second: sizing the band to the lockup
 * fixed the contrast but left the fades too SHORT — a 10%-of-band top edge and
 * a 3%-of-width side edge, which together drew a soft-edged rectangle over the
 * door and the paper star. A scrim may not read as a shape.
 *
 * So both fades are long now. The vertical one holds to 70% of the band and
 * takes the remaining 30% to die: 184px at 1920 rather than 51px. The
 * horizontal one is full strength out to the lockup's own right edge and gone
 * by the artwork's left edge, which the geometry hands us — 279px of fade at
 * 1920 rather than 58px. Neither has an edge left to see, and the artwork
 * still carries nothing.
 *
 * Line heights are computed rather than measured because the band has to be
 * known before the page is rendered; the 1.45 headroom covers the difference
 * and gives the ramp room to fade. */
function lockupHeight(t, lines) {
  const h = lines.map((_, i) => i === 1 ? Math.round(t.title * 1.02)
                                        : Math.round(t.eyebrow * 1.3));
  return h.reduce((a, b) => a + b, 0) + t.gap * (lines.length - 1);
}

function bandPx(t, lines) {
  let band = Math.round((t.pad + lockupHeight(t, lines)) * 1.45);
  if (t.phone) {
    // No room for a horizontal fade on a phone-shaped cut, so the band must
    // stop above the artwork's base instead.
    const artBottom = artworkRect(t)[3];
    band = Math.min(band, Math.max(0, t.h - artBottom - 8));
  }
  return Math.min(band, Math.round(t.h * 0.86));
}

/* `reach` is the lockup's measured right edge in file pixels, from the first
 * pass. Until it exists the mask is a safe guess that only has to be wide
 * enough to render the type for measuring. */
function scrimCss(t, lines, reach) {
  const band = bandPx(t, lines);
  const ramp = `height:${band}px;background:linear-gradient(to top,`
             + 'rgba(20,19,17,.78) 0%,rgba(20,19,17,.62) 70%,rgba(20,19,17,0) 100%)';
  if (t.phone) return ramp;
  const artLeft = artworkRect(t)[0];
  const full = ((reach || t.w * 0.33) / t.w * 100).toFixed(1);
  const gone = (artLeft / t.w * 100).toFixed(1);
  const mask = `linear-gradient(to right,#000 0%,#000 ${full}%,rgba(0,0,0,0) ${gone}%)`;
  return `${ramp};-webkit-mask-image:${mask};mask-image:${mask}`;
}

/* mode: 'full' the delivered file · 'scrim' the ground the type sits on ·
 * 'photo' the bare crop, for the darkening comparison. */
function page(t, lines, lang, mode, reach) {
  const py = objectPositionY(t);
  // Each line's text is wrapped in a span so the reported rect is tight to the
  // glyphs. A block-level rect would run the full column width, and the
  // checker would then sample photograph the type never touches.
  const type = lines
    .map((text, i) => `    <p class="${i === 1 ? 'nm' : 'eb'}"><span>${text}</span></p>`)
    .join('\n');
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@300;400;700&display=swap" rel="stylesheet">
<link href="lumas-fonts.css" rel="stylesheet">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{background:#1C1A18}
  #stage{position:relative;width:${t.w}px;height:${t.h}px;overflow:hidden}
  #stage img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;
    object-position:50% ${py}%}
  #scrim{position:absolute;left:0;right:0;bottom:0;${scrimCss(t, lines, reach)};pointer-events:none}
  #lock{position:absolute;left:${t.pad}px;right:${t.pad}px;bottom:${t.pad}px;color:${INK}}
  #lock p + p{margin-top:${t.gap}px}
  #lock span{display:inline-block}
  .eb{font-family:'Helvetica Now Display','Archivo',sans-serif;font-weight:700;
      font-size:${t.eyebrow}px;letter-spacing:.02em;line-height:1.3}
  .nm{font-family:'UtileDisplay','Utile Display',Georgia,serif;font-weight:400;
      font-size:${t.title}px;line-height:1.02;letter-spacing:-.015em}
</style></head><body>
<div id="stage">
  <img src="${t.src.file}" width="${t.src.w}" height="${t.src.h}">
  ${mode === 'photo' ? '' : '<div id="scrim"></div>'}
  ${mode === 'full' ? `<div id="lock">\n${type}\n  </div>` : ''}
</div></body></html>`;
}

async function shoot(browser, t, lines, lang, mode, out, reach) {
  const tmp = path.join(HERE, '.bake-tmp.html');
  fs.writeFileSync(tmp, page(t, lines, lang, mode, reach), 'utf8');
  const p = await browser.newPage({ viewport: { width: t.w, height: t.h }, deviceScaleFactor: 1 });
  await p.goto('file://' + tmp, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(400);
  await (await p.$('#stage')).screenshot({ path: out, type: 'jpeg', quality: 86 });
  const rects = mode !== 'full' ? null
    : await p.evaluate(() => [...document.querySelectorAll('#lock span')].map(el => {
        const b = el.getBoundingClientRect();
        return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)];
      }));
  await p.close();
  fs.unlinkSync(tmp);
  return rects;
}

(async () => {
  const browser = await chromium.launch(LAUNCH);
  fs.rmSync(SCRATCH, { recursive: true, force: true });
  fs.mkdirSync(SCRATCH, { recursive: true });

  const report = { ink: INK, files: {} };

  for (const [set, targets] of [['buy', BUY], ['ended', ENDED]]) {
    for (const t of targets) {
      // The references are rendered once per target, through the same codec at
      // the same quality as the delivered file, so the comparison measures the
      // scrim and the type rather than JPEG noise.
      // Pass one, thrown away: the mask has to start where the type ends, and
      // only a render knows where that is. The widest language wins, so both
      // cuts of a size carry the same mask and the same picture behind it.
      const probe = path.join(SCRATCH, 'probe-' + t.name);
      let reach = 0;
      for (const L of Object.values(COPY)) {
        const r = await shoot(browser, t, L[set], L.lang, 'full', probe);
        reach = Math.max(reach, ...r.map(b => b[2]));
      }

      await shoot(browser, t, COPY.de[set], 'de', 'scrim', path.join(SCRATCH, 'scrim-' + t.name), reach);
      await shoot(browser, t, COPY.de[set], 'de', 'photo', path.join(SCRATCH, 'photo-' + t.name), reach);

      for (const L of Object.values(COPY)) {
        const out = t.name.replace('.jpg', L.suffix + '.jpg');
        const rects = await shoot(browser, t, L[set], L.lang, 'full', path.join(HERE, out), reach);
        report.files[out] = {
          lines: rects,
          artwork: artworkRect(t),
          scrim: '.bake/scrim-' + t.name,
          photo: '.bake/photo-' + t.name,
        };
        const kb = Math.round(fs.statSync(path.join(HERE, out)).size / 1024);
        console.log(`  ${out.padEnd(26)} ${t.w}x${t.h}  crop 50% ${objectPositionY(t)}%  ${kb} KB`);
      }
    }
  }

  await browser.close();
  fs.writeFileSync(path.join(HERE, 'hero-bake-report.json'), JSON.stringify(report, null, 2));
  console.log('\n  Type is baked in. Run check-baked-hero.py, then replace these with');
  console.log("  the design team's own files at the same eight sizes.\n");
})();
