# Adaptive lumas.de: proof of concept (1 Dec 2026)

Spec: `docs/superpowers/specs/2026-11-26-adaptive-layer-design.md` (lumassprykerng, worktree jovial-grothendieck-a8906e).
Built on the static capture of the messy-middle prototype (same pages, production CSS/JS untouched); the layer is additive.

Start: `index.html` (overview with phone previews and persona links). Every shop page carries a demo panel bottom left:
today vs adaptive, preferences consent, personas, outline what adapts.

| File | Role |
|---|---|
| `layer/mm-core.js` | shared helpers from messy-middle; `remember()` now stops without consent |
| `layer/al-catalog.js` | 169 works from the captured listings (artist, topic, colours, price, image) |
| `layer/al-profile.js` | stands in for the `lm_profile` cookie: views, configured flag, interests; spec mode rules; arm A/B; consent; presets |
| `layer/mm-return.js` | homepage "Willkommen zurück" card (returning visitors) |
| `layer/mm-works.js` | desktop header entry + "Zuletzt angesehen" panel; listing strip removed; exposes `MM.openWorks` |
| `layer/al-listing.js` | listings lean: first 4 fixed, max 12 places up, re-flows production's masonry columns |
| `layer/al-pdp.js` | artwork page: exploring = "In diese Richtung", evaluating = "Deine Auswahl im Vergleich", phone "Deine Werke" |
| `layer/al-inspector.js` | demo panel (hidden inside the overview's phone frames) |

URL switches: `?al-preset=new|exploring|evaluating|returning|decided`, `?al-arm=A|B`, `?al-mark`, `?mm-ns=<name>` (separate storage per preview).
Limits: only the captured pages are browsable; other shop links open live lumas.de. The profile lives in localStorage here; production reads a server cookie.
