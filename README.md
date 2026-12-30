# Last Sovereign

A 3D real-time strategy game for the browser, in the spirit of classic Red Alert. Build a base, hold your settlements and keep your people free in an alternate timeline with nine rival alliances. It works on phones and desktops.

## Run it

There is no build step. Serve the folder and open it in a browser that supports WebGL 2:

    python3 -m http.server 8000

Then go to http://localhost:8000. Three.js r159 loads from jsDelivr, so you need to be online.

## Files

The scripts share one global scope and load in this order.

| File | What it does |
| --- | --- |
| `index.html` | Page, HUD markup and styles |
| `data.js` | Alliances, units, buildings and their numbers |
| `sim.js` | Rules: pathfinding, movement, collisions, economy, combat |
| `civ.js` | Settlements, trust, power, laws of war |
| `ai.js` | Enemy commander: recon, campaigns, counter-attacks |
| `map.js` | Random map generation |
| `orders.js` | Formations, stances and standing orders |
| `covert.js` | Covert teams: drone, target choice, missions |
| `wang.js` | Wang tile terrain without visible repeats |
| `geo.js` | Geometry pages, levels of detail, ground mesh |
| `models.js` | Unit, building and scenery models |
| `view.js` | Rendering, water, smoke and explosions |
| `scars.js` | Craters and flying debris |
| `ui.js` | Controls, HUD, menus and the main loop |

## License

[MIT](LICENSE)
