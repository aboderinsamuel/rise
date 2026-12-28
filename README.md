# Rise

Pray, keep your word, and let the light in, one day at a time.

An installable web app with no build step. Put this folder on any HTTPS host and add it to a phone's home screen. It works offline.

- `js/data.js`: ranks, paintings, colours, verses, ideas. `js/rules.js`: what makes a good day, repeats, adding in plain words.
- `js/app.js`: the screens. `js/light.js`: the painting. `js/ai.js`: the AI. `js/store.js`: saving, sync and backup.
- `sw.js`: offline. Raise `CACHE` when art, fonts or textures change.

Run: `python -m http.server 4173`, then open http://localhost:4173. Test: `node --test tests/*.js`. Sample life: add `#demo`.

Paintings are public domain scans from Wikimedia Commons: Rembrandt, Caravaggio, Leonardo, Bruegel, Altdorfer and Raphael, with details from Michelangelo (Spirit), Holbein (Mind), Leonardo (Body) and Vermeer (Food). EB Garamond and Figtree are under the SIL Open Font License. Verses are King James Version.
