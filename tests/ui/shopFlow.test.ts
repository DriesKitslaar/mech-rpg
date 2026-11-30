import { buy, newGame, type GameState } from '../../src/core/game';
import type { FramePart, Shield, Weapon } from '../../src/core/types';
import { CATALOG, SHOP_PARTS, STARTER_BUILD } from '../../src/content/parts';
import type { InputAction } from '../../src/platform/input';
import { COMPARE_LINE_CHARS, compareParts, fittedFor, partLines } from '../../src/ui/partInfo';
import { setLanguage } from '../../src/content/language';
import '../../src/content/nl';
import { SHOP_TABS, ShopFlow } from '../../src/ui/shopFlow';

const fresh = (credits = 1200): GameState => ({ ...newGame(CATALOG, STARTER_BUILD), credits });
const shop = (game: GameState = fresh()) => new ShopFlow(game, CATALOG, SHOP_PARTS);
const press = (flow: ShopFlow, ...actions: InputAction[]) => actions.map((a) => flow.onInput(a));
const toTab = (flow: ShopFlow, tab: string) => { for (let i = 0; i < 12 && flow.tab !== tab; i++) flow.onInput('next'); expect(flow.tab).toBe(tab); };
const pick = (flow: ShopFlow, id: string) => { for (let i = 0; i < 20 && flow.list.selected?.id !== id; i++) flow.onInput('down'); expect(flow.list.selected?.id).toBe(id); };

test('there are ten tabs and they wrap in both directions', () => {
  expect(SHOP_TABS).toEqual(['head', 'core', 'arms', 'legs', 'generator', 'booster', 'fcs', 'module', 'hand', 'shoulder']);
  const flow = shop();
  expect(flow.tab).toBe('head');
  press(flow, 'prev');
  expect(flow.tab).toBe('shoulder');
  press(flow, 'next');
  expect(flow.tab).toBe('head');
});

test('each tab lists its stock with the price', () => {
  const flow = shop();
  expect(flow.list.items.map((i) => i.id)).toEqual([
    'head-scout-mk1', 'head-courier', 'head-dozer', 'head-halo', 'head-bulwark', 'head-ronin', 'head-wraith', 'head-colossus', 'head-mantis', 'head-auditor',
    'head-shrike', 'head-sterling', 'head-sirocco', 'head-solstice', 'head-sovereign', 'head-saker',
  ]);
  // The three kinds of salvage come first, at the same price.
  expect(flow.list.items.slice(0, 3).map((i) => i.note)).toEqual(['300', '300', '300']);
  expect(flow.list.items[3]).toMatchObject({ label: 'Halo Visor', note: '900', enabled: true });
  // (Each tab ends with what raised terms earn for it: the prototypes stand last among their kind.)
  toTab(flow, 'hand');
  expect(flow.list.items).toHaveLength(38);
  expect(flow.list.items.slice(-5).map((i) => i.id)).toEqual(['shd-plate', 'shd-riot', 'shd-barrier', 'shd-tower', 'shd-parry']);
  expect(flow.list.items.slice(-8, -5).map((i) => i.id)).toEqual(['wpn-partisan', 'wpn-metronome', 'wpn-skeleton-key']);
  toTab(flow, 'shoulder');
  expect(flow.list.items).toHaveLength(22);
  expect(flow.list.items.at(-1)!.id).toBe('wpn-trident');
  toTab(flow, 'generator');
  expect(flow.list.items).toHaveLength(9);
  expect(flow.list.items.at(-1)!.id).toBe('gen-breeder');
  toTab(flow, 'booster');
  expect(flow.list.items.map((i) => i.id)).toEqual(['bst-stock', 'bst-sprint', 'bst-vector', 'bst-ram', 'bst-glide', 'bst-after', 'bst-phase', 'bst-torch']);
  toTab(flow, 'fcs');
  expect(flow.list.items[0]).toMatchObject({ id: 'fcs-stock', label: 'Stock FCS x1', note: '100' });
  toTab(flow, 'module');
  expect(flow.list.items).toHaveLength(11);
});

