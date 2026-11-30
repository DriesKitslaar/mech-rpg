# Prototypes: what raised terms are flown for

The round after Stakes. Written by the builder under the owner's standing instruction to decide alone, test alone
and deliver a build with a short note: there was no round of questions, and what is marked a call below is the
builder's.

## Intent, and why

Stakes gave a pilot a way to make an open contract harder for more pay. Pay runs out of things to buy: the bench's
three licences are the last of them. A pilot who has those has no reason left to raise the terms, and the hardest
fights in the game go unflown.

This round gives raised terms something to be flown for that money does not buy: **prototypes**. The coast yard
keeps one of everything it built and never sold. It sells a prototype to a pilot whose record shows it will be
flown somewhere dangerous, which is to say on raised terms. There are seven, one for each class of machine, and
each breaks the rule its class lives under. Past them stands a sixth frame from the yard, the **Saker**, part by
part.

Three things the owner has asked for, in his words, are what this round is measured against:

- "Build variété is heel belangrijk ook, archetypen": every prototype is a part that opens a build that could not
  be built before, and every class gets one.
- "hoe zit het met power fantasy? Heel belangrijk in mech games": a prototype is not a few points more of the same.
  Each does a thing nothing else does, and the frame opens every battle with the Overdrive ready.
- New mechs, in the tone of the fast white hero machines of other mech games, "maar dat horen al end game mechs te
  zijn": the Saker is the last thing the game hands out, and the quickest machine in it. Its design is our own:
  nothing of another game's machine, name or look is taken.

## Goals

1. A raised win counts toward something a pilot can see coming: at the moment the terms are chosen, and on the
   page of classes.
2. Seven prototypes, one per class, each earned by flying that class on raised terms, each sold by the shop once
   earned, each breaking one rule in one line of text.
3. The Saker: four frame parts with pictures from the front and from behind, released one at a time by raised wins
   in any class, the core last.
4. Each prototype is proposed as a build on the page of classes once it is on the shelf, so that what it is for is
   shown and can be bought and fitted in one press.
5. The automatic player flies every one of them sensibly, because the odds in a briefing are counted by it and a
   saved build sparred against is flown by it.
6. A pilot who never raises the terms plays the same game as before: the same careers to the credit.

## Non-goals

- No new enemy carries a prototype, and there is no duel for the Saker. (A works pilot in a Saker is a round of
  its own.)
- No choosing between prototypes: every one can be earned, in any order, by flying its class.
- No new counter of anything but what is needed: one count per class.
- Nothing about the terms themselves changes: not what they multiply, not the bond, not the bill.

## Anti-goals

- A prototype that is only bigger numbers. If its line in the shop could be the line of a part already sold, it is
  not one.
- A prototype that makes the part it bends obsolete for everyone: each is dearer, heavier or weaker somewhere than
  the best ordinary part of its kind.
- A reward that needs a class the pilot does not fly: the Saker asks for raised wins, not for seven classes.
- A rule the screen does not say. Every one is a line on the part, a chapter of the manual, and visible where it acts.
- Any change to a fight in which no prototype is fitted: no roll, no decision of the automatic player.

## Constraints

- 310x270 logical pixels; a part's lines are 27 characters; the manual's and the briefing's lines 37.
- Dutch: interface strings at most two letters longer than the English, the same numbers in the same order.
- Kept games from before this round load unchanged and lose nothing. A game that already won on raised terms has
  those wins counted toward the Saker; by class it starts at nothing, because nobody wrote down what was flown.
- Pictures: `low` quality only, through the two image functions and no others, and the ledger's ceiling stands
  ($14, of which $7.95 is spent). A frame is about twelve requests, a weapon or shield two.
- The prototypes are built to order: a run of the Gauntlet turns none up.

## Approaches

**How they are earned**

1. *One list.* Every raised win adds to one total, and the total opens the prototypes in a fixed order. Nothing new
   is kept (the total is in `raised` already). But the order is ours, not the pilot's: a pilot who flies a lancer
   waits for five things it does not want.
2. *By class.* A raised win counts for the class it was flown in, and each class's count opens that class's
   prototype. The total, in any class, opens the Saker. One small count is kept per class. The pilot's own way of
   flying decides what comes first, and trying another class on raised terms is worth something. **Chosen.**
3. *Pick one.* Every so many raised wins the pilot picks a prototype from those left. The most choice, and a screen
   to choose on, a list of what was chosen to keep, and nothing that ties a prototype to its class.

By class is chosen because classes are what the game is already organised round (crowns, stripes, class contracts,
seven saved builds), because it needs no new screen, and because it is the one of the three under which what a
pilot gets first is what that pilot flies.

**What a prototype is**

1. *A better part.* The next step up of what is sold: more damage, more output. Cheap, and exactly the "few points
   more" the anti-goals rule out.
