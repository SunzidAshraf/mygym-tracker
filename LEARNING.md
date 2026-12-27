# Outlift 3.0 implementation notes

Schema 11 separates deleted sessions into a trash array inside the same journal snapshot. Both the v10 file reader and IndexedDB upgrade add an empty array. Session IDs must be unique across the active, finished and deleted collections. Only history participates in charts. The remaining additions use optional fields so older entries continue to load.

Trace an exercise from Editor to Workout and training.updateBlock. An automatic duration override travels in the timer separately from the general preference. A replacement records its substitute ID for undo. The Grip component handles pointer capture on a small handle so the rest of the page still scrolls. Arrow controls remain available.

The reports module consumes the existing activity and personalBests rules. Monthly PR counts use earlier sessions for baselines before filtering events to the selected month. Insights draws the PNG locally. A separate print-only React portal excludes the rest of the journal from the printed page. Start with reports.test.ts, reuse.test.ts, tools3.test.ts and e2e/release.spec.ts.

# Learning guide

## Phase 1 · Library and data safety

Start with App in src/main.tsx. Choosing a mode opens a Store. The mode name in localStorage remembers where to start. The actual exercises and routines live in IndexedDB.

Try moving Bench Press down one position in the demo. Editor changes an ordered list of IDs. Save validates the whole library and writes once. Renaming an exercise works across routines because the ID stays the same. Archiving keeps the reference so it can be restored. A stale editor is rejected to protect newer changes. Its trade-off is having to reopen and reapply the edit.

Open src/data.test.ts to see the backup round trip. Tests wipe a simulated database. Playwright uses a temporary Chrome profile to exercise the real interface. Never use personal storage for a wipe test.

## How the calculations work

Follow a set from src/stats.ts into src/calculations.ts. The first file converts stored text like 2,5 to a number. The second gets numbers, returns a summary and never writes to the database. That makes it a pure function. You can check its results with npm test.

| Bench press | Reps | Volume | Estimated maximum |
|---|---:|---:|---:|
| 40 kg | 12 | 480 kg | 56 kg |
| 50 kg | 10 | 500 kg | 66.667 kg |
| 60 kg | 8 | 480 kg | 76 kg |
| **Session** | **30** | **1,460 kg** | **76 kg** |