test('a shield is sold on the hand tab', () => {
  const shield: Shield = { id: 'shd-test', name: 'Test Shield', kind: 'shield', guard: 0.4, weight: 90, price: 500, vendor: 'hadron' };
  const flow = new ShopFlow(fresh(), { ...CATALOG, [shield.id]: shield }, [...SHOP_PARTS, shield]);
  toTab(flow, 'hand');
  expect(flow.list.items.at(-1)).toMatchObject({ id: 'shd-test', note: '500' });
});

test('buying deducts the price and reports it', () => {
  const flow = shop();
  pick(flow, 'head-halo');
  expect(flow.selected?.id).toBe('head-halo');
  expect(flow.onInput('confirm')).toBe('changed');
  expect(flow.game.credits).toBe(300);
  expect(flow.game.inventory['head-halo']).toBe(1);
  expect(flow.message).toBe('Bought Halo Visor');
  expect(flow.list.selected?.id).toBe('head-halo');
});

test('what cannot be afforded is marked and cannot be bought', () => {
  const flow = shop(fresh(300));
  const helm = flow.list.items.find((i) => i.id === 'head-ronin')!;
  expect(helm).toMatchObject({ enabled: false, note: '1200' });
  pick(flow, 'head-ronin');
  expect(flow.onInput('confirm')).toBe('stay');
  expect(flow.game.credits).toBe(300);
  expect(flow.message).toBe('Not enough credits');
});

test('owned copies are shown next to the name', () => {
  const flow = shop(buy(fresh(), 'head-halo', CATALOG));
  expect(flow.list.items.find((i) => i.id === 'head-halo')?.label).toBe('Halo Visor x1');
  expect(flow.list.items.find((i) => i.id === 'head-ronin')?.label).toBe('Ronin Helm');
});

test('sell mode lists owned parts and protects fitted ones', () => {
  const flow = shop(buy(fresh(), 'head-halo', CATALOG));
  press(flow, 'right');
  expect(flow.mode).toBe('sell');
  expect(flow.list.items.map((i) => [i.id, i.enabled, i.note])).toEqual([
    ['head-scout-mk1', false, 'In use'], ['head-halo', true, '+900'],
  ]);
  pick(flow, 'head-scout-mk1');
  expect(flow.onInput('confirm')).toBe('stay');
  expect(flow.message).toBe('In use');
  pick(flow, 'head-halo');
  expect(flow.onInput('confirm')).toBe('changed');
  expect(flow.game.credits).toBe(1200);
  expect(flow.message).toBe('Sold Halo Visor +900');
  expect(flow.list.items.map((i) => i.id)).toEqual(['head-scout-mk1']);
});

test('left and right switch between buying and selling, and the tab is kept', () => {
  const flow = shop();
  toTab(flow, 'legs');
  press(flow, 'right');
  expect([flow.mode, flow.tab]).toEqual(['sell', 'legs']);
  press(flow, 'left');
  expect(flow.mode).toBe('buy');
  press(flow, 'left');
  expect(flow.mode).toBe('sell');
});

test('a tab with nothing to sell says so', () => {
  const flow = shop();
  toTab(flow, 'shoulder');
  press(flow, 'right');
  expect(flow.list.items).toEqual([{ id: '(empty)', label: 'Nothing to sell here', enabled: false }]);
  expect(flow.selected).toBeUndefined();
  expect(flow.onInput('confirm')).toBe('stay');
});

test('in debt nothing can be bought but selling still works', () => {
  const flow = shop({ ...buy(fresh(), 'wpn-arc-pistol', CATALOG), credits: -50 });
  toTab(flow, 'hand');
  expect(flow.list.items.every((i) => !i.enabled)).toBe(true);
  press(flow, 'right');
  pick(flow, 'wpn-arc-pistol');
  expect(flow.onInput('confirm')).toBe('changed');
  expect(flow.game.credits).toBe(550);
});

test('cancel leaves the shop and the message clears when moving on', () => {
  const flow = shop();
  pick(flow, 'head-halo');
  press(flow, 'confirm');
  press(flow, 'down');
  expect(flow.message).toBe('');
  expect(flow.onInput('cancel')).toBe('exit');
});

