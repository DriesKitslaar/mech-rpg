# Kill marks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A saved machine wears a tally of what it has destroyed, and its plate stands by it in headquarters as it does in the garage.

**Architecture:** Marks are read from the record a saved build already keeps (`loadoutRecords[i].kills`): nothing new is stored. One rule in core says what the plate says of the build on the floor (`plateOf`); one drawing in `widgets.ts` draws a plate and a tally, and the garage, headquarters and the launch call it. The announcement is made where every other one is: in `App.commit`, from the game before and after.

**Tech Stack:** TypeScript, Canvas 2D at 310 by 270, vitest, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-01-kill-marks-design.md`

(The round was planned as Marks, and its rule as `MARKS_AT`, `marksFor` and `marksEarned`. Those names were an
elite enemy's already; the review's first finding came of it. The plan below is written in the names the code has
now, and the section at the foot says what the final check moved.)

## Global Constraints

- No rule of battle changes. Nothing is added to the kept game; `ServiceRecord` keeps its shape.
- `KILL_MARKS_AT = [10, 25, 50, 100, 250]`, exactly.
- Headquarters and the garage say the same of the same game: one rule (`plateOf`), one drawing.
- Dutch interface strings at most two letters longer than the English, with the same numbers in the same order.
- The plate with five marks and the word after it stays left of the list (x 162 in the garage, x 150 in headquarters) with the widest name in Dutch.
- The plate is written the same height above the machine's box in both rooms (the garage draws the box at 30, headquarters at 78): by the machine, not in a corner of the room.
- Every browser test is run once, at the end; no file under `src/` is edited while it runs. No endurance test.
- Nothing is merged without the owner's word. Before every commit the tree is scanned for the picture service's address.

## Review Focus

1. **The count at the edge**: 9, 10, 24, 25, 249, 250, 99,999 destroyed; a contract that takes a machine past two marks at once (9 to 30): one announcement, of the higher. (M1, M2)
2. **Who earned it**: the machine that flew, by the place the booking went to; a place cleared or saved over between the two games earns nothing; a contract left in the air (flown, nothing destroyed) earns nothing. (M1, M2)
3. **The same plate in two rooms**: for every state the garage's plate is tested in (named, unnamed, changed, nobody's, the same parts in two places), headquarters says the same words in the same colours. (M2)
4. **Room**: `WWWWWWWW`, five bars and `GEWIJZIGD` left of headquarters' panel (x 150) and of the garage's list; the launch's name with five bars clear of the bay's word at the right. (M2)
5. **An announcement in its place**: after the stripes and before the medals, once, in Dutch too; a game that is loaded with marks announces nothing. (M2)

---

### Task M1: the marks, read from the record

**Files:**
- Modify: `src/core/game.ts` (beside `noteFlight`)
- Test: `tests/core/killMarks.test.ts` (new; first written as `tests/core/marks.test.ts`, over a file of that name: see the foot)

**Interfaces:**
- Produces: `KILL_MARKS_AT: readonly number[]`; `killMarksFor(kills: number): number`; `killMarksEarned(before: GameState, after: GameState): { place: number; mark: number; at: number }[]`; `plateOf(state): { place: number; name: string | null; changed: boolean; killMarks: number } | null`.

- [x] **Step 1: failing tests**: `killMarksFor` at every edge of Review Focus 1 and for what is no count (negative, NaN: none; a fraction is not asked about: a record's counts are whole numbers, and `isValidState` refuses a kept game in which one is not); `killMarksEarned` for one place past one mark, past two at once (one entry, the higher), for two places, for a place cleared between, for a place whose build was saved over (the record stays: nothing earned by the save), for the same game twice (nothing), for a game with no records; `plateOf` for a named machine, an unnamed place, a changed machine (the marks are the place's), a build that is nobody's, and the same parts in two places.
- [x] **Step 2: see them fail. Step 3: implement. Step 4: run** the file with `tests/core/changed.test.ts`, `tests/core/serviceRecord.test.ts`. **Commit.**

### Task M2: the plate in two rooms, the tally, the announcement

**Files:**
- Modify: `src/ui/widgets.ts` (`drawTally`, `drawPlate`, `PLATE`), `src/ui/garageScreen.ts` and `src/ui/garageFlow.ts` (the plate through `plateOf`; the marks after the count), `src/ui/hubScreen.ts` (the plate), `src/ui/launch.ts` (`killMarks?: number` after the name), `src/ui/app.ts` (the launch is told; the announcement; the snapshot's `plate`), `src/content/strings.ts`, `src/content/nl/strings.ts`
- Test: `tests/ui/killMarks.test.ts` (new)

**Interfaces:**
- Consumes: `plateOf`, `killMarksFor`, `killMarksEarned`, `savedRecords`.
- Produces: `drawTally(ctx, marks, x, y, opts?): number` (the width drawn; `opts` is its colour, how far apart the bars stand, and whether each stands on a dark edge); `drawPlate(ctx, plate, words, boxY)`; the snapshot's `plate`; `LaunchOpts.killMarks?: number` and the launch's report of it; `STRINGS.killMarks.earned`, `STRINGS.killMarks.title(name, at)`.

- [x] **Step 1: failing tests**: the garage's plate with 0, 1 and 5 marks between the name and `CHANGED`; headquarters' plate for every state of Review Focus 3, word for word and colour for colour what the garage draws; the widths of Review Focus 4 in both languages; the launch's tally after the name and none for a machine with no marks; under the garage's list the tally after the count; a contract that takes a machine from 9 to 10 announces `KILL MARK` and `NAME: 10 DESTROYED` once, after a stripe earned by the same contract, in Dutch `KERF`; from 9 to 30 one announcement of 25; a contract in another machine, a drill and a game loaded with marks announce nothing.
- [x] **Step 2: see them fail. Step 3: implement. Step 4: run** the file with `tests/ui/changed.test.ts`, `tests/ui/serviceRecord.test.ts`, `tests/ui/launch.test.ts`, `tests/ui/hangar.test.ts`, `tests/content/dutch.test.ts`. **Commit.**

### Task M3: the guide, the README, the picture test

**Files:** `docs/handleiding.md`, `README.md`, `tests/content/docs.test.ts`, `e2e/kill-marks.spec.ts` (new)

- [x] **Step 1:** the docs test holds the guide's point to the game's counts and words; write the point and the item. **Step 2:** `e2e/kill-marks.spec.ts`: a named machine one short of its third mark flies a board contract with the real buttons; headquarters before, the launch as it goes out (with the two marks it has then), the announcement where it comes up (over the bill), headquarters and the garage after, with pictures (`docs/screenshots/kill-marks-*.png`), and one in Dutch of a changed machine in headquarters; the kept game read back. Run the one file. **Commit.**

### Task M4: final check

- [x] `npx tsc --noEmit`; the whole unit suite; every browser test, once.
- [x] Deliberate faults over the new code: every survivor gets a test or a reason.
- [x] One independent reviewer reads the branch against the spec; findings answered.
- [x] The draft PR on `feat/changed`; the APK from CI with the certificate checked; a short note in Dutch.

---

## What the final check found, and what it moved

### The review

One independent reviewer read the branch against the design, ran the tests around it, put 39 faults of its own
into the round's code and 5 into the elite rules, and fuzzed 9,467 steps of the rules. Nothing wrong in the game:
no wrong, double or missed announcement, no disagreement between the two rooms, nothing out of its panel. What it
found, and what was done:

| Finding | What was done |
| --- | --- |
| **The round's first commit wrote its tests over `tests/core/marks.test.ts`**, eight tests of an elite enemy's mark. Without them an overclocked elite that hits no harder, and a swift one that is no harder to hit, passed every test. | The file is back as it was before the round. The round's tests are `tests/core/killMarks.test.ts` and `tests/ui/killMarks.test.ts`. |
| **Names that collide**: two `marksFor`, two `MARK`, `STRINGS.tags.marks` beside `STRINGS.marks`. This is what produced the first finding. | The round's rule is `KILL_MARKS_AT`, `killMarksFor`, `killMarksEarned`; a plate's `killMarks`; the drawing's `TALLY`; `STRINGS.killMarks`; the files and pictures `kill-marks`. |
| **No test held the tally of a place with no name**: only that both rooms draw the same. | Asserted outright in both rooms, for one mark and for five. |
| **No test held whose marks the launch shows**: only the flying place had a count. | Another place has a count of its own, more and fewer; the launch is driven to five marks; and what the launch reports of itself is what it draws. |
| **No test held "before the medals"**. | The mark's notice is next after the stripe's, and before every medal the contract earned. |
| The test named for a drill flew none. | It flies one, and wins it. |
| A test compared Dutch with Dutch: while Dutch is set, `STRINGS` is the Dutch table. | Dropped; the rule is held in `tests/content/dutch.test.ts`. |
| "Nothing a fight can tell" showed only that booking a flight changes the record alone. | Among the rules, only the file that keeps the game names a record or a mark; there, only the plate and what was earned count marks. Held by a test that reads the rule files. |
| The plate was held only with the contracts open. | Also with the archive open, and at the question about starting over. |
| The plan asked for a fraction to be worth no marks; `killMarksFor(10.5)` is 1. | The plan's line is corrected: a record's counts are whole, and a kept game where one is not is refused. |
| The guide gave only the Dutch word in two places, and said the notice has "the name and the count". | `CHANGED` (Nederlands `GEWIJZIGD`) wherever the word is given. The notice names a machine by its place where it has no name, and the count is the mark's: 50, though the machine has 53. |
| The browser test said opening the game announces nothing; its pictures of headquarters carried a medal's notice. The launch's tally was only pictured. | What the game opened with is let pass before headquarters is photographed, and the test says so. The launch's marks are read from what the game reports. The plan above says what the pictures are. |
| The plate's tally was always the colour of text, brighter than a `BUILD 7` label. At the launch the bars stood on a dark box and the name beside them on none. | A tally is drawn in the colour its name is written in. A bar stands on a dark edge over a picture only, which is the plate. |
| `drawTally` rounded across and not down; the garage worked out again where its count ended. | It rounds both ways and takes its colour, spacing and edge as options; the counts say where they ended. |
| A comment said "between one telling of a game and the next", and a telling is a cycle of the story. | Reworded. |

Left as it is, with the reason:

- **No tally on the battle's panel, in the lists of saved builds or at the briefing.** The design's goals named
  the plate, the launch and the count in the garage; its intent said "wherever the name stands". The intent is
  corrected, and the rest is a non-goal: there the name is a row among rows.
- **The manual inside the game says nothing of kill marks.** It has no word of the record either; the guide has both.
- **The notice's tally stands ten pixels down the strip, not beside the title's capitals.** That is where a
  stripe's picture stands in a notice; the code and the test now say so.
- **A notice still waiting when the game is closed is never said; one that steps aside for a screen with no room
  is shown again.** True of every notice before this round.
- **A build saved over a place wears that place's marks unflown; a place cleared and flown to ten again is
  announced again.** The record is the place's, and Clear begins it at nought: the rule of the round before.

### Deliberate faults

One at a time, each run against the tests around the code it was put into.

- 43 over the round as it was built: 40 caught at once, 3 not. All three were about the tally inside the
  announcement (none drawn, a page drawn in its place, five bars run into the title), and were given a test: the
  notice's bars are counted, measured against its title, and held to the widest name in both languages.
- The reviewer's own 39 found ten more that no test caught. Six were the behaviours of the table above (the
  tally of a place with no name, whose marks the launch shows, before the medals, the plate under the archive);
  two were the tally's colour by a place with no name and a launch never driven past three marks. All eight have
  a test now. Two are left: the sound a mark's notice plays (the one every earned thing plays; a wrong one is
  heard, and breaks nothing), and a read of a record kept against an empty place, which no game the rules can
  make holds.
- 41 over what the review changed: all caught.

### What was run on the code as it is delivered

- `npx tsc --noEmit`: clean.
- The whole unit suite: 246 files, 5660 tests.
- Every browser test, once: 158 tests, the round's own two among them. No endurance test: no rule of battle
  changes.

### Pictures

The round's six are `docs/screenshots/kill-marks-*.png`. The run also drew anew every older picture, and those in
which the game now shows something else were kept; the rest differ only by what moves (a lamp, an idle machine, a
line still being typed) and were put back.

- **The tally where it now stands**: the five `changed-*.png` (the plate), `service-record-garage*.png` (after the
  count) and `service-record-launch.png` (after the name).
- **The plate in headquarters**: `contracts-open.png`, `contracts-job.png`, `contracts-asks.png`,
  `nl-contracts-job.png`, `cycle-question.png`.
- **Pictures that had fallen behind the game in earlier rounds**, found by looking at every changed picture and
  not only at the plate's corner: the record under the garage's list (`garage-builds.png`,
  `garage-seven-builds.png`, `nameplate-garage*.png`), the flight at the launch (`nameplate-launch.png`), the
  manual's sixty topics (`database-manual.png`, `seat-manual*.png`), the database's count (`database-world.png`)
  and the count of medals (`pilot-medals*.png`, `pilot-accounts.png`, `pilot-name.png`, `pilot-record.png`,
  `stakes-record.png`).
