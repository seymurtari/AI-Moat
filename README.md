# Jagged frontier city

The data of [The jagged frontier, mapped](https://jagged-frontier-map.netlify.app/) as a 3D city in the style of Manhattan: one building per task (18,838), one block per occupation (923), one district per job family (22). Roads separate occupations, avenues separate job families. A building has the color that its hexagon has on the site.

- **Height** shows AI penetration: the share of a task's time that the AI takes off a person. A switch makes either low or high penetration tall.
  - Tried tasks: 1 − minutes left ÷ hours from scratch.
  - Partly computer work: its share at the computer, as estimated by the site. Not tested.
  - Other work: 0%, because it was not tried.
  - A tower is its own share times a factor for its district (0.1 for the lowest district average, 1 for the highest), so that districts stand out.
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