test('the shop never changes the game it was given', () => {
  const game = fresh();
  const before = structuredClone(game);
  const flow = shop(game);
  pick(flow, 'head-halo');
  press(flow, 'confirm');
  expect(game).toEqual(before);
});

test('part descriptions cover every kind of part', () => {
  expect(partLines(CATALOG['wpn-rivet-rifle'])).toEqual(['Kinetic  DMG 38  ACC 75', 'EN 60  HEAT 12  IMP 38', 'WT 80  AMMO 30  15/shot']);
  expect(partLines(CATALOG['wpn-arc-pistol'])).toEqual(['Energy  DMG 30  ACC 80', 'EN 90  HEAT 22  IMP 15', 'WT 50  AMMO unlimited']);
  expect(partLines(CATALOG['bst-vector'])).toEqual(['THRUST 38  BOOST COST 30%', 'WT 50  DRAIN 15']);
  expect(partLines(CATALOG['fcs-lattice'])).toEqual(['AIM K/E/X +0/+8/+0', 'FOCUS 25%  WT 15  DRAIN 20']);
  expect(partLines(CATALOG['mod-coolant'])).toEqual(['Vents 60 heat at once.', 'USES 2  WT 30  DRAIN 0']);
  expect(partLines(CATALOG['mod-barrier'])).toEqual(['Absorbs the next 90 damage', 'until your next turn.', 'USES 1  WT 40  DRAIN 10']);
  expect(partLines({ id: 's', name: 'S', kind: 'shield', guard: 0.4, weight: 90, price: 1 })).toEqual(['GUARD: blocks 60%', 'WT 90']);
  for (const part of SHOP_PARTS) for (const line of partLines(part)) expect(line.length, `${part.id}: ${line}`).toBeLessThanOrEqual(28);
  expect(partLines(CATALOG['gen-prism'])).toEqual(['OUTPUT 520', 'COOLING 22  WT 90']);
  expect(partLines(CATALOG['legs-halo'])).toEqual(['AP 110  WT 140  DRAIN 55', 'RES K/E/X 10/25/5', 'LOAD 850  MOB 48']);
  expect(partLines(CATALOG['core-hauler'])).toHaveLength(2);
  // What a part of a frame does that no other does is its last line or two: a core's field, and arms that keep their boost.
  expect(partLines(CATALOG['core-sterling'])).toEqual(['AP 205  WT 190  DRAIN 70', 'RES K/E/X 20/25/20', 'FIELD: absorbs 25 a round', 'Broken, it is down a turn']);
  expect(partLines(CATALOG['arms-shrike'])).toEqual(['AP 100  WT 75  DRAIN 45', 'RES K/E/X 15/15/10', 'AIM +18', 'POISE: 1 blade keeps Boost']);
  expect(partLines(CATALOG['arms-sterling'])).toEqual(['AP 100  WT 90  DRAIN 45', 'RES K/E/X 15/20/15', 'AIM +14']);
  expect(partLines(CATALOG['core-shrike'])).toHaveLength(2);
});

test('in Dutch a part\'s lines are as short: what a frame does that no other does is said in the room there is', () => {
  setLanguage('nl');
  try {
    expect(partLines(CATALOG['core-sterling']).slice(2)).toEqual(['VELD: vangt 25 per ronde', 'Gebroken: een beurt weg']);
    expect(partLines(CATALOG['arms-shrike']).slice(3)).toEqual(['BALANS: 1 kling houdt Boost']);
    for (const part of SHOP_PARTS) for (const line of partLines(part)) expect(line.length, `${part.id}: ${line}`).toBeLessThanOrEqual(28);
  } finally {
    setLanguage('en');
  }
});

test('the last weapon cannot be sold, and the shop says why', () => {
  const unarmed = { ...fresh(), build: (({ rightHand: _r, ...rest }) => rest)(fresh().build) };
  const flow = shop(unarmed);
  toTab(flow, 'hand');
  press(flow, 'right');
  expect(flow.list.items).toMatchObject([{ id: 'wpn-rivet-rifle', enabled: false, note: 'Last weapon' }]);
  expect(flow.onInput('confirm')).toBe('stay');
  expect(flow.message).toBe('You need at least one weapon');
});

