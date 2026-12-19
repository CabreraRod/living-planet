# Living planet

A whole planet simulated live in the browser: plates drift and build mountains, ocean currents and climate shift, and life evolves from plankton into plants, grazers, predators and sea creatures. Peoples with their own languages, faiths and rulers rise, trade, fight and collapse, leaving ruins that later civilisations dig up, and some reach space. A storyteller paces the drama, and every event remembers what caused it.

No build step and no dependencies: plain HTML, CSS and JavaScript.

## Run it

The page loads its scripts as separate files, so serve the folder rather than opening `index.html` directly:

```
python -m http.server 8765
```

Then open http://localhost:8765.

## What's in it

- **Planet:** plate tectonics, erosion, hotspots, rifting, climate with ice-albedo feedback, wind belts, rain shadows and ocean currents.
- **Life:** six kinds of life on land and sea, each species with a genome; mutation, speciation by isolation, rafting, co-evolving toxins and body sizes, extinctions.
- **People:** cultures with generated languages, faiths born from what they lived through, governments, wars, alliances, plagues, collapses, ruins, archaeology, and a space age.
- **Storyteller:** watches how tense the world is and sends crises, respites and opportunities (Calm, Balanced, Wild or Off).
- **Causes:** every event records what led to it; ask the log "Why?" and the chronicle explains itself.
- **Tools:** move continents, raise or sink land, asteroids, supervolcanoes, ice ages, release or edit species, influence peoples, rewind and replay.
- **Watching:** follow a species or people, record time-lapses, fly down to a 3D valley, read the auto-written chronicle.
- **Laboratory:** grow several planets in the background and compare their histories. The same seed always grows the same history.

## Code layout

| File | What it does |
|---|---|
| `js/core.js` | Grid, climate tables, world state, random numbers and noise |
| `js/geo.js` | A new world, and plate tectonics |
| `js/climate.js` | Temperature, ice and rain |
| `js/currents.js` | Ocean currents |
| `js/life.js` | Species and ecosystems on land and sea |
| `js/people.js` | Peoples, languages, know-how and cities |
| `js/living.js` | Chance, faith, war, ruins, god tools, challenges and the chronicle |
| `js/story.js` | Causes behind events, and the storyteller |
| `js/space.js` | The space age |
| `js/history.js` | Analysis, events, rewind history and the simulation step |
| `js/colour.js`, `js/render.js` | Map colours and drawing the globe and flat map |
| `js/charts.js` | Timeline, tree of life and tree of languages |
| `js/valley.js` | The 3D valley view (WebGL) |
| `js/ui.js`, `js/input.js`, `js/edit.js`, `js/watch.js` | Panels, input, editing tools, follow and time-lapse |
| `js/lab.js` | The laboratory |
| `js/main.js` | Main loop, and saving across reloads |

Scripts are classic scripts loaded in order and share one global scope, so the order in `index.html` matters.
