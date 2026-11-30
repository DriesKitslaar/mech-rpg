import type { Archetype } from '../core/archetype';
import { SAKER_AT } from '../core/prototypes';
import type {
  Booster, Build, Catalog, DamageType, Fcs, FramePart, FrameSlot, Generator, Module, ModuleEffect, Part, Resist, Shield, Vendor,
  Weapon,
} from '../core/types';

const r = (kinetic: number, energy: number, explosive: number): Resist => ({ kinetic, energy, explosive });

type FrameExtra = Pick<FramePart, 'aim' | 'capacity' | 'mobility' | 'legType' | 'field' | 'poise' | 'bespoke' | 'heatLimit' | 'buffer' | 'ready'>;
const frame = (
  id: string, name: string, kind: FrameSlot, ap: number, resist: Resist, weight: number, drain: number,
  price: number, vendor: Vendor | undefined, extra: FrameExtra = {},
): FramePart => ({ id, name, kind, ap, resist, weight, drain, price, ...(vendor ? { vendor } : {}), ...extra });

const generator = (
  id: string, name: string, output: number, cooling: number, weight: number, price: number, vendor?: Vendor,
  extra: Pick<Generator, 'ramp' | 'bespoke' | 'prototype'> = {},
): Generator => ({ id, name, kind: 'generator', output, cooling, weight, price, ...(vendor ? { vendor } : {}), ...extra });

const weapon = (
  id: string, name: string, mount: Weapon['mount'], damageType: DamageType, damage: number, accuracy: number,
  energy: number, heat: number, ammo: number | null, costPerShot: number, weight: number, price: number, vendor?: Vendor,
  trait?: Weapon['trait'], traitPower?: number, extra: Pick<Weapon, 'impact' | 'charge' | 'melee' | 'reach' | 'rapid' | 'bespoke' | 'prototype'> = {},
): Weapon => ({
  id, name, kind: 'weapon', mount, damageType, damage, accuracy, energy, heat, ammo, costPerShot, weight, price,
  ...(vendor ? { vendor } : {}), ...(trait ? { trait } : {}), ...(traitPower !== undefined ? { traitPower } : {}), ...extra,
});

const shield = (
  id: string, name: string, guard: number, weight: number, price: number, vendor: Vendor, extra: Pick<Shield, 'rebound' | 'bespoke' | 'prototype'> = {},
): Shield => ({ id, name, kind: 'shield', guard, weight, price, vendor, ...extra });

const booster = (
  id: string, name: string, thrust: number, cost: number, weight: number, drain: number, price: number, vendor: Vendor,
  extra: Pick<Booster, 'burn' | 'bespoke' | 'prototype'> = {},
): Booster => ({ id, name, kind: 'booster', thrust, cost, weight, drain, price, vendor, ...extra });

const fcs = (
  id: string, name: string, kinetic: number, energy: number, explosive: number, focus: number, weight: number, drain: number,
  price: number, vendor: Vendor,
): Fcs => ({ id, name, kind: 'fcs', aim: { kinetic, energy, explosive }, focus, weight, drain, price, vendor });

const module = (
  id: string, name: string, effect: ModuleEffect, power: number, uses: number, weight: number, drain: number, price: number,
  vendor: Vendor,
): Module => ({ id, name, kind: 'module', effect, power, uses, weight, drain, price, vendor });

