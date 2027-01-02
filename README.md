# Rise

Pray, keep your word, and let the light in, one day at a time.

An installable web app with no build step. Put this folder on any HTTPS host and add it to a phone's home screen. It works offline.

- `js/data.js`: ranks, paintings, colours, verses, ideas. `js/rules.js`: what makes a good day, repeats, adding in plain words.
- `js/app.js`: the screens. `js/light.js`: the painting. `js/ai.js`: the AI. `js/store.js`: saving, sync and backup.
- `sw.js`: offline. Raise `CACHE` with every release: that is what brings the new version to people.

Accounts and online saving use Supabase. Run `supabase/schema.sql` in the project's SQL editor, then put the project URL and publishable key in `js/config.js`. Never the secret key. With those empty, Rise keeps everything on the device and has no login. Changes save on the phone first and sync when there is a connection; if two phones change the same day, the newest change wins.

Hosted on Vercel. `api/ai.js` asks Meta's model for everyone. `js/life.js` writes out a person's whole record so questions are answered from all of it. Settings on Vercel: `MODEL_API_KEY` (from dev.meta.ai), and optionally `ASK_MODEL` and `ASK_EFFORT` for a stronger model. Nudges and the iPhone widget are no longer in the app; their server parts (`api/notify.js`, `api/widget.js`, `supabase/reminders.sql`) are idle.

Elo: a day scores up to 40 (prayer 5, work finished 10, effort 15, balance 5, closing 5), times 1 to 2.5 for good days in a row (prayer, most tasks, 20 points or more), plus 25 every seventh. An empty day costs 15 and 1% of what you have gained, and halves the run. Levels cost 60, then 20 more each, up to 400. Each task is weighed from 5 to 120 (`weigh` in `js/rules.js`; the AI settles the ones words can't, and the answer is kept in the profile), and heavier tasks pay more. `js/bible.js` finds verses in the King James Bible (`kjv/`, one file per book), notices them in notes and runs the daily quiz. A memory verse can be typed out: `check` compares it word by word, the AI (`recite` in `api/ai.js`) settles the accuracy, and 80% counts as right. The whole Bible can be read (`readView` in `js/app.js`) and searched by words (`search`). Saved verses, notes and quiz results live in the day they were made. Ranks take a level and good days (see `RANKS` in `js/data.js`), plus 10 good days in the last 14. See `score` and `climb` in `js/rules.js`.

Run: `python -m http.server 4173`, then open http://localhost:4173. Test: `node --test tests/*.js`. Sample life: add `#demo`.

Paintings are public domain scans from Wikimedia Commons: Rembrandt, Caravaggio, Leonardo, Bruegel, Altdorfer and Raphael, with details from Michelangelo (Spirit), Holbein (Mind), Leonardo (Body) and Vermeer (Food). EB Garamond and Figtree are under the SIL Open Font License. Verses are King James Version.
