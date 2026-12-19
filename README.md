# Living planet

A whole planet simulated live in the browser. Plates drift and build mountains, ocean currents and climate shift, and simple game-like ecosystems spread across land and sea. Peoples with their own languages, faiths and rulers rise, trade, fight and collapse. They leave ruins that later civilisations dig up, and some reach space. A storyteller paces the drama.

The core is a world you can question. Every event records what caused it, across layers: shifting currents lead to failed rains, then to shrinking forests or a famine. You can test any cause: the world replays the same stretch of history with that cause and without it, then tells you whether it mattered.

No build step and no dependencies: plain HTML, CSS and JavaScript. MIT licensed.

## Run it

The page loads its scripts as separate files, so serve the folder rather than opening `index.html` directly:

```
python -m http.server 8765
```

Then open http://localhost:8765.

## Scale

- 32,768 cells (256 × 128), each about 156 km across.
- Up to about 575 species alive at once, in six kinds of life with caps on each.
- Up to 120 peoples, with population tracked per cell.
- By default 15 million years pass per second in deep time, and 375 years per second in the age of people.

## Exact replay and testing causes

- **Separate random streams.** Tectonics, life, peoples and the storyteller each draw from their own seeded random stream. Each one-off event (a drought, an eruption, a famine) draws from its own private stream, keyed to the seed and the step. Removing one event changes only what depended on it.
- **Exact snapshots.** Rewind and undo save and restore everything: the terrain, the species, the peoples and the state of every random stream. Running forward from a rewind gives the same history to the bit.
- **Action log.** Everything you do is recorded: droughts, sliders, brushes, moved plates, introduced species and so on. "Replay from seed" rebuilds the world from its seed and your actions, then compares fingerprints.
- **Test this cause.** Under "Why?", a testable cause runs 3 paired replays with the cause and 3 without it. The first pair replays history exactly. The others vary chance after the cause, the same way in both runs of the pair.

## What's in it

- **Planet:** plate tectonics, erosion, hotspots, rifting, climate with ice-albedo feedback, wind belts, rain shadows and ocean currents.
- **Life:** a rule-based layer. Six kinds of life on land and sea: plants, grazers, predators, plankton, sea animals and sea predators. Each species is a simple game piece with a few traits, such as the climate it likes and its size. New variants branch off now and then or when groups are cut apart, and species die out when their land changes. These are game rules, not biology.
- **Events:** only simple-effect events: regional droughts and the famines they bring, supervolcanoes that cool the climate, ice ages and hothouses, land bridges and golden ages. There are no impacts and no disease.
- **People:** cultures with generated languages, faiths born from what they lived through, governments, wars, alliances, droughts and famines, collapses, ruins, archaeology, and a space age.
- **Watchers:** the world notices when ocean currents take new paths, when rains fail across a continent and when forests shrink. Each event names the nearby upstream event that caused it.
- **Storyteller:** watches how tense the world is and sends crises, respites and opportunities (Calm, Balanced, Wild or Off).
- **Tools:** move continents, raise or sink land, regional droughts, supervolcanoes (a plain cooling of the climate), ice ages, release species or adjust their traits, influence peoples, rewind and replay.
- **Watching:** follow a species or people, record time-lapses, fly down to a 3D valley, read the auto-written chronicle.
- **Laboratory:** grow several planets in the background and compare their histories. The same seed always grows the same history.

## Code layout

| File | What it does |
|---|---|
| `js/core.js` | Grid, climate tables, world state, random streams and noise |
| `js/geo.js` | A new world, and plate tectonics |
| `js/climate.js` | Temperature, ice and rain |
| `js/currents.js` | Ocean currents |
| `js/life.js` | Species and ecosystems on land and sea |
| `js/people.js` | Peoples, languages, know-how and cities |
| `js/living.js` | Chance, faith, war, famine, ruins, god tools, challenges and the chronicle |
| `js/story.js` | Causes behind events, the watchers and the storyteller |
| `js/replay.js` | Action log, exact replay from seed, and testing a cause |
| `js/space.js` | The space age |
| `js/history.js` | Analysis, events, exact snapshots, rewind and the simulation step |
| `js/colour.js`, `js/render.js` | Map colours and drawing the globe and flat map |
| `js/charts.js` | Timeline, tree of life and tree of languages |
| `js/valley.js` | The 3D valley view (WebGL) |
| `js/ui.js`, `js/input.js`, `js/edit.js`, `js/watch.js` | Panels, input, editing tools, follow and time-lapse |
| `js/lab.js` | The laboratory |
| `js/main.js` | Main loop, and saving across reloads |

Scripts are classic scripts loaded in order and share one global scope, so the order in `index.html` matters.
