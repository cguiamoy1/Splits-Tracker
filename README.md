# Splits Tracker

Phone app for the Gala Payment Tracker: who came on each outing, what it cost, and who has paid whom back.

- **App:** the files in this folder, served by GitHub Pages. Install it from your phone's browser (Share → Add to Home Screen on iPhone).
- **Data server:** `worker/`, a Cloudflare Worker with a Durable Object (SQLite storage). Cloudflare deploys it automatically on every push to main (root directory `worker`). On the owner's first visit it copies everything over from the old Apps Script server.
- **apps-script/:** the old Apps Script version, kept for reference. `apps-script/Logic.html` is still the source of the shared money logic; `worker/src/logic.js` and `logic.js` are generated from it.

Private links (owner, co-organizer and friend keys) are never stored in this repository.
