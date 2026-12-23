# Azhaf Khan

Portfolio for [azhaf.com](https://www.azhaf.com/): a 3D desk, a train ride from Copenhagen to Kristianstad, and a walk along a canal where every project is a boat.

- `dist/` is the site itself: plain HTML, CSS and JavaScript with a bundled three.js. There is no build step.
- `blender/` holds the models. After changing `build.py` or `props.py`, run it with Blender, then `blender/pack.mjs` to compress the exported files.
- `npm run dev` serves the site at http://localhost:4517. `npm run build` checks that no page links to a missing file.

Pushing to `main` publishes `dist/` to GitHub Pages.