- Add the reps of completed non-warm-up sets. Drop sets count. Cardio contributes a completed set and keeps its time and distance separate. This matches the distinction between [set types](https://help.hevyapp.com/hc/en-us/articles/34896293707927-Set-Types-in-Hevy-Explained-Drop-Sets-Warm-Up-Sets-and-More) and our choice to [exclude warm-ups](https://www.hevyapp.com/features/workout-settings/).
- Multiply load by reps for each weighted set and add the products. This is [volume load](https://pubmed.ncbi.nlm.nih.gov/23715257/). We use the entered weight of one dumbbell. [Other trackers may combine both](https://help.hevyapp.com/hc/en-us/articles/43572343844247-How-Hevy-Trainer-Settings-Work). The calculation uses scaled integers to avoid rounding a converted load to whole grams before multiplying by reps.
- Estimate one-repetition maximum using [Epley as documented by the Royal College of Physicians](https://www.rcp.ac.uk/media/j1llw4ul/pr_faqs_v51_aug_2025.pdf#page=18). Multiply weight by (1 + reps / 30). Outlift uses the actual load for a single and applies this estimate to 2–12 reps. More reps still count toward volume. An estimate is uncertain, especially when the set was easy. Compare the same exercise over time.
- In src/records.ts, group sets by exercise and session. Compare each session with prior results in chronological order. Track the heaviest set, best reps for each load, highest estimated maximum and highest session volume per exercise. Each first result is a silent baseline. Only strict improvements generate events. [Hevy describes comparable records](https://help.hevyapp.com/hc/en-us/articles/35649367857175-Personal-Records-PRs-and-Set-Records-Explained-How-They-Work-in-the-Hevy-App). Outlift compares bodyweight reps and compares assisted reps at the same assistance. [Assistance is not load lifted](https://help.hevyapp.com/hc/en-us/articles/34380762441111-Assisted-Bodyweight-Exercises-How-it-Calculates-Volume-and-PRs).
- Count consecutive completed scheduled dates. A missed date resets the count after midnight. Skip rest days, unscheduled sessions and an unfinished today. Compare this with [scheduled habit streaks](https://streaks.app/guides/habit-tracker-missed-days/).
- Show a backup reminder after 14 elapsed days from creation or the last confirmed backup. The app uses [elapsed milliseconds](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date). The two-week interval is a product choice. [Backup frequency depends on how often data changes](https://www.cyber.gov.au/publication/personal-cyber-security-handbook/secure-your-devices).

## Phase 2 · Workout logging

Follow a keystroke from SetRows.tsx to edit in Workout.tsx. React immediately displays the new value. A short-lived recovery copy covers the time until the database write completes. Writes run in order. Each expects the revision it started from, so an older tab cannot quietly replace a newer workout. The recovery copy costs one synchronous write per edit. This is manageable for one active session. Use one tab at a time.

The timer stores a deadline while running and the time left while paused. The interval just refreshes the screen. Try pausing it and reloading. Then start it again and leave the tab for a minute.

Finishing stores exercise names, types and sets together. This duplication keeps old entries readable if you rename an exercise later. A single transaction moves the draft into the finished list. A future improvement is to split very long histories into indexed records.

Practice question — why is a prefilled set still unchecked? Look for the difference between lastSets and newSet in src/session.ts.

## Interview practice

Explain why an offline cache cannot replace a backup. Then explain what happens if two tabs save different edits to the same routine. Point to the test that protects each decision.

## Phase 3 · Schedule and history

A weekly rule stores its weekday and the date it first applies. When looking up Monday, use the latest Monday rule effective on that date. An override takes priority, including an explicit rest day. Moving a workout writes two overrides in one transaction. This preserves past assignments without creating an infinite list of calendar dates.

Routine labels are snapshots. The workout launcher uses the current exercise list for that routine. Archived routines stay visible on the calendar and need to be reassigned before use. Days start at local midnight. A finished workout with a completed non-warm-up set marks that date complete even if you substituted a different routine. For streaks, only pass scheduled days to the exercise function.

History sorts by workout start time. Comparison uses the immediately preceding session regardless of the date filter. Exercises match by ID and type. Changes to a finished session require Save, while live workouts autosave. A stale history editor cannot overwrite a newer version of the journal.

Run npx vitest run src/records.test.ts to see how records change when the best session is removed.

## Phase 4 · Dashboard and progress

Home and Progress use the same activity list. A finished session needs at least one checked work or drop set. Two qualifying sessions on the same local day count as two workouts and one training day. Calendar ranges start on Monday, the first of the month or January 1. Weekly and monthly bars include empty periods inside that range.

The chart plots actual loads in set order. A lighter drop set can lower the line without implying that strength declined. Expand View values to read each point. SVG keeps the chart small and offline. The trade-off is maintaining labels and accessibility ourselves.

The optional weight log allows one entry per local date. Saving again asks before replacing it. Dexie v4 adds an empty weight log to old databases. Only new demo journals receive sample sessions.

Outlift keeps the original browser database names so the rename preserves journals. The backup validator recognizes both app names. Activity logs reuse cardio blocks and a session flag keeps them separate from gym attendance. The finish time minus logged minutes gives the start date used by History.

The theme uses CSS variables for surfaces, text, borders and accents. System mode listens to the browser's color scheme so it can change while the app is open. The device keeps a separate appearance database. Images are decoded locally and reduced to a maximum of 1,920 pixels on the longest side before storage. Keeping photos out of journal backups means device transfers require choosing a wallpaper again.

Version 7 adds workout options. Routine targets are keyed by exercise ID so they survive reordering. Starting a session copies the target into the block and creates unchecked rows. The logger saves a deleted item with its original index in the same draft transaction. Reinstating it preserves edits to other rows.

The plate calculator divides the remaining weight equally between two sides. It uses quarters as integer units to represent 1.25 kg exactly. For each subtotal it keeps the shortest plate combination. This handles cases where picking the biggest plate first would fail, such as making 30 kg with only 25 and 15 kg plates available.

Version 6 stores the weight unit, rest duration and local nutrition log. Old sets default to kilograms. A new set retains the unit used to enter its load. Changing settings converts the display and CSV without rewriting history. One pound equals 0.45359237 kg. Three input decimals plus eight conversion decimals explain the integer scale in calculations.ts. See units.test.ts for the 100 lb × 10 regression case.

Version 5 adds the weight increment. A migration fills in 2.5 kg for existing journals and older backups, leaving every recorded set alone. The upgrade test creates a version 4 database with an active session, then opens it with the current Store and checks the entire journal.

The backup reader fetches the journal and active workout together in one transaction. This avoids mixing two different moments in time. Restore compares the saved journal again before overwriting, so a change in another tab can stop a stale restore.

Study the migration test in src/data.test.ts and the offline test in e2e/dashboard.spec.ts. The browser tests in e2e/metrics.spec.ts verify the summary, PR deletion and backup reminder through the interface.

## Recovery and performance fixes

The library and active draft have separate live subscriptions. Updating a note refreshes the small draft without revalidating all finished sessions. Starting uses an insert so a second start cannot overwrite a draft. Finishing checks the saved revision and moves it into history in one transaction. The full history still needs to be read and written when finishing, so this cost grows with the journal.

A failed write keeps the status at Unsaved. Retry checks the same revision before saving the latest edits. A conflict requires exporting the local recovery copy before choosing to reload if those edits matter. An unreadable temporary copy can be downloaded separately while the last saved session remains accessible.

Tests in e2e/reliability.spec.ts simulate two competing tabs, a failed database write, malformed local recovery data and rejected numeric input. The import tests in src/data.test.ts check timestamp limits and exercise prefill when sessions arrive out of order.
