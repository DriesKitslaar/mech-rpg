# Prototypes: what raised terms are flown for

The round after Stakes. Written by the builder under the owner's standing instruction to decide alone, test alone
and deliver a build with a short note: there was no round of questions, and what is marked a call below is the
builder's.

## Intent, and why

Stakes gave a pilot a way to make an open contract harder for more pay. Pay runs out of things to buy: the bench's
three licences are the last of them. A pilot who has those has no reason left to raise the terms, and the hardest
fights in the game go unflown.

This round gives raised terms something to be flown for that money does not buy: **prototypes**. Nothing a yard
builds may be sold until the **Proof House** has passed it, and the Proof House passes a part by seeing it flown
somewhere dangerous, which is to say on raised terms. It sells what it has passed to the pilot who flew there.
There are seven prototypes, one for each class of machine, and each breaks the rule its class lives under. Past
them stands the Proof House's own test frame, the **Saker**, part by part.

(A proof house is the body that proves barrels by firing them over-loaded and stamps what holds. It is new to the
story and stands outside it: it writes to a pilot when that pilot first wins on raised terms, whenever that is.
The coast yard is not heard of until after the verdict, and raised terms open after the introductions: the yard
could not have been the seller.)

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

- No enemy of the game's own carries a prototype, and there is no duel for the Saker. (A pilot in a Saker is a
  round of its own.) The mirror and a spar fly the pilot's own builds, prototypes and all, by the enemy's side of
  the automatic player: both sides of it fly them.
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
| Duellist | A blade strikes only in a turn that began with a boost, and striking spends the boost | **Partisan** (hand blade) | Strikes from where it stands: needs no boost and spends none | `REACH: needs no Boost` |
| Sharpshooter | A weapon that charges fires every other turn | **Metronome** (hand, charge) | Can be charged again in the turn it was fired: charged one turn, it fires every turn after | `RAPID: charge again at once` |
| Artillery | A salvo is one shot at every enemy, so one shot at an enemy alone | **Trident** (shoulder salvo) | Always three shots: one at every enemy, the rest at the target | `SALVO: 3 shots, none idle` |
| Lancer | A generator gives the same every turn, and a lancer lives on it | **Breeder Pile** (generator) | Gives more every turn it has run: +50 a turn, up to +200 | `BREEDS: +50/turn, max +200` |
| Bastion | A shield only takes less | **Parry Plate** (shield) | While it guards, a hit pushes whoever fired it off balance: by the half of the push its guard turned away | `REBOUND: guard pushes back` |
| Skirmisher | A boost is paid for in energy | **Torch Jets** (booster) | A boost takes no energy: it takes 24 heat | `TORCH: Boost for 24 heat` |
| All-rounder | A weapon is of one kind, and armour resists some kinds better | **Skeleton Key** (hand rifle) | Strikes as whichever kind the part it hits resists least | `ADAPT: least resistance` |

The rules, exactly:

- **Reach** (`Weapon.reach`, on a blade). It may be fired in a turn in which its machine has not boosted, and firing
  it never gives up a boost, whatever the arms. A machine that carries one is a duellist. Everything that follows
  from a blade needing a boost does not follow for it: it is a weapon on legs that cannot boost (a build with only
  that blade may leave the garage on tracks), it counts as the weapon a pilot must keep, it asks only its own
  energy, and its line says `REACH` where another blade's says what it spends. It is not counted among the blades
  spent that poised arms keep their boost through.
- **Rapid** (`Weapon.rapid`, on a weapon that charges). It may be charged in a turn in which it has been fired. It is
  charged like any other (it pays its energy, and then waits a turn), so it is fired once a turn, as any weapon is.
  (Second Wind gives the turn again, to it as to every weapon.)
- **Salvo of N** (`traitPower` on a salvo). It fires N shots: one at every enemy standing but the target, at the
  core, and all the rest at the target, at the part aimed at. Never fewer than one at the target. A salvo with no
  power is the salvo there always was.
- **Ramp** (`Generator.ramp: { step, most }`). At the end of every turn its machine takes, the generator gives `step`
  more from then on, until it gives `most` more. A turn lost to heat is not one taken. What it has gained is part
  of a turn's energy for everything that asks what a turn gives (a boost's price, a guard's, a buffer's room). Every
  battle begins from cold.
- **Rebound** (`Shield.rebound`, a share). When a hit lands on a machine that is guarding and carries the shield, the
  machine that fired is pushed by that share of the hit's whole push (not the half a guard lets through), **for its
  size**: the push is multiplied by what the firer's own bar was multiplied by (its toughness: the scale of the
  contract). Opposition on Ruinous terms stands on a bar three times as long and pushes no harder for it; without
  this the plate would do a third as much exactly where it is meant to be flown. The firer may stagger on its own
  turn; it then stands staggered through the round and has its weak turn next. It loses no armour.
- **Burn** (`Booster.burn`, heat). Its boost costs no energy and adds this much heat. A boost that takes its machine
  past its limit overheats it, as a shot does. The automatic player does not boost into an overheat.
