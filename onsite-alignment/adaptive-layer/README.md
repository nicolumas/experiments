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
| `layer/al-home.js` | homepage: one slim "Weiter mit …" row above the stage (returning visitors) |
| `layer/al-listing.js` | listings lean: first 4 fixed, max 12 places up, re-flows production's masonry columns |
| `layer/al-pdp.js` | artwork page: production's carousel markup above "Weitere Werke von …" (returning/comparing = "Zuletzt angesehen", exploring = "In diese Richtung") + one line under the buy box |
| `layer/al-inspector.js` | demo panel (hidden inside the overview's phone frames) |

URL switches: `?al-preset=new|exploring|evaluating|returning|decided`, `?al-arm=A|B`, `?al-mark`, `?mm-ns=<name>` (separate storage per preview).
Limits: only the captured pages are browsable; other shop links open live lumas.de. The profile lives in localStorage here; production reads a server cookie.

Design rule (owner, 1 Dec 2026): adapt the modules the page already has before adding anything; one line before one card; nothing around the buy box.
