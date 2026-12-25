# Learning guide

## Phase 1 · Library and data safety

Start with App in src/main.tsx. Choosing a mode opens a Store. The mode name in localStorage remembers where to start. The actual exercises and routines live in IndexedDB.

Try moving Bench Press down one position in the demo. Editor changes an ordered list of IDs. Save validates the whole library and writes once. Renaming an exercise works across routines because the ID stays the same. Archiving keeps the reference so it can be restored. A stale editor is rejected to protect newer changes. Its trade-off is having to reopen and reapply the edit.

Open src/data.test.ts to see the backup round trip. Tests wipe a simulated database. Playwright uses a temporary Chrome profile to exercise the real interface. Never use personal storage for a wipe test.

## Your first exercise

1. Read practice/calculations.test.ts. Each expect describes a result. The tests supply the inputs.
2. Open practice/calculations.ts. Keep each function name, parameter list and return type. Replace one throw at a time.
3. Start with backupDue. Run `npx vitest run practice -t "backup reminder"`. The numbers are milliseconds. A missing last backup is represented by null. Use the supplied time so the test never depends on today's date.
4. Next try estimatedMax. The one-rep rule is special. Epley applies from two through twelve reps. Avoid rounding until display.
5. For summarize, first decide which sets qualify. The kind field tells TypeScript which properties exist. The bench example should finish with 30 reps, 1,460 kg and 76 kg. Run `npx vitest run practice`.
6. Ask for a review of the saved file. After review, move the passing functions and tests into src for the regular test suite and connect the reminder. No need to finish everything before asking for help.

A pure function takes inputs and returns a result without changing the database, reading a clock or modifying the original sets. That makes errors easy to reproduce.

## Phase 2 · Workout logging

Follow a keystroke from SetRows.tsx to edit in Workout.tsx. React immediately displays the new value. A short-lived recovery copy covers the time until the database write completes. Writes run in order. Each expects the revision it started from, so an older tab cannot quietly replace a newer workout. The recovery copy costs one synchronous write per edit. This is manageable for one active session. Use one tab at a time.

The timer stores a deadline while running and the time left while paused. The interval just refreshes the screen. Try pausing it and reloading. Then start it again and leave the tab for a minute.

Finishing stores exercise names, types and sets together. This duplication keeps old entries readable if you rename an exercise later. A single transaction moves the draft into the finished list. A future improvement is to split very long histories into indexed records.

Practice question — why is a prefilled set still unchecked? Look for the difference between lastSets and newSet in src/session.ts.

## Later phases

- **Phase 3** still needs the record and streak calculations.
- **Phase 4** displays recorded data. Calculated metrics depend on the practice functions.

## Interview practice

Explain why an offline cache cannot replace a backup. Then explain what happens if two tabs save different edits to the same routine. Point to the test that protects each decision.

## Suggested commits

- `feat: build offline exercise library with isolated demo and validated backups`
- `test: define backup reminder and workout calculation contracts`
- After review, `feat: add tested backup reminders and session calculations`

## Phase 3 · Schedule and history

A weekly rule stores its weekday and the date it first applies. When looking up Monday, use the latest Monday rule effective on that date. An override takes priority, including an explicit rest day. Moving a workout writes two overrides in one transaction. This preserves past assignments without creating an infinite list of calendar dates.

Routine labels are snapshots. The workout launcher uses the current exercise list for that routine. Archived routines stay visible on the calendar and need to be reassigned before use. Days start at local midnight. A finished workout with a completed non-warm-up set marks that date complete even if you substituted a different routine. For streaks, only pass scheduled days to the exercise function.

History sorts by workout start time. Comparison uses the immediately preceding session regardless of the date filter. Exercises match by ID and type. Changes to a finished session require Save, while live workouts autosave. A stale history editor cannot overwrite a newer version of the journal.

Try the six new tests with npx vitest run practice/records.test.ts. They are intentionally failing. Implement streak first, then records in practice/records.ts. Decide how to distinguish the initial baseline from an improvement. Check the deletion case by supplying the remaining sessions to the same function. No PR table needs to be maintained.

## Phase 4 · Dashboard and progress

Home and Progress use the same activity list. A finished session needs at least one checked work or drop set. Two qualifying sessions on the same local day count as two workouts and one training day. Calendar ranges start on Monday, the first of the month or January 1. Weekly and monthly bars include empty periods inside that range.

The chart plots actual loads in set order. A lighter drop set can lower the line without implying that strength declined. Expand View values to read each point. SVG keeps the chart small and offline. The trade-off is maintaining labels and accessibility ourselves.

The optional weight log allows one entry per local date. Saving again asks before replacing it. Dexie v4 adds an empty weight log to old databases. Only new demo journals receive sample sessions.

Study the migration test in src/data.test.ts and the offline test in e2e/dashboard.spec.ts. After reviewing the practice exercises, integrate the reminder, session summaries, PRs and streaks and move their tests into the application suite.

## Recovery and performance fixes

The library and active draft have separate live subscriptions. Updating a note refreshes the small draft without revalidating all finished sessions. Starting uses an insert so a second start cannot overwrite a draft. Finishing checks the saved revision and moves it into history in one transaction. The full history still needs to be read and written when finishing, so this cost grows with the journal.

A failed write keeps the status at Unsaved. Retry checks the same revision before saving the latest edits. A conflict requires exporting the local recovery copy before choosing to reload if those edits matter. An unreadable temporary copy can be downloaded separately while the last saved session remains accessible.

Tests in e2e/reliability.spec.ts simulate two competing tabs, a failed database write, malformed local recovery data and rejected numeric input. The import tests in src/data.test.ts check timestamp limits and exercise prefill when sessions arrive out of order.
