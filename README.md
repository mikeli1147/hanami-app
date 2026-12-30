# Hanami staff app

Schedules and hours for two restaurants. Plain web page, no build step. The data lives in Firebase and is locked by the rules in `dev/firestore.rules`.

- `app.js` screens and buttons, `store.js` reading and saving, `logic.js` hours, `plan.js` auto-fill, `talk.js` spoken finish times
- `fb.js` is the Firebase library, bundled from `dev/fb-entry.js`
- Add `?practice` to the address to try it with made-up staff. Nothing is saved.
- `dev/` holds the database rules and the tests

Never put real staff details, passwords or private keys in this folder. It is public.
