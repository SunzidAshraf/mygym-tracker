# MyGym Tracker

A personal Android-friendly gym journal for training with one hand and unreliable reception. The first milestone lets you plan sessions and protect your library offline. Workout logging is still in development.

## Live demo

[Open MyGym Tracker on GitHub Pages](https://sunzidashraf.github.io/mygym-tracker/). Run the local production preview below and choose **Explore demo** to try an isolated sample library. Switch modes in Settings. Both modes persist on this device.

<img src="docs/welcome.png" width="260" alt="Welcome and mode choice"> <img src="docs/library.png" width="260" alt="Four starter routines">

## Working features

- Four editable starter routines and 27 exercises. Search, create, edit, reorder routine entries, archive and restore.
- Independent demo and personal databases. No account, server, analytics or cloud copy.
- Offline app shell after service worker activation. Android installation from Settings where supported.
- Download a JSON snapshot and confirm that it saved. Restore checks format, mode, IDs and references before asking to replace anything.

## Setup

Use Node.js 24 with npm. From the folder containing package.json run

```sh
npm ci
npm run dev
```

For offline testing use the production preview instead. Development and preview use different origins and therefore different storage.

```sh
npm test
npm run build
npm run preview
```

Open the printed localhost address. In another terminal run `npm run e2e` with Chrome installed. The tests use fresh browser contexts. To run the separate learning exercise use `npx vitest run practice`. It is intentionally red until the author fills in the functions.

## Architecture and decisions

React renders the selected mode and library. Editor.tsx keeps a draft until Save. The Store in src/data.ts is the only IndexedDB interface. Dexie creates schema v1 and initializes its data once. A transaction checks that the previously loaded snapshot is still current before writing. Zod validates both imported and locally saved records. The small library fits one record. Frequently updated workout sets will need separate storage to avoid rewriting the library.

Vite builds relative asset URLs for a repository subpath. Workbox caches the app files. The browser stores journal data separately in IndexedDB. Future database changes need additive, tested migrations and backward-compatible backup readers.

## Deployment and privacy

The workflow checks pushes and pull requests. To publish a reviewed revision, run **Test and deploy** manually from main. Only dist is uploaded as the site.

Keep exports outside the repository. JSON backups are readable plaintext. Git ignores CSV, backups and JSON except required project configuration. Check staged files before committing. Applications on the same origin can access browser storage, including other projects under the same Pages host. Use an isolated trusted origin for personal records.

## Known limits

The browser can deny persistent storage. Clearing site data removes local copies. Export before switching devices, browsers or hosts. Only saved library edits survive a reload. No real-device testing yet. Backup reminders await the author's calculation. Workout CSV, logging, timer, schedule, history, records, charts and demo sessions are pending. Screenshots show clean starter data only.

## How I used AI

I specified the workflows, calculation rules and acceptance criteria. Codex generated the first implementation, tests, illustration and documentation. I reserved the calculation implementations for my own practice and will request review before integrating them. See [LEARNING.md](LEARNING.md).
