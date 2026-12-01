# Kill marks: a machine wears what it has destroyed, and greets its pilot in the hangar (short design)

A small round, stacked on Changed. The owner has opted out of question rounds; every call below is mine. No rule
of battle changes, and nothing new is kept with the game.

(The round was first called Marks. A mark is already an elite enemy's trait in the rules of battle: `MARK`,
`MARKS`, `marksFor`, `STRINGS.tags.marks`, and a test file `tests/core/marks.test.ts`, which the round's first
commit wrote over with its own tests. The review found it. The file is back as it was, and everything of this
round is called a kill mark: `KILL_MARKS_AT`, `killMarksFor`, `killMarksEarned`, a plate's `killMarks`.)

## Intent

A saved build has a name, a record and, since the last round, a plate by it in the garage. The plate is only in
the garage, and the record is three numbers under a list. A machine that has put fifty others on the ground looks
exactly like one that left the shop this morning.

Two small things make a machine look like its history, where the pilot sees it first:

- **Kill marks.** A machine earns a mark at 10, 25, 50, 100 and 250 machines destroyed: a tally of up to five
  bars after its name, where the name stands by the machine: on its plate and at the launch.
- **The plate in the hangar.** Headquarters is the first screen of every sitting, and the machine stands in it.
  The plate stands by it there too: name, marks, and `CHANGED` where it has been changed and not saved.

The second also closes the one road the last round left open: a game closed inside the garage was not asked
anything when it was opened again, and nothing outside the garage said the machine had been changed. Now the
first screen says so.

## Goals

- A mark is earned by the machine, from its own record, at fixed counts; it is said once, as it is earned.
- The marks stand after the name on the plate (garage and headquarters) and at the launch, and beside the count
  of what was destroyed under the garage's list.
- Headquarters shows the plate of the machine on the floor, as the garage does.
- A game kept before this round opens as it is: the marks are read from the record it has.

## Non-goals

- Anything a mark is good for in a fight or at the shop. It is a history, as the record is: the game rewards
  flying many kinds of machine (stripes), and a prize for staying in one would pull against that.
- Marks for a build that is not saved, or for the pilot (the pilot has a name of their own for that).
- The marks painted on the machine's picture itself.
- A sixth mark, or counts past 250.
- A tally on the battle's panel, in the lists of saved builds or at the briefing. There the name is a row among
  rows; the count, with its tally, is a press away in the garage.
- A word of kill marks in the manual inside the game: it has none of the record they are read from either. The
  guide has the point.

## Anti-goals

- A plate in headquarters that says something other than the garage's plate says of the same game.
- A mark announced twice, or for a machine that did not fly the contract.
- Marks that run into the word after them, or out over the list or the panel, with the widest name in Dutch.

## Constraints

- The screen is 310 by 270. The plate is written over the picture, the same height above the machine in both
  rooms: headquarters draws the machine lower than the garage does, and the plate hangs lower with it.
- Nothing is added to the kept game. `ServiceRecord` keeps its shape.
- Dutch interface strings at most two letters longer than the English, with the same numbers in the same order.
- The long check is every browser test, once, at the end. No endurance test: no rule of battle changes.

## Approaches

What a mark is drawn as:

1. **A tally of bars** after the name, one a mark, as marks are painted on a hull. Chosen: five of them are
   twenty pixels wide, they need no letter the font may not have, and a count of five reads at a glance.
2. Stars or a word (`ACE`). A star is a glyph the font does not have at this size, and a word is five words to
   translate and to fit.
3. A number (`x3`). It reads as a count of something else.

Where the plate's drawing lives: the garage draws it today. Headquarters needs the same, so the plate becomes one
piece that both screens call with what the garage's flow already works out (place, name, changed) and the
machine's marks: one rule for what the plate says (`plateOf`, in the rules), one drawing.

## What is built

**Rules** (`src/core/game.ts`, beside the record):

- `KILL_MARKS_AT = [10, 25, 50, 100, 250]`.
- `killMarksFor(kills)`: how many of those counts a number of machines destroyed has reached: 0 to 5.
- `killMarksEarned(before, after)`: the places whose machine has more marks after than before, each with the mark it
  reached and the count it stands for. A place that was cleared, or whose build was saved over, has earned
  nothing.
- `plateOf(state)`: what the plate says of the build on the floor, or null for a build that is nobody's: its
  place, its name where it has one, whether it has been changed, and its marks.

**Shown**:

| Place | What it shows |
| --- | --- |
| Garage, the plate | `NIGHTJAR`, its marks, and `CHANGED` where it is |
| Headquarters, the same place over the picture | The same plate, for the same game |
| Launch, after the machine's name | Its marks |
| Garage, saved builds, under the list | The marks after `DESTROYED 41` |
| An announcement, when a contract takes a machine to a mark (it comes up over the bill) | `KILL MARK`, the tally it makes, and `NIGHTJAR: 50 DESTROYED` |

The announcement names the machine by its name, or by its place where it has none (`BUILD 3: 10 DESTROYED`), and
the count is the mark's: a machine that went from 49 to 53 is said to have 50. It is queued after the stripes the
contract earned and before its medals.

A tally is drawn in the colour its name is written in (a place with no name has a dimmer label, and dimmer bars).
Over a picture, which is the plate alone, each bar stands on a dark edge, as the words there do; in a panel, a
notice or at the launch it is plain.

**Words**: `KILL MARK` and the line under it, in English and Dutch (`KERF`); a point in the guide's section on a
machine's record, and an item of the README.

## Left to the builder

- The size of a bar, and what the game reports of itself for the tests.
- The browser test: a named machine one short of a mark flies a contract with the real buttons. Pictures of
  headquarters before, the launch as it goes out, the announcement over the bill, headquarters and the garage
  after; and one in Dutch of a changed machine as headquarters shows it when the game is opened.
