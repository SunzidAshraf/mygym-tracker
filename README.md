# Outlift 3.0

## Fixed in 3.0.1

- **Power loss.** On Android, losing power during a save can leave a gap in Chrome's storage file. Chrome then deletes the whole journal at a later start, even when every save was confirmed. Outlift now keeps a second copy as private files outside the database, checks it at every start and brings the journal back.
- Home cards no longer overlap on tablets and computers after changing their order.
- The report month is a list, so it also works in browsers without a month picker.
- Search finds several words in any order, such as *barbell chest*.
- Dragging keeps scrolling at the screen edge and works behind the bottom buttons.
- The CSV includes workout notes.

## New in 3.0

All 13 additions have their own switches under **Home → Customize Home** or **Settings → Show or hide sections**. Six main navigation positions remain. Hiding a control keeps the associated data. Disabling favorite ordering or custom exercise rest also stops applying that preference.

| Where | What to try |
| --- | --- |
| History | Open a workout to repeat it with fresh unchecked rows or save the exact rows as a named routine. Repeating a sport or run opens a fresh log for review. Restore a removed session from Recycle bin or permanently remove it with confirmation. |
| Library → Exercises | Edit equipment, mark favorites and set optional automatic rest in seconds. Clear the value for the default. Starter equipment suggestions are editable. |
| Workout | Find exercise filters the Add exercise list by name, group or equipment. Use an exercise’s menu to replace it, with confirmation and one-level undo. Drag a handle to reorder exercises or use the existing arrows. Expand Workout notes to write a session note. |
| Progress → Training | Explore the last 53 weeks in the activity heatmap. Exercise analytics shows session volume for weighted movements, reps for assisted or bodyweight exercises, and minutes for cardio. Choose a month for a local report. Download a PNG or use Print / Save PDF where supported. Including exercise and muscle names is optional. |
| Show or hide sections → Arrange Home | Drag cards and journals or use arrows. Today stays first. Reset order restores the original layout. |

<img src="docs/heatmap.png" width="240" alt="Activity heatmap of the last weeks, with sample data"> <img src="docs/report.png" width="240" alt="Monthly report with sessions, training time, records and volume, with sample data">

Deleted sessions are excluded from History, totals, CSV, streaks and records. They remain in JSON backups until purged. Hiding Recycle bin does not disable recovery storage. Previously exported files and the separate before-restore copy are unaffected by purging. Recovery cannot recreate entries permanently deleted before version 3.0.

Repeat keeps exercise order and superset links, without copying notes, completion or elapsed time. Templates preserve varied set values, types and units. They omit notes and superset links. Changing a routine target replaces its saved rows. Archived or retyped exercises must be restored before reuse. Automatic exercise rest depends on the auto-start option and works in Focus too.

Open a journal directly from Home. Tap the sliders icon on Home or **Settings → Show or hide sections** to choose Home widgets, overview cards, workout controls and navigation shortcuts. Home and Workout stay available. Changes save locally, and hiding a widget keeps its records. Previously timed choices become permanent switches based on visibility at upgrade.

**Focus** in a workout opens one set and its rest timer in a full-window view. Use the checkmark to log the set, then Next set. Exit or review to return to the workout. This uses the same draft, timer and autosave as the standard logger.

