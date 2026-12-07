/**
 * Cut the eight hero graphics the PIM blocks ask for.
 *
 *     node bake-hero.js && python3 check-baked-hero.py
 *
 * Read from PIM Live 07.12.2026, blocks 82 (`artdrop`) and 186 (`artdrop-ende`):
 *
 *   - the buy block serves four cuts, 1920x850 / 1220x686 / 900x506 /
 *     500x667, the last one portrait. ANNOUNCE and PUBLIC share them: the
 *     block's `artdrop` flag only switches the countdown label and whether the
 *     teaser is a link;
 *   - ENDED is a different block with a different asset — a shorter banner,
 *     1920x600 / 1220x450 / 900x400 / 500x320, landscape at every size.
 *
 * NO TYPE IS BAKED IN. The lockup used to be rendered into these files, which
 * meant the type's contrast was a property of the delivered JPEG. On this
 * motif no position cleared WCAG AA without a scrim over the photograph, and a
 * scrim was not wanted, so the words have been taken out of the hero until the
 * design team supplies either a motif with a calm dark zone or finished
 * graphics of their own. The page's own markup still carries the campaign
 * wording in the buy box and the headline.
 *
 * What the script still does is the part that cannot be eyeballed: picking the
 * vertical crop for each target so the whole work stays in frame at every one
 * of the eight sizes. Rendering in a browser keeps that maths identical to the
 * `object-fit: cover` the page would do itself.
 */
const path = require('path');
const fs = require('fs');
const E2E = path.resolve('/Users/nicolatracey/LUMAS ART Dropbox/Nicola Tracey/Mac (2)/Desktop/CODE/lumassprykerng/tests/e2e/node_modules/@playwright/test');
const { chromium } = require(E2E);
const LAUNCH = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};

const HERE = __dirname;

/* The measured artwork box of each source, as fractions of it. */
const LANDSCAPE = { file: 'hero-room.jpg', w: 1448, h: 815,
  art: { left: 0.478, top: 0.195, right: 0.785, bottom: 0.615 } };
const PORTRAIT  = { file: 'hero-room-portrait.jpg', w: 922, h: 1229,
  art: { left: 0.115, top: 0.106, right: 0.855, bottom: 0.522 } };

const BUY = [
  { name: 'hero-1920x850.jpg', w: 1920, h: 850, src: LANDSCAPE },
  { name: 'hero-1220x686.jpg', w: 1220, h: 686, src: LANDSCAPE },
  { name: 'hero-900x506.jpg',  w: 900,  h: 506, src: LANDSCAPE },
  { name: 'hero-500x667.jpg',  w: 500,  h: 667, src: PORTRAIT  },
];
const ENDED = [
  { name: 'hero-ende-1920x600.jpg', w: 1920, h: 600, src: LANDSCAPE },
  { name: 'hero-ende-1220x450.jpg', w: 1220, h: 450, src: LANDSCAPE },
  { name: 'hero-ende-900x400.jpg',  w: 900,  h: 400, src: LANDSCAPE },
  { name: 'hero-ende-500x320.jpg',  w: 500,  h: 320, src: LANDSCAPE },
];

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
 * maths the browser does, so a checker can look exactly there. */
function artworkRect(t) {
  const { w: nw, h: nh, art } = t.src;
  const scale = Math.max(t.w / nw, t.h / nh);
  const offY = -(objectPositionY(t) / 100) * (nh * scale - t.h);
  const offX = -0.5 * (nw * scale - t.w);
  return [art.left * nw * scale + offX, art.top * nh * scale + offY,
          art.right * nw * scale + offX, art.bottom * nh * scale + offY].map(Math.round);
}

function page(t) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{background:#1C1A18}
  #stage{position:relative;width:${t.w}px;height:${t.h}px;overflow:hidden}
  #stage img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;
    object-position:50% ${objectPositionY(t)}%}
</style></head><body>
<div id="stage"><img src="${t.src.file}" width="${t.src.w}" height="${t.src.h}"></div>
</body></html>`;
}

async function shoot(browser, t, out) {
  const tmp = path.join(HERE, '.bake-tmp.html');
  fs.writeFileSync(tmp, page(t), 'utf8');
  const p = await browser.newPage({ viewport: { width: t.w, height: t.h }, deviceScaleFactor: 1 });
  await p.goto('file://' + tmp, { waitUntil: 'load' });
  await p.waitForTimeout(200);
  await (await p.$('#stage')).screenshot({ path: out, type: 'jpeg', quality: 86 });
  await p.close();
  fs.unlinkSync(tmp);
}

(async () => {
  const browser = await chromium.launch(LAUNCH);
  // `lines: []` is the claim the checker reads: these files carry no type.
  const report = { ink: null, files: {} };

  for (const t of [...BUY, ...ENDED]) {
    await shoot(browser, t, path.join(HERE, t.name));
    report.files[t.name] = { lines: [], artwork: artworkRect(t) };
    const kb = Math.round(fs.statSync(path.join(HERE, t.name)).size / 1024);
    console.log(`  ${t.name.padEnd(26)} ${t.w}x${t.h}  crop 50% ${objectPositionY(t)}%  ${kb} KB`);
  }

  await browser.close();
  fs.writeFileSync(path.join(HERE, 'hero-bake-report.json'), JSON.stringify(report, null, 2));
  console.log('\n  Eight cuts, photograph only. One set serves both languages.\n');
})();
