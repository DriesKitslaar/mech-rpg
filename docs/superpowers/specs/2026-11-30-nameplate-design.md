# Nameplate: a machine with a name of its own (short design)

A small round. The owner has opted out of question rounds (the standing instruction: decide, build, test,
deliver an APK and a short note in Dutch), and has just said the last round took very long: this one changes no
rule of battle, and every call below is mine.

## Intent

The game keeps seven builds for a pilot, tells each by its class, and has spent many rounds making builds differ.
What it cannot do is let a pilot call one of them anything. A machine that is `2  Lancer` in a list is a row; one
that is `NIGHTJAR` is the pilot's. A name is the cheapest thing that makes seven builds seven machines, and it is
seen in every fight.

## Goals

- A saved build can be given a name, the name can be changed, and it can be taken off again.
- The name is entered with the letters the pilot's own callsign is entered with: one to eight capitals and digits.
- Where the game shows that build, or says which build is meant, it says the name: the garage's list of saved
  builds, the briefing's corner (the build a contract is taken in), the launch, the pilot's own panel in battle,
  and the range's rows of builds to spar with.
- The build on the floor goes by the name of the saved build it is (the same parts in every place). A build on
  the floor that is saved nowhere has no name, and is said as it is today.
- A machine that is lent (a drill's, a run's of the Gauntlet, the stock frame of a patrol flown while the pilot's
  own cannot deploy) has no name, though the pilot may keep a build of the very same parts under one.
- A game kept before this round opens as it did, with no names.

## Non-goals

- A name for a build that is not saved. (Saving is one press; the name is of the place it is kept in.)
- Spaces, small letters or signs in a name; a longer name than a callsign.
- The name in the story's text, in what enemies say, on the bill, or in the lines that already say `BUILD 2`
  (a part short, cannot deploy, a class asked for, the shop's warnings): the list writes the place's number
  before the name (`2  NIGHTJAR`), so those lines still say which machine they mean.
- Anything a name does. It is a word.

## Anti-goals

- A name that pushes a line off the screen or over another, in either language.
- A name lost because the pilot tuned the machine and saved it again.
- A kept game that will not open because of anything about names.

## Constraints

- The screen is 310 by 270. A name is at most eight letters (`BUILD_NAME_MAX`, the callsign's own limit).
- `GameState.loadouts` keeps its shape: `(Build | null)[]`. It has dozens of readers, and a `Build` is a map of
  places to parts that is walked as such (`Object.values(build)`) in many of them.
- Dutch interface strings at most two letters longer than the English, with the same numbers in the same order.
- Nothing is merged without the owner's word. The long checks (every browser test, the endurance test) are run
  once, at the end.

## Approaches

Where the name is kept:

1. **A list of names beside the list of builds** (`GameState.loadoutNames?: (string | null)[]`), absent until a
   name is given. Chosen: an optional field makes every game kept so far valid as it is, and no reader of
   `loadouts` changes.
2. A saved build as a thing with a build and a name. The cleaner model, and a change to the kept shape of
   `loadouts` and to every reader of it: a migration, for a word.
3. The name inside the `Build`. A `Build` is walked as a map of parts all over the rules (counting what is owned,
   `sameBuild`, `prototypesIn`): a place in it that is no part would be a fault waiting in each of them.

How it is entered:

1. **A mode of the garage that shows the callsign's grid of letters**, with the grid's own behaviour moved out of
   the callsign screen so both use one. Chosen: the garage keeps its page and cursor, the change is kept as every
   change in the garage is, and there is no new screen for the app, the music or the tests to know of.
2. A screen of its own, like the callsign's. It has to find its way back into the garage's page and row.
3. A list of ready names. No typing; and not the pilot's name for the machine.

## What is built

**Rules** (`src/core/game.ts`, beside the saved builds):

- `BUILD_NAME_MAX = CALLSIGN_MAX`; `isBuildName(value)`: what a callsign is.
- `savedNames(state)`: always `LOADOUT_SLOTS` long; a name only where a build is kept (a name against an empty
  place, which only a game written by hand could hold, is read as none).
- `nameLoadout(state, index, name | null)`: gives the build in a place a name, or takes it off. Refused (thrown,
  as the other loadout rules do): a place there is none of, an empty place, a name that is no name. The name a
  build already has, given again, is no change: the game handed in comes back.
- `saveLoadout`: saving over a build that is kept leaves its name (the machine was tuned and saved again);
  saving into an empty place leaves that place with no name.
- `clearLoadout`: the name goes with the build.
- `nameOfBuild(state, build)`: the name of the first saved place that holds this build under a name, or null.
  (The same parts may be kept in two places; a name given to either is the machine's. As first written it was
  the first place that held the build, named or not: the review showed a named machine going unnamed for it.)
- `isValidState`: `loadoutNames` is absent, or a list no longer than the places there are, of nulls and names.
  Anything else is not opened.

**The grid** (`src/ui/letterGrid.ts`, new): the letters, the cursor, what is typed and the two keys, as the
callsign screen has them today, and the drawing of them. `CallsignScreen` uses it and behaves as it did.

**The garage**: the menu of a saved build gains `Name` (after `Save current build`; shut on an empty place). It
opens the grid over the garage, headed `NAME THIS MACHINE`, with the name the build has. A is a letter or a key;
B erases, and with nothing typed goes back and changes nothing; `OK` keeps what is typed, and with nothing typed
takes the name off (the grid says so under the keys). The list then reads `2  NIGHTJAR` with the class beside
it, where an unnamed build reads `2  Lancer` with its frame beside it, as today.

**Where it is said**:

| Place | Without a name (as today) | With one |
| --- | --- | --- |
| Garage, saved builds | `2  Lancer` · `Ronin` | `2  NIGHTJAR` · `Lancer` |
| Briefing, the corner and the page of the build | `SAVED BUILD 2` / `CURRENT BUILD` | `2  NIGHTJAR` / `NIGHTJAR` |
| Launch, top left | callsign, class | callsign, name, class |
| Battle, the pilot's panel | `YOUR MECH` | `NIGHTJAR` |
| Range, a build to spar with | `Saved Build 2` | `NIGHTJAR` (the row, the page's title, the briefing's list of what to expect, and the machine in the fight) |

A saved build that is turned to at the briefing goes into the fight under the name of its own place, as the
briefing said it, also where another place holds the same parts under another name.

**Words**: `Name`, `NAME THIS MACHINE`, `OK with no letters: no name`, in English and Dutch; a point in the guide
and an item in the README.

## Left to the builder

- Where exactly the third line of the launch's words stands, and the colour of the name there and in battle.
- What the game reports of itself for the tests (the names beside the saved builds, the grid while it is up).
- The browser test: one that names a build with the real buttons and sees it in the briefing, at the launch and
  in the fight, with pictures.