test('a part that is owned but not in stock can still be sold', () => {
  const owner = buy(fresh(5000), 'head-halo', CATALOG);
  const flow = new ShopFlow(owner, CATALOG, SHOP_PARTS.filter((p) => p.id !== 'head-halo'), SHOP_PARTS);
  expect(flow.list.items.map((i) => i.id)).not.toContain('head-halo');
  press(flow, 'right');
  expect(flow.list.items.map((i) => i.id)).toContain('head-halo');
});

test('the kind of legs and the way a weapon is used are described', () => {
  const quad = { ...(CATALOG['legs-strider'] as FramePart), legType: 'quad' as const };
  expect(partLines(quad).at(-1)).toBe('QUAD: steady, shoulder +6');
  expect(partLines({ ...(CATALOG['legs-strider'] as FramePart), legType: 'tank' }).at(-1)).toBe('TRACKS: no boost, guard 50%');
  const rifle = CATALOG['wpn-rivet-rifle'] as Weapon;
  expect(partLines({ ...rifle, charge: true }).at(-1)).toBe('CHARGE: fires a turn later');
  expect(partLines({ ...rifle, melee: true }).at(-1)).toBe('MELEE: spends your Boost');
  expect(partLines({ ...rifle, trait: 'burst', traitPower: 3 }).at(-1)).toBe('BURST: fires 3 times');
  expect(partLines({ ...rifle, trait: 'salvo' }).at(-1)).toBe('SALVO: hits every enemy');
  expect(partLines({ ...rifle, impact: 140 })[1]).toBe('EN 60  HEAT 12  IMP 140');
});

test('a weapon\'s special effect is described', () => {
  expect(partLines(CATALOG['wpn-needler']).at(-1)).toBe('TWIN: fires twice');
  expect(partLines(CATALOG['wpn-void-rifle']).at(-1)).toBe('PIERCE: halves resistance');
  expect(partLines(CATALOG['wpn-thermal-lance']).at(-1)).toBe('THERMAL: +18 heat on target');
  expect(partLines(CATALOG['wpn-arc-caster']).at(-1)).toBe('DRAIN: -60 EN on target');
});

