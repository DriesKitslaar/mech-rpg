# Changed: a machine changed since it was saved says so, and asks to be saved (short design)

A small round, stacked on Service record. The owner has opted out of question rounds; every call below is mine.
No rule of battle changes. (The round was first called Tuned. The bench already tunes parts, and its rules are
`tune`, `tunable` and `tunedPart`: the review asked for one word for one thing, and the screen's word is CHANGED.)

## Intent

A saved build has a name and a record now, and both hang on one thing: the build on the floor being, part for
part, the build that is saved. Change one part of `NIGHTJAR` in the garage and walk out, and the machine that
flies is nobody's: the briefing says `CURRENT BUILD`, the panel says `YOUR MECH`, the flight is counted for no
machine, and nothing on any screen says why. The guide says so, and a player finds out by losing the name.

The garage should know which machine is on its floor, say when that machine has been changed since it was
saved, and ask before the pilot walks out with a named machine in pieces.

## Goals

- The game knows which saved build the build on the floor came from: the place whose build it last was, part
  for part.
- The garage says which machine is on the floor, and says `CHANGED` when it is no longer what is saved there.
- Leaving the garage with a named machine changed asks once: save the changes, or not now.
- Where two places hold the same parts, the machine is the place the pilot loaded: name and record go by that.
- A game kept before this round opens as it did.

## Non-goals

- Saving by itself. A saved build is also what a pilot goes back to after an experiment; changes are saved when
  the pilot says so.
- A question for a build with no name: such a place is a preset, and the garage's plate says `CHANGED` there too.
- The plate on any screen but the garage. The briefing still says `CURRENT BUILD` for a build that is saved
  nowhere: that is what it is.
- Counting flights for a changed machine. A build that is not saved has no record, as before.

## Anti-goals

- A question that comes back every time the garage is left. Not now is an answer: it is not asked again for
  those changes.
- A garage that cannot be left, or a change that is saved without being asked for.
- A plate that says a machine is changed when the build on the floor is, part for part, another saved build; or
  that names the wrong machine as the one that was changed.

## Constraints

- The screen is 310 by 270. The plate stands over the picture, by the machine: at the top left, under the
  header and above the tallest frame's crest, left of the list. (First planned for the foot of the figures: that
  foot is taken, by the paint's hint at the left and the pages' at the right.)
- `GameState.loadouts`, `loadoutNames` and `loadoutRecords` keep their shapes.
- Dutch interface strings at most two letters longer than the English, with the same numbers in the same order.
- The long check is every browser test, once, at the end. No endurance test: no rule of battle changes.

## Approaches

How the game knows the machine:

1. **A place kept with the game** (`GameState.machine?: number`): set when a saved build is loaded or the build
   on the floor is saved, taken along when a part is changed, forgotten when that place is cleared or the pilot
   says not now. Chosen: it is the one fact that is missing, and every other answer is read from it.
2. Guess from likeness (the saved build that differs from the floor by the fewest parts). It guesses wrong as
   soon as two builds share a frame, and a wrong question is worse than none.
3. Ask at every change in the garage. The pilot is tuning; the question belongs at the door.

Where it is said: over the picture, by the machine, as a plate would hang by it in a hangar. Chosen over the
header, which is full; over the list's panel, which is the list; and over the foot of the figures, which holds
two hints already.

## What is built

**Rules** (`src/core/game.ts`):

- `GameState.machine?: number`. `loadLoadout` and `saveLoadout` set it to the place; `clearLoadout` of that
  place forgets it.
- `equip` takes the machine along. A build that some place holds part for part is that place's machine by
  whatever road it came to the floor (a game kept before this round; a build the class page fitted whole):
  changed, it is that machine changed. And where the change makes it, part for part, another kept build, it is
  that one from there on. (Found while building: with the place set by loading and saving alone, a build fitted
  from the class page and then changed was called the machine flown before it, changed; and a game kept before
  the round was asked nothing at its first change, which is the very loss the round is about.)
- `machineAt(state, build)` prefers that place when it holds exactly this build; otherwise as it was (the first
  place that holds the build under a name, else the first that holds it).
- `changedFrom(state)`: the place whose machine the build on the floor was and no longer is, or null: the kept
  place holds a build, that build is not the one on the floor, and no place holds the one on the floor.
- `forgetMachine(state)`: the build on the floor is nobody's.
- `isValidState`: `machine` is absent or a place there is.

**The garage** (`garageFlow.ts`, `garageScreen.ts`):

- Over the picture, on every page where the machine shown is the build on the floor (not on the page of saved
  builds, where it is the one under the cursor): the machine on the floor by its name, or `BUILD 2` for one with
  none; and after it `CHANGED` where `changedFrom` says so. Nothing for a build no place holds.
- B on the garage's first page, with a named machine changed: a question in the list's panel, `NIGHTJAR was
  changed. Save it?`, with `Save` under the cursor and `Not now` under it, and under them what the second means
  (`Not now: it flies unnamed.`). Save writes the build on the floor into that place and leaves; Not now forgets
  the machine and leaves; B goes back to the garage and changes nothing.

**Words**: `CHANGED`, `BUILD n`, the question and its two answers, in English and Dutch; a point in the guide's
section on naming.

## Left to the builder

- The colours of the plate, and what the game reports of itself for the tests.
- The browser test: a part of a named machine changed with the real buttons, the plate, the question, Save, and
  the name back in the briefing; with pictures.
