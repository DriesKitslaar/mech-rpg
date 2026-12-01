import type { FrameSlot } from '../core/types';

/** The name battles give the player's own mech. */
export const PLAYER_NAME = 'You';
/** "You boost" but "Halo Guard boosts": the verb form that goes with the unit's name. */
const does = (unit: string, they: string, you: string): string => `${unit} ${unit === PLAYER_NAME ? you : they}`;
/** The unit's name where it is the one acted on: "hits you", "hits Halo Guard". */
const obj = (unit: string): string => (unit === PLAYER_NAME ? 'you' : unit);

/** All player-facing text. UI code never contains literal copy. */
export const STRINGS = {
  title: 'IRONWAGE',
  actions: {
    fire: 'Fire', boost: 'Boost', guard: 'Guard', cool: 'Vent', module: 'Module', repair: 'Field Repair', auto: 'Auto Turn',
    endTurn: 'End Turn', retreat: 'Retreat',
  },
  /**
   * What an action costs other than energy, said beside it in the list; and, beside a row that cannot be chosen,
   * why: the machine is boosting or guarding (one of the two a turn), has vented, has used its module, has no
   * field repairs left, has nothing damaged, has only damage past patching, and what stops a boost.
   */
  actionNotes: {
    repair: 'ends turn',
    boosting: 'boosting', guarding: 'guarding', vented: 'vented', used: 'used', spent: 'none left', whole: 'not needed', late: 'too late',
    noEnergy: 'no energy', legs: 'legs gone', tracks: 'cannot boost', staggered: 'staggered', noTarget: 'no target',
  },
  retreat: { question: 'Retreat? The contract is lost.', no: 'No', yes: 'Yes' },
  parts: { core: 'Core', legs: 'Legs', arms: 'Arms', head: 'Head' } satisfies Record<FrameSlot, string>,
  meters: { energy: 'EN', heat: 'HEAT', ammo: 'AMMO', unlimited: '--', repairs: 'REPAIRS' },
  headings: {
    you: 'YOUR MECH', target: 'TARGET', repair: 'REPAIR WHICH PART?', paint: 'MARK WHICH ENEMY?',
    // With more than one enemy to aim at: which one this is, and the buttons that go to the next.
    targetOf: (n: number, of: number) => `TARGET ${n}/${of}  L1/R1`,
  },
  // `fork` is written over the machine a fork's hit would leap on to.
  // `passedOn` is the row of a part that is already destroyed, while aiming: a shot at it goes on to the core, for half.
  preview: { hit: 'HIT', damage: 'DMG', all: 'ALL', kills: 'DESTROYS', fork: 'FORK', passedOn: (part: string) => `${part}: gone, half to core` },
  weaponMenu: {
    charge: 'CHARGE', ready: 'READY',
    // Of a surge, beside the energy it would take now; of a spool, the shots it has wound up to.
    all: 'ALL', shots: (count: number) => `${count} SHOTS`,
    // The line over the weapons: the button that fires every weapon that can fire, at one part of one machine,
    // written as every line that names a button is. And why it cannot be done: a broadside takes two. (Where the
    // energy pays for one alone it says `reasons.noEnergy`.)
    allHint: 'R1: All weapons', single: 'one ready',
    reasons: {
      alreadyFired: 'fired', noAmmo: 'no ammo', noEnergy: 'no energy', weaponDisabled: 'arms destroyed', needsBoost: 'needs Boost',
      alreadyUsed: 'charged', notCharged: 'not charged', invalidTarget: 'no target',
    },
  },
  tags: {
    boost: 'BOOST', guard: 'GUARD', stagger: 'STAGGER', charged: 'CHARGED', charging: 'CHARGING', painted: 'PAINTED',
    barrier: (n: number) => `BARRIER ${n}`, fieldDown: 'FIELD DOWN', chaff: 'CHAFF', stability: 'STAB',
    fuse: (n: number) => `FUSE ${n}`, aegis: 'AEGIS', jammer: 'JAMMER', mender: 'MENDER', carrier: 'CARRIER', shaken: 'SHAKEN',
    covered: 'COVERED', jammed: (n: number) => `JAMMED -${n}`, ironSkin: 'IRON SKIN', deadeye: 'DEADEYE',
    // What sets an elite enemy apart.
    marks: { armoured: 'ARMOURED', overclocked: 'OVERCLOCKED', swift: 'SWIFT', shielded: 'SHIELDED' } as Record<string, string>,
    // A machine that is hardened against a weapon (see `HARDENED`), and what that weapon does to it while it is aimed at it.
    // (Of a hardening that wears, how much it can still take is said with it.)
    hardened: 'HARDENED', hardenedLeft: (n: number) => `HARDENED ${n}`, half: 'HALF',
  },
  // What an enemy is about to do, read from how it moves: shown with its tags while it is aimed at.
  intent: { aim: (part: string) => `AIMS ${part.toUpperCase()}`, dart: 'DARTING', mend: 'MENDING', cool: 'COOLING', windUp: 'WINDS UP', hold: 'HOLDS' },
  objectives: {
    survive: (round: number, rounds: number) => `HOLD OUT ${round}/${rounds}`,
    protect: (name: string, hp: number, max: number) => `${name.toUpperCase()} ${hp}/${max}`,
    leader: (name: string) => `TARGET: ${name.toUpperCase()}`,
    disable: (name: string) => `DISABLE: ${name.toUpperCase()}`,
    driveOff: (name: string) => `DRIVE OFF: ${name.toUpperCase()}`,
    mark: 'TARGET',
    // Machines that are not on the field yet: on their own, and after whatever else the battle asks for.
    reserve: (n: number) => `${n} MORE TO COME`, more: (n: number) => `+${n}`,
    won: {
      survive: 'You held the line.', protect: (name: string) => `${name}: safe.`, leader: 'Their leader is down.',
      // Of one that stood there alone: nobody's leader.
      down: (name: string) => `${name} is down.`,
      disable: 'Disabled, in one piece.', driveOff: (name: string) => `${name} breaks off.`,
    },
    lost: { asset: (name: string) => `${name}: lost.`, target: 'The target was destroyed.', time: 'Out of time.' },
    brief: {
      destroy: 'Destroy all hostiles', survive: (rounds: number) => `Hold out for ${rounds} rounds`,
      protect: (name: string) => `Protect: ${name}`, leader: (name: string) => `Destroy: ${name}`,
      disable: (name: string) => `Disable, do not destroy: ${name}`, driveOff: (name: string) => `Drive off: ${name}`,
      reserve: (more: number) => `${more} more come on as they fall`,
    },
  },
  // `open` is on the banner of a battle against ordinary machines: the rule that holds there, by the name the manual has it under.
  // (`overdue` is the word on the band a meeting with the pilot of an account opens on, where a boss's has the warning.)
  battleIntro: { warning: 'WARNING', overdue: 'OVERDUE', destroy: 'DESTROY ALL HOSTILES', open: 'MOMENTUM' },
  // An account (see grudge.ts), as it is announced when one begins: that it has, and under what callsign.
  accounts: { opened: 'ACCOUNT OPENED', callsign: (name: string) => `Callsign ${name}` },
  // The terms an open contract can be taken on (core/stakes.ts), by their level; and what is said when a game is
  // opened that was closed with a contract on raised terms in the air: its bond is gone.
  stakes: {
    names: ['Standard', 'Hazard', 'Severe', 'Ruinous'],
    forfeit: 'BOND LOST',
    forfeitNote: (credits: number) => `Left in the air: -${credits} c`,
  },
  // What raised terms are flown for: the Proof House passes a prototype for sale to a pilot who has flown its class far
  // enough on them, and its own test frame, part by part, to one whose raised wins add up far enough (see prototypes.ts).
  prototypes: {
    // In the briefing, on the page of raised terms: what a win here counts, and how far that leaves to go.
    counts: (points: number) => `PROTOTYPES: a win here counts ${points}.`,
    towards: (kind: string, have: number, need: number) => `${kind} ${have}/${need}`,
    out: (kind: string) => `${kind}: released`,
    saker: (have: number, need: number) => `Saker ${have}/${need}`,
    // On the pilot's page of classes, at the end of a class's title line.
    page: (have: number, need: number) => `PROTOTYPE ${have}/${need}`,
    pageOut: (part: string) => `PROTOTYPE: ${String(part).toUpperCase()}`,
    // The announcement as one comes onto the shelf: its name, or how many when several come at once. And as a part
    // of the Proof House's own frame does: a part of the Saker is no prototype.
    released: 'PROTOTYPE RELEASED',
    releasedFrame: 'TEST FRAME RELEASED',
    several: (count: number) => `${count} parts`,
  },
  // The launch that opens a contract flown from the hangar: where it is, and the word as the catapult fires.
  // (The sortie is the one beginning: the number of contracts the machine has flown, and one.)
  catapult: { bay: 'CATAPULT', go: 'LAUNCH', sortie: (n: number) => `SORTIE ${n}` },
  // A kill mark, as it is announced: the heading, and under it whose it is (by its name, or by its place) and the count it stands for.
  killMarks: { earned: 'KILL MARK', title: (machine: string, at: number) => `${machine}: ${at} DESTROYED` },
  yourTurn: (round: number) => `Round ${round} - your move`,
  hit: (weapon: string, target: string, part: string, damage: number) => `${weapon} hits ${obj(target)} - ${part} -${damage}`,
  miss: (weapon: string, target: string) => `${weapon} misses ${obj(target)}`,
  // What goes on from a fork's hit to the next machine along the line.
  leap: (target: string, part: string, damage: number) => `It leaps on to ${obj(target)} - ${part} -${damage}`,
  // A hit that took half of an ordinary machine's core in one blow, and so all of it.
  shatter: (weapon: string, target: string) => `${weapon} SHATTERS ${obj(target)}`,
  partDestroyed: (unit: string, part: string) => `${unit}: ${part} destroyed`,
  unitDestroyed: (unit: string) => does(unit, 'destroyed', 'are destroyed'),
  // A volley that destroyed something: its weapon may fire again this turn. From the second in a turn the run is counted.
  // What a kill gave back, as it is of use to the pilot: fired again, charged again, or not at all (the last round
  // went with it, a blade wants another Boost, nothing is left standing). `run` puts the count of the turn before it.
  momentum: {
    ready: (weapon: string) => `${weapon} ready again`, charge: (weapon: string) => `${weapon} can charge again`,
    empty: (weapon: string) => `${weapon} is empty`, boost: (weapon: string) => `${weapon} needs Boost again`,
    clear: 'Field clear',
    run: (chain: number, what: string) => (what ? `CHAIN x${chain} - ${what}` : `CHAIN x${chain}`),
  },
  // Two machines down in one turn: what still stands will leave when its turn comes, and then does.
  // A machine of the reserve comes on as a round begins; the last of them says so.
  arrive: (unit: string, left: number) => (left > 0 ? `${unit} comes on - ${left} more behind it` : `${unit} comes on - the last of them`),
  // Machines that come on together are said in one line.
  arriveMany: (count: number, left: number) => (left > 0 ? `${count} machines come on - ${left} more behind them` : `${count} machines come on - the last of them`),
  shaken: (unit: string) => `${unit} loses its nerve`,
  rout: (unit: string) => `${unit} breaks off`,
  // Of a machine that cannot move: it does not leave, it goes dark where it stands.
  shutdown: (unit: string) => `${unit} shuts down`,
  boost: (unit: string) => does(unit, 'boosts', 'boost'),
  guard: (unit: string) => does(unit, 'braces', 'brace'),
  stagger: (unit: string) => does(unit, 'is STAGGERED', 'are STAGGERED'),
  recover: (unit: string) => does(unit, 'steadies', 'steady'),
  // A hit on a guard behind a shield that pushes back: whoever guards throws whoever fired off balance.
  rebound: (unit: string, target: string) => does(unit, `throws ${obj(target)} back`, `throw ${obj(target)} back`),
  // The field of a core that raises one: broken by what it took, and whole again a round later.
  fieldDown: (unit: string) => does(unit, 'loses its field', 'lose your field'),
  hardeningGone: (unit: string) => does(unit, 'has no hardening left', 'have no hardening left'),
  fieldUp: (unit: string) => does(unit, 'has its field back', 'have your field back'),
  charge: (unit: string, weapon: string) => does(unit, `charges ${weapon}`, `charge ${weapon}`),
  barrierHit: (weapon: string, target: string, absorbed: number) => `${weapon} hits ${obj(target)} - barrier -${absorbed}`,
  module: {
    coolant: (unit: string, amount: number) => does(unit, `flushes coolant -${amount} heat`, `flush coolant -${amount} heat`),
    barrier: (unit: string, amount: number) => does(unit, `raises a barrier ${amount}`, `raise a barrier ${amount}`),
    overclock: (unit: string, amount: number) => does(unit, `overclocks +${amount} EN`, `overclock +${amount} EN`),
    painter: (unit: string, _amount: number, target: string) => does(unit, `paints ${obj(target)}`, `paint ${obj(target)}`),
    nanites: (unit: string, amount: number) => does(unit, `runs nanites +${amount} armour`, `run nanites +${amount} armour`),
    shock: (unit: string) => does(unit, 'fires a shock pulse', 'fire a shock pulse'),
    chaff: (unit: string) => does(unit, 'scatters chaff', 'scatter chaff'),
    limiter: (unit: string) => does(unit, 'releases the limiter', 'release the limiter'),
  },
  mend: (unit: string, target: string, part: string, amount: number) => `${unit} patches ${obj(target)} - ${part} +${amount}`,
  fuse: (unit: string, left: number) => `${unit}: fuse ${left}`,
  blast: (unit: string, target: string, damage: number) => `${unit} DETONATES on ${obj(target)} -${damage}`,
  launch: (unit: string, spawned: string) => `${unit} launches ${spawned}`,
  phase: (unit: string) => `${unit} changes tactics`,
  // The pilot's Overdrive: a meter that fills in battle and buys one great move.
  overdrive: {
    heading: 'OVERDRIVE', ready: 'R1: OVERDRIVE', used: (name: string) => `OVERDRIVE: ${name.toUpperCase()}`,
    names: { 'second-wind': 'Second Wind', 'iron-skin': 'Iron Skin', deadeye: 'Deadeye' } as Record<string, string>,
    notes: {
      'second-wind': 'Spend your turn first, then it starts over: energy back; weapons, Vent and Module ready again. A Boost or Guard still up stays up. So does the heat.',
      'iron-skin': 'Until your next turn you take half damage and cannot be staggered.',
      deadeye: 'Until your turn ends every shot hits and does a quarter more.',
    } as Record<string, string>,
    how: 'The meter at the edge of the field fills as you land hits, take them and destroy machines. When it is full, press R1 on your turn.',
    // Said when R1 is pressed for a Second Wind before anything of the turn has been spent.
    spendFirst: 'Second Wind: spend your turn first.',
    // Announced in passing when the pilot's level opens one.
    opened: 'OVERDRIVE OPEN',
    // The announcement's second line when more open at once than their names have room for.
    openedMany: (n: number) => `${n} Overdrives`,
    level: (n: number) => `LV ${n}`, fitted: 'FITTED', hint: 'A: fit   L1/R1: page   B: back',
  },
  // What a hired wingman can be told, on the pilot's turn, for nothing.
  orders: {
    item: (order: 'strongest' | 'target' | 'cover') => ({ strongest: 'Wing: strongest', target: 'Wing: my target', cover: 'Wing: cover me' })[order],
    told: (name: string, order: 'strongest' | 'target' | 'cover') => ({
      strongest: `${name}: firing on the strongest.`, target: `${name}: firing where you fire.`, cover: `${name}: holding fire, drawing theirs.`,
    })[order],
  },
  support: (ally: string, target: string, damage: number) => `${ally} fires on ${obj(target)} -${damage}`,
  asset: (asset: string, hp: number, lost: number) => `${asset} takes fire -${lost} (${hp} left)`,
  cool: (unit: string, amount: number) => does(unit, `vents heat -${amount}`, `vent heat -${amount}`),
  repair: (unit: string, part: string, amount: number) => does(unit, `repairs ${part} +${amount}`, `repair ${part} +${amount}`),
  overheatPlayer: 'Overheated! Next turn lost',
  overheatWarning: 'Warning: this shot will overheat',
  // Of a broadside: no one weapon of it need overheat the machine for all of them to.
  overheatWarningAll: 'Warning: firing all will overheat',
  // What a broadside came to: the shots that were rolled for, those that hit, and the armour that came off.
  broadside: (hits: number, shots: number, damage: number) => (hits > 0 ? `All weapons: ${hits} of ${shots} hit, ${damage} damage` : `All weapons: none of ${shots} hit`),
  boostWarning: 'Warning: this boost will overheat',
  overheat: (unit: string) => does(unit, 'overheats', 'overheat'),
  turnSkipped: (unit: string) => does(unit, 'is cooling down - turn lost', 'are cooling down - turn lost'),
  victory: 'VICTORY',
  defeat: 'DEFEAT',
  hints: { result: 'Press A to continue' },
  // Said over the field in a new pilot's first battles: which button does what at this step.
  coach: {
    action: 'UP/DOWN: choose what to do   A: confirm',
    weapon: 'UP/DOWN: pick a weapon   A: aim it   B: back',
    target: 'UP/DOWN: pick a part   A: fire. The core kills.',
    repairPart: 'UP/DOWN: pick a part   A: patch it   B: back',
  },
  // Under that line while a new pilot chooses what to do: what the row under the cursor is for. Each opens with the row's name.
  coachRows: {
    fire: 'FIRE: pick a weapon, then a part to hit. Each weapon fires once a turn.',
    boost: 'BOOST: you are much harder to hit until your next turn. Not with Guard.',
    guard: 'GUARD: stops 40% of every hit on you until your next turn. Not with Boost.',
    cool: 'VENT: sheds heat at once. Pass 100 heat and your next turn is lost.',
    module: 'MODULE: the module you fitted. It costs no energy. Once a turn.',
    repair: 'FIELD REPAIR: patches one part. It takes the rest of your turn.',
    order: 'WINGMAN: tells your wingman what to shoot at next.',
    endTurn: 'END TURN: the enemy moves. You get energy back and shed some heat.',
    auto: 'AUTO TURN: the mech plays this one turn for you.',
    retreat: 'RETREAT: leave the battle. The contract is lost.',
  },
  titleScreen: {
    tagline: 'Every contract pays. Not every pilot collects.',
    continue: 'Continue', newGame: 'New Game', loadGame: 'Load Game', options: 'Options',
    eraseQuestion: 'Start over? This erases that game.', eraseUnreadable: 'Overwrite what is kept there?', no: 'No', yes: 'Yes',
    unusable: 'Your saved game could not be read.',
    pickNew: 'START IN WHICH SLOT?', pickLoad: 'LOAD WHICH GAME?', empty: 'EMPTY', unreadable: 'UNREADABLE',
    slot: (n: number, callsign: string, level: number) => `${n}  ${callsign}  LV ${level}`,
    progress: (done: number, cycle: number, time: string) => `${done} done  ${cycle > 0 ? `C${cycle + 1}  ` : ''}${time}`,
  },
  // The frames a new pilot chooses between. Their figures go by the garage's own names.
  // The last of its figures is what the pilot has in hand beside it, and is worded so that it does not read as a price.
  // `later` stands under the figures: the choice is where a pilot starts, and not what they stay in.
  starter: { heading: 'CHOOSE A FRAME', hint: 'A: take this one   B: back', credits: 'Plus credits', later: 'Any part can be changed later.' },
  callsign: {
    heading: 'YOUR CALLSIGN', hint: 'A: pick   B: erase', del: 'DEL', ok: 'OK',
    rows: ['ABCDEFGHI', 'JKLMNOPQR', 'STUVWXYZ0', '123456789'],
  },
  // What each kind of ground does, for the briefing and for the field. The numbers are the rules' own; a test holds them to it.
  ground: {
    rain: { name: 'RAIN', note: 'all shed 4 more heat a turn' },
    furnace: { name: 'FURNACE HEAT', note: 'all shed 4 less heat a turn' },
    dust: { name: 'DUST', note: 'every shot is 5 less likely to hit' },
    flood: { name: 'FLOOD WATER', note: 'a boost dodges 6 less' },
    sealed: { name: 'SEALED VAULT', note: 'explosions do 15% less damage' },
    wind: { name: 'CROSSWIND', note: 'kinetic hits are 6 less likely' },
    clear: { name: 'CLEAR AIR', note: 'beams are 4 more likely to hit' },
  } as Record<string, { name: string; note: string }>,
  // The last line of an open contract's briefing: how many battles it is.
  board: {
    battles: (count: number) => (count === 1 ? 'One engagement. In and out.' : `${count} engagements back to back. Field service between them, nothing more.`),
  },
  // The Gauntlet: a run of battles in a stock frame that goes on until the pilot falls.
  gauntlet: {
    item: 'The Gauntlet', heading: 'THE GAUNTLET', client: 'The Gauntlet',
    title: (floor: number) => `Floor ${floor}`,
    floor: (floor: number) => `Floor ${floor}. Whatever is down here was put here to stop you.`,
    warden: (name: string) => `This floor has a warden: ${name}. Beat them and the house patches you up.`,
    debrief: 'Floor cleared.',
    pitch: ['A stock frame, for one run.', 'Each floor is harder and', 'has two doors: pick your', 'fight. After each, take', 'one thing on offer.', 'Wardens leave relics.', 'It ends when you fall,', 'and pays by how deep.'],
    // The two ways into an open floor, and what is said of the one that hides an elite.
    doors: ['Left door', 'Right door'], elite: 'ELITE', otherDoor: 'L1/R1: other door',
    relicHeading: 'THE WARDEN LEFT', revived: 'SPARE CORE SPENT',
    relics: {
      // (Its name in the rules is older than the kind of weapon called a redline: on the screen it is not called that.)
      redline: { name: 'Drive Core', short: 'DRIVE', note: 'The frame gets an Overdrive: Second Wind. R1 when the meter is full.' },
      rig: { name: 'Salvage Rig', short: 'RIG', note: 'Twice as much armour is patched between floors.' },
      key: { name: 'Quartermaster Key', short: 'KEY', note: 'One more thing on offer after every floor.' },
      spare: { name: 'Spare Core', short: 'SPARE', note: 'Once, a floor lost is fought again in a whole mech.' },
      cannon: { name: 'Glass Cannon', short: 'CANNON', note: 'You deal 30% more damage. Your armour is 15% thinner.' },
      ledger: { name: 'Hazard Pay', short: 'PAY', note: 'The run pays half as much again.' },
    } as Record<string, { name: string; short: string; note: string }>,
    best: (n: number) => `BEST ${n}`, floorLabel: (n: number) => `FLOOR ${n}`, wardenLabel: 'WARDEN', armour: (pct: number) => `ARMOUR ${pct}%`,
    start: 'Start a run', descend: 'Descend', abandon: 'End the run', back: 'Back', yes: 'Yes, end it', no: 'No',
    abandonAsk: (pay: number) => `End it here for ${pay}?`,
    draftHeading: 'TAKE ONE', service: 'Full service', serviceNote: 'all armour restored',
    slot: (slot: string) => `fits: ${slot}`, replaces: 'replaces:', empty: 'an empty mount',
    boons: {
      capacitor: { name: 'Capacitor', short: 'CAP', note: '+15 energy a turn' }, heatsinks: { name: 'Heat sinks', short: 'SINK', note: '+6 cooling a turn' },
      plating: { name: 'Plating', short: 'PLATE', note: '+8% armour' }, optics: { name: 'Optics', short: 'OPTIC', note: '+4 aim' },
      patchkit: { name: 'Patch kit', short: 'PATCH', note: '+1 repair a floor' },
    },
    over: 'RUN OVER', cleared: (n: number) => (n === 1 ? '1 floor cleared' : `${n} floors cleared`), paid: (n: number) => `Paid ${n}`, record: 'A new best.',
    hint: 'A: choose   B: back', expected: 'EXPECTED',
    slots: {
      head: 'head', core: 'core', arms: 'arms', legs: 'legs', generator: 'generator', booster: 'booster', fcs: 'fire control', module: 'module',
      rightHand: 'right hand', leftHand: 'left hand', shoulder: 'shoulder',
    } as Record<string, string>,
  },
  hub: {
    heading: 'HEADQUARTERS', contractsItem: 'Contracts', arena: 'Arena', garage: 'Garage', shop: 'Shop', pilot: 'Pilot',
    messages: 'Messages', database: 'Database', training: 'Training', options: 'Options', cycle: 'New Cycle', archive: 'Archive', noRank: '-', bestRank: 'best rank',
    credits: 'CREDITS', battlesWon: 'CONTRACTS WON', level: (n: number) => `LV ${n}`, contracts: 'CONTRACTS', reward: 'pays',
    unread: (n: number) => `${n} new`, points: (n: number) => (n === 1 ? '1 point' : `${n} points`),
    // Beside Training: the drills that are open and not passed.
    drills: (n: number) => `${n} open`,
    // Under the list of contracts: what kind of row is in hand. Each fits the width of the list's panel in small letters.
    kinds: {
      story: 'STORY: the next step of the war',
      choice: 'STORY: one client, and the others go',
      verdict: 'STORY: the ending. Fly one of these',
      side: 'SIDE WORK: flown once, and optional',
      open: 'OPEN: a new offer after every win',
      asks: 'OPEN: + pays more in the class it asks',
      job: 'JOB: asks for more than a win',
      account: 'ACCOUNT: stays here until you win it',
      swarm: 'SWARM: wave on wave, paid by the head',
      patrol: 'PATROL: always on offer, pays little',
      lent: 'CANNOT DEPLOY: patrol only, lent mech',
      archive: 'ARCHIVE: fly a finished contract again',
      // (What a replay can change is the best rank on record: nothing of the story.)
      replay: 'REPLAY: pays less, for a better rank',
      // (In a later telling: a contract of the story or beside it that was never won in any telling. Its row ends in a star.)
      unflown: 'NEW: the * marks one you never won',
    },
    locked: 'Locked', opensAfter: (title: string) => `after ${title}`, campaignDone: 'The war is over. The work is not.',
    cycleLabel: (n: number) => `CYCLE ${n + 1}`,
    // What starting over keeps, and what the cycle that would begin changes: tougher enemies and better pay up to the third
    // telling, a step more at the bench up to the fourth.
    // What stays, what leaves the list of contracts until the story brings it back, and what the next telling is like.
    // `bench` is whether that telling takes this pilot's bench a step further: it does up to the fourth, unless licences
    // have taken it to its end before (see tuning.ts).
    cycleQuestion: (next: number, bench = next <= 3): string[] => ['Start the war again?', 'You keep credits, parts,', 'level, perks and arena rank.',
      // (The duels that start over are the ones that are side work: what was won in the arena stays.)
      'Side work and its duels, and', 'the Archive, start over too.',
      ...(next <= 2 ? (bench ? ['Tougher enemies, better pay,', 'one more step at the bench.'] : ['Tougher enemies, better pay.', 'The bench goes no further.'])
        : bench ? ['Enemies are as tough as now.', 'The bench has one step left.']
          : ['Enemies are as tough as now,', 'and the pay is the same.'])],
    no: 'No', yes: 'Yes',
  },
  arena: {
    heading: 'ARENA', client: 'Arena Office', win: 'The crowd got what it paid for. So did you.',
    rank: (n: number) => `RANK ${n}`, purse: 'PURSE',
    // (Heads the briefing of a bout that was won before.)
    rematchTag: 'REMATCH: no contract, and a purse that halves',
    next: 'NEXT OPPONENT', beaten: 'BEATEN', locked: 'LOCKED', champion: 'You are the champion of Varn.',
    yourRank: (n: number, of: number) => (n === 0 ? 'UNRANKED' : `YOUR RANK ${n}/${of}`), fight: 'ARENA FIGHT', back: 'A: challenge   L1/R1: page   B: back',
    // (Under a row that takes no challenge: A does nothing there, and the hint does not say it does.)
    backLocked: 'L1/R1: page   B: back',
    apex: 'There is nobody left to beat. The back room drinks to you.',
    // The arena's two pages: the ladder, and the masters who stand apart from it.
    pages: { ladder: 'LADDER', masters: 'MASTERS' },
    // The masters: one of each class. Beaten in a machine of their own class, a master gives up the crown.
    masters: {
      // What the master of each class is called, and after them whoever takes their crown.
      titles: {
        duellist: 'Master Duellist', marksman: 'Master Sharpshooter', artillery: 'Master of Artillery', lancer: 'Master Lancer', bastion: 'Master Bastion',
        skirmisher: 'Master Skirmisher', allrounder: 'Master of All Trades',
      },
      tag: "MASTER'S DUEL: one against one, for the purse",
      // What the crown asks, in the briefing: a win as the class, named as a contract that asks for one names it.
      crown: (wanted: string) => `CROWN: WIN AS ${wanted}`,
      held: 'YOU HOLD THIS CROWN',
      crowns: (held: number, of: number) => `CROWNS ${held}/${of}`,
      open: 'OPEN', crowned: 'CROWN',
      locked: 'The masters take challenges from the champion of the ladder, and from nobody else.',
      win: 'The purse is yours. The crown goes to whoever beats them at their own game.',
      taken: 'CROWN TAKEN',
    },
    // The eighth seat: the one place at the masters' table that is not a class's. Its keeper takes a challenge from the holder of every crown.
    seat: {
      row: 'The Eighth Seat', title: 'Keeper of the Eighth Seat',
      tag: 'THE EIGHTH SEAT: one against one, for the seat',
      // In the list: the seat held, or how many of the crowns it asks for are.
      held: 'SEAT', count: (held: number, of: number) => `${held}/${of}`,
      locked: 'The eighth seat has a keeper, who takes one challenge: from the pilot who holds all seven crowns.',
      // On the bill of the duel that took it, after the keeper's own words: where the machine is to be had.
      win: 'The yard that built its machine takes your order now.',
      taken: 'SEAT TAKEN',
    },
    // The cups: three of the ladder back to back.
    cups: {
      tag: 'ARENA CUP: three fights, no rest',
      names: { 'cup-bronze': 'Bronze Cup', 'cup-silver': 'Silver Cup', 'cup-gold': 'Gold Cup' } as Record<string, string>,
      briefing: (names: string[]) => [
        `Three fights back to back: ${names[0]}, then ${names[1]}, then ${names[2]}.`,
        'Field service between them and nothing more. What you lose in the first you miss in the third.',
      ],
      style: (names: string[]) => `${names.join(', ')}: one after the other, with only field service between. The purse is paid for all three or not at all.`,
      locked: (name: string) => `The office enters pilots who have beaten ${name} on the ladder.`,
      won: 'WON', open: 'OPEN',
    },
    mirror: {
      title: 'Mirror Match', name: 'Echo', taunt: 'After you.',
      style: 'The house pilot flies a copy of your mech as it stands today, part for part, tuned a little hotter. Whatever you bring, it brings.',
      locked: 'The office offers this to pilots of the third rank and up.',
    },
  },
  pilot: {
    heading: 'PILOT', level: 'LEVEL', xp: 'XP', next: 'NEXT LEVEL', maxLevel: 'MAX LEVEL', points: 'PERK POINTS',
    // The announcement of a level gained: its heading, and the level it names.
    levelUp: 'LEVEL GAINED', levelReached: (n: number) => `Level ${n}`,
    hint: 'A: spend a point   L1/R1: page   B: back', pageHint: 'L1/R1: page   B: back',
    noPoints: 'No perk points. Win contracts to level up.', maxed: 'This perk is at its highest rank.',
    pages: { perks: 'PERKS', drive: 'DRIVE', medals: 'MEDALS', record: 'RECORD', classes: 'CLASS' },
  },
  // Stripes: what was won as each class, read as something earned, and every fifth of them a perk point (see core/stripes.ts).
  stripes: {
    // Under the classes: how many are held of those there are, and how many the next point asks for.
    held: (have: number, of: number) => `STRIPES ${have}/${of}`,
    nextPoint: (at: number) => `POINT AT ${at}`,
    allPoints: 'EVERY POINT HAD',
    // In the panel of a class: the contracts won as it at which its next stripe comes.
    nextStripe: (at: number) => `NEXT STRIPE AT ${at} WON`,
    allThree: 'ALL THREE STRIPES',
    // On the perks page: how many of the points stripes have brought, and when the next comes.
    points: (have: number, of: number, points: number, next: number | null) =>
      `Stripes ${have}/${of}: ${points === 1 ? '1 point' : `${points} points`} so far${next === null ? '' : `, the next at ${next}`}.`,
    // The notice: the class and which of its three; and what a fifth stripe brings.
    earned: 'STRIPE EARNED',
    title: (kind: string, stripe: number) => `${kind} ${'I'.repeat(stripe)}`,
    point: '+1 POINT',
    // On a briefing's page of the build: the contracts won as its class of those its next stripe asks, and when this one would be the last of them.
    towards: (won: number, at: number) => `NEXT STRIPE ${won}/${at}`,
    thisWin: 'WIN THIS FOR A STRIPE',
  },
  // What kind of machine a build is: what each kind is called, what makes one, what it is good at, and one to try.
  classes: {
    heading: 'A MACHINE IS THE FIRST OF THESE IT FITS', won: 'WON', yours: 'YOURS NOW',
    names: {
      duellist: 'Duellist', marksman: 'Sharpshooter', artillery: 'Artillery', lancer: 'Lancer', bastion: 'Bastion', skirmisher: 'Skirmisher',
      allrounder: 'All-rounder',
    },
    // What makes one. The figures are the rules' own; a test holds them to it.
    rules: {
      duellist: 'A blade in either hand', marksman: 'A weapon that has to charge', artillery: 'A salvo on the shoulder',
      lancer: 'Two weapons or more, all energy', bastion: 'A shield, or legs of MOB 18 or less', skirmisher: 'Legs of MOB 40 or more',
      allrounder: 'Anything else',
    },
    // What it is good at, in a few words: said in the garage, after the name.
    tags: {
      duellist: 'boosts in and strikes', marksman: 'one great shot at a time', artillery: 'fire on the whole field',
      lancer: 'beams that never run dry', bastion: 'takes it and stays standing', skirmisher: 'hard to hit, quick to act',
      allrounder: 'no weakness, no speciality',
    },
    notes: {
      duellist: 'Closes in on a boost and strikes with a blade: a heavy blow every turn, and it never runs dry. Every strike needs a boost first.',
      marksman: 'Charges in one turn and fires in the next: one great shot that takes a part off or breaks a field. Slow to answer a crowd.',
      artillery: 'One salvo is fired at every machine on the field. Made for swarms and escorts. Carry good guns beside it: one heavy machine barely notices.',
      lancer: 'Nothing to reload and no bill for a shot. Hot and hungry: heat and the generator are its limits. Thermal and drain weapons cook and starve the other machine.',
      bastion: 'Takes the blow and stays standing: a shield to guard behind, or legs that carry the heaviest plate. It is not built to dodge.',
      skirmisher: 'Hard to hit and first to act: it boosts, shoots and is gone. Thin plate: what does land, lands hard.',
      allrounder: 'Does every job and owns none of them: room for a gun of each sort, and an answer to most things.',
    },
    garage: (name: string, tag: string) => `${name.toUpperCase()}: ${tag}`,
    // A build of the kind under the cursor that the shop can supply now, and what of it is still to be bought.
    advice: 'ONE TO FLY NOW', toBuy: (credits: number) => `Still to buy: ${credits} c`,
    unsold: 'Not all of it is sold yet',
    // What A does on the page, where it does something: buys what is missing of that build and fits it, or only fits it.
    follow: (credits: number) => (credits > 0 ? `A: buy for ${credits} c and fit` : 'A: fit this build'),
    // (Where the build named is the one on the floor, and which of the saved builds holds it.)
    flying: 'YOU FLY THIS BUILD', flyingKept: (n: number) => `YOU FLY THIS: BUILD ${n}`,
    // The question before it is done.
    ask: (credits: number) => (credits > 0 ? `Buy what is missing for ${credits} c?` : 'Fit this build?'),
    askNote: 'It takes the place of the build you fly.', no: 'No', yes: 'Yes',
  },
  medals: {
    heading: 'MEDALS', earned: 'MEDAL EARNED', earnedMany: 'MEDALS EARNED', count: (n: number) => `${n} medals`, pay: (credits: number) => `+${credits} c`, held: 'EARNED', pays: (credits: number) => `Pays ${credits} c`,
    secretName: '? ? ?', secretText: 'A turn of the story.',
  },
  record: {
    contracts: 'CONTRACTS WON', lost: 'CONTRACTS LOST', retreats: 'WALKED AWAY', flawless: 'WITHOUT A SCRATCH',
    kills: 'ENEMIES DESTROYED', parts: 'PARTS SHOT OFF', staggers: 'STAGGERS', bombs: 'BOMBS DEFUSED', bosses: 'BOSSES BEATEN',
    sRanks: 'S RANKS', arena: 'ARENA RANK', shots: 'SHOTS FIRED', hits: 'SHOTS LANDED', accuracy: 'ACCURACY',
    damage: 'ARMOUR SHOT OFF', taken: 'ARMOUR LOST', overheats: 'TURNS LOST TO HEAT', rounds: 'ROUNDS FOUGHT',
    earned: 'CREDITS EARNED', medals: 'MEDALS', cycle: 'CYCLE', time: 'TIME PLAYED', none: '-', ranksHeld: 'RANKS HELD',
    // Beside the name the record has earned: the accounts the pilot has closed (see grudge.ts), once there is one.
    accounts: (closed: number) => `ACCOUNTS CLOSED ${closed}`,
    // Beside the ranks held: the contracts won on raised terms (see stakes.ts), once there is one.
    raised: (won: number) => `RAISED TERMS WON ${won}`,
  },
  // The name a pilot's record has earned: five of them, each with what it means to the other side.
  renown: {
    names: ['Line Item', 'Write-Off', 'Total Loss', 'Act of God', 'The Last Invoice'],
    notes: [
      'Somebody has a row for you in a budget.',
      'They enter as lost whatever they send at you.',
      'Nobody quotes for a site you are near.',
      'Meridian files you under weather.',
      'Nobody sends the next one.',
    ],
    label: 'KNOWN AS', none: 'no name yet', earned: 'YOU HAVE A NAME',
    renown: (have: number) => `RENOWN ${have}`, towards: (have: number, next: number) => `RENOWN ${have}/${next}`,
    // Under the contract's name as a battle opens, and in the message bar where the machines are ordinary ones.
    banner: (callsign: string, name: string) => `${callsign}, ${name}`, opening: (name: string, note: string) => `${name}. ${note}`,
  },
  database: {
    heading: 'DATABASE', pages: { units: 'UNITS', people: 'PEOPLE', world: 'WORLD', finds: 'FOUND', manual: 'MANUAL', music: 'MUSIC' }, hint: 'L1/R1: page   B: back',
    // What has been found: papers and brass lamp checks. One not found has a clue where its text will be.
    found: (n: number, of: number) => `FOUND ${n}/${of}`, checks: (n: number) => `LAMP CHECKS ${n}`, check: 'Check', notFound: 'Not found yet.',
    findToast: 'FOUND', newFinds: (n: number) => `${n} new finds`,
    // Over the name of a find that an answer hands over and the pilot held already.
    heldToast: 'ALREADY FOUND',
    // The people of Varn the pilot has come across.
    known: (n: number, of: number) => `KNOWN ${n}/${of}`, broughtIn: 'Brought in',
    // The pilots of accounts (see grudge.ts), who have a page here from the moment their account begins: what one is
    // to the pilot, where a person of the story has whom they work for, and how many there are.
    accountOpen: 'Open account', accountClosed: 'Account closed', accounts: (n: number) => `ACCOUNTS ${n}`,
    // And what stands behind the callsign in the list, so that a row of an account is told from a person of the story.
    rowOpen: 'OPEN', rowClosed: 'CLOSED',
    // The jukebox: the songs heard so far, to be played again.
    heard: (n: number, of: number) => `HEARD ${n}/${of}`, notHeard: 'Not heard so far.', play: 'A: play', stop: 'A: stop', playing: 'NOW PLAYING',
    length: (time: string) => `LENGTH ${time}`, tempo: (bpm: number) => `TEMPO ${bpm}`, musicOff: 'Music is off. Turn it on in Options to hear this.',
    unknown: '? ? ?', notMet: 'Not met yet.', met: (n: number, of: number) => `SEEN ${n}/${of}`,
    entries: (n: number, of: number) => `ENTRIES ${n}/${of}`, topics: (n: number) => `${n} TOPICS`,
    armour: 'ARMOUR', weak: 'WEAK TO', strong: 'TOUGH VS', none: '-',
    weapon: (name: string, type: string) => `${name} (${type})`,
    aegis: (share: number) => `Covers the rest: -${share}% damage`,
    mend: (share: number) => `Mends ${share}% of a part a turn`,
    jam: (aim: number) => `Jams your aim: -${aim}`,
    bomb: (fuse: number, damage: number) => `Goes off on turn ${fuse}: ${damage} damage`,
    carrier: (unit: string, every: number) => `Launches ${unit}, every ${every} turns`,
    phases: (n: number) => `Changes tactics ${n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`}`,
    toast: 'DATABASE', newEntries: (n: number) => `${n} new entries`,
  },
  training: {
    heading: 'TRAINING', client: 'Training Simulator', pays: 'PAYS', passed: 'PASSED', locked: 'LOCKED', open: 'OPEN',
    count: (n: number, of: number) => `PASSED ${n}/${of}`, hint: 'A: briefing   L1/R1: page   B: back',
    lockedNote: 'The simulator opens this drill once Dispatch has finished introducing you.',
    tag: 'TRAINING: a lent mech in the simulator. It costs nothing.',
    won: 'DRILL PASSED', lost: 'DRILL FAILED',
    // The simulator's second page: the pilot's own build against any machine met, for nothing.
    pages: { drills: 'DRILLS', range: 'TEST RANGE' },
    rangeTitle: 'Test Range',
    rangeBriefing: (fielded: string) => `The simulator fields ${fielded} against your own machine, as the book has it and as hard as the game is set.`,
    rangeFree: 'Nothing here is billed, paid or counted. Afterwards you see what a real flight would have cost.',
    rangeDebrief: 'The simulator resets. Your machine is as it was.',
    rangeTag: 'TEST RANGE: your own mech in the simulator. Nothing is billed or counted.',
    rangeWon: 'RANGE CLEARED', rangeLost: 'SHOT DOWN',
    rangeEmpty: 'Nothing met yet. Fly a contract and come back.',
    rangeHint: 'LEFT/RIGHT: how many   A: briefing   L1/R1: page   B: back',
    rangeShut: (why: string) => `CLOSED: your mech cannot deploy (${why}).`,
    rangeCount: (n: number) => `x${n}`,
    // Where a contract's briefing says what it pays.
    rangePays: 'FREE',
    // Sparring: a saved build of the pilot's own as the opponent, by the number the garage gives it.
    spar: (slot: number) => `Saved Build ${slot}`,
    sparTitle: 'Sparring',
    sparBriefing: (slot: number) => `The simulator flies your saved build ${slot} against the machine you bring: the same parts, with the bench's work on them.`,
    sparNote: 'The simulator flies this build against you.',
  },
  credits: {
    flownBy: 'FLOWN BY', level: (n: number) => `PILOT LEVEL ${n}`, record: 'THE RECORD', stat: (label: string, value: string) => `${label}  ${value}`,
    cast: 'IN VARN', unknown: '? ? ?', notMet: 'on a road not taken',
    names: {
      dispatch: 'Dispatch', brenn: 'Director Brenn', varga: 'Analyst Varga', tamsin: 'Tamsin', ashfall: 'Ashfall', sable: 'Sable',
      rook: 'Rook', krell: 'Krell', actuary: 'The Actuary',
    },
    roles: {
      dispatch: 'who found you the work', brenn: 'Hadron Mining', varga: 'Lumen Systems', tamsin: 'The Undertow',
      ashfall: 'a licensed pilot', sable: 'Lumen\'s best', rook: 'the Undertow\'s champion', krell: 'Hadron\'s strike-breaker',
      actuary: 'Meridian Mutual',
    },
    again: 'THE WAR CAN BE FOUGHT AGAIN', cycle: 'New Cycle, at headquarters', thanks: 'THANK YOU FOR FLYING', skip: 'A: skip',
  },
  options: {
    heading: 'OPTIONS', sfx: 'Sound Effects', music: 'Music', rumble: 'Rumble', fastBattles: 'Fast Battles', difficulty: 'Difficulty',
    credits: 'End Roll', watch: 'Watch', title: 'Quit to Title',
    language: 'Language', languages: { en: 'English', nl: 'Nederlands' },
    textSpeed: 'Text Speed', textSpeeds: { slow: 'Slow', normal: 'Normal', fast: 'Fast', instant: 'Instant' },
    calm: 'Screen Effects', full: 'Full', calmed: 'Calm', calmHelp: 'Calm: no shaking, no flashes, a still camera.',
    // How much glow, haze and shadow is drawn. Auto is the game deciding: all of it while the handheld keeps up.
    detail: 'Light Effects', details: { auto: 'Auto', full: 'Full', lean: 'Reduced', bare: 'Off' },
    detailAuto: { lean: 'Auto: reduced', bare: 'Auto: off' },
    detailHelp: 'Auto: less glow if the handheld cannot keep up.',
    swapAB: 'A/B Buttons', normal: 'Normal', swapped: 'Swapped', swapHelp: 'Swap them if B confirms on your handheld.',
    unsaved: 'Not saved', unsavedHelp: 'The last change could not be saved. A again: quit.',
    on: 'On', off: 'Off',
    difficulties: { story: 'Story', standard: 'Standard', veteran: 'Veteran' },
    difficultyHelp: {
      story: 'Enemies have 20% less armour and firepower.',
      standard: 'The game as it was balanced.',
      veteran: 'Enemies have 20% more armour and firepower.',
    },
    // What each of the other rows is, under the list while the cursor is on it.
    help: {
      sfx: 'The sounds of the game: shots, hits, menus.',
      music: 'The music. The Database has a jukebox.',
      rumble: 'The handheld shakes with a hit, if it can.',
      fastBattles: 'Battles play 2.5 times as fast, with no launch.',
      textSpeed: 'How fast briefings and talk are written out.',
      language: 'The language of everything on the screen.',
      credits: 'Watch the end roll once more.',
      title: 'Back to the title. The game is kept as it is.',
    } as Record<string, string>,
    hint: 'A: change   B: back',
  },
  buildErrors: {
    overweight: 'Overweight', insufficientEnergy: 'Not enough energy', missingSlot: 'Missing part',
    wrongMount: 'Wrong mount', unknownPart: 'Unknown part', noWeapon: 'No weapon', prototypes: 'One prototype only',
  },
  briefing: {
    accept: 'Accept', back: 'Back', reward: 'PAYS', engagements: (n: number) => (n === 1 ? '1 ENGAGEMENT' : `${n} ENGAGEMENTS`),
    hostiles: 'EXPECTED', exclusive: 'EXCLUSIVE: the other two clients will withdraw their offers.',
    finale: 'THE LAST MOVE OF THE WAR', repeatable: 'STANDING CONTRACT', open: 'OPEN CONTRACT', openElite: 'OPEN CONTRACT: AN ELITE', swarm: 'OPEN CONTRACT: A SWARM',
    // The open contract that asks for something else, by its kind.
    jobs: { hit: 'OPEN CONTRACT: A HIT', repo: 'OPEN CONTRACT: A REPOSSESSION', escort: 'OPEN CONTRACT: AN ESCORT', hold: 'OPEN CONTRACT: A HOLDING ACTION' },
    // The notice of a pilot who has come back for this one: see grudge.ts.
    account: 'OPEN CONTRACT: AN ACCOUNT',
    verdict: 'VERDICT: your answer ends the story. Every other offer is withdrawn.',
    replay: 'ARCHIVE: pays less. Nothing in the story changes.',
    lent: 'LENT MECH: yours cannot deploy. The bill is still yours.',
    // A second pilot for the contract: the row in the briefing's menu, and what they cost.
    wingman: 'Wingman', alone: 'None', wingmanShare: (percent: number) => `-${percent}% fee`,
    wingmanHint: 'LEFT/RIGHT: choose a wingman',
    aloneText: 'Fly it alone and keep the whole fee.',
    wingmanTerms: (damage: number, percent: number) => `Up to ${damage} a round from round 2. Takes ${percent}% of fee and XP.`,
    // The build the contract is taken in: the row in the briefing's menu, which build it is, and how to turn to another.
    build: 'Build', buildOnFloor: 'CURRENT BUILD', buildSaved: (slot: number) => `SAVED BUILD ${slot}`,
    buildHint: 'LEFT/RIGHT: another build', buildNone: 'Save builds in the Garage to choose one here.',
    // (A saved build that cannot be chosen: a part of it was sold, or it may not deploy as it is.)
    buildShort: (slot: number, part: string) => `BUILD ${slot}: ${part} missing`, buildGrounded: (slot: number) => `BUILD ${slot} cannot deploy`,
    // The terms an open contract is taken on (core/stakes.ts): the row in the briefing's menu, and how to turn it.
    terms: 'Terms', termsHint: 'LEFT/RIGHT: change the terms',
    // The terms by name: the heading of their page, and the line under the client while they are raised.
    termsName: (name: string) => `${name.toUpperCase()} TERMS`,
    termsTag: (name: string, factor: number) => `${name.toUpperCase()} TERMS: opposition x${factor}`,
    // What they ask, a line each: the opposition, the fee, the bond (and the bond of a pilot who does not hold it).
    termsStandard: 'The contract as it is offered. Nothing is staked.',
    opposition: (factor: number) => `Opposition x${factor}: armour and damage.`,
    termsFee: (credits: number) => `Pays ${credits} c if you win.`,
    termsBond: (credits: number) => `Bond ${credits} c: lost if you lose or leave.`,
    termsNoBond: (credits: number, held: number) => `Bond ${credits} c: you hold ${held}.`,
    // What the row that takes the contract says while the odds of raised terms are still being counted, and on terms
    // whose bond the pilot does not hold.
    counting: 'Counting', noBond: 'No bond',
    // How the contract is likely to go in that build: what the game's own pilot wins of it, flight by flight as it is counted.
    odds: (won: number, played: number) => `ODDS ${won}/${played}`, oddsWait: 'ODDS ..',
    oddsNote: 'this contract flown on Auto Turn',
    // What that line ends in where the odds are not good: how the lost flights were lost (core/forecast.ts).
    oddsNear: { narrow: 'lost narrowly on Auto Turn', clear: 'lost clearly on Auto Turn', outmatched: 'outmatched on Auto Turn' },
    // An open contract that asks for a class of machine: the line under its client, and each class as it is asked for.
    asks: (wanted: string, percent: number) => `WANTS ${wanted}: +${percent}% PAY`,
    // After it, while another build is chosen: which of the pilot's saved builds is of that class.
    asksBuild: (slot: number) => `(BUILD ${slot})`,
    wanted: {
      duellist: 'A DUELLIST', marksman: 'A SHARPSHOOTER', artillery: 'ARTILLERY', lancer: 'A LANCER', bastion: 'A BASTION',
      skirmisher: 'A SKIRMISHER', allrounder: 'AN ALL-ROUNDER',
    },
    lentNote: 'Your own mech cannot deploy as it stands, so Dispatch lends you a stock frame for this one. Put yours right in the Garage; until then this is the work there is.',
    support: (name: string) => `Fire support: ${name}`,
    // In a later telling some contracts can be flown for the other side: the row in the menu, and the line under the client.
    otherOffer: 'Other offer', firstOffer: 'First offer',
    twoOffers: 'TWO OFFERS: the same night, from both sides. You can fly one.',
    otherTag: 'THE OTHER OFFER: taking it is remembered.',
  },
  mission: {
    engagement: (i: number, n: number) => `ENGAGEMENT ${i}/${n}`,
    next: 'Press A for the next engagement',
  },
  messagesScreen: { heading: 'MESSAGES', isNew: 'NEW', from: 'FROM', empty: 'No messages', back: 'B: back' },
  ending: { continue: 'Press A to return to headquarters' },
  scene: {
    continue: 'Press A to continue', yourCall: 'YOUR CALL', answer: 'UP/DOWN: choose   A: answer. It stands.',
    // (On a page of story that was told in an earlier telling.)
    skip: 'B: skip, told before',
  },
  settlement: {
    won: 'CONTRACT COMPLETE', lost: 'CONTRACT FAILED', reward: 'Fee', ammo: 'Ammunition', repairs: 'Armour repair',
    // (A bout of the arena won before and fought again: it is billed, and is no contract.)
    rematchWon: 'REMATCH WON', rematchLost: 'REMATCH LOST',
    // The heading of a duel that took a master's crown, and of the one that took the eighth seat.
    crowned: 'THE CROWN IS YOURS', seated: 'THE SEAT IS YOURS',
    // The heading of a meeting won with the pilot of an account: which of its meetings it was, and of the one that closed it.
    account: (meeting: number, of: number) => `ACCOUNT: ${meeting} OF ${of}`, accountClosed: 'ACCOUNT CLOSED',
    rank: 'RANK', rankBonus: (rank: string) => `Rank ${rank} bonus`,
    // What a contract that asked for a class paid on top to a pilot who won it as one: the row is the class by its name.
    askBonus: (name: string) => `${name} bonus`,
    // A contract flown on raised terms: won, what the terms paid beside the fee; lost, the bond that went with it. Each by the terms' name.
    hazard: (name: string) => `${name} terms`, bond: (name: string) => `Bond (${name})`,
    net: 'NET', balance: 'BALANCE', continue: 'Press A to continue',
    // Beside the balance: what the medals earned with this bill paid, which the net does not count.
    medals: (credits: number) => `with medals +${credits}`,
    // On the bill of a fight on the range, where the net stands on one that is paid: what it would have come to.
    wouldCost: 'WOULD HAVE COST',
    relief: (credits: number) => `Debt limit reached: ${credits} written off`,
  },
  /** What Dispatch says after a lost battle; `adviceAfter` picks which. Each fits three lines of the settlement. */
  advice: {
    disable: 'The machine was wanted in one piece. Aim at its legs and arms; leave the core alone.',
    protect: 'It loses a point a round for every hostile still standing. Thin them out, weakest first.',
    // The bar is as long as the machine's own limit, so this is so in a machine whose limit is not the usual one.
    heat: 'You overheated and lost a turn. Vent before the heat bar is full.',
    stance: 'You never used Boost or Guard. Boost makes you hard to hit; Guard blunts what lands.',
    // (The other side kept most of its armour: the machine was the reason, and not how it was flown.)
    outmatched: 'You barely marked them: that one is beyond this machine. Better parts, the bench or another build; a briefing gives the odds.',
    repairs: 'You went down with field repairs unused. A repair ends your turn: fire, then patch.',
    time: 'The fight ran out of time. Bring more firepower, and aim at what the contract names.',
    patrol: 'Short of parts? The patrol always pays, and a second weapon changes most fights.',
    drills: 'The drills under Training teach one trick each, in a mech lent for the purpose.',
    auto: 'Auto Turn plays a turn for you. Watch what it does with the same mech.',
  },
  saveFailed: 'Could not save: storage is full or blocked',
  slots: {
    head: 'Head', core: 'Core', arms: 'Arms', legs: 'Legs', generator: 'Generator',
    booster: 'Booster', fcs: 'FCS', module: 'Module',
    rightHand: 'Right Hand', leftHand: 'Left Hand', shoulder: 'Shoulder',
  },
  garage: {
    heading: 'GARAGE', empty: 'Empty', none: 'Empty', inUse: 'In use', fitted: '*',
    weight: 'Weight', energy: 'Energy', mobility: 'Mobility', armour: 'Armour', stability: 'Stability', cooling: 'Cooling',
    evasion: 'Boost evade', volley: 'Volley EN', back: 'B: back',
    factoryPaint: 'Factory', paint: (name: string) => `L1/R1: paint ${name}`,
    // Which way the panel's other pages are, at the foot of the parts: the paint shop to the left, the saved builds to the right.
    pages: 'LEFT: paint shop   RIGHT: builds',
    // At the foot of the page of saved builds.
    buildsHint: 'A: load or save   B: back',
    // The page of paint: the paint that is worn, and the five things a mix of the pilot's own sets (see core/mix.ts).
    mixer: {
      heading: 'PAINT SHOP', change: 'LEFT/RIGHT: change',
      rows: { paint: 'PAINT', hue: 'ARMOUR', finish: 'FINISH', shade: 'SHADE', trim: 'TRIM', glow: 'GLOW' },
      finish: ['Steel', 'Matte', 'Rich', 'Vivid'], shade: ['Pale', 'Light', 'Middle', 'Dark', 'Deep'], glow: ['Soft', 'Clear', 'Bright'],
      ready: 'A paint as it comes. Choose MIX 1, 2 or 3 to mix your own.',
      yours: 'Yours to mix: it is kept as you leave it.',
    },
    loadouts: 'SAVED BUILDS', emptyLoadout: 'Empty', load: 'Load', save: 'Save current build', clear: 'Clear', backItem: 'Back',
    // What a saved build is called: the row that gives it a name, and the grid of letters the name is entered on
    // (the callsign's own: its hint is said there too).
    name: 'Name', nameHeading: 'NAME THIS MACHINE', nameNone: 'OK with no letters: no name',
    // What a saved build has flown, under the list of them: contracts taken in it, contracts won, machines destroyed
    // (in the word the pilot's own record has for them).
    sorties: 'SORTIES', wins: 'WINS', kills: 'DESTROYED',
    // The plate by the machine: a saved build with no name goes by its place; and the word for one that has been
    // changed since it was saved. Then what the door asks of a named machine that is changed, its two answers, and
    // what the second of them means.
    place: (n: number) => `BUILD ${n}`, changed: 'CHANGED',
    unsavedWas: (name: string) => `${name} was changed.`, unsavedAsk: 'Save it?', unsavedSave: 'Save', unsavedLeave: 'Not now',
    unsavedNote: 'Not now: it flies unnamed.',
    missing: (name: string) => `Missing: ${name}`,
    slotTags: {
      head: 'HEAD', core: 'CORE', arms: 'ARMS', legs: 'LEGS', generator: 'GEN', booster: 'BOOST', fcs: 'FCS', module: 'MOD',
      rightHand: 'R.HAND', leftHand: 'L.HAND', shoulder: 'SHLDR',
    },
    // The bench: a part made a step better for credits.
    toBench: 'R1: the bench', bench: 'THE BENCH', benchStep: (step: number, cap: number) => `Step ${step} of ${cap}`,
    tune: (step: number) => `Tune to +${step}`, benchCost: (cost: number) => `${cost} c`, benchCredits: (credits: number) => `You have ${credits} c`,
    benchFigures: { armour: 'Armour', damage: 'Damage', output: 'Output' },
    benchAtEnd: 'As far as it goes', benchShort: 'Not enough credits',
    // The bench's licence: offered where a part stands as far as the bench goes now, short of the last step. The row
    // (its price stands beside it), the question before it is bought, and under both what it is.
    licence: (step: number) => `Licence +${step}`, licenceQuestion: (step: number, price: number) => `Licence +${step} for ${price} c?`,
    licenceNote: (step: number) => `Opens +${step} for every part, permanently.`,
  },
  shop: {
    heading: 'SHOP', buy: 'BUY', sell: 'SELL', credits: 'c',
    tabs: {
      head: 'Head', core: 'Core', arms: 'Arms', legs: 'Legs', generator: 'Gen', booster: 'Boost', fcs: 'FCS', module: 'Mod',
      hand: 'Hand', shoulder: 'Shldr',
    },
    bought: (name: string) => `Bought ${name}`,
    sold: (name: string, price: number) => `Sold ${name} +${price}`,
    cannotAfford: 'Not enough credits', inUse: 'In use', nothingToSell: 'Nothing to sell here',
    lastWeapon: 'Last weapon', needWeapon: 'You need at least one weapon',
    hint: 'A: trade   L1/R1: category   LEFT/RIGHT: buy or sell   B: back', fitHint: 'Fit it in the Garage.',
    // Under the hint: where AP, WT, DRAIN and the rest are explained, by the names the hub and the database have for it.
    wordsHint: 'What the short words mean: Database, MANUAL',
    // (Announced when a duel won, or the seat taken, puts a frame on the shelf.)
    shelfToast: 'NEW IN THE SHOP', shelfParts: (frame: string, parts: number) => `${frame}: ${parts} parts`,
    // (Selling a part that one of the saved builds is made of: before it is sold, and after.)
    neededBy: (slot: number) => `Saved build ${slot} needs this part`, missedBy: (slot: number) => `Saved build ${slot} is a part short now`,
  },
  partInfo: {
    ap: 'AP', resist: 'RES K/E/X', weight: 'WT', drain: 'DRAIN', aim: 'AIM', capacity: 'LOAD', mobility: 'MOB',
    output: 'OUTPUT', cooling: 'COOLING', damage: 'DMG', accuracy: 'ACC', energy: 'EN', heat: 'HEAT', ammo: 'AMMO',
    impact: 'IMP', unlimited: 'unlimited', perShot: '/shot',
    thrust: 'THRUST', boostCost: 'BOOST COST', aimByType: 'AIM K/E/X', focus: 'FOCUS', uses: 'USES',
    // The letter of each kind of damage, as `resist` and `aimByType` list them: for a figure that is of one kind alone.
    typeLetters: { kinetic: 'K', energy: 'E', explosive: 'X' },
    guard: (blocked: number) => `GUARD: blocks ${blocked}%`, guardShort: 'GUARD',
    versus: (name: string) => `VS ${name}`,
    charge: 'CHARGE: fires a turn later', melee: 'MELEE: spends your Boost',
    // What the Proof House's prototypes do that nothing else does: each breaks the rule its class lives under.
    reach: 'REACH: needs no Boost', rapid: 'RAPID: charge again at once',
    ramp: (step: number, most: number) => `BREEDS: +${step}/turn, max +${most}`,
    rebound: 'REBOUND: guard pushes back',
    burn: (heat: number) => `TORCH: Boost for ${heat} heat`,
    ready: 'READY: Overdrive from start',
    // Under what a prototype does: the Proof House lets a machine fly with one of them.
    prototype: 'PROTOTYPE: one a machine',
    // What a part of a frame does that no other part does: a core's field, and arms that strike and are gone again.
    field: (n: number) => `FIELD: absorbs ${n} a round`, fieldBreak: 'Broken, it is down a turn',
    poise: 'POISE: 1 blade keeps Boost',
    // A core that runs hot, and one that keeps the energy its machine does not spend.
    heatLimit: (limit: number) => `RUNS HOT: heat limit ${limit}`,
    buffer: 'BUFFER: keeps unspent EN', bufferMost: (percent: number) => `Up to ${percent}% of a turn`,
    traits: {
      twin: () => 'TWIN: fires twice',
      pierce: () => 'PIERCE: halves resistance',
      thermal: (power: number) => `THERMAL: +${power} heat on target`,
      drain: (power: number) => `DRAIN: -${power} EN on target`,
      burst: (power: number) => `BURST: fires ${power} times`,
      // A salvo that always fires so many is given how many; any other is given nothing, and says what it always said.
      salvo: (shots = 0) => (shots > 1 ? `SALVO: ${shots} shots, none idle` : 'SALVO: hits every enemy'),
      // The five kinds that ask something of the machine that carries them. A spool's line is given the most it fires.
      redline: (power: number) => `REDLINE: +${power}% per 10 heat`,
      surge: () => 'SURGE: all EN, DMG per 100',
      punish: (power: number) => `PUNISH: +${power}% on staggered`,
      fork: (power: number) => `FORK: ${power}% leaps to the next`,
      spool: (most: number) => `SPOOL: 2-${most} shots, +1/turn`,
      adapt: () => 'ADAPT: least resistance',
    },
    legTypes: {
      biped: '', reverse: 'REVERSE: boost +8 evasion', quad: 'QUAD: steady, shoulder +6',
      tank: 'TRACKS: no boost, guard 50%', hover: 'HOVER: cheap boost, shaky',
    },
    modules: {
      coolant: (p: number) => `Vents ${p} heat at once.`,
      barrier: (p: number) => `Absorbs the next ${p} damage until your next turn.`,
      overclock: (p: number) => `+${p} energy this turn, +25 heat.`,
      painter: (p: number) => `Marks a target: +${p} to hit it for 3 turns.`,
      nanites: (p: number) => `Restores ${p}% armour on every working part.`,
      shock: (p: number) => `${p} impact and 15 damage to every enemy.`,
      chaff: (p: number) => `-${p} to hit you until your next turn.`,
      limiter: (p: number) => `+${p}% damage this turn, +30 heat.`,
    },
    types: { kinetic: 'Kinetic', energy: 'Energy', explosive: 'Explosive' },
    vendors: { undertow: 'The Undertow', lumen: 'Lumen Systems', hadron: 'Hadron Mining', freelance: 'Freelance' },
  },
  fx: {
    miss: 'MISS', overheat: 'OVERHEAT', stagger: 'STAGGER', shaken: 'SHAKEN', block: (n: number) => `BLOCK ${n}`,
    fieldDown: 'FIELD DOWN', fieldUp: 'FIELD UP', hardeningGone: 'HARDENING GONE', rebound: 'REBOUND',
    // Over a machine that went up to far more than was needed, over the pilot as a run goes on, over a machine that leaves.
    overkill: 'OVERKILL', chain: (n: number) => `CHAIN x${n}`, rout: 'ROUT', offline: 'OFFLINE',
    // Where a weapon's kind did its work: over a redline fired hot and a surge, what it added; over a machine a punish caught reeling.
    kinds: { redline: (percent: number) => `REDLINE +${percent}%`, surge: (times: string) => `SURGE x${times}`, punish: 'PUNISH' },
    // Over a machine whose core kept energy from its last turn, as its turn opens.
    kept: (amount: number) => `+${amount} EN`,
    phase: (n: number) => `PHASE ${n}`,
    modules: {
      coolant: 'COOLANT', barrier: 'BARRIER', overclock: 'OVERCLOCK', painter: 'PAINTED', nanites: 'NANITES', shock: 'SHOCK',
      chaff: 'CHAFF', limiter: 'LIMITER',
    },
  },
  debug: { title: 'INPUT', action: 'action', key: 'key', screen: 'screen', pace: 'pace', light: 'light', error: 'error', close: 'START: close', none: '-' },
} as const;