describe('comparing a part with the one that is fitted', () => {
  const chips = (a: string, b: string) => compareParts(CATALOG[a], CATALOG[b]).flat().map((c) => [c.text, c.good]);

  test('a weapon: more damage, accuracy and impact are good; more energy, heat and weight are not', () => {
    expect(chips('wpn-rail-lance', 'wpn-rivet-rifle')).toEqual([
      ['DMG +47', true], ['ACC +7', true], ['EN +70', false], ['HEAT +18', false], ['IMP +47', true], ['WT +70', false],
    ]);
  });

  test('only what differs is listed, and a part compared with itself lists nothing', () => {
    expect(chips('wpn-rivet-rifle', 'wpn-rivet-rifle')).toEqual([]);
    expect(chips('head-halo', 'head-scout-mk1')).toEqual([['AP -15', false], ['WT -15', true], ['DRAIN +5', false], ['AIM +8', true]]);
  });

  test('legs, generators, boosters, fire control and shields each compare what matters for them', () => {
    expect(chips('legs-bulwark', 'legs-strider')).toEqual([
      ['AP +80', true], ['WT +130', false], ['DRAIN +10', false], ['LOAD +500', true], ['MOB -16', false],
    ]);
    expect(chips('gen-prism', 'gen-kd1')).toEqual([['OUTPUT +120', true], ['COOLING -3', false], ['WT -10', true]]);
    expect(chips('bst-sprint', 'bst-stock')).toEqual([['BOOST COST -10%', true], ['WT +40', false], ['DRAIN +10', false]]);
    expect(chips('fcs-lattice', 'fcs-stock')).toEqual([['AIM E +8', true], ['FOCUS +25%', true], ['WT +15', false], ['DRAIN +20', false]]);
    expect(chips('shd-tower', 'shd-riot')).toEqual([['GUARD +15%', true], ['WT +100', false]]);
  });

  test('parts of different kinds are not compared, and modules only by what they weigh and drain', () => {
    expect(chips('wpn-rivet-rifle', 'head-halo')).toEqual([]);
    expect(chips('shd-riot', 'wpn-rivet-rifle')).toEqual([]);
    expect(chips('mod-barrier', 'mod-coolant')).toEqual([['WT +10', false], ['DRAIN +10', false]]);
  });

  test('a weapon that fires several shots a pull is judged by the pull, not by one shot', () => {
    // Three shots of 20 against one of 38: more damage and more push, not less.
    expect(chips('wpn-chain-gun', 'wpn-rivet-rifle')).toEqual(expect.arrayContaining([['DMG +22', true], ['IMP +22', true]]));
    expect(chips('wpn-needler', 'wpn-rivet-rifle')).toEqual(expect.arrayContaining([['DMG +14', true], ['IMP +14', true]]));
    expect(chips('wpn-rivet-rifle', 'wpn-chain-gun')).toEqual(expect.arrayContaining([['DMG -22', false]]));
  });

  test('the differences are laid out in rows that fit the panel, for every pair of parts the shop can show', () => {
    const rows = compareParts(CATALOG['wpn-rail-lance'], CATALOG['wpn-rivet-rifle']);
    expect(rows.length).toBeGreaterThan(1);
    let widest = 0;
    for (const a of SHOP_PARTS) {
      for (const b of SHOP_PARTS) {
        for (const row of compareParts(a, b)) widest = Math.max(widest, row.map((c) => c.text).join('  ').length);
      }
    }
    expect(widest).toBeGreaterThan(20);
    expect(widest).toBeLessThanOrEqual(COMPARE_LINE_CHARS);
    // (A line of 28 letters would end on the border of the shop's panel.)
    expect(COMPARE_LINE_CHARS).toBeLessThan(28);
  });

  test('the part to compare with is the one in the slot the new part would take', () => {
    const build = { ...STARTER_BUILD, leftHand: 'shd-riot', shoulder: 'wpn-mortar-pod', module: 'mod-coolant' };
    const fitted = (id: string) => fittedFor(CATALOG[id], build, CATALOG)?.id;
    expect(fitted('head-halo')).toBe('head-scout-mk1');
    expect(fitted('wpn-arc-pistol')).toBe('wpn-rivet-rifle');
    expect(fitted('wpn-siege-cannon')).toBe('wpn-mortar-pod');
    expect(fitted('shd-tower')).toBe('shd-riot');
    expect(fitted('gen-prism')).toBe('gen-kd1');
    expect(fitted('bst-vector')).toBe('bst-stock');
    expect(fitted('mod-barrier')).toBe('mod-coolant');
    expect(fittedFor(CATALOG['wpn-siege-cannon'], STARTER_BUILD, CATALOG)).toBeUndefined();
    // With no weapon in the right hand, a hand weapon is compared with the one in the left.
    expect(fittedFor(CATALOG['wpn-arc-pistol'], { ...STARTER_BUILD, rightHand: undefined, leftHand: 'wpn-rivet-rifle' }, CATALOG)?.id).toBe('wpn-rivet-rifle');
  });
});

describe('after a purchase', () => {
  const rich = (): GameState => ({ ...newGame(CATALOG, STARTER_BUILD), credits: 5000 });
  const shop = () => new ShopFlow(rich(), CATALOG, SHOP_PARTS);

  test('the shop says once that what was bought still has to be fitted, until the next thing is done', () => {
    const flow = shop();
    expect(flow.justBought).toBe(false);
    expect(flow.onInput('confirm')).toBe('changed');
    expect(flow.justBought).toBe(true);
    flow.onInput('down');
    expect(flow.justBought).toBe(false);
  });

  test('a sale, or a purchase that was refused, says no such thing', () => {
    const flow = shop();
    flow.onInput('confirm');
    flow.onInput('right');
    expect(flow.justBought).toBe(false);
    expect(flow.onInput('confirm')).toBe('changed');
    expect(flow.message.startsWith('Sold')).toBe(true);
    expect(flow.justBought).toBe(false);
    const poor = new ShopFlow({ ...newGame(CATALOG, STARTER_BUILD), credits: 0 }, CATALOG, SHOP_PARTS);
    expect(poor.onInput('confirm')).toBe('stay');
    expect(poor.justBought).toBe(false);
  });
});