- **Adapt** (`trait: 'adapt'`). The resistance its damage is cut by is the least of the three the part hit has. For
  everything else (fire control, ground) it is of the kind it is listed as.

**A machine carries one prototype** (`prototype: true` on the seven; `validatePlayerBuild` says `prototypes` of a
build with two). This was not in the first design: it is what the measuring asked for (see the builder check,
point 12). Each prototype breaks one rule, and a machine flies with one broken; a pilot with several has a build for
each. The garage says `One prototype only`; every prototype says `PROTOTYPE: one a machine` as the last line of its
card. The Saker's parts are frame parts, not prototypes: a Saker carries one like any frame.

Figures as measured (the first figures are in the history of this file; what moved, and why, is in the plan):

| Part | Figures |
| --- | --- |
| Partisan | kinetic, DMG 80, ACC 90, EN 130, heat 14, no ammunition, impact 130, weight 70, 5200 c |
| Metronome | kinetic, DMG 110, ACC 90, EN 110, heat 26, 12 rounds at 70 c, weight 120, 5600 c |
| Trident | explosive, DMG 30 x3, ACC 72, EN 140, heat 36, 8 rounds at 120 c, weight 170, 5800 c |
| Breeder Pile | output 520, cooling 30, weight 160, 6000 c; +50 a turn to +200 |
| Parry Plate | blocks 70%, weight 55, 4600 c; rebound 50% |
| Torch Jets | thrust 46, cost 0%, weight 50, drain 25, 5200 c; 24 heat a boost |
| Skeleton Key | kinetic, DMG 80, ACC 84, EN 130, heat 28, 14 rounds at 55 c, weight 110, 5000 c |

### The Saker

The Proof House's own frame: the test article it proves other people's parts on, never offered to anybody. It is
the quickest machine in the game and among the thinnest, and its head aims better than any. It wears what a
flight-test article wears: orange and white over dark composite, with proof marks and test markings on it. (As
first written it was bare pale metal; the pictures were made in the test colours, which read better against every
battlefield.)

- **Its core is ready** (`FramePart.ready`, a core only): a pilot who has an Overdrive opens every battle with the
  meter full. Line on the part: `READY: Overdrive from start`.
- Starting figures: head AP 62, aim +26; core AP 215, ready; arms AP 108, aim +16; legs AP 150, capacity 1000,
  mobility 64 (the Wraith, the arena's prize, has 60 and aims at +24: the Saker is past both; the Shrike keeps the
  best arms there are for a hand weapon). Light resistances (0.15 to 0.25). Built to order. Part for part it costs
  and draws a little less than a Sovereign (6000, 8400, 5800, 7200 c), which nothing outdoes in either.
- Released by the total: head 15, arms 30, legs 45, core 60. The parts fit any other frame's, as all parts do.

### Where it shows

- **Briefing, on the page of the terms**, when the terms are raised and the contract counts for a class: what a win
  here counts, and how far that class's prototype and the Saker stand.
  ```
  PROTOTYPES: a win here counts 3.
  Lancer 4/6   Saker 23/30
  ```
  A class whose prototype is out says so in place of the count (`Lancer: released`; the part's name does not fit
  the row beside the Saker's count for the longest class names, in either language: the page of classes and the
  shop say the name); a Saker all out is left off.
- **Pilot, page of classes**: on the title line of the class under the cursor, at the right: `PROTOTYPE 4/6`, and
  once out the part's name. Every class says it, `PROTOTYPE 0/6` for one that has counted nothing, from the
  pilot's first win on raised terms; before that the page says nothing of prototypes. And the build the page proposes for a class is, once its prototype is on the shelf and
  can be paid for, a build round that prototype: bought and fitted with A, as the page already does. The build is
  the one the page would propose otherwise, with the prototype in the place of the part it is the answer to: so it
  is there for a pilot who earned the prototype early as for one at the end.
- **A toast** when a win puts a prototype, or a part of the Saker, on the shelf: `PROTOTYPE RELEASED` and its name;
  a part of the Saker under `TEST FRAME RELEASED` (the frame is no prototype). Nothing is announced as a game
  kept from before the round is opened: an announcement is of what a win put there.
- **Shop and garage**: the part's line, as for every part that does something of its own.
- **In battle**: nothing new to learn where the existing screen already says it (shots at the target, energy this
  turn, heat, the meter). A rebound is said over the machine it pushes.
- **Mail**: one letter from the Proof House when the first raised win is booked, saying what it will sell and for
  what, and that a machine carries one prototype; one when the Saker's first part is out (at fifteen), saying what
  the frame is and at what counts the rest follows. Both give the counts as counts, so that they are true of a
  pilot who reads them late.
- **Manual**: one chapter on how prototypes are earned, one on what the seven do, and one on the Saker. The guide
  (`docs/handleiding.md`) and the README say the same.
- **Medals**: the first prototype released; all seven; the Saker whole.
- **Database**: an entry for the Proof House.