2. *A part that breaks a rule.* One rule of the game does not hold for it. **Chosen**: it is what makes a new build,
   and it can be said in a line.

## What is decided

### How they are earned

- A contract won on raised terms counts **1 on Hazard, 2 on Severe, 3 on Ruinous**: its level.
- It counts for **the class it was flown in** (the class the game already writes the win down for). The count is
  kept per class, through the cycles, in a new optional `proved` (class to count) beside `raised`.
- A class's prototype is on the shelf once that class's count is **6** (`PROTOTYPE_AT`): six Hazard wins, three
  Severe, or two Ruinous, or any mix.
- **The total** is counted from `raised`, which every kept game since Stakes has: Hazard wins + 2 x Severe + 3 x
  Ruinous. It opens the Saker: **head at 15, arms at 30, legs at 45, core at 60** (`SAKER_AT`).
- In the grammar of conditions: `proved:<class>` (that class's count has reached `PROTOTYPE_AT`) and `proving:<n>`
  (the total is at least n). Both are earned, like an arena prize: a later cycle does not hand them out.
- Once earned, a prototype is bought like any part, tuned at the bench like any part, sold back like any part, and
  stays on the shelf for good.

### The seven prototypes

Each class has a rule it lives under. Its prototype is the part for which that rule does not hold.

| Class | The rule | Prototype | What it does | Line on the part |
| --- | --- | --- | --- | --- |
| Duellist | A blade strikes only in a turn that began with a boost, and striking spends the boost | **Partisan** (hand blade) | Strikes from where it stands: needs no boost and spends none | `REACH: needs no boost` |
| Sharpshooter | A weapon that charges fires every other turn | **Metronome** (hand, charge) | Can be charged again in the turn it was fired: charged one turn, it fires every turn after | `RAPID: charge again at once` |
| Artillery | A salvo is one shot at every enemy, so one shot at an enemy alone | **Trident** (shoulder salvo) | Always three shots: one at every enemy, the rest at the target | `SALVO: 3 shots, none idle` |
| Lancer | A generator gives the same every turn, and a lancer lives on it | **Breeder Pile** (generator) | Gives more every turn it has run: +100 a turn, up to +400 | `BREEDS: +100 EN/turn to 400` |
| Bastion | A shield only takes less | **Anvil** (shield) | While it guards, a hit pushes whoever fired it off balance as hard as it would have pushed the Anvil's machine | `REBOUND: guarded push back` |
| Skirmisher | A boost is paid for in energy | **Torch Jets** (booster) | A boost takes no energy: it takes 24 heat | `TORCH: boost for 24 heat` |
| All-rounder | A weapon is of one kind, and armour resists some kinds better | **Skeleton Key** (hand rifle) | Strikes as whichever kind the part it hits resists least | `ADAPT: least resistance` |

The rules, exactly:

- **Reach** (`Weapon.reach`, on a blade). It may be fired in a turn in which its machine has not boosted, and firing
  it never gives up a boost, whatever the arms. It is a blade in every other way: a machine that carries one is a
  duellist. A blade with reach is not counted among the blades spent that poised arms keep their boost through.
- **Rapid** (`Weapon.rapid`, on a weapon that charges). It may be charged in a turn in which it has been fired. It is
  charged like any other (it pays its energy, and then waits a turn), so it is fired at most once a turn.
- **Salvo of N** (`traitPower` on a salvo). It fires N shots: one at every enemy standing but the target, at the
  core, and all the rest at the target, at the part aimed at. Never fewer than one at the target. A salvo with no
  power is the salvo there always was.
- **Ramp** (`Generator.ramp: { step, most }`). At the end of every turn its machine takes, the generator gives `step`
  more from then on, until it gives `most` more. A turn lost to heat is not one taken. What it has gained is part
  of a turn's energy for everything that asks what a turn gives (a boost's price, a guard's, a buffer's room). Every
  battle begins from cold.
- **Rebound** (`Shield.rebound`, a share). When a hit lands on a machine that is guarding and carries the shield, the
  machine that fired is pushed by that share of the hit's whole push (not the half a guard lets through). It may
  stagger on its own turn; it then stands staggered through the round and has its weak turn next. It loses no armour.
- **Burn** (`Booster.burn`, heat). Its boost costs no energy and adds this much heat. A boost that takes its machine
  past its limit overheats it, as a shot does. The automatic player does not boost into an overheat.
- **Adapt** (`trait: 'adapt'`). The resistance its damage is cut by is the least of the three the part hit has. For
  everything else (fire control, ground) it is of the kind it is listed as.

Starting figures (set by flying, like every part: see Measuring):