/** Everything the player can own, in shop order. Values are fixed by the garage-and-shop plan. */
export const SHOP_PARTS: Part[] = [
  // Salvage: the patched-together starter frame.
  frame('head-scout-mk1', 'Scout Mk1', 'head', 60, r(0.1, 0.1, 0.1), 40, 20, 300, 'undertow', { aim: 10 }),
  frame('core-hauler', 'Hauler Core', 'core', 220, r(0.2, 0.1, 0.15), 260, 60, 300, 'undertow'),
  frame('arms-rigger', 'Rigger Arms', 'arms', 110, r(0.15, 0.1, 0.1), 120, 40, 300, 'undertow', { aim: 5 }),
  frame('legs-strider', 'Strider Legs', 'legs', 150, r(0.15, 0.1, 0.1), 200, 50, 300, 'undertow', { capacity: 1000, mobility: 30 }),
  // Courier: what is left of a Lumen courier. Light and quick, thin where it counts, and it carries little. A frame to start in.
  frame('head-courier', 'Courier Visor', 'head', 40, r(0.05, 0.12, 0.05), 30, 20, 300, 'lumen', { aim: 10 }),
  frame('core-courier', 'Courier Core', 'core', 155, r(0.1, 0.12, 0.1), 190, 55, 300, 'lumen'),
  frame('arms-courier', 'Courier Arms', 'arms', 75, r(0.05, 0.12, 0.05), 90, 35, 300, 'lumen', { aim: 6 }),
  frame('legs-courier', 'Courier Legs', 'legs', 105, r(0.05, 0.12, 0.05), 150, 50, 300, 'lumen', { capacity: 800, mobility: 40 }),
  // Dozer: a Hadron yard dozer with plate welded over it. Slow, hard to hurt, and it carries a great deal. A frame to start in.
  frame('head-dozer', 'Dozer Cab', 'head', 75, r(0.2, 0.12, 0.15), 60, 15, 300, 'hadron', { aim: 8 }),
  frame('core-dozer', 'Dozer Core', 'core', 275, r(0.25, 0.12, 0.15), 380, 60, 300, 'hadron'),
  frame('arms-dozer', 'Dozer Arms', 'arms', 135, r(0.2, 0.12, 0.15), 180, 40, 300, 'hadron', { aim: 5 }),
  frame('legs-dozer', 'Dozer Legs', 'legs', 195, r(0.2, 0.12, 0.15), 300, 50, 300, 'hadron', { capacity: 1400, mobility: 18 }),
  // Halo: light, quick, shrugs off energy weapons.
  frame('head-halo', 'Halo Visor', 'head', 45, r(0.05, 0.25, 0.05), 25, 25, 900, 'lumen', { aim: 18 }),
  frame('core-halo', 'Halo Core', 'core', 170, r(0.1, 0.3, 0.1), 180, 50, 1400, 'lumen'),
  frame('arms-halo', 'Halo Arms', 'arms', 80, r(0.1, 0.25, 0.05), 80, 35, 1000, 'lumen', { aim: 12 }),
  frame('legs-halo', 'Halo Legs', 'legs', 110, r(0.1, 0.25, 0.05), 140, 55, 1300, 'lumen', { capacity: 850, mobility: 48 }),
  // Bulwark: slow industrial armour that carries anything.
  frame('head-bulwark', 'Bulwark Cab', 'head', 90, r(0.3, 0.05, 0.15), 70, 15, 800, 'hadron', { aim: 4 }),
  frame('core-bulwark', 'Bulwark Core', 'core', 320, r(0.35, 0.05, 0.2), 420, 70, 1500, 'hadron'),
  frame('arms-bulwark', 'Bulwark Arms', 'arms', 160, r(0.3, 0.05, 0.15), 200, 45, 1000, 'hadron', { aim: 2 }),
  frame('legs-bulwark', 'Bulwark Legs', 'legs', 230, r(0.3, 0.05, 0.2), 330, 60, 1400, 'hadron', { capacity: 1500, mobility: 14 }),
  // Ronin: the balanced heavy frame of a seasoned mercenary.
  frame('head-ronin', 'Ronin Helm', 'head', 75, r(0.2, 0.15, 0.25), 50, 25, 1200, 'freelance', { aim: 12 }),
  frame('core-ronin', 'Ronin Core', 'core', 270, r(0.25, 0.15, 0.3), 320, 75, 1900, 'freelance'),
  frame('arms-ronin', 'Ronin Arms', 'arms', 140, r(0.2, 0.15, 0.25), 150, 50, 1400, 'freelance', { aim: 8 }),
  frame('legs-ronin', 'Ronin Legs', 'legs', 190, r(0.2, 0.15, 0.25), 260, 65, 1700, 'freelance', { capacity: 1250, mobility: 26 }),

  // Wraith: the fastest frame there is, and the sharpest eye. Arena prize.
  frame('head-wraith', 'Wraith Mask', 'head', 50, r(0.1, 0.15, 0.1), 20, 30, 2200, 'freelance', { aim: 24 }),
  frame('core-wraith', 'Wraith Core', 'core', 190, r(0.15, 0.2, 0.1), 150, 55, 2600, 'freelance'),
  frame('arms-wraith', 'Wraith Arms', 'arms', 90, r(0.15, 0.2, 0.1), 70, 40, 2200, 'freelance', { aim: 16 }),
  frame('legs-wraith', 'Wraith Legs', 'legs', 130, r(0.15, 0.2, 0.1), 120, 60, 2600, 'freelance', { capacity: 800, mobility: 60 }),
  // Colossus: a walking fortress that carries anything. Arena prize.
  frame('head-colossus', 'Colossus Crown', 'head', 110, r(0.3, 0.2, 0.3), 80, 30, 2400, 'freelance', { aim: 8 }),
  frame('core-colossus', 'Colossus Core', 'core', 400, r(0.35, 0.25, 0.35), 480, 85, 3400, 'freelance'),
  frame('arms-colossus', 'Colossus Arms', 'arms', 200, r(0.3, 0.2, 0.3), 230, 55, 2600, 'freelance', { aim: 6 }),
  frame('legs-colossus', 'Colossus Legs', 'legs', 280, r(0.3, 0.2, 0.3), 380, 75, 3000, 'freelance', { capacity: 1900, mobility: 16 }),

  // Mantis: the Undertow's own frame. Reverse-jointed legs that leap, plating that shrugs off blasts.
  frame('head-mantis', 'Mantis Eye', 'head', 55, r(0.1, 0.1, 0.3), 30, 25, 1000, 'undertow', { aim: 14 }),
  frame('core-mantis', 'Mantis Thorax', 'core', 200, r(0.15, 0.1, 0.35), 200, 55, 1500, 'undertow'),
  frame('arms-mantis', 'Mantis Claws', 'arms', 100, r(0.1, 0.1, 0.3), 95, 40, 1100, 'undertow', { aim: 10 }),
  frame('legs-mantis', 'Mantis Hoppers', 'legs', 140, r(0.15, 0.1, 0.3), 160, 55, 1500, 'undertow', { capacity: 950, mobility: 44, legType: 'reverse' }),
  // Auditor: Meridian Mutual's own frame. Nothing about it is cheap and nothing about it is weak. Sold once the audit is over.
  frame('head-auditor', 'Auditor Mask', 'head', 85, r(0.25, 0.25, 0.2), 45, 30, 3000, 'freelance', { aim: 18 }),
  frame('core-auditor', 'Auditor Core', 'core', 330, r(0.3, 0.3, 0.25), 340, 80, 4000, 'freelance'),
  frame('arms-auditor', 'Auditor Arms', 'arms', 165, r(0.25, 0.25, 0.2), 160, 50, 3000, 'freelance', { aim: 12 }),
  frame('legs-auditor', 'Auditor Greaves', 'legs', 220, r(0.25, 0.25, 0.2), 270, 70, 3600, 'freelance', { capacity: 1500, mobility: 30 }),
  // Shrike: a duellist's frame from a yard on the coast. Light and quick, and the first blade its arms strike with in a
  // turn does not cost it the boost. Sold to a pilot who has beaten one in a duel.
  frame('head-shrike', 'Shrike Mask', 'head', 50, r(0.15, 0.15, 0.1), 20, 30, 2600, 'freelance', { aim: 20 }),
  frame('core-shrike', 'Shrike Core', 'core', 180, r(0.15, 0.15, 0.15), 150, 55, 3000, 'freelance'),
  frame('arms-shrike', 'Shrike Talons', 'arms', 100, r(0.15, 0.15, 0.1), 75, 45, 3400, 'freelance', { aim: 18, poise: true }),
  frame('legs-shrike', 'Shrike Legs', 'legs', 135, r(0.15, 0.15, 0.1), 125, 60, 3000, 'freelance', { capacity: 850, mobility: 56 }),
  // Sterling: the frame of the Coast Circuit's first sword. Nearly as quick as a Wraith and better plated, and its core
  // raises a field. Sold to a pilot who has beaten one in a duel.
  frame('head-sterling', 'Sterling Helm', 'head', 55, r(0.15, 0.2, 0.15), 30, 30, 3200, 'freelance', { aim: 20 }),
  frame('core-sterling', 'Sterling Core', 'core', 205, r(0.2, 0.25, 0.2), 190, 70, 4400, 'freelance', { field: 25 }),
  frame('arms-sterling', 'Sterling Arms', 'arms', 100, r(0.15, 0.2, 0.15), 90, 45, 3000, 'freelance', { aim: 14 }),
  frame('legs-sterling', 'Sterling Greaves', 'legs', 140, r(0.15, 0.2, 0.15), 150, 65, 3600, 'freelance', { capacity: 950, mobility: 52 }),
  // Sirocco: one of the two machines the yard on the coast had never sold. Long-limbed and lightly plated for its
  // weight, and its core runs hot: a heat limit of 130 where every other machine's is 100. Sold to a pilot who has
  // beaten the yard's works pilot in one.
  frame('head-sirocco', 'Sirocco Visor', 'head', 80, r(0.15, 0.25, 0.25), 40, 30, 3800, 'freelance', { aim: 16 }),
  frame('core-sirocco', 'Sirocco Core', 'core', 300, r(0.2, 0.3, 0.3), 280, 75, 5200, 'freelance', { heatLimit: 130 }),
  frame('arms-sirocco', 'Sirocco Arms', 'arms', 150, r(0.15, 0.25, 0.25), 130, 50, 3600, 'freelance', { aim: 12 }),
  frame('legs-sirocco', 'Sirocco Legs', 'legs', 200, r(0.15, 0.25, 0.25), 220, 65, 4200, 'freelance', { capacity: 1350, mobility: 34 }),
  // Solstice: the other. Tall and narrow, and its core has a buffer: energy left at the end of its turn is kept for
  // the next, up to half of what a turn gives. Sold to a pilot who has beaten the yard's works pilot in one.
  frame('head-solstice', 'Solstice Helm', 'head', 60, r(0.15, 0.3, 0.15), 30, 25, 4000, 'freelance', { aim: 18 }),
  frame('core-solstice', 'Solstice Core', 'core', 230, r(0.2, 0.35, 0.2), 220, 65, 6000, 'freelance', { buffer: 50 }),
  frame('arms-solstice', 'Solstice Arms', 'arms', 110, r(0.15, 0.3, 0.15), 100, 40, 3600, 'freelance', { aim: 14 }),
  frame('legs-solstice', 'Solstice Legs', 'legs', 155, r(0.15, 0.3, 0.15), 170, 60, 4400, 'freelance', { capacity: 1100, mobility: 46 }),
  // Sovereign: built for one pilot, the keeper of the eighth seat. A little more of everything than an Auditor, a field
  // in its core like a Sterling's and arms that keep their balance like a Shrike's, at a price in weight, in what it
  // draws and in credits that nothing else asks. Sold to the pilot who takes the seat, and built to order: no run of the
  // Gauntlet turns one up.
  frame('head-sovereign', 'Sovereign Crest', 'head', 95, r(0.3, 0.3, 0.25), 55, 40, 6400, 'freelance', { aim: 20, bespoke: true }),
  frame('core-sovereign', 'Sovereign Core', 'core', 350, r(0.3, 0.3, 0.3), 380, 95, 8800, 'freelance', { field: 20, bespoke: true }),
  frame('arms-sovereign', 'Sovereign Arms', 'arms', 175, r(0.25, 0.3, 0.25), 180, 60, 6400, 'freelance', { aim: 14, poise: true, bespoke: true }),
  frame('legs-sovereign', 'Sovereign Legs', 'legs', 235, r(0.3, 0.3, 0.25), 300, 80, 7600, 'freelance', { capacity: 1650, mobility: 36, bespoke: true }),
  // Saker: the Proof House's own test frame, the machine it proves other people's parts on, and never offered to
  // anybody. The quickest frame there is and among the thinnest, its head aims better than any, and its core is
  // ready: a pilot with an Overdrive opens every battle with the meter full. Sold part by part to a pilot whose
  // wins on raised terms add up far enough (see prototypes.ts), the head first and the core last, and built to
  // order. Part for part it costs and draws a little less than a Sovereign, which nothing outdoes in either.
  frame('head-saker', 'Saker Visor', 'head', 62, r(0.2, 0.2, 0.15), 28, 35, 6000, 'freelance', { aim: 26, bespoke: true }),
  frame('core-saker', 'Saker Core', 'core', 215, r(0.2, 0.25, 0.2), 185, 85, 8400, 'freelance', { ready: true, bespoke: true }),
  frame('arms-saker', 'Saker Arms', 'arms', 108, r(0.15, 0.2, 0.15), 85, 50, 5800, 'freelance', { aim: 16, bespoke: true }),
  frame('legs-saker', 'Saker Legs', 'legs', 150, r(0.15, 0.2, 0.15), 150, 70, 7200, 'freelance', { capacity: 1000, mobility: 64, bespoke: true }),
  // Legs that are not legs. Each changes a rule of its own; see LEG_TYPES.
  frame('legs-crawler', 'Crawler Treads', 'legs', 300, r(0.35, 0.1, 0.25), 420, 50, 2200, 'hadron', { capacity: 2200, mobility: 8, legType: 'tank' }),
  frame('legs-spider', 'Spider Quad', 'legs', 220, r(0.2, 0.2, 0.2), 300, 70, 2800, 'freelance', { capacity: 1500, mobility: 22, legType: 'quad' }),
  frame('legs-glide', 'Glide Skirt', 'legs', 100, r(0.05, 0.3, 0.05), 110, 70, 2400, 'lumen', { capacity: 750, mobility: 56, legType: 'hover' }),

  generator('gen-kd1', 'KD-1 Cell', 400, 25, 100, 500, 'undertow'),
  generator('gen-dynamo', 'Dynamo Twin', 440, 32, 120, 1000, 'undertow'),
  generator('gen-prism', 'Prism Reactor', 520, 22, 90, 1600, 'lumen'),
  generator('gen-furnace', 'Furnace Block', 460, 38, 170, 1300, 'hadron'),
  generator('gen-ember', 'Ember Stack', 480, 50, 200, 2600, 'freelance'),
  generator('gen-tidal', 'Tidal Core', 600, 30, 140, 3200, 'freelance'),
  generator('gen-cryo', 'Cryo Core', 430, 70, 160, 2200, 'lumen'),
  generator('gen-singularity', 'Singularity Cell', 720, 24, 230, 4200, 'freelance'),
  // The lancer's prototype (see PROTOTYPES): it gives more every turn its machine takes, and every battle begins from cold.
  generator('gen-breeder', 'Breeder Pile', 520, 30, 160, 6000, 'freelance', { ramp: { step: 50, most: 200 }, bespoke: true, prototype: true }),

  weapon('wpn-rivet-rifle', 'Rivet Rifle', 'hand', 'kinetic', 38, 75, 60, 12, 30, 15, 80, 300, 'undertow'),
  weapon('wpn-arc-pistol', 'Arc Pistol', 'hand', 'energy', 30, 80, 90, 22, null, 0, 50, 600, 'lumen'),
  weapon('wpn-scatter-gun', 'Scatter Gun', 'hand', 'kinetic', 62, 55, 70, 18, 14, 30, 110, 900, 'hadron'),
  weapon('wpn-rail-lance', 'Rail Lance', 'hand', 'kinetic', 85, 82, 130, 30, 10, 70, 150, 1800, 'hadron'),
  weapon('wpn-pulse-carbine', 'Pulse Carbine', 'hand', 'energy', 44, 78, 110, 26, null, 0, 70, 1300, 'lumen'),
  weapon('wpn-lance-emitter', 'Lance Emitter', 'hand', 'energy', 72, 70, 170, 40, null, 0, 95, 2000, 'lumen'),
  weapon('wpn-frag-launcher', 'Frag Launcher', 'hand', 'explosive', 55, 65, 65, 20, 12, 45, 100, 800, 'undertow'),
  weapon('wpn-needler', 'Needler', 'hand', 'kinetic', 26, 72, 85, 20, 16, 25, 70, 1500, 'undertow', 'twin'),
  weapon('wpn-thermal-lance', 'Thermal Lance', 'hand', 'energy', 40, 76, 120, 24, null, 0, 90, 2200, 'lumen', 'thermal', 18),
  weapon('wpn-arc-caster', 'Arc Caster', 'hand', 'energy', 34, 82, 100, 22, null, 0, 60, 1900, 'freelance', 'drain', 60),
  weapon('wpn-void-rifle', 'Void Rifle', 'hand', 'kinetic', 64, 84, 140, 30, 12, 60, 120, 3000, 'freelance', 'pierce'),
  // Blades: no ammunition and a heavy push, but only in a turn that started with a boost.
  weapon('wpn-arc-blade', 'Arc Blade', 'hand', 'energy', 95, 92, 110, 14, null, 0, 60, 1700, 'lumen', undefined, undefined, { melee: true, impact: 110 }),
  weapon('wpn-breach-pick', 'Breach Pick', 'hand', 'kinetic', 80, 88, 90, 10, null, 0, 110, 1500, 'hadron', 'pierce', undefined, { melee: true, impact: 140 }),
  weapon('wpn-chain-gun', 'Chain Gun', 'hand', 'kinetic', 20, 70, 90, 22, 20, 30, 120, 1400, 'hadron', 'burst', 3),
  // Charge weapons: a turn to charge, then the hardest single hits there are.
  weapon('wpn-longbow', 'Longbow Rail', 'hand', 'kinetic', 150, 90, 150, 34, 8, 90, 140, 2800, 'freelance', 'pierce', undefined, { charge: true }),
  weapon('wpn-ram-fist', 'Ram Fist', 'hand', 'kinetic', 55, 86, 70, 8, null, 0, 80, 700, 'undertow', undefined, undefined, { melee: true, impact: 120 }),
  weapon('wpn-thermal-cutter', 'Thermal Cutter', 'hand', 'energy', 70, 90, 100, 16, null, 0, 70, 1900, 'undertow', 'thermal', 28, { melee: true, impact: 60 }),
  weapon('wpn-marksman', 'Marksman Rifle', 'hand', 'kinetic', 52, 96, 100, 20, 14, 40, 110, 1600, 'lumen', undefined, undefined, { impact: 30 }),
  weapon('wpn-flak', 'Flak Repeater', 'hand', 'explosive', 30, 66, 85, 24, 14, 45, 115, 1500, 'undertow', 'burst', 2),
  weapon('wpn-disruptor', 'Disruptor', 'hand', 'energy', 36, 84, 110, 24, null, 0, 75, 2300, 'lumen', 'drain', 80),
  weapon('wpn-plasma', 'Plasma Thrower', 'hand', 'energy', 50, 86, 120, 28, null, 0, 100, 2100, 'hadron', 'thermal', 22),
  weapon('wpn-coil-pistol', 'Coil Pistol', 'hand', 'kinetic', 100, 88, 100, 22, 10, 50, 90, 1300, 'hadron', undefined, undefined, { charge: true }),
  // Meridian's sidearms, on the market once the audit is over.
  weapon('wpn-writ', 'Writ Rifle', 'hand', 'kinetic', 70, 88, 120, 26, 16, 55, 120, 3800, 'freelance', 'pierce'),
  weapon('wpn-gavel', 'Gavel', 'hand', 'kinetic', 105, 90, 120, 12, null, 0, 150, 3600, 'freelance', undefined, undefined, { melee: true, impact: 180 }),
  // Five kinds that ask something of the machine that carries them (see `Weapon.trait`), two of each: a redline wants
  // heat, a fork a crowd, a spool a long fight, a surge energy left over, a punish a machine knocked off balance first.
  // These are the hand weapons; all but the second punish, which is a blade, have a shoulder weapon further down.
  // What each is worth was set by flying contracts with it: see the plan of the round, and balance5.test.ts.
  weapon('wpn-slagcaster', 'Slagcaster', 'hand', 'explosive', 44, 68, 70, 22, 14, 40, 105, 1300, 'undertow', 'redline', 8),
  weapon('wpn-forkbolt', 'Forkbolt', 'hand', 'energy', 36, 80, 100, 24, null, 0, 65, 1500, 'lumen', 'fork', 65),
  weapon('wpn-flywheel', 'Flywheel Carbine', 'hand', 'kinetic', 12, 72, 90, 22, 18, 32, 115, 1400, 'hadron', 'spool', 4),
  weapon('wpn-sluice', 'Sluice Lance', 'hand', 'energy', 30, 80, 100, 28, null, 0, 80, 2400, 'lumen', 'surge'),
  weapon('wpn-spike-driver', 'Spike Driver', 'hand', 'kinetic', 50, 84, 90, 18, 14, 45, 110, 2000, 'undertow', 'punish', 100, { impact: 10 }),
  weapon('wpn-headsman', 'Headsman', 'hand', 'kinetic', 74, 90, 85, 12, null, 0, 120, 3200, 'freelance', 'punish', 100, { melee: true, impact: 40 }),
  // The prototypes the Proof House has passed: one for each class of machine, and each the part for which the rule
  // that class lives under does not hold (see PROTOTYPES, and prototypes.ts for who is sold one). Each is the dearest
  // part of its kind on the shelf. These are the three for a hand:
  // the duellist's blade that strikes from where it stands, the sharpshooter's rail that is charged again the turn it
  // fires, and the all-rounder's rifle that strikes as whatever the armour resists least.
  weapon('wpn-partisan', 'Partisan', 'hand', 'kinetic', 80, 90, 130, 14, null, 0, 70, 5200, 'freelance', undefined, undefined, { melee: true, reach: true, impact: 130, bespoke: true, prototype: true }),
  weapon('wpn-metronome', 'Metronome', 'hand', 'kinetic', 110, 90, 110, 26, 12, 70, 120, 5600, 'freelance', undefined, undefined, { charge: true, rapid: true, bespoke: true, prototype: true }),
  weapon('wpn-skeleton-key', 'Skeleton Key', 'hand', 'kinetic', 80, 84, 130, 28, 14, 55, 110, 5000, 'freelance', 'adapt', undefined, { bespoke: true, prototype: true }),
  // Salvage: a plate off a yard machine with a grip welded on. Better than nothing to guard behind.
  shield('shd-plate', 'Scrap Plate', 0.5, 80, 300, 'hadron'),
  shield('shd-riot', 'Riot Shield', 0.4, 90, 1100, 'hadron'),
  shield('shd-barrier', 'Barrier Emitter', 0.32, 50, 2200, 'lumen'),
  shield('shd-tower', 'Tower Shield', 0.25, 190, 2600, 'hadron'),
  // The bastion's prototype: while it guards, a hit pushes whoever fired it off balance.
  shield('shd-parry', 'Parry Plate', 0.3, 55, 4600, 'freelance', { rebound: 0.5, bespoke: true, prototype: true }),
  weapon('wpn-mortar-pod', 'Mortar Pod', 'shoulder', 'explosive', 70, 60, 80, 30, 8, 60, 140, 700, 'undertow'),
  weapon('wpn-siege-cannon', 'Siege Cannon', 'shoulder', 'kinetic', 110, 58, 120, 38, 6, 110, 240, 2000, 'hadron'),
  weapon('wpn-halo-array', 'Halo Array', 'shoulder', 'energy', 60, 85, 150, 34, null, 0, 120, 1900, 'lumen'),
  weapon('wpn-swarm-rack', 'Swarm Rack', 'shoulder', 'explosive', 95, 68, 110, 36, 6, 120, 180, 1700, 'undertow'),
  weapon('wpn-hailstorm', 'Hailstorm', 'shoulder', 'kinetic', 40, 62, 130, 36, 10, 70, 200, 2600, 'hadron', 'twin'),
  weapon('wpn-inferno-pod', 'Inferno Pod', 'shoulder', 'explosive', 60, 64, 110, 32, 8, 80, 170, 2400, 'undertow', 'thermal', 30),
  weapon('wpn-null-beam', 'Null Beam', 'shoulder', 'energy', 50, 80, 160, 38, null, 0, 130, 3200, 'freelance', 'drain', 100),
  weapon('wpn-breaker-cannon', 'Breaker Cannon', 'shoulder', 'explosive', 120, 56, 150, 44, 5, 150, 260, 3600, 'freelance', 'pierce'),
  weapon('wpn-hornet-salvo', 'Hornet Salvo', 'shoulder', 'explosive', 44, 72, 130, 34, 8, 110, 190, 2400, 'undertow', 'salvo'),
  weapon('wpn-sunlance', 'Sunlance', 'shoulder', 'energy', 170, 84, 190, 46, null, 0, 160, 3000, 'lumen', undefined, undefined, { charge: true }),
  weapon('wpn-micro-salvo', 'Micro Salvo', 'shoulder', 'explosive', 28, 70, 100, 26, 10, 60, 130, 1200, 'undertow', 'salvo'),
  weapon('wpn-flare-mortar', 'Flare Mortar', 'shoulder', 'explosive', 55, 62, 95, 28, 9, 70, 150, 1800, 'hadron', 'thermal', 26),
  weapon('wpn-howler', 'Howler', 'shoulder', 'explosive', 46, 70, 100, 30, 8, 70, 170, 2000, 'undertow', undefined, undefined, { impact: 170 }),
  weapon('wpn-buzzsaw', 'Buzzsaw Battery', 'shoulder', 'kinetic', 22, 66, 140, 38, 12, 80, 210, 2500, 'hadron', 'burst', 4),
  weapon('wpn-storm-array', 'Storm Array', 'shoulder', 'energy', 38, 82, 170, 40, null, 0, 150, 3000, 'lumen', 'salvo'),
  weapon('wpn-gauss', 'Gauss Driver', 'shoulder', 'kinetic', 210, 86, 200, 50, 6, 160, 280, 4200, 'freelance', 'pierce', undefined, { charge: true }),
  weapon('wpn-decree', 'Decree Lance', 'shoulder', 'energy', 185, 90, 180, 42, null, 0, 170, 4400, 'freelance', 'drain', 60, { charge: true }),
  // The shoulder weapons of the kinds that ask something of their machine: a spool, a fork, a redline and a surge.
  weapon('wpn-thresher', 'Thresher', 'shoulder', 'kinetic', 18, 68, 120, 26, 16, 85, 220, 2900, 'hadron', 'spool', 5),
  weapon('wpn-thunderhead', 'Thunderhead', 'shoulder', 'energy', 70, 84, 160, 36, null, 0, 140, 3300, 'freelance', 'fork', 75),
  weapon('wpn-crucible', 'Crucible', 'shoulder', 'energy', 50, 80, 150, 32, null, 0, 150, 3400, 'freelance', 'redline', 6),
  weapon('wpn-spillway', 'Spillway', 'shoulder', 'energy', 32, 84, 140, 36, null, 0, 170, 4200, 'freelance', 'surge'),
  // The artillery's prototype: a salvo that always fires three, one at every enemy and the rest at the target.
  weapon('wpn-trident', 'Trident', 'shoulder', 'explosive', 30, 72, 140, 36, 8, 120, 170, 5800, 'freelance', 'salvo', 3, { bespoke: true, prototype: true }),

  // Boosters: thrust is the evasion a boost gives, cost the share of a turn's energy it takes.
  // The stock parts weigh and drain nothing: they are what every mech had built in.
  booster('bst-stock', 'Stock Thrusters', 30, 0.3, 0, 0, 100, 'undertow'),
  booster('bst-sprint', 'Sprint Pack', 30, 0.2, 40, 10, 900, 'undertow'),
  booster('bst-vector', 'Vector Jets', 38, 0.3, 50, 15, 1200, 'lumen'),
  booster('bst-ram', 'Ram Booster', 46, 0.4, 90, 20, 1600, 'hadron'),
  booster('bst-glide', 'Glide Unit', 24, 0.12, 30, 10, 1100, 'lumen'),
  booster('bst-after', 'Afterburner', 56, 0.5, 110, 25, 2400, 'hadron'),
  booster('bst-phase', 'Phase Jets', 44, 0.26, 60, 30, 3600, 'freelance'),
  // The skirmisher's prototype: its boost takes no energy, and heats the machine instead.
  booster('bst-torch', 'Torch Jets', 46, 0, 50, 25, 5200, 'freelance', { burn: 24, bespoke: true, prototype: true }),

  // Fire control: aim per kind of weapon, and focus, the share of the limb penalty it removes.
  fcs('fcs-stock', 'Stock FCS', 0, 0, 0, 0, 0, 0, 100, 'undertow'),
  fcs('fcs-tracer', 'Tracer FCS', 6, 0, 0, 0, 20, 10, 800, 'hadron'),
  fcs('fcs-lattice', 'Lattice FCS', 0, 8, 0, 0.25, 15, 20, 1400, 'lumen'),
  fcs('fcs-hawkeye', 'Hawkeye FCS', 3, 3, 3, 0.6, 25, 25, 2000, 'freelance'),
  fcs('fcs-ballista', 'Ballista FCS', 0, 0, 10, 0, 30, 10, 900, 'undertow'),
  fcs('fcs-surgeon', 'Surgeon FCS', 0, 0, 0, 1, 20, 30, 2600, 'lumen'),
  fcs('fcs-omni', 'Omni FCS', 6, 6, 6, 0.3, 30, 35, 3800, 'freelance'),

  // Modules: one button each, a few uses a battle.
  module('mod-coolant', 'Coolant Flush', 'coolant', 60, 2, 30, 0, 700, 'undertow'),
  module('mod-painter', 'Target Painter', 'painter', 20, 2, 20, 10, 1000, 'lumen'),
  module('mod-overclock', 'Overclock', 'overclock', 150, 1, 30, 0, 1200, 'hadron'),
  module('mod-barrier', 'Pulse Barrier', 'barrier', 90, 1, 40, 10, 1500, 'lumen'),
  module('mod-nanites', 'Repair Nanites', 'nanites', 20, 1, 50, 0, 1800, 'freelance'),
  module('mod-shock', 'Shock Pulse', 'shock', 70, 1, 60, 15, 2200, 'freelance'),
  module('mod-chaff', 'Chaff Pod', 'chaff', 25, 2, 30, 0, 800, 'undertow'),
  module('mod-limiter', 'Limiter Release', 'limiter', 30, 1, 20, 10, 2000, 'hadron'),
  module('mod-cryo', 'Cryo Flush', 'coolant', 100, 3, 50, 5, 1900, 'lumen'),
  module('mod-oracle', 'Oracle Painter', 'painter', 30, 3, 30, 15, 2400, 'freelance'),
  module('mod-aegis', 'Aegis Barrier', 'barrier', 170, 1, 60, 20, 3000, 'freelance'),
];

