# Last Sovereign

A 3D real-time strategy game for the browser, in the spirit of classic Red Alert. Build a base, hold your settlements and keep your people free in an alternate timeline with nine rival alliances. It works on phones and desktops.

## Run it

There is no build step. Serve the folder and open it in a browser that supports WebGL 2:

    python3 -m http.server 8000

Then go to http://localhost:8000. Three.js r159 loads from jsDelivr, so you need to be online.

## Online matches

One player hosts and shares the match ID; one to three others join, and the computer fills empty seats. Every device runs the full battle and only orders are sent (about 1 to 2 KB a second), so all players need the same version. `data.js` has its own sine, cosine and power functions, because browsers round theirs differently and the battles would drift apart. Rules must never use `Math.random`, the clock, or `G.vis` (the fog on screen); use `G.R()`, `G.t` and `visOf(p)`.

Inside Claude the game uses the artifact's live room. Served from a website (over https) it passes orders through free public MQTT relays, encrypted with a key made from the match ID. The list is `RELAYS` in `lobby.js`; put your own MQTT 5 server there if you want one you control.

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
| `rescue.js` | Rescue craft, medics and special operatives |
| `cmds.js` | Every player action as a small message |
| `net.js` | Online matches: shared turns, drop-outs, sync checks |
| `wang.js` | Wang tile terrain without visible repeats |
| `geo.js` | Geometry pages, levels of detail, ground mesh |
| `models.js` | Unit, building and scenery models |
| `detail.js` | Close-up detail for units: fittings, seams, faces |
| `homes.js`, `towns.js` | Settlement buildings; streets, gardens, highways and town life |
| `view.js` | Rendering, water, smoke and explosions |
| `scars.js` | Craters and flying debris |
| `sound.js` | Synthesised sounds and running loops |
| `lobby.js` | Host and join by match ID |
| `tilt.js` | Tilt-shift depth of field over the finished picture |
| `ui.js` | Controls, HUD, menus and the main loop |

## License

[MIT](LICENSE)
