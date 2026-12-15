# UI Theme: Mix (light + dark)

> Design note for Second Level's visual system, December 2026. It replaced Liquid Glass
> ([`ui-theme-liquid-glass.md`](ui-theme-liquid-glass.md), kept for its history). Pairs with
> [`../../ARCHITECTURE.md`](../../ARCHITECTURE.md) (where the code lives) and
> [`../../CLAUDE.md`](../../CLAUDE.md) (product spec and design principles).

Last updated: 2026-12-10

---

## What it is

**Mix** is shadcn/ui's surfaces and type with Tremor-style data parts: solid cards with a
hairline border on a near-black (dark) or near-white (light) page, neutral zinc greys,
**Geist** and **Geist Mono**, 8px controls, and a faint green glow at the top of the page.
Nate picked it in December 2026 from five rounds of mockups, the last of them the live
site restyled page by page (https://claude.ai/artifact/44Sycmvc2XxHwXAfgqRo1H).

It is a change of **material**, not of data: every chart, the percentile scale, the finish
bands, the series and position colours, team colours and the green accent are exactly what
they were. Two themes as before, dark by default, toggled from the header and kept in
`localStorage` (`gridiron.theme`).

## Where it lives

- `frontend/src/index.css`: the tokens for both themes and the shared surface classes.
  The classes kept their Liquid Glass names (`.glass-card`, `.glass-pill`, `.glass-input`,
  `.glass-popover`, `.glass-header`, about 240 uses); only what they draw changed.
- `frontend/tailwind.config.js`: `font-sans` is Geist, `font-mono` is Geist Mono.
- `frontend/index.html`: the Google Fonts link, and the toolbar colour (mirrored in
  `hooks/useTheme.js`).
- Six chart files name a font directly, because an SVG or canvas cannot read a Tailwind
  class: `utils/exportImage.js`, `home/BroadcastField.jsx`, `game/GameCharts.jsx`,
  `explore/QueryResultsImage.jsx`, `team/PassDepthField.jsx`, `team/RunLaneColumns.jsx`.

## The rules

| Thing | Dark | Light |
| --- | --- | --- |
| Page `--bg` | `#08080a` | `#fafafa` |
| Card `--surface` | `#0e0e11` | `#ffffff` |
| Inside a card `--surface-2` | `#17171b` (a shade lighter) | `#f4f4f5` (a shade greyer) |
| Edge `--border` | `#1f1f24` | `#e4e4e7` |
| Text `--fg` / `--muted` / `--faint` | `#fafafa` / `#a1a1aa` / `#71717a` | `#09090b` / `#71717a` / `#8e8e98` |

- **Cards are opaque.** No `backdrop-filter` on a card any more, only on the sticky header
  (a 12px blur over 82% of the page colour). A card still sets `isolation: isolate`, so it
  stays its own stacking context as the frosted card was, and a sticky table header inside
  one cannot paint over the site header. Popovers are still portalled to `document.body`.
- **Corners:** cards 14px (`--radius`), popovers 12px, buttons, pills, chips and fields
  8px (`rounded-lg`), a segmented track 10px with 6px tabs inside it (`rounded-md`).
  **Anything you click is 8px; anything round is round because it is a shape**: headshots,
  dots, progress bars, toggles, the open "as if" bubble, count badges and status tags.
- **`--surface-2` means "inside a card", not "raised".** In light it is greyer than the
  card, so a tile on the page itself (the Schedule's game cards) takes `bg-surface`.
- **The primary button is ink** (`.btn-accent`: `--fg` on `--bg`), shadcn's default, so
  the green stays for meaning (active, good, the brand) rather than for "press me".
- **Fields take the card fill** (`.glass-input`), not transparent, because a field also sits
  on banners and charts.

## Contrast

Measured on the live pages before the build: the weakest finish chip went from 4.6:1 to
5.4:1 in dark and from 4.9:1 to 5.8:1 in light, because a tint now sits on a solid card
rather than glass. Light `--muted` is 4.8:1 on the card (it was 7.5:1 with the old
`#4a5568`), so secondary text reads softer but still passes AA. Light `--faint` is for
labels and axis ticks, not sentences.

## Not covered by the theme

- **The tweet kit** (`tools/tweetkit`) has its own copy of the colours and embeds Inter and
  JetBrains Mono so an exported PNG can draw text. It still looks like Liquid Glass until it
  is changed on its own.
- **The wordmark's tracking** in `components/Brand.jsx` is solved from the font's measured
  width (`WORDMARK_BASE_EM`). A font change means measuring it again.
