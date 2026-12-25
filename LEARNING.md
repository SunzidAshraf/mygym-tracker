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

## Later phases

- **Phase 2** will save session changes immediately. The manual 90-second timer needs timestamps to survive screen lock. Supersets need grouping, drop sets need individual loads and assisted exercises need a separate assistance value.
- **Phase 3** will preserve old schedule versions and derive records from history. Recomputing costs more work but avoids keeping invalid records after a deletion. Write record and streak tests before implementing those calculations.
- **Phase 4** will combine the same tested functions into the dashboard, progress charts and clearly labelled demo history.

## Interview practice

Explain why an offline cache cannot replace a backup. Then explain what happens if two tabs save different edits to the same routine. Point to the test that protects each decision.

## Suggested commits

- `feat: build offline exercise library with isolated demo and validated backups`
- `test: define backup reminder and workout calculation contracts`
- After review, `feat: add tested backup reminders and session calculations`
