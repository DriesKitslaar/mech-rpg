# Service record: what a machine has flown (short design)

A small round, stacked on Nameplate. The owner has opted out of question rounds and has said the rounds take
long: no rule of battle changes here, and every call below is mine.

## Intent

A saved build can be called something now. A machine with a name wants a history: `NIGHTJAR`, 24 sorties, 19
won, 41 machines destroyed. The game already counts all of that for the pilot; it has never said which machine
did it. Three numbers kept with each saved build make the seven builds seven machines with a past, and give the
launch something to say about this flight: `SORTIE 25`.

## Goals

- Each saved build keeps a record: contracts flown in it, contracts won, machines destroyed.
- The record is kept with the place, as the name is: saving a tuned machine over itself keeps it, clearing the
  place ends it.
- It is shown where the machine is at home: in the garage, under the list, for the build under the cursor; and
  at the launch, as the number of the sortie that is beginning.
- A game kept before this round opens as it did, with no records; a build's record begins at nothing.

## Non-goals

- A record for a build that is not saved, or for a lent machine (a drill's, a run's, the lent patrol's).
- The simulator: nothing on the range is counted, as nothing there is counted for anything.
- Medals, pay or any other reward for a machine's record. It is a history, not a ladder: the game rewards
  flying many kinds of machine (stripes), and a prize for staying in one would pull against that.
- The record on the briefing, the bill or the battle screen.

## Anti-goals

- A contract that cannot be booked because of anything about a record.
- A line that runs out of the garage's panel or over another, in either language, with the largest numbers.

## Constraints

- The screen is 310 by 270; the garage's list is 130 wide.
- `GameState.loadouts` and `loadoutNames` keep their shapes.
- Dutch interface strings at most two letters longer than the English, with the same numbers in the same order.
- The long check that is run is every browser test, once, at the end. The endurance test is not run: no rule of
  battle changes, and the browser tests book some hundreds of contracts through the changed path.

## Approaches

Where the record is kept:

1. **A list of records beside the saved builds** (`GameState.loadoutRecords?`), absent until a contract is
   booked in a saved build. Chosen: the same shape of thing as the names, written by the same rule
   (`withLoadout`), and every kept game stays valid as it is.
2. One list of "what is kept of a place" holding name and record together. Tidier, and it would change the
   shape of `loadoutNames`, which is in a build the owner has already been sent.
3. Figured from a log of contracts flown. There is no such log, and a history that grows for ever in the kept
   game is a cost with no other use.

Which place a contract counts for:

1. **The place the machine is**: the saved build the briefing fitted, where one was turned to; otherwise the
   place the build on the floor goes by (the first that holds it under a name, else the first that holds it).
   Chosen: it is the rule the name already follows, so the machine named on the panel is the one credited.
2. Every place that holds the same parts. Two records would grow from one flight.

## What is built

**Rules** (`src/core/game.ts`, beside the names):

- `ServiceRecord { flown: number; won: number; kills: number }`.
- `savedRecords(state)`: always `LOADOUT_SLOTS` long; a record where a build is kept (nothing flown is
  `{ 0, 0, 0 }`), null for an empty place.
- `machineAt(state, build)`: the place a build on the floor goes by, from 0; -1 where no place holds it.
- `noteFlight(state, index, won, kills)`: one more flown in that place, one more won if it was, and the kills
  added, each as far as a record goes (`FLOWN_MAX` 9,999 for flown and won, `KILLS_MAX` 99,999). Total: for a
  place there is none of, or an empty one, the game comes back as it was (a contract is never stopped by its
  record). (First written as `noteSortie`, with no end to the counts: the review showed a kept game written
  past what it would open, and the code already calls a build a contract can be taken in a sortie.)
- `saveLoadout` over a kept build keeps its record; `clearLoadout` ends it.
- `isValidState`: `loadoutRecords` is absent, or a list no longer than the places there are, of nulls and
  records whose three numbers are whole, not negative and not past where a record ends, with no more won
  than flown.

**Booking** (`src/ui/app.ts`): the contract's host knows which saved build the briefing fitted. When a contract
flown in the pilot's own machine is booked, the place the machine is has one flight noted, with whether it was
won and what the contract's tally says was destroyed. (Nothing of the simulator or the Gauntlet arrives where
that is done: a lent machine is no place's, and the range books nothing.) A rematch in the arena is a flight
like any other: it is a real fight in that machine. A contract on raised terms that was in the air when the game
was closed is booked for the pilot as walked away from when the game is opened; it is a flight of the machine
on the floor then too, flown and not won.

**Shown**:

| Place | What it says |
| --- | --- |
| Garage, saved builds, under the list (no menu open, the cursor on a kept build) | `SORTIES 24   WINS 19` and under it `DESTROYED 41` |
| Launch, under the bay's word at the top right (a machine that is kept) | `SORTIE 25` (the one beginning) |

**Words**: `SORTIES`, `WINS`, `DESTROYED`, `SORTIE` in English; `UITRUKKEN`, `ZEGES`, `VERNIETIGD`, `UITRUK` in
Dutch. A count of wins is `ZEGES` everywhere in the game; what is destroyed is said in the word the pilot's own
record has for it; and a sortie is an `UITRUK`, because `VLUCHT` is already the Dutch screen's word for a
machine that routs (the review's catch: `VLUCHTEN 24` beside a count of kills read as routs). A section in the
guide and an item in the README.

## Left to the builder

- The colours of the two lines in the garage, and what the game reports of itself for the tests.
- The browser test: one contract flown in a named machine, with the garage before and after and the launch.
