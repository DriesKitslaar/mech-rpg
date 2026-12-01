# All weapons: aim once, and everything that can fire, fires (short design)

A small round, stacked on Kill marks. The owner has opted out of question rounds; every call below is mine. No
rule of battle changes: a broadside is the same shots the weapon list fires one at a time, fired one after another.
(Two functions of the automatic player are given a name and exported, so that the order of fire is said in one
place; what that player does is what it did.)

(In the code the move is a `broadside`. "Volley" and "salvo" are taken: a volley is what one weapon fires in one
action, and a salvo is a kind of weapon. On the screen it is `All weapons`.)

This design was built twice. The first build put the move on a row of the weapon list; an independent review
showed that row under a thumb that had not chosen it, and an order of fire that was not the one the guide claimed.
What stands below is the second build. What changed, and why, is under "What the review found".

## Intent

The last four rounds were about the garage. This one is felt in every fight, from the first turn of the first
contract.

A machine carries up to three weapons, and firing them is three trips through two lists: the weapon, then the
machine and the part, three times over, for what is nearly always the same machine and the same part. The moment
a mech game is about, every barrel on one target, is nine presses with two menus between each shot.

One button makes it one decision: pick the machine and the part once, and every weapon that can fire, fires at it,
shot after shot with no menu between them. The bar then says what the whole of it did.

## Goals

- From the weapon list, one press fires every weapon that can fire now at one part of one machine.
- Before the press the pilot sees what it comes to: each weapon's chance, what they add up to, and the warning
  where the heat of all of it would take the machine past its limit.
- Each shot is exactly the shot the list would have fired: the same rolls, costs and rules.
- It stops where going on would not be what the pilot chose.
- Nobody fires more than they meant to by pressing what they pressed yesterday.

## Non-goals

- A bonus for firing together. The same shots mean nothing new to balance: Auto Turn, the odds at the briefing
  and every measured number stay as they are.
- Charging a weapon that has to charge first: the button fires what can fire.
- Choosing the order, or going on to the next machine when the first goes down.
- A change to Auto Turn, which already flies a whole turn.

## Anti-goals

- A shot that goes on into the core of a machine the client wants in one piece, because the part it was aimed at
  came off two weapons earlier.
- A sum in the bar that claims more than was done.
- A press that fired one weapon yesterday and fires all of them today.

## Constraints

- The weapon list has no line to spare: under its heading, three weapons of two lines each fill the panel. What
  is new stands on the heading's line, in the heading's place.
- The panel beside it has one line for what a shot would do.
- Dutch interface strings at most two letters longer than the English, with the same numbers in the same order.
- The long check is every browser test, once, at the end. No endurance test: no rule of battle changes.

## Approaches

1. A row in the weapon list, on the heading's line. Built first. The cursor opened on a weapon, and the row was
   "one press up" from it; but the list goes round, so `Fire, Up, A, A` (the last weapon, yesterday) fired all of
   them, and Down past the last weapon landed on the row too. A habit that kept the cursor on the row after a
   broadside made the list's first press mean two things. Dropped.
2. A row in the action menu. Under `Fire` it moves `Boost` and everything below it one row down, under a thumb
   that knows where they are; above `End Turn` it is six rows from where the decision is made.
3. **A button in the weapon list: R1, said on the heading's line.** Chosen. The list is the weapons alone, and
   Up, Down and A do in it exactly what they did. R1 does nothing else in that list, so no press a pilot knows
   changes meaning. The first objection to it (a button is only hinted at, never chosen) is met by the line: it
   names the button, says what it does, and says what it costs or why it cannot be done. R1 is the Overdrive one
   menu earlier; in the weapon list it was free.
4. A bonus for firing together (more push, say). A rule of battle to teach the automatic player, to measure and
   to explain, for a round that is meant to be small.

## What is built

**The line** (`src/ui/battleFlow.ts`, `src/ui/battleScreen.ts`). Where the weapon list's heading stood:
`R1: All weapons`, written as every line of the game that names a button is, and small, as what is said under
each weapon is; at its right what it would cost now (`EN 230  HEAT 64`). It can be taken when at least two
weapons can be fired at one machine, one after the other; otherwise all of it is dim and it says why: `one ready`
where there is one weapon to fire, `no energy` where each could fire and the turn's energy pays for one alone. It
is no row of the list: the cursor opens where it does today (on the weapon a kill readied, else on the first that
can fire) and goes round the weapons. Nothing is remembered of a broadside from one list to the next.

**What fires, and in what order.** Every fitted weapon that can be fired at the machine under the sights, as far
as the turn's energy pays for them one after another. A weapon that has to charge and has not is left out; a blade
is in when the machine has boosted, as it is in the list.

They fire by the automatic player's own rule for the part aimed at, which is the rule the guide tells a pilot to
fire by: where the weapons together can knock the machine off balance (and would not destroy the part outright),
what pushes hardest goes first, so that the rest land on a staggered machine; then a blade first, a spool that has
wound up before the rest, a punish weapon after whatever else there is to push a steady machine, a white-hot
weapon after what heats its own machine, and a surge weapon last (it takes all the energy there is, and before the
others it would leave them none). Weapons that rank alike keep the order of the list. One rule says it for both
(`pushFirst` and `inFiringOrder` in `src/core/ai.ts`): the automatic player's own, given names.

Which weapon is next is asked again before every shot, on the battle as it then stands, as the automatic player
asks it: a punish that was kept for last fires in its place once the machine staggers. What was left out as the
broadside was aimed (the energy does not pay for it after the others) stays out, so that what fires is what the
line said.