/** Parts only enemies use. No vendor, so they never appear in the shop. */
const ENEMY_PARTS: Part[] = [
  frame('core-drone', 'Drone Shell', 'core', 50, r(0, 0, 0), 60, 0, 0, undefined),
  frame('legs-rotor', 'Rotor Assembly', 'legs', 30, r(0, 0, 0), 40, 0, 0, undefined, { capacity: 300, mobility: 45 }),
  frame('core-turret', 'Turret Housing', 'core', 260, r(0.4, 0.2, 0.1), 400, 0, 0, undefined),
  generator('gen-drone', 'Drone Cell', 70, 20, 30, 0),
  generator('gen-turret', 'Turret Feed', 200, 15, 50, 0),
  weapon('wpn-drone-stinger', 'Stinger', 'shoulder', 'kinetic', 12, 70, 50, 10, null, 0, 30, 0),
  weapon('wpn-turret-cannon', 'Bastion Cannon', 'shoulder', 'kinetic', 48, 75, 120, 35, null, 0, 200, 0),
  // Tank: shrugs off bullets, has no answer to explosives.
  frame('core-tank', 'Tank Hull', 'core', 200, r(0.5, 0.2, 0), 500, 0, 0, undefined),
  frame('legs-tracks', 'Tank Treads', 'legs', 120, r(0.5, 0.2, 0), 300, 0, 0, undefined, { capacity: 2000, mobility: 12 }),
  generator('gen-tank', 'Tank Engine', 220, 20, 150, 0),
  weapon('wpn-tank-gun', 'Howitzer', 'shoulder', 'explosive', 38, 66, 110, 30, null, 0, 200, 0),
  // Weapons of enemy mechs: weaker than what the shop sells, so a duel is a fight and not an execution.
  weapon('wpn-enemy-carbine', 'Security Carbine', 'hand', 'energy', 24, 74, 100, 24, null, 0, 70, 0),
  weapon('wpn-enemy-shotgun', 'Breaching Gun', 'hand', 'kinetic', 36, 60, 80, 20, null, 0, 110, 0),
  weapon('wpn-enemy-lance', 'Duelist Lance', 'hand', 'kinetic', 46, 80, 120, 28, null, 0, 150, 0),
  weapon('wpn-enemy-rack', 'Duelist Rack', 'shoulder', 'explosive', 50, 66, 110, 34, null, 0, 180, 0),
  weapon('wpn-enemy-needle', 'Stalker Needles', 'hand', 'kinetic', 16, 78, 90, 20, null, 0, 70, 0, undefined, 'twin'),
  weapon('wpn-enemy-maul', 'Siege Maul', 'hand', 'kinetic', 48, 66, 110, 26, null, 0, 150, 0),
  weapon('wpn-enemy-mortar', 'Siege Mortar', 'shoulder', 'explosive', 44, 62, 100, 30, null, 0, 180, 0),
  // What the yard's two works pilots carry: weapons of the kinds their machines were built round, in the yard's own make.
  weapon('wpn-enemy-brand', 'Works Brand', 'hand', 'explosive', 18, 72, 90, 30, null, 0, 120, 0, undefined, 'redline', 36),
  weapon('wpn-enemy-flue', 'Works Flue', 'shoulder', 'energy', 22, 76, 130, 38, null, 0, 180, 0, undefined, 'redline', 34),
  weapon('wpn-enemy-wave', 'Standing Wave', 'hand', 'energy', 30, 84, 120, 30, null, 0, 130, 0, undefined, 'surge'),
  // Gunship: quick, fragile, rains explosives over the whole mech.
  frame('core-gunship', 'Gunship Hull', 'core', 110, r(0.1, 0.1, 0.1), 120, 0, 0, undefined),
  frame('legs-thrusters', 'Lift Thrusters', 'legs', 60, r(0.1, 0.1, 0.1), 60, 0, 0, undefined, { capacity: 600, mobility: 40 }),
  generator('gen-gunship', 'Gunship Turbine', 150, 22, 40, 0),
  weapon('wpn-gunship-pods', 'Rocket Pods', 'shoulder', 'explosive', 30, 68, 90, 22, null, 0, 60, 0),
  // Lance tower: cannot move, rarely misses, and always goes for the head.
  frame('core-tower', 'Tower Column', 'core', 160, r(0.3, 0.2, 0.2), 300, 0, 0, undefined),
  generator('gen-tower', 'Tower Capacitor', 180, 20, 60, 0),
  weapon('wpn-tower-lance', 'Sentry Lance', 'shoulder', 'kinetic', 44, 88, 130, 40, null, 0, 200, 0),

  // Units that help the others. Each is frail: the point is to shoot it first.
  frame('core-shield-drone', 'Projector Shell', 'core', 80, r(0.1, 0.3, 0.1), 80, 0, 0, undefined),
  frame('core-repair-drone', 'Tender Shell', 'core', 70, r(0.1, 0.1, 0.1), 80, 0, 0, undefined),
  weapon('wpn-drone-welder', 'Arc Welder', 'shoulder', 'energy', 10, 72, 50, 8, null, 0, 30, 0),
  frame('core-jammer', 'Mast Column', 'core', 220, r(0.3, 0.3, 0.2), 300, 0, 0, undefined),
  // The walking bomb: no weapon, a fuse.
  frame('core-bomb', 'Charge Drum', 'core', 80, r(0.25, 0.1, 0.3), 120, 0, 0, undefined),
  frame('legs-bomb', 'Scuttle Legs', 'legs', 50, r(0.2, 0.1, 0.2), 60, 0, 0, undefined, { capacity: 600, mobility: 18 }),
  // The drone carrier: thick, slow, and never alone for long.
  frame('core-carrier', 'Carrier Hull', 'core', 300, r(0.4, 0.2, 0.15), 600, 0, 0, undefined),
  frame('legs-carrier', 'Carrier Wheels', 'legs', 150, r(0.3, 0.2, 0.1), 300, 0, 0, undefined, { capacity: 2500, mobility: 10 }),
  generator('gen-carrier', 'Carrier Plant', 200, 20, 150, 0),
  weapon('wpn-carrier-gun', 'Deck Autocannon', 'shoulder', 'kinetic', 26, 70, 90, 20, null, 0, 120, 0),
  // More weapons for enemy mechs.
  weapon('wpn-enemy-longbow', 'Guard Longbow', 'hand', 'kinetic', 96, 88, 150, 34, null, 0, 140, 0, undefined, 'pierce', undefined, { charge: true }),
  weapon('wpn-enemy-claw', 'Ripper Claw', 'hand', 'kinetic', 40, 86, 90, 12, null, 0, 90, 0, undefined, undefined, undefined, { melee: true, impact: 80 }),
  weapon('wpn-enemy-pinpoint', 'Sable Rifle', 'hand', 'kinetic', 30, 90, 120, 26, null, 0, 120, 0, undefined, 'pierce'),
  weapon('wpn-enemy-edge', 'Duelling Edge', 'hand', 'energy', 44, 90, 110, 14, null, 0, 60, 0, undefined, undefined, undefined, { melee: true, impact: 70 }),
  weapon('wpn-enemy-cutter', 'Scrap Cutter', 'hand', 'energy', 40, 88, 100, 16, null, 0, 70, 0, undefined, 'thermal', 14, { melee: true, impact: 60 }),
  weapon('wpn-enemy-flak', 'Yard Flak', 'hand', 'explosive', 16, 66, 85, 22, null, 0, 115, 0, undefined, 'burst', 2),
  weapon('wpn-enemy-siege', 'Foreman Cannon', 'shoulder', 'explosive', 66, 60, 130, 38, null, 0, 260, 0),
  // Machines of the open contracts and the Gauntlet.
  // Mortar nest: dug in, slow to aim, and what lands, lands hard.
  frame('core-nest', 'Nest Ring', 'core', 230, r(0.35, 0.15, 0.35), 400, 0, 0, undefined),
  weapon('wpn-nest-mortar', 'Pit Mortar', 'shoulder', 'explosive', 58, 58, 120, 30, null, 0, 200, 0),
  // Hunter drone: very hard to hit, and after the head.
  frame('core-hunter', 'Hunter Fuselage', 'core', 70, r(0.1, 0.1, 0.1), 70, 0, 0, undefined),
  frame('legs-hunter', 'Swept Wings', 'legs', 35, r(0.1, 0.1, 0.1), 40, 0, 0, undefined, { capacity: 300, mobility: 55 }),
  weapon('wpn-hunter-needles', 'Hunter Needles', 'shoulder', 'kinetic', 14, 80, 60, 12, null, 0, 30, 0, undefined, 'twin'),
  // Flak walker: three small blasts a volley, spread over the whole mech.
  frame('core-flak', 'Flak Housing', 'core', 150, r(0.3, 0.2, 0.1), 300, 0, 0, undefined),
  frame('legs-flak', 'Flak Stilts', 'legs', 90, r(0.3, 0.2, 0.1), 200, 0, 0, undefined, { capacity: 1500, mobility: 22 }),
  weapon('wpn-flak-cluster', 'Flak Cluster', 'shoulder', 'explosive', 14, 68, 100, 24, null, 0, 120, 0, undefined, 'burst', 3),
  // Breacher: drives in and hits with the plate. It staggers what it hits.
  frame('core-breacher', 'Ram Hull', 'core', 240, r(0.45, 0.2, 0.2), 500, 0, 0, undefined),
  frame('legs-breacher', 'Studded Wheels', 'legs', 110, r(0.4, 0.2, 0.2), 300, 0, 0, undefined, { capacity: 2500, mobility: 20 }),
  weapon('wpn-breacher-ram', 'Ram Plate', 'hand', 'kinetic', 46, 84, 90, 10, null, 0, 200, 0, undefined, undefined, undefined, { melee: true, impact: 110 }),
  // Arc pylon: cannot move, and every hit heats what it hits.
  frame('core-pylon', 'Pylon Column', 'core', 170, r(0.2, 0.45, 0.15), 300, 0, 0, undefined),
  weapon('wpn-pylon-arc', 'Arc Discharge', 'shoulder', 'energy', 26, 84, 110, 20, null, 0, 150, 0, undefined, 'thermal', 16),
  // Railhawk: a rail on rotors. It charges for a turn, then shoots through armour.
  frame('core-longshot', 'Railhawk Spine', 'core', 85, r(0.15, 0.15, 0.15), 80, 0, 0, undefined),
  weapon('wpn-longshot-rail', 'Railhawk Rail', 'shoulder', 'kinetic', 70, 90, 90, 20, null, 0, 60, 0, undefined, 'pierce', undefined, { charge: true }),
  // The Scrap King: a crab of welded wrecks. It closes in with the pincer and sprays flak on the way.
  frame('core-king', 'King Shell', 'core', 420, r(0.35, 0.25, 0.3), 1000, 0, 0, undefined),
  frame('legs-king', 'Six Legs', 'legs', 240, r(0.3, 0.2, 0.25), 600, 0, 0, undefined, { capacity: 6000, mobility: 14, legType: 'quad' }),
  frame('arms-king', 'Claw Arms', 'arms', 200, r(0.3, 0.2, 0.2), 500, 0, 0, undefined),
  frame('head-king', 'Lamp Cluster', 'head', 90, r(0.15, 0.1, 0.1), 100, 0, 0, undefined, { aim: 6 }),
  generator('gen-king', 'King Boiler', 340, 30, 400, 0),
  weapon('wpn-king-pincer', 'Crushing Pincer', 'hand', 'kinetic', 50, 86, 100, 12, null, 0, 300, 0, undefined, undefined, undefined, { melee: true, impact: 120 }),
  weapon('wpn-king-flak', 'Scrap Flak', 'shoulder', 'explosive', 15, 68, 90, 20, null, 0, 200, 0, undefined, 'burst', 3),
  // The Night Train: a rail cannon on wheels. The cannon charges; the gun ports do not wait for it.
  frame('core-train', 'Engine Block', 'core', 560, r(0.4, 0.3, 0.2), 1200, 0, 0, undefined),
  frame('legs-train', 'Drive Wheels', 'legs', 230, r(0.4, 0.25, 0.2), 600, 0, 0, undefined, { capacity: 8000, mobility: 0, legType: 'tank' }),
  frame('head-train', 'Furnace Grille', 'head', 100, r(0.2, 0.3, 0.1), 100, 0, 0, undefined, { aim: 10 }),
  generator('gen-train', 'Train Furnace', 360, 32, 400, 0),
  weapon('wpn-train-rail', 'Roof Rail', 'shoulder', 'kinetic', 104, 86, 170, 40, null, 0, 400, 0, undefined, 'pierce', undefined, { charge: true }),
  weapon('wpn-train-ports', 'Gun Ports', 'hand', 'kinetic', 24, 76, 90, 18, null, 0, 200, 0, undefined, 'burst', 3),
  // Meridian Mutual.
  frame('core-lien-drone', 'Lien Shell', 'core', 95, r(0.2, 0.2, 0.2), 80, 0, 0, undefined),
  frame('legs-lien-drone', 'Ducted Fans', 'legs', 55, r(0.1, 0.1, 0.1), 50, 0, 0, undefined, { capacity: 400, mobility: 40 }),
  generator('gen-lien-drone', 'Lien Cell', 110, 20, 30, 0),
  weapon('wpn-lien-clamp', 'Lien Clamp', 'shoulder', 'energy', 18, 76, 80, 14, null, 0, 40, 0, undefined, 'drain', 20),
  weapon('wpn-enemy-writ', 'Service Writ', 'hand', 'kinetic', 30, 82, 120, 26, null, 0, 120, 0, undefined, 'pierce'),
  weapon('wpn-enemy-seizer', 'Seizure Coil', 'hand', 'energy', 18, 80, 100, 20, null, 0, 90, 0, undefined, 'drain', 25),
  weapon('wpn-enemy-gavel', 'Service Gavel', 'hand', 'kinetic', 44, 88, 110, 14, null, 0, 150, 0, undefined, undefined, undefined, { melee: true, impact: 100 }),
  weapon('wpn-enemy-decree', 'Service Decree', 'shoulder', 'energy', 56, 86, 170, 40, null, 0, 170, 0, undefined, 'drain', 25, { charge: true }),
  // The Strip-Miner: armour against bullets, tracks, and a wheel that throws rubble.
  frame('core-miner', 'Miner Hull', 'core', 480, r(0.45, 0.15, 0.3), 900, 0, 0, undefined),
  frame('legs-miner', 'Miner Tracks', 'legs', 220, r(0.45, 0.15, 0.25), 600, 0, 0, undefined, { capacity: 6000, mobility: 6, legType: 'tank' }),
  frame('arms-miner', 'Bucket Wheel Arm', 'arms', 180, r(0.4, 0.1, 0.2), 500, 0, 0, undefined),
  frame('head-miner', 'Operator Cab', 'head', 90, r(0.2, 0.1, 0.1), 100, 0, 0, undefined, { aim: 6 }),
  generator('gen-miner', 'Miner Diesel', 330, 30, 400, 0),
  weapon('wpn-miner-wheel', 'Bucket Wheel', 'hand', 'kinetic', 20, 70, 110, 22, null, 0, 300, 0, undefined, 'burst', 3),
  weapon('wpn-miner-charge', 'Blasting Charges', 'shoulder', 'explosive', 52, 62, 130, 34, null, 0, 300, 0),
  weapon('wpn-miner-chute', 'Rock Chute', 'hand', 'kinetic', 28, 68, 80, 14, null, 0, 300, 0, undefined, undefined, undefined, { impact: 80 }),
  // The Overseer: floats, sees everything, laughs at energy weapons.
  frame('core-overseer', 'Overseer Core', 'core', 300, r(0.2, 0.45, 0.2), 700, 0, 0, undefined),
  frame('legs-overseer', 'Lift Ring', 'legs', 180, r(0.15, 0.4, 0.15), 300, 0, 0, undefined, { capacity: 5000, mobility: 16, legType: 'hover' }),
  frame('head-overseer', 'Great Eye', 'head', 110, r(0.1, 0.4, 0.1), 100, 0, 0, undefined, { aim: 14 }),
  generator('gen-overseer', 'Overseer Reactor', 360, 34, 300, 0),
  weapon('wpn-overseer-eye', 'Eye Beam', 'shoulder', 'energy', 58, 88, 160, 36, null, 0, 200, 0, undefined, undefined, undefined, { charge: true }),
  weapon('wpn-overseer-ring', 'Emitter Ring', 'hand', 'energy', 12, 80, 100, 20, null, 0, 150, 0, undefined, 'twin'),
  // The Leviathan: a barge that rams, and that blasts barely scratch.
  frame('core-leviathan', 'Barge Hull', 'core', 370, r(0.3, 0.2, 0.45), 1200, 0, 0, undefined),
  frame('legs-leviathan', 'Wheel Rows', 'legs', 200, r(0.25, 0.15, 0.35), 500, 0, 0, undefined, { capacity: 8000, mobility: 10 }),
  frame('arms-leviathan', 'Deck Crane', 'arms', 160, r(0.2, 0.1, 0.3), 300, 0, 0, undefined),
  frame('head-leviathan', 'Barge Bridge', 'head', 100, r(0.2, 0.1, 0.2), 100, 0, 0, undefined, { aim: 4 }),
  generator('gen-leviathan', 'Barge Boilers', 340, 28, 500, 0),
  weapon('wpn-leviathan-jaw', 'Scrap Jaw', 'hand', 'kinetic', 54, 84, 120, 18, null, 0, 400, 0, undefined, undefined, undefined, { melee: true, impact: 90 }),
  weapon('wpn-leviathan-gun', 'Deck Gun', 'shoulder', 'explosive', 32, 64, 110, 28, null, 0, 250, 0),
  // The Adjuster: the last word of Meridian Mutual.
  frame('core-adjuster', 'Seal of Office', 'core', 480, r(0.35, 0.35, 0.3), 1500, 0, 0, undefined),
  frame('legs-adjuster', 'Plinth', 'legs', 260, r(0.35, 0.3, 0.3), 800, 0, 0, undefined, { capacity: 9000, mobility: 8, legType: 'tank' }),
  frame('arms-adjuster', 'Scales of Office', 'arms', 220, r(0.3, 0.3, 0.25), 400, 0, 0, undefined, { aim: 8 }),
  frame('head-adjuster', 'Mask of Record', 'head', 130, r(0.25, 0.3, 0.2), 120, 0, 0, undefined, { aim: 12 }),
  generator('gen-adjuster', 'Reserve Fund', 420, 36, 600, 0),
  weapon('wpn-adjuster-writ', 'Final Notice', 'hand', 'kinetic', 30, 84, 120, 24, null, 0, 300, 0, undefined, 'pierce'),
  weapon('wpn-adjuster-lien', 'Garnishment', 'hand', 'energy', 20, 82, 100, 18, null, 0, 200, 0, undefined, 'drain', 30),
  weapon('wpn-adjuster-decree', 'Foreclosure', 'shoulder', 'energy', 70, 88, 180, 40, null, 0, 400, 0, undefined, 'drain', 30, { charge: true }),
  weapon('wpn-adjuster-liquidation', 'Liquidation', 'hand', 'kinetic', 12, 78, 100, 20, null, 0, 300, 0, undefined, 'burst', 3),
  // The Proxy: the vote of everybody who cannot attend, cast through one machine.
  frame('core-proxy', 'Ballot Urn', 'core', 620, r(0.35, 0.35, 0.3), 1500, 0, 0, undefined),
  frame('legs-proxy', 'Dais', 'legs', 300, r(0.35, 0.3, 0.3), 800, 0, 0, undefined, { capacity: 9000, mobility: 6, legType: 'tank' }),
  frame('arms-proxy', 'Gavel Arm', 'arms', 250, r(0.3, 0.3, 0.25), 400, 0, 0, undefined, { aim: 8 }),
  frame('head-proxy', 'Mask of the Chair', 'head', 150, r(0.25, 0.3, 0.2), 120, 0, 0, undefined, { aim: 12 }),
  generator('gen-proxy', 'Standing Orders', 430, 36, 600, 0),
  weapon('wpn-proxy-gavel', 'Point of Order', 'hand', 'kinetic', 34, 84, 120, 22, null, 0, 300, 0, undefined, undefined, undefined, { impact: 70 }),
  weapon('wpn-proxy-ballot', 'Block Vote', 'hand', 'kinetic', 9, 80, 100, 18, null, 0, 200, 0, undefined, 'burst', 3),
  weapon('wpn-proxy-motion', 'Motion to Dissolve', 'shoulder', 'energy', 62, 88, 180, 40, null, 0, 400, 0, undefined, 'drain', 30, { charge: true }),
  weapon('wpn-proxy-closure', 'Closure', 'hand', 'energy', 20, 82, 100, 18, null, 0, 200, 0, undefined, 'drain', 35),
];