### Words

English / Dutch: prototype / prototype; released / vrijgegeven; `PROTOTYPE 4/6` / `PROTOTYPE 4/6`. The count has no
name of its own on screen: it is "counts 3" and "4/6". Part names are not translated, as no part's is.

### Pictures

- The Saker: a front drawing and a drawing from behind, cut into head, core, legs and two arms each, as the other
  frames were. Its look is its own: a test article's orange and white, long-legged, swept back, with a sensor
  probe and test markings; no likeness to any
  machine of another game.
- Partisan, Metronome, Trident, Skeleton Key and Parry Plate: a picture each, and each from behind, as every carried
  thing has. The generator and the booster are inside the machine and have none.

### Measuring

- The careers (`scripts/career.ts --all --cycles 2`) come out the same to the credit as before the round.
- Each prototype is flown on contracts in a build of its class against the same build with the best ordinary part
  in its place, by the automatic player, as the Arsenal round measured its weapons. A prototype should win more than
  the part it replaces and not turn a losing contract into a certain one; figures are moved until that holds, and
  written in the plan.
- The Saker is flown against the other late frames with the same weapons.
- The long game on raised terms (`scripts/stakes.ts`) says how many contracts the seven and the Saker take.

## The builder check, and the calls made on it

A fresh reader was handed this document and the code and asked what could not be planned from it. None of what
came back needed the owner; each was settled by the builder as follows.

1. *What bounds a machine that carries several prototypes at once?* The anti-goal of the Stakes round stands: the
   top terms must still be a bet for the best machine there is. So the measuring flies, beside each prototype alone,
   the machine that stacks them (a Saker with every prototype it can carry) against every contract on Ruinous terms
   (`scripts/stakes.ts --top`) and against the seven masters and the keeper of the seat; figures come down until
   Ruinous is good odds on no more than half of what the board offers, and no master is a certainty.
2. *Rebound shrinks as the terms rise.* True, and it would have made the plate weakest where it is meant to be
   flown. The rebound goes by the firer's size (see the rule).
3. *Can pictures be made?* The service is reached as in the earlier rounds, with its address given on the command
   line. If it cannot be reached the round is held until it can: the Saker does not ship on stand-in pictures.
4. *The yard is not in the story when a prototype can first be bought.* True. The seller is the Proof House, new to
   the story and outside it (see Intent). Nothing said of the coast yard changes.
5. *Ready.* Every battle, literally: the second and third battle of a contract open with the meter full as well.
   (Measured: with the late duellist's things on Severe terms a Saker wins 52 flights in a hundred without an
   Overdrive and 73 with one; a Sovereign 70 and 76. It is the best light frame once the pilot has an Overdrive,
   and not the machine a Sovereign is.)
6. *Reach.* Not "a blade in every other way": see the rule.
7. *Built to order.* Was a property of frame parts only; it is now one of every kind of part a prototype is.
8. *The proposed build.* Made from the build the page proposes already, so that it is on the shelf whenever the
   prototype is.
9. *The pilot's page.* The right end of the class's title line already says when the class is the one flown: the
   prototype's count stands beside it, not over it.
10. *Weights.* As first written every prototype was heavier than nearly anything of its kind, and hardly a build of
    the game's own could carry one: a reward that does not fit. They were lightened until at least one of the three
    builds the page proposes for each class carries that class's prototype (the figures in the table are those).
11. Also settled while building: the shield is the **Parry Plate** (Anvil is a pilot of the arena); prototypes are
    the dearest parts of their kinds and no dearer than that asks; the Saker's arms aim under the Shrike's.
12. *What the measuring found, and what was done about it.* A Saker carried five of the seven at once, and that
    machine won Ruinous terms at 18 of 20 or better on 33 contracts of 36 and every master every time: point 1 was
    not met, and no trimming of figures would have met it, because the rules multiply. So a machine carries one
    prototype. It is also the better game: seven prototypes are seven builds, not one. The figures were then moved
    on what each prototype does alone in the late build of its class (see the plan): the Metronome and the Skeleton
    Key up (as first written they made their classes no better), the Trident and the Breeder Pile down (they made
    theirs half as strong again, and their own master a certainty), the Partisan's energy up (a blade that needs no
    boost leaves its machine the energy to guard every turn: that, not its damage, is what it is worth), and the
    Parry Plate's rebound to the half its guard turns away (a master's own blows staggered it every turn). The
    duellist's prototype takes the place of the lesser of two blades. And the prototypes were lightened again, so
    that the late build of every class carries its own.

## Left to the builder

- The exact figures, by measurement, within what the anti-goals allow.
- Where the two lines of the briefing sit among the lines of the terms, and what gives way when there is no room.
- The cue for a rebound on the field, and whether the ramp is said as a turn begins.
- The wording of the letters, the manual chapters and the medals, in both languages.
- The prototype builds proposed for each class.
- The test markings and colours of the Saker, and how its parts are told apart when cut.