(Auto Turn settles its order for the core and then lowers a single shot to the legs where its odds at the core
are poor. A broadside is aimed at one part, and its order is settled for that part.)

**Aiming.** As with one weapon: the machine fired at last, else the one the contract names, else the first; L1 and
R1 go round the machines at least two of the weapons can be fired at; the parts are listed as they are, and a
machine the client wants whole is opened on a limb. The line under the machine's parts says each weapon's chance
in the order they fire, and what they would do together if each hit: `HIT 62/82/87%  DMG 110`. Each is counted as
the pilot's own machine will stand when that weapon's turn comes, with the energy of those before it spent and
their heat added: a surge by what will be left for it, a white-hot weapon as hot as it will be fired. Where the
part aimed at would come off before the last of them, those after it are not counted: the broadside ends there.
Where one of them alone would destroy the machine it says `DESTROYS`, as it does for one weapon. The bar warns of
an overheat where the heat of all that could fire would take the machine past its limit. A fork among the weapons
marks the machine its hit would leap on to, and a salvo among them marks every other machine with the shot that
comes to it: the marks one weapon has while it is aimed.

**Firing.** At the press the weapons fire one after another. Each is the action the list would have sent, checked
by the rules as it is sent. The broadside ends early:

| When | Why |
| --- | --- |
| The machine is destroyed | There is nothing left to fire at; a kill's weapon is ready again, as ever, and the list is the pilot's |
| The part aimed at is destroyed, and it was not the core | A further shot would pass on to the core for half: that is the pilot's call, and wrong for a machine wanted whole |
| A kill gave a weapon back (here, or elsewhere on the field through a fork or a salvo) | What a kill gives back is the pilot's to spend; a surge still to come would have taken it |
| The battle is over | |

A weapon the rules refuse when its turn comes (the energy went elsewhere) is passed over.

**The sum.** As the menu comes back, the bar says what the broadside did: `All weapons: 5 of 7 hit, 142 damage`
(shots that were rolled for, and the armour that actually came off, what a fork's bolt took from the next machine
included). Where a kill has something to say there (a weapon ready again, a chain), that line stands instead: it
is the one the pilot acts on.

**Words**: the line, its reasons, the sum, in English and Dutch (`Alle wapens`); a point of the guide's chapter on
a fight and a line of its table of buttons, a topic of the manual in the game, and an item of the README.

## What the review found

One independent reviewer read the first build against this design. Nothing critical; five findings that had to be
answered first, and six smaller ones.

| # | Finding | What was done |
| --- | --- | --- |
| 1 | `Fire, Up, A, A` fired the last weapon yesterday and everything today: the cursor goes round onto the row | The row is gone. R1 in the weapon list, said on the heading's line; the list is the weapons alone, and a test presses yesterday's presses |
| 2 | The order was not Auto Turn's, though the guide, the manual and the code said so: Auto Turn fires what pushes hardest first when a stagger is in reach | That part of Auto Turn's rule was given a name (`pushFirst`) and is used by both; each next shot is asked of the rule as the battle stands. A test asks the automatic player itself, over 498 pairings of a build and a machine |
| 3 | An older browser test reads the weapon list from the game's report and would have met the row in it | The list in the report is the weapons alone again; that test was run |
| 4 | A fork or a salvo inside a broadside showed nothing of where its other shots go: a contract could be lost to a shot nobody was shown | The view carries both, and the screen draws the marks one weapon has |
| 5 | Tests missing: a contract that wants a machine whole; where the sights open; that a broadside is remembered as fire at its machine; the order asked of the automatic player; the guide's sentences held to what happens | Added, each one |
| 6 | `one ready` over weapons that were all ready | The reason is given by its cause: `no energy` where the energy pays for one alone |
| 7 | The line counted weapons the stop would not let fire | It counts those that fire if each one hits; the overheat warning stays of all that could fire, since a miss lets the next one fire |
| 8 | A kill said "ready again", and a surge then took what the kill gave back | A kill that gives a weapon back ends the broadside |
| 9, 11 | Two smaller faults of the habit that kept the cursor on the row | Gone with the habit |
| 10 | Words in tests and in the guide that said more than was checked | Reworded; the guide says a kill's line stands in place of the sum |

**Left as it is, with the reason** (the reviewer set these aside as calls for the owner; they are mine in this round):

- A broadside does not pause when a boss changes phase, keep energy back for a stance, or refuse to fire into an
  overheat. It fires what the pilot asked for; the warning is given before the press, and Auto Turn is there for
  a pilot who wants those calls made.
- The later shots of one weapon's burst go on to the core once the part comes off. That is a rule of battle, true
  of a single weapon too, and this round changes none.
- The line does not name the weapons that are left out when energy is short: it has no room. The cost beside it
  and the chances while aiming show how many will fire.
- The half-damage tag shows when any one weapon of the broadside is halved; the chances and the damage do not
  follow what earlier weapons of it do to the machine (a stagger, a part worn down). Both would need the outcome
  of shots that have not been rolled.
- The first weapon list a new pilot sees reads `R1: All weapons  one ready` in grey: true, and gone as soon as a
  second weapon is fitted.
- The seven older pictures that showed the heading `WEAPONS` were retaken with the round's browser tests, and the
  three that show the manual's count of topics.

## Left to the builder

- What the game reports of itself for the tests.
- The browser test: a machine with three weapons opens the list, presses R1, aims, and fires; pictures of the
  list, of the aim with its line, and of the sum in the bar; one in Dutch.
