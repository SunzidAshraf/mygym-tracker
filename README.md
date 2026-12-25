# MyGym Tracker

A personal Android-friendly gym journal for training with one hand and unreliable reception. Plan sessions and log workouts offline. Adjust individual dates and review your working sets over time.

## Live demo

[Open MyGym Tracker on GitHub Pages](https://sunzidashraf.github.io/mygym-tracker/). Run the local production preview below and choose **Explore demo** to try an isolated sample library and workout history. Switch modes in Settings. Both modes persist on this device.

<img src="docs/welcome.png" width="240" alt="Welcome and mode choice"> <img src="docs/library.png" width="240" alt="Four starter routines"> <img src="docs/workout.png" width="240" alt="Offline set logging using test data">

<img src="docs/schedule.png" width="240" alt="Weekly calendar with date overrides"> <img src="docs/history.png" width="240" alt="Side by side comparison of test sets">

<img src="docs/home.png" width="240" alt="Demo dashboard"> <img src="docs/progress.png" width="240" alt="Monthly workouts and bench press trend">

## Working features

- Home shows the daily plan, weekly activity, total workouts, distinct training days this month and the latest workout.
- Progress shows weekly and monthly counts, working weights and sets by muscle group. Filter by calendar week, month, year or all time. Optional daily body weight entries are included in JSON backups.
- New demo journals contain eight weeks of sample training. Existing demo journals keep their contents after upgrade.

- Monday–Sunday template with dated versions and single-date moves. Launch the scheduled routine from Workout.
- Filter history by local date, edit a session, compare with the immediately preceding session or delete with confirmation.

- Start an empty workout or choose a routine. Tap a check to repeat a previous set. Tap the set number for warm-ups, drops, removal or 2.5 kg adjustments. The exercise menu supports reordering and superset links.
- Weighted, assisted, bodyweight and cardio entries. The 90-second timer starts manually. Paused and running states survive a reload.
- Active session recovery, a finish receipt with duration and individual sets, full JSON backups and a CSV of finished sessions with completion flags.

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

React renders the selected mode and library. Editor.tsx keeps a library draft until Save. The Store in src/data.ts is the only IndexedDB interface. Dexie schema v4 keeps the active workout separate from the library and finished sessions. A transaction checks the revision before writing. Zod validates imports and saved data, including older v1, v2 and v3 backups. A temporary localStorage copy covers the interval before IndexedDB confirms a workout edit.

Vite builds relative asset URLs for a repository subpath. Workbox caches the app files. The browser stores journal data separately in IndexedDB. Future database changes need additive, tested migrations and backward-compatible backup readers.

## Deployment and privacy

The workflow checks pushes and pull requests. To publish a reviewed revision, run **Test and deploy** manually from main. Only dist is uploaded as the site.

Keep exports outside the repository. JSON backups are readable plaintext. Git ignores CSV, backups and JSON except required project configuration. Check staged files before committing. Applications on the same origin can access browser storage, including other projects under the same Pages host. Use an isolated trusted origin for personal records.

## Known limits

The browser can deny persistent storage. Clearing site data removes local copies. Export before switching devices, browsers or hosts. Use one workout tab at a time. The timer follows the device clock and has no background alarm. Physical Android testing is pending. Summary totals and reminders await the author's calculations. The device time zone determines workout dates. PRs, streaks, estimated 1RM and volume await the practice functions. The PR tab explains this limitation. The screenshots use isolated test data.

## How I used AI

I specified the workflows, calculation rules and acceptance criteria. Codex generated the first implementation, tests, illustration and documentation. I reserved the calculation implementations for my own practice and will request review before integrating them. See [LEARNING.md](LEARNING.md).