/**
 * The prototypes, by the class each is for: the part for which the rule that class lives under does not hold.
 * The Proof House passes one for sale to a pilot who has flown that class on raised terms far enough.
 */
export const PROTOTYPES: Record<Archetype, string> = {
  duellist: 'wpn-partisan', marksman: 'wpn-metronome', artillery: 'wpn-trident', lancer: 'gen-breeder',
  bastion: 'shd-parry', skirmisher: 'bst-torch', allrounder: 'wpn-skeleton-key',
};
/** The parts of the Saker in the order they are sold: one for each step of `SAKER_AT`. */
export const SAKER: string[] = ['head-saker', 'arms-saker', 'legs-saker', 'core-saker'];

/** The contract (or 'choice' for any exclusive contract) that puts a part in the shop. Unlisted parts are always in stock. */
export const SHOP_UNLOCKS: Record<string, string> = {
  'head-halo': 'lumen-1', 'core-halo': 'lumen-1', 'arms-halo': 'lumen-1', 'legs-halo': 'lumen-1',
  'gen-prism': 'lumen-1', 'wpn-pulse-carbine': 'lumen-1', 'wpn-halo-array': 'lumen-1',
  'head-bulwark': 'hadron-1', 'core-bulwark': 'hadron-1', 'arms-bulwark': 'hadron-1', 'legs-bulwark': 'hadron-1',
  'gen-furnace': 'hadron-1', 'wpn-rail-lance': 'hadron-1', 'wpn-siege-cannon': 'hadron-1',
  'wpn-swarm-rack': 'undertow-1',
  'head-ronin': 'choice', 'core-ronin': 'choice', 'arms-ronin': 'choice', 'legs-ronin': 'choice', 'wpn-lance-emitter': 'choice',
  'wpn-needler': 'undertow-1', 'wpn-thermal-lance': 'choice', 'wpn-hailstorm': 'choice', 'wpn-inferno-pod': 'choice',
  // Arena prizes: each rank won opens something no client sells.
  'wpn-arc-caster': 'arena:2', 'gen-ember': 'arena:3',
  'head-wraith': 'arena:4', 'core-wraith': 'arena:4', 'arms-wraith': 'arena:4', 'legs-wraith': 'arena:4',
  'wpn-void-rifle': 'arena:5', 'gen-tidal': 'arena:6', 'wpn-null-beam': 'arena:7',
  'head-colossus': 'arena:8', 'core-colossus': 'arena:8', 'arms-colossus': 'arena:8', 'legs-colossus': 'arena:8',
  'wpn-breaker-cannon': 'arena:9',
  // Boosters, fire control and modules. The stock parts, the Sprint Pack and the Coolant Flush are always on the shelf.
  'bst-vector': 'lumen-1', 'bst-ram': 'hadron-1',
  'fcs-tracer': 'hadron-1', 'fcs-lattice': 'lumen-1', 'fcs-hawkeye': 'choice',
  'mod-painter': 'lumen-1', 'mod-barrier': 'lumen-1', 'mod-overclock': 'hadron-1', 'mod-nanites': 'arena:2', 'mod-shock': 'arena:4',
  // Blades, charge weapons, bursts, salvos and the shield.
  'wpn-arc-blade': 'lumen-1', 'wpn-breach-pick': 'hadron-1', 'wpn-chain-gun': 'hadron-1', 'shd-riot': 'hadron-1',
  'wpn-longbow': 'choice', 'wpn-sunlance': 'choice', 'wpn-hornet-salvo': 'choice',
  // The Mantis frame and the rest of the Undertow's shelf. The Ram Fist is there from the start.
  'head-mantis': 'undertow-1', 'core-mantis': 'undertow-1', 'arms-mantis': 'undertow-1', 'legs-mantis': 'undertow-1',
  'gen-dynamo': 'undertow-1', 'fcs-ballista': 'undertow-1', 'mod-chaff': 'undertow-1', 'wpn-flak': 'undertow-1',
  'wpn-micro-salvo': 'undertow-1', 'wpn-thermal-cutter': 'choice', 'wpn-howler': 'choice',
  // Lumen.
  'bst-glide': 'lumen-1', 'wpn-marksman': 'lumen-1',
  'legs-glide': 'choice', 'gen-cryo': 'choice', 'fcs-surgeon': 'choice', 'mod-cryo': 'choice', 'wpn-disruptor': 'choice',
  'shd-barrier': 'choice', 'wpn-storm-array': 'choice',
  // Hadron.
  'wpn-coil-pistol': 'hadron-1', 'wpn-flare-mortar': 'hadron-1',
  'legs-crawler': 'choice', 'bst-after': 'choice', 'mod-limiter': 'choice', 'wpn-plasma': 'choice', 'shd-tower': 'choice',
  'wpn-buzzsaw': 'choice',
  // More arena prizes.
  'mod-oracle': 'arena:3', 'bst-phase': 'arena:5', 'legs-spider': 'arena:6', 'mod-aegis': 'arena:6', 'fcs-omni': 'arena:7',
  'wpn-gauss': 'arena:8', 'gen-singularity': 'arena:10',
  // The frames of the Coast Circuit: its yard takes an order from a pilot who has beaten its work in a duel.
  'head-shrike': 'won:duel-1', 'core-shrike': 'won:duel-1', 'arms-shrike': 'won:duel-1', 'legs-shrike': 'won:duel-1',
  'head-sterling': 'won:duel-2', 'core-sterling': 'won:duel-2', 'arms-sterling': 'won:duel-2', 'legs-sterling': 'won:duel-2',
  // And the two it had never sold: each to a pilot who has beaten its works pilot in one.
  'head-sirocco': 'won:duel-3', 'core-sirocco': 'won:duel-3', 'arms-sirocco': 'won:duel-3', 'legs-sirocco': 'won:duel-3',
  'head-solstice': 'won:duel-4', 'core-solstice': 'won:duel-4', 'arms-solstice': 'won:duel-4', 'legs-solstice': 'won:duel-4',
  // The Sovereign: ordered from its yard by the pilot who has taken the eighth seat of the arena's masters, and by nobody else.
  'head-sovereign': 'seat', 'core-sovereign': 'seat', 'arms-sovereign': 'seat', 'legs-sovereign': 'seat',
  // Meridian's stock comes on the market when the audit is over, whichever way it ended.
  'head-auditor': 'verdict', 'core-auditor': 'verdict', 'arms-auditor': 'verdict', 'legs-auditor': 'verdict',
  'wpn-writ': 'verdict', 'wpn-gavel': 'verdict', 'wpn-decree': 'verdict',
  // The kinds that ask something of their machine. A hand weapon from each client once its first contract is done, so
  // that a new game meets three of the five early; the rest with the exclusive contract, with ranks of the arena, and
  // the blade with Meridian's stock.
  'wpn-slagcaster': 'undertow-1', 'wpn-forkbolt': 'lumen-1', 'wpn-flywheel': 'hadron-1',
  'wpn-sluice': 'choice', 'wpn-spike-driver': 'choice', 'wpn-thresher': 'choice',
  'wpn-thunderhead': 'arena:5', 'wpn-crucible': 'arena:6', 'wpn-spillway': 'arena:9',
  'wpn-headsman': 'verdict',
  // The prototypes: each to a pilot who has flown its class on raised terms far enough. And the Saker, part by part,
  // to one whose raised wins add up far enough in whatever they were flown.
  ...Object.fromEntries((Object.entries(PROTOTYPES) as [Archetype, string][]).map(([kind, id]) => [id, `proved:${kind}`])),
  ...Object.fromEntries(SAKER.map((id, at) => [id, `proving:${SAKER_AT[at]}`])),
};

export const CATALOG: Catalog = Object.fromEntries([...SHOP_PARTS, ...ENEMY_PARTS].map((part) => [part.id, part]));

/** What a new game starts with. */
export const STARTER_BUILD: Build = {
  head: 'head-scout-mk1', core: 'core-hauler', arms: 'arms-rigger', legs: 'legs-strider',
  generator: 'gen-kd1', booster: 'bst-stock', fcs: 'fcs-stock', rightHand: 'wpn-rivet-rifle',
};

/** Fully armed build used by the simulations and tests. */
export const DEMO_BUILD: Build = { ...STARTER_BUILD, leftHand: 'wpn-arc-pistol', shoulder: 'wpn-mortar-pod' };
