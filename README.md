# Jagged frontier city

The data of [The jagged frontier, mapped](https://jagged-frontier-map.netlify.app/) as a 3D city in the style of Manhattan: one building per task (18,838), one block per occupation (923), one district per job family (22). Roads separate occupations, avenues separate job families. A building has the color that its hexagon has on the site.

- **Shape** shows what was tested: square buildings are computer tasks, round ones of glass are tasks that no AI tried. Only one layer of glass is drawn, so what is solid stays visible behind any number of towers.
- **Height** follows the color: one color, one height, in the order of the key. The less an AI can replace the person, the taller the building; a switch turns this around. The ground of a district is raised by the average height of its buildings, so that whole districts stand out.
- **AI penetration**, a number on every building, occupation and district, is the share of a task's time that the AI takes off a person. Tried tasks: 1 − minutes left ÷ hours from scratch. Partly computer work: its share at the computer, as estimated by the site and not tested. Other work: 0%, because it was not tried.
- **Hawk**: open `index.html#hawk`, or press "Fly as a hawk". Arrow keys turn, climb and dive; Space hovers, Shift speeds up, Enter opens the building ahead, I inverts the heights, Esc lands.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page, styles |
| `gl.js` | WebGL 2 renderer, lettering as distance fields |
| `app.js` | Data, camera, lettering layout, panels, search, flight |
| `tools/fetch-details.py` | Collects the short texts per task from the site |
| `tools/build-city.js` | Lays out the city and writes `data/` |

`data/` is not in the repository: it is the site's data, and the site is a work in progress that asks search engines not to index it. To build it, save the site's `data/*.json` (`map`, `jobs`, `results`, `search`, `team`, `second`, `other`, `parts`) under `site/data/`, then:

```bash
python3 tools/fetch-details.py site detail.json
```

```bash
mkdir -p data && node tools/build-city.js site/data detail.json data
```

```bash
python3 -m http.server 8000
```