Donation dates are private journal entries included in JSON backups. The four-calendar-month reminder clamps to the last day of shorter months. It does not determine eligibility. Check [local donor selection requirements](https://www.who.int/campaigns/world-blood-donor-day/who-can-give-blood).

The same journal works across screen sizes. From 720 CSS pixels, dashboards and charts use two columns and the workout logger shows up to three recent sessions for each exercise. At 1,000 pixels, the six navigation buttons move to a sidebar. Resizing keeps the current workout open. Different devices and browser profiles have separate local journals. Use JSON backup and restore to transfer a journal.

<img src="docs/focus.png" width="240" alt="Focused workout logging"> <img src="docs/runs.png" width="240" alt="Marathon history and average pace">

<img src="docs/widgets.png" width="240" alt="Switches for Home widgets and other sections">

## Workout tools

- Tap the workout time to pause, resume or reset it. Reset clears elapsed time and leaves the clock stopped. It preserves your sets, session date and rest timer. Pauses survive reloads. Workouts started on earlier versions keep their original elapsed time.
- Tap the rest time to set its duration. Checking a work set fills the next completely blank work set with the same values, ready to edit or confirm.
- Finish at any time. Unchecked sets stay incomplete. A session with no completed work sets stays in History without adding a workout to your statistics.

- **Workout → Plate calculator** works before and during a session. Enter the total including the bar, change the bar weight if needed and toggle available plate sizes. The result is for each side and assumes enough pairs. It never rounds to another load.
- **Workout options** and **Settings** control automatic rest, optional sound, vibration and keeping the workout screen awake. The screen lock is released when you leave the logger. Device and browser support varies. The countdown stays accurate after locking, but alerts require a visible app.
- **Library → Routines → Set target** lets you plan the set count and optional weight and reps per exercise. Cardio uses minutes and distance. Values can be changed while logging. A target never marks a set complete.
- **Undo** restores the most recently removed set or exercise in an active workout, including after a reload. Finishing, discarding or making a new removal clears the previous undo.

A personal Android-friendly gym journal for training with one hand and unreliable reception. Plan sessions and log workouts offline. Adjust individual dates and review your working sets over time.

## Live demo

[Open Outlift on GitHub Pages](https://sunzidashraf.github.io/mygym-tracker/). Run the local production preview below and choose **Explore demo** to try an isolated sample library and workout history. Switch modes in Settings. Both modes persist on this device.

<img src="docs/desktop.png" width="720" alt="Desktop dashboard with sidebar, recent sessions and personal records">
<img src="docs/tablet.png" width="405" alt="Two-column progress charts on a tablet">

<img src="docs/welcome.png" width="240" alt="Welcome and mode choice"> <img src="docs/library.png" width="240" alt="Four starter routines"> <img src="docs/workout.png" width="240" alt="Offline set logging using test data">

<img src="docs/schedule.png" width="240" alt="Weekly calendar with date overrides"> <img src="docs/history.png" width="240" alt="Side by side comparison of test sets">

<img src="docs/home.png" width="240" alt="Demo dashboard"> <img src="docs/progress.png" width="240" alt="Monthly workouts and bench press trend"> <img src="docs/nutrition.png" width="240" alt="Nutrition with isolated test entries">

## Appearance

Open **Settings → Appearance**. Dark is the default. Light and System are also available, along with 18 accent colors. A photo can be selected offline, previewed, dimmed or removed. The app saves a resized copy locally. Personal and demo mode each have their own wallpaper. Display preferences are device-specific and excluded from journal exports.

<img src="docs/appearance.png" width="240" alt="System theme, blue accent and wallpaper preview">

## Sports and outdoor activities

Use **Running & marathons → Log run** to see average minutes per kilometre from time and distance. Use **Sports & activities → Log activity** for football and other sports. Select **Other activity** to create your own. Enter the finish time, duration in minutes, optional distance in kilometres and notes. The race presets suggest an editable distance. This is a manual log without GPS. Save the form to add it to History, where you can edit or delete it.

Progress shows time and distance plus an activity filter for duration trends. A separate activity counts toward total workouts without completing a planned gym session. Existing MyGym Tracker backups still open in Outlift.

<img src="docs/outlift.png" width="240" alt="Outlift with the rose accent"> <img src="docs/activity.png" width="240" alt="Logging a football match">

## Working features

- Workout summaries show counted sets, reps, volume and estimated one-rep maximum. Progress includes a record timeline, all-time bests and an estimated strength chart.
- Scheduled-day streaks and a backup reminder after 14 days. Edits and deletions automatically update the records.

- Home shows the daily plan, weekly activity, total workouts, distinct training days this month and the latest workout.
- Progress shows weekly and monthly counts, working weights and sets by muscle group. Filter by calendar week, month, year or all time. Optional daily body weight entries are included in JSON backups.
- Progress also charts volume, reps or sets per session. Tap or drag over a trend to inspect the value and change from the previous point. The muscle group chart shows shares alongside set counts. The PR timeline breaks down records by type when multiple types are present.
- Create exercises directly in a workout and routines in Schedule. The bottom bar stays visible throughout the journal.
- Nutrition logs meals, calories and water by date. Set a water goal in litres and optionally see BMI from height and the latest weight through the selected date. For teens, [BMI needs age and sex context](https://www.cdc.gov/bmi/child-teen-calculator/index.html). The app does not prescribe calorie targets or classify energy balance.
- New demo journals contain eight weeks of sample training. Existing demo journals keep their contents after upgrade.

- Monday–Sunday template with dated versions and single-date moves. Launch the scheduled routine from Workout.
- Filter history by local date, edit a session, compare with the immediately preceding session or delete with confirmation.

- Start today's scheduled routine in one tap on Home. Use Workout to start an empty session or choose another routine. Tap a check to repeat a previous set. Tap the set number for warm-ups, drops, removal or weight adjustments. Settings lets you choose the increment from 0.25 to 10 in kilograms or pounds. The default is 2.5 kg. The progress bar counts completed work and drop sets, excluding warm-ups. The exercise menu supports reordering and superset links.
- Weighted, assisted, bodyweight and cardio entries. Tap the timer icon to choose a preset or enter 1–3,600 seconds. The timer starts automatically when you check a set unless disabled. It also has manual controls and remembers the last duration. Paused and running states survive a reload.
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

Open the printed localhost address. In another terminal run `npm run e2e` with Chrome installed. The tests use fresh browser contexts. The calculation and record tests run with npm test.

## Architecture and decisions

React renders the selected mode and library. Editor.tsx keeps a library draft until Save. The Store in src/data.ts handles the journal, while themeStore.ts handles local appearance. Dexie schema v11 keeps the active workout separate from the library and finished sessions. A transaction checks the revision before writing. Zod validates imports and saved data, including backups from versions 1 through 10. A temporary localStorage copy covers the interval before IndexedDB confirms a workout edit. Every save raises a number. A worker (src/copyWorker.ts) writes the journal and the open workout with that number to the origin private file system. Two files take turns, each with a checksum, so an interrupted write never spoils both. If the files hold a later number than the database at start, Store.repair brings the lost saves back.

Vite builds relative asset URLs for a repository subpath. Workbox caches the app files. The browser stores journal data separately in IndexedDB. Future database changes need additive, tested migrations and backward-compatible backup readers.

## Using the app offline

Open the site online and check **Settings → Offline access ready** before leaving coverage. In Android Chrome, choose **Add to Home screen**. Use **Check for updates** while online. Finish any active session before applying a waiting update.

Save a JSON backup outside the browser and check that the file downloaded before confirming. Restore validates the file and shows the current and incoming journal summaries. Confirming replaces the entire selected journal, including the schedule and active session. The app also keeps one local copy of the previous journal during restore. To recover it, choose **Download previous journal**, then **Restore JSON** and select that download. Each confirmed restore replaces this recovery copy. Clearing browser data removes it along with the journal. CSV is for analysis only.

## Deployment and privacy

The workflow checks pushes and pull requests. To publish a reviewed revision, run **Test and deploy** manually from main. Only dist is uploaded as the site.

Keep exports outside the repository. JSON backups are readable plaintext. Git ignores CSV, backups and JSON except required project configuration. Check staged files before committing. Applications on the same origin can access browser storage, including other projects under the same Pages host. Use an isolated trusted origin for personal records.

## Strength in Progress → PRs

My Records keeps the existing records and timeline. Strength Levels compares each lift’s all-time best against the latest recorded body weight. Expand a lift’s session bests for its chart. Use Choose barbell exercises for custom names. The calculator uses temporary values and never writes workouts. Show or hide sections controls all three views and the optional Home widget.

These are [Jeff Nippard’s men’s reference ranges](https://jeffnippard.com/blogs/news/how-strong-should-you-be-noob-to-freak-1). Outlift fills the gap after the introductory range with Beginner and uses the shared Beginner target as the start of Intermediate. The last band requires strictly exceeding the Elite ceiling. Benchmarks cap the reference weight at 250 lb. The displayed ratio uses actual body weight.

## Known limits

- Strength comparisons cannot check technique, age or the accuracy of a custom exercise mapping. Changes in body weight can change a level without a new workout. Logged singles and estimates are labeled separately. Use total barbell weight including the bar once.
- Older versions may reject backups containing the new optional exercise mappings and visibility preferences. Restore with the updated app.


The second copy needs a browser with private files. Without them, for example in some private windows, only the database and your exports hold the journal. Android writes the names of new files to disk after about 35 seconds, so the protection starts half a minute after this version is first opened. The second copy does not replace a JSON backup, because clearing site data also removes it. The browser can deny persistent storage. Clearing site data removes local copies. Export before switching devices, browsers or hosts. Use one workout tab at a time. The timer follows the device clock and has no background alarm. Physical Android testing is pending. Estimates use Epley for 2–12 reps. Journal dates use the device time zone. The screenshots use isolated test data.

## How I used AI

I specified the workflows, calculation rules and acceptance criteria. Codex generated the first implementation, tests, illustration and documentation. I asked Codex to implement the calculations after defining their acceptance examples. Claude Code tested version 3.0 and wrote the fixes in 3.0.1. The formulas, sources and trade-offs are in [LEARNING.md](LEARNING.md).

## Licence

[MIT](LICENSE)

## Android step tracker beta

The Capacitor app bundles the React journal and runs offline on Android 10 or later with a current Android System WebView. It has a separate storage space from the installed website. Keep the website and your JSON backup until you have checked the restored workouts in the APK. A future production build may require a new install because the beta uses a debug signature. Export before uninstalling. Older versions can reject backups with new fields.

1. In your personal journal, open Home → Daily steps → Tracking & distance or Progress → Training. Set a goal and start the counter. Allow physical activity. Enable notifications for the stop action. To stop even if the card is hidden, use Settings.
2. For distance, measure a route, count individual footfalls and use Calibrate step length. Save preferences. This sets one walking step length for all daily estimates, including past days.
3. Start GPS walk outdoors for a separate distance. Day totals and individual session summaries persist without route coordinates. Permission is requested for precise location while in use. GPS stops when you end the walk or stop tracking. Switching screens or hiding the widget does not stop tracking.
4. On supported Android 14+ devices, Compare reads an aggregate from Health Connect after permission. It does not store or add that value. No accounts, tracking servers or route uploads.

### Performance in Beta 3

History opens with 36 workouts. More workouts loads another 36, and the date filter searches the entire journal. Progress reuses chart geometry and summaries until their inputs change. Home and PRs share record calculations for the current history snapshot. Set editing skips unchanged tables. Timer labels follow timestamps and stop repainting while hidden. The Android Home card asks for today’s step totals only. Full history still appears in Progress and backups.

Run `npm run build` followed by `node benchmark.mjs` with Chrome installed. The script opens a temporary profile with 1,000 synthetic demo workouts, a 390 × 844 viewport and 4× CPU throttling. Each value is the median of five clicks measured through two animation frames. Two optimized runs are shown to illustrate timing variation.

| Interaction | Beta 2 baseline | Beta 3 runs |
|---|---:|---:|
| Open History | 1,220 ms | 48–50 ms |
| Open Progress from History | 117 ms | 50–66 ms |
| Select All time | 302 ms | 118–167 ms |
| Switch strength trend | 164 ms | 47–68 ms |
| Open PRs | 232 ms | 49–68 ms |
| Open Body weight | 71 ms | 34–35 ms |
| Return Home | 148 ms | 49–82 ms |

These are local Chrome measurements. Hardware, journal contents and background load affect results. They do not measure physical Android frame rates. Full history validation and backup work still scale with journal size.

### Battery controls in Beta 2

Tracking starts only when you tap Start step counter. It stays off after a restart. Choose 30, 60, 120 or 240 minutes. The default is one hour. The service also stops after ten minutes without recorded steps. Android can delay alarm delivery during sleep, so every incoming sensor and location callback checks the cutoff too. No automatic reboot tracking or always-on location permission is used. GPS requests fixes at least six seconds and five metres apart. Stop all tracking ends the session.

- The notification and optional Android launcher widget refresh with movement at most every 30 seconds. The widget shows the phone count as of the displayed time. It has no periodic update job. Tap to open Outlift.
- Progress → Training → Daily steps → Walks shows each session with elapsed time, steps, distance and pace when available. The session includes pauses. GPS segments and estimated distance remain separate. A sudden process kill may lose the end of the latest walk summary.
- Settings → Automatic local backups holds the latest three days used, inside app storage. Export a copy to keep it outside the app. Uninstalling removes internal copies. The manual JSON backup reminder is unchanged.
- Settings → Android updates checks GitHub only when tapped. It includes prereleases and never installs an APK automatically.
- Enable timer sound or vibration and grant notification permission for background rest alerts. Android may delay alerts in power saving mode. The app suppresses alerts more than two minutes late.

Overnight drain has not been measured. Compare similar unplugged nights with tracking off and with a short tracking session left to expire. Check Android battery usage, the tracking notification and the saved session duration in the morning. A simulated timer test cannot establish battery use.

### Accuracy and limits

WalkService reads the cumulative Android step counter. The first reading is a baseline. Sensor resets, repeated readings and implausibly large increments are excluded. A phone can still count rhythmic shakes or vehicle vibration. Batched steps are assigned to the date of their sensor event. Steps before the baseline or while the service is interrupted may be missed. Start again after a reboot. No fallback is fabricated for a missing counter.

GPS requires multiple steps, position accuracy within 15 m, a short time gap and plausible displacement. The filter may undercount short walks, tight turns or weak signals. GPS metres and estimated daily distance overlap and are never added. Native day totals stay in app preferences. Export JSON includes these totals. Restoring preserves the phone counter and uses the larger count and distance independently per overlapping day. This can undercount walks split across phones. Demo mode does not read native totals.

To measure accuracy, wait for the baseline, record the starting count and manually count 200 steps on a measured route. Repeat with the screen locked and with the phone in a pocket. Compare the change in steps and GPS metres to the reference. Check for false steps while seated and as a passenger. Test permission denial, restart and backup restore before relying on the beta.

### Build the test APK in PowerShell

Use Node 24, JDK 21 and Android SDK 36 with build tools 36.0.0. Set JAVA_HOME and ANDROID_HOME to their installation folders.

~~~powershell
npm ci
npm test
$env:OUTLIFT_ANDROID="1"
npm run build
npx cap sync android
Remove-Item Env:OUTLIFT_ANDROID
Set-Location android
.\gradlew.bat :app:testDebugUnitTest :app:assembleDebug
~~~

The APK is in android/app/build/outputs/apk/debug. Android uses bundled assets. Run the ordinary web build again without OUTLIFT_ANDROID before testing the PWA. See [Android step counters](https://developer.android.com/health-and-fitness/guides/basic-fitness-app/read-step-count-data) and [Health Connect aggregates](https://developer.android.com/health-and-fitness/guides/health-connect/develop/read-data).