| Part | Figures |
| --- | --- |
| Partisan | kinetic, DMG 84, ACC 90, EN 120, heat 14, no ammunition, impact 130, weight 150, 7800 c |
| Metronome | kinetic, DMG 110, ACC 90, EN 140, heat 30, 12 rounds at 70 c, weight 130, 8200 c |
| Trident | explosive, DMG 42 x3, ACC 72, EN 140, heat 36, 8 rounds at 120 c, weight 200, 8600 c |
| Breeder Pile | output 520, cooling 30, weight 190, 8800 c; +100 a turn to +400 |
| Anvil | blocks 70%, weight 180, 8400 c; rebound 100% |
| Torch Jets | thrust 46, cost 0%, weight 70, drain 25, 8000 c; 24 heat a boost |
| Skeleton Key | kinetic, DMG 66, ACC 84, EN 130, heat 28, 14 rounds at 55 c, weight 115, 7600 c |

### The Saker

The coast yard's frames are the Shrike, the Sterling, the Sirocco, the Solstice and the Sovereign. The Saker is the
sixth: the test article the yard flies its ideas on, never offered to anybody. It is the quickest machine in the
game and among the thinnest, and it aims better than anything. It is not painted: bare pale metal and dark
composite, with the yard's test markings on it.

- **Its core is ready** (`FramePart.ready`, a core only): a pilot who has an Overdrive opens every battle with the
  meter full. Line on the part: `READY: Overdrive from start`.
- Starting figures: head AP 62, aim +24; core AP 215, ready; arms AP 108, aim +20; legs AP 150, capacity 1000,
  mobility 58. Light resistances (0.15 to 0.25). 9400 to 14000 c a part. Built to order.
- Released by the total: head 15, arms 30, legs 45, core 60. The parts fit any other frame's, as all parts do.

### Where it shows

- **Briefing, on the page of the terms**, when the terms are raised and the contract counts for a class: what a win
  here counts, and how far that class's prototype and the Saker stand.
  ```
  PROTOTYPES: a win here counts 3.
  Lancer 4/6   Saker 23/30
  ```
  A class whose prototype is out says its name in place of the count; a Saker all out is left off.
- **Pilot, page of classes**: on the title line of the class under the cursor, at the right: `PROTOTYPE 4/6`, and
  once out the part's name. And the build the page proposes for a class is, once its prototype is on the shelf and
  can be paid for, a build round that prototype: bought and fitted with A, as the page already does.
- **A toast** when a win puts a prototype, or a part of the Saker, on the shelf: `PROTOTYPE RELEASED` and its name.
- **Shop and garage**: the part's line, as for every part that does something of its own.
- **In battle**: nothing new to learn where the existing screen already says it (shots at the target, energy this
  turn, heat, the meter). A rebound is said over the machine it pushes.
- **Mail**: one letter from the yard when the first raised win is booked, saying what it will sell and for what; one
  when the Saker's core is out.
- **Manual**: one chapter on how prototypes are earned, one on what the seven do, and the Saker in the chapter on
  the yard's frames. The guide (`docs/handleiding.md`) and the README say the same.
- **Medals**: the first prototype released; all seven; the Saker whole.
- **Database**: the yard's entry says it keeps a pattern room.

### Words

English / Dutch: prototype / prototype; released / vrijgegeven; `PROTOTYPE 4/6` / `PROTOTYPE 4/6`. The count has no
name of its own on screen: it is "counts 3" and "4/6". Part names are not translated, as no part's is.

### Pictures

- The Saker: a front drawing and a drawing from behind, cut into head, core, legs and two arms each, as the yard's
  other frames were. Its look is its own: unpainted, long-legged, swept back, with test markings; no likeness to any
  machine of another game.
- Partisan, Metronome, Trident, Skeleton Key and Anvil: a picture each, and each from behind, as every carried
  thing has. The generator and the booster are inside the machine and have none.

### Measuring

- The careers (`scripts/career.ts --all --cycles 2`) come out the same to the credit as before the round.
- Each prototype is flown on contracts in a build of its class against the same build with the best ordinary part
  in its place, by the automatic player, as the Arsenal round measured its weapons. A prototype should win more than
  the part it replaces and not turn a losing contract into a certain one; figures are moved until that holds, and
  written in the plan.
- The Saker is flown against the yard's other frames with the same weapons.
- The long game on raised terms (`scripts/stakes.ts`) says how many contracts the seven and the Saker take.

## Left to the builder

- The exact figures, by measurement, within what the anti-goals allow.
- Where the two lines of the briefing sit among the lines of the terms, and what gives way when there is no room.
- The cue for a rebound on the field, and whether the ramp is said as a turn begins.
- The wording of the letters, the manual chapters and the medals, in both languages.
- The prototype builds proposed for each class.
- The test markings and colours of the Saker, and how its parts are told apart when cut.
