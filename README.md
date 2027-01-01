# Rise

Pray, keep your word, and let the light in, one day at a time.

An installable web app with no build step. Put this folder on any HTTPS host and add it to a phone's home screen. It works offline.

- `js/data.js`: ranks, paintings, colours, verses, ideas. `js/rules.js`: what makes a good day, repeats, adding in plain words.
- `js/app.js`: the screens. `js/light.js`: the painting. `js/ai.js`: the AI. `js/store.js`: saving, sync and backup.
- `sw.js`: offline. Raise `CACHE` when art, fonts or textures change.

Accounts and online saving use Supabase. Run `supabase/schema.sql` in the project's SQL editor, then put the project URL and publishable key in `js/config.js`. Never the secret key. With those empty, Rise keeps everything on the device and has no login. Changes save on the phone first and sync when there is a connection; if two phones change the same day, the newest change wins.

Hosted on Vercel. `api/ai.js` asks Meta's model for everyone, `api/notify.js` sends nudges, `api/widget.js` feeds the iPhone widget. Settings on Vercel: `MODEL_API_KEY` (from dev.meta.ai), `VAPID_PUBLIC`, `VAPID_PRIVATE`. After `schema.sql`, run `supabase/reminders.sql` with the site's address in it.

Elo: prayer 20, work up to 60, all of it 10, closing the day 10. 100 is a level. An empty day costs 20. See `worth` and `climb` in `js/rules.js`.

Run: `python -m http.server 4173`, then open http://localhost:4173. Test: `node --test tests/*.js`. Sample life: add `#demo`.

Paintings are public domain scans from Wikimedia Commons: Rembrandt, Caravaggio, Leonardo, Bruegel, Altdorfer and Raphael, with details from Michelangelo (Spirit), Holbein (Mind), Leonardo (Body) and Vermeer (Food). EB Garamond and Figtree are under the SIL Open Font License. Verses are King James Version.
