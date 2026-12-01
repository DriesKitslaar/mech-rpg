# All weapons: aim once, and everything that can fire, fires (short design)

A small round, stacked on Kill marks. The owner has opted out of question rounds; every call below is mine. No
rule of battle changes: a broadside is the same shots the weapon list fires one at a time, fired one after another.
(One function of the rules is given a name and exported, so that the order of fire is said in one place; what it
does is what the automatic player did.)

(In the code the move is a `broadside`. "Volley" and "salvo" are taken: a volley is what one weapon fires in one
action, and a salvo is a kind of weapon. On the screen it is `All weapons`.)

## Intent

The last four rounds were about the garage. This one is felt in every fight, from the first turn of the first
contract.

A machine carries up to three weapons, and firing them is three trips through two lists: the weapon, then the
machine and the part, three times over, for what is nearly always the same machine and the same part. The moment
a mech game is about, every barrel on one target, is nine presses with two menus between each shot.

One row makes it one decision: pick the machine and the part once, and every weapon that can fire, fires at it,
shot after shot with no menu between them. The bar then says what the whole of it did.

## Goals

- From the weapon list, one choice fires every weapon that can fire now at one part of one machine.
- Before the press the pilot sees what it comes to: each weapon's chance, what they add up to, and the warning
  where the heat of all of it would take the machine past its limit.
- Each shot is exactly the shot the list would have fired: the same rolls, costs and rules.
- It stops where going on would not be what the pilot chose.
- Nobody fires more than they meant to by pressing what they pressed yesterday.

## Non-goals

- A bonus for firing together. The same shots mean nothing new to balance: Auto Turn, the odds at the briefing
  and every measured number stay as they are.
- Charging a weapon that has to charge first: the row fires what can fire.
- Choosing the order, or going on to the next machine when the first goes down.
- A change to Auto Turn, which already flies a whole turn.

## Anti-goals

- A shot that goes on into the core of a machine the client wants in one piece, because the part it was aimed at
  came off two weapons earlier.
- A sum in the bar that claims more than was done.
- A list in which a pilot who never chose the row meets it under their thumb.

## Constraints

- The weapon list has no line to spare: under its heading, three weapons of two lines each fill the panel. The
  row stands on the heading's line, in the heading's place.
- The panel beside it has one line for what a shot would do.
- Dutch interface strings at most two letters longer than the English, with the same numbers in the same order.
- The long check is every browser test, once, at the end. No endurance test: no rule of battle changes.

## Approaches

1. **A row in the weapon list, on the heading's line.** Chosen. It is where the pilot is when they decide what
   to fire, it costs no room, and the cursor still opens on a weapon: the row is one press up from it.
2. A row in the action menu. Under `Fire` it moves `Boost` and everything below it one row down, under a thumb
   that knows where they are; above `End Turn` it is six rows from where the decision is made.
3. A button in the weapon list (R1). Nothing on the screen would be chosen, only hinted at, and R1 is the
   Overdrive's one menu earlier.
4. A bonus for firing together (more push, say). A rule of battle to teach the automatic player, to measure and
   to explain, for a round that is meant to be small.

## What is built

**The row** (`src/ui/battleFlow.ts`, `src/ui/battleScreen.ts`). The weapon list's first line is `All weapons`,
with at its right what it would cost now (`EN 46  HEAT 38`). It can be chosen when at least two weapons can be
fired at one machine; otherwise it is dim and says `one ready`. The cursor opens where it does today (on the
weapon a kill readied, else on the first that can fire), with one exception: a pilot who fired a broadside opens
on the row again, until they fire a single weapon themselves. That is how Auto Turn is offered again, and the
choice goes with the pilot from one battle of a contract to the next, as that does.

**What fires, and in what order.** Every fitted weapon that can be fired at the machine under the sights, as far
as the turn's energy pays for them one after another. A weapon that has to charge and has not is left out; a blade
is in when the machine has boosted, as it is in the list.

They fire in the order the automatic player fires in, which is the order the guide tells a pilot to fire in: a
blade first, a spool that has wound up before the rest, a punish weapon after whatever else there is to push a
steady machine off balance, a white-hot weapon after what heats its own machine, and a surge weapon last (it takes
all the energy there is, and before the others it would leave them none). Weapons of no such kind keep the order of
the list. One rule says it for both (`inFiringOrder` in `src/core/ai.ts`): the automatic player's own order, given
a name. (First planned as the list's order with a surge last. The manual in the game says of a white-hot weapon
"fire it last"; a row that fired it first would have argued with the manual.)

**Aiming.** As with one weapon: the machine fired at last, else the one the contract names, else the first; L1 and
R1 go round the machines at least two of the weapons can be fired at; the parts are listed as they are. The line
under the machine's parts says each weapon's chance in the order they fire, and what they would do together if
each hit: `HIT 84/72/90%  DMG 142`. Each is counted as the pilot's own machine will stand when that weapon's turn
comes, with the energy of those before it spent and their heat added: a surge by what will be left for it, a
white-hot weapon as hot as it will be fired. Where one of them alone would destroy the machine it says `DESTROYS`,
as it does for one weapon. The bar warns of an overheat where the heat of all that will fire would take the machine
past its limit.

**Firing.** At the press the weapons fire one after another. Each is the action the list would have sent, checked
by the rules as it is sent. The broadside ends early:

| When | Why |
| --- | --- |
| The machine is destroyed | There is nothing left to fire at; a kill's weapon is ready again, as ever, and the list is the pilot's |
| The part aimed at is destroyed, and it was not the core | A further shot would pass on to the core for half: that is the pilot's call, and wrong for a machine wanted whole |
| The battle is over | |

A weapon the rules refuse when its turn comes (the energy went elsewhere) is passed over.

**The sum.** As the menu comes back, the bar says what the broadside did: `All weapons: 5 of 7 hit, 142 damage`
(shots that were rolled for, and the armour that actually came off, what a fork's bolt took from the next machine
included). Where a kill has something to say there (a weapon ready again, a chain), that line stands instead: it
is the one the pilot acts on.

**Words**: the row, its reason, the sum, in English and Dutch (`Alle wapens`); a point of the guide's chapter on a
fight, a topic of the manual in the game, and an item of the README.

## Left to the builder

- What the game reports of itself for the tests.
- The browser test: a machine with three weapons opens the list, takes the row, aims, and fires; pictures of the
  list, of the aim with its line, and of the sum in the bar; one in Dutch.
