import { archetypeOf } from '../core/archetype';
import { boostProfile, computeBuildStats, framePart, generatorOf, validatePlayerBuild, weaponIn } from '../core/build';
import {
  BUILD_NAME_MAX, BUILD_SLOTS, FACTORY_PAINT, LOADOUT_SLOTS, OPTIONAL_SLOTS, changedFrom, checkEquip, checkLoadout, clearLoadout, equip, fits,
  loadLoadout, machineAt, nameLoadout, sameBuild, saveLoadout, savedNames, savedRecords, setPaint, spareCount,
  type BuildSlot, type GameState, type ServiceRecord,
} from '../core/game';
import { MIX_KEYS, parseMix, setMix, stepMix, type Mix, type MixKey } from '../core/mix';
import {
  benchCap, buyLicence, checkLicence, checkTune, licencePrice, stepOf, tunable, tune, tuneCost, tunedCatalog, tunedPart,
  type LicenceRefusal, type TuneRefusal,
} from '../core/tuning';
import { FRAME_SLOTS, WEAPON_SLOTS, type Build, type BuildError, type BuildStats, type Catalog, type Part } from '../core/types';
import { STRINGS } from '../content/strings';
import type { InputAction } from '../platform/input';
import { LetterGrid } from './letterGrid';
import { MenuList, type ListItem } from './menuList';
import { paintById, paintsFor } from './paint';

const G = STRINGS.garage;
const M = G.mixer;
const NONE = '(none)';
/** Factory colours first, then every scheme: the order L1 and R1 step through. */

/** What the bench has to say about the part on it: where it stands, what the next step would make of it, and what that costs. */
export interface BenchInfo {
  id: string;
  name: string;
  step: number;
  /** How far the bench goes for this pilot now: by the cycle and the licences bought. */
  cap: number;
  /** What a step works on, and that figure as it is and as the next step would leave it. */
  figure: 'armour' | 'damage' | 'output';
  now: number;
  next: number;
  /** The price of the next step. */
  cost: number;
  refusal: TuneRefusal | null;
  /**
   * Where the part stands as far as the bench goes now and that is short of the last step: the licence
   * that would take the bench further, by the step it opens, with its price and what stands in its way.
   */
  licence: { step: number; price: number; refusal: LicenceRefusal | null } | null;
}

/** The figure the bench works on, for a part it takes. */
function figureOf(part: Part): { figure: BenchInfo['figure']; value: number } {
  if (part.kind === 'weapon') return { figure: 'damage', value: part.damage };
  if (part.kind === 'generator') return { figure: 'output', value: part.output };
  return { figure: 'armour', value: 'ap' in part ? part.ap : 0 };
}

/**
 * The garage without any drawing: pick a slot, pick a part for it, and see what the change
 * would do before confirming; step through paint schemes; keep and recall saved builds; put a
 * part on the bench. The game it is given is never changed; `game` holds the result.
 */
export class GarageFlow {
  game: GameState;
  mode: 'slots' | 'parts' | 'loadouts' | 'loadoutMenu' | 'naming' | 'bench' | 'licence' | 'paint' | 'unsaved' = 'slots';
  slots: MenuList;
  parts = new MenuList();
  loadouts = new MenuList();
  loadoutMenu = new MenuList();
  bench = new MenuList();
  /**
   * A question, while one is asked: before a licence is bought (No first), and at the door, of a named machine
   * that has been changed (Save first).
   */
  question = new MenuList();
  /** The grid of letters a saved build's name is entered on, while it is up. */
  naming: LetterGrid | null = null;
  /** The rows of the paint page: the paint that is worn, and the five things a mix sets. */
  paintRows: MenuList;
  /** The part on the bench. */
  private benchId: string | null = null;
  /** The catalogue as the pilot reads it: the same parts, with the bench's work counted into their figures. */
  private catalog: Catalog;

  /**
   * The changed build the door has asked about and was told "not now", or null: the door does not ask about that
   * very build again. The garage's screen hands it in and takes it back, so that it lasts from one visit to the
   * next while the game is open.
   */
  left: Build | null;

  constructor(game: GameState, private factory: Catalog, left: Build | null = null) {
    this.game = game;
    this.left = left;
    this.catalog = tunedCatalog(factory, game.tuning);
    this.slots = new MenuList(this.slotItems());
    this.loadouts = new MenuList(this.loadoutItems());
    this.paintRows = new MenuList(this.paintItems());
  }

  /** The mix the machine wears, when what it wears is one of the pilot's own mixes. */
  get mix(): Mix | null {
    return parseMix(this.game.paint);
  }

  /** The paint page's rows as they stand: the first says what is worn; the five of a mix are dim while what is worn is none. */
  private paintItems(): ListItem[] {
    const mixed = this.mix !== null;
    return [{ id: 'paint', label: M.rows.paint, enabled: true, note: this.paintName }, ...MIX_KEYS.map((key) => ({ id: key, label: M.rows[key], enabled: mixed }))];
  }

  /** A part's name, with the step the bench has taken it to. */
  private nameOf(id: string): string {
    const step = stepOf(this.game.tuning, id);
    return `${this.catalog[id]?.name ?? id}${step > 0 ? ` +${step}` : ''}`;
  }

  /** A part as the pilot's garage reads it: with the bench's work counted in. */
  partOf(id: string): Part | undefined {
    return Object.hasOwn(this.catalog, id) ? this.catalog[id] : undefined;
  }

  /**
   * Takes the game back as it was booked: with whatever the booking added (a medal and its pay, time
   * played). The lists stay as they are but for the bench's: what a medal pays can put the next step
   * within reach, and the row for it has to say so at once.
   */
  adopt(game: GameState): void {
    this.game = game;
    if (this.mode === 'bench' && this.benchId !== null) this.bench = this.benchList();
  }

  /** The bench's two rows as they stand now: the cursor on the next step while there is one to take, else on the way back. */
  private benchList(): MenuList {
    const items = this.benchItems();
    return new MenuList(items, items.findIndex((item) => item.enabled));
  }

  private slotItems(): ListItem[] {
    return BUILD_SLOTS.map((slot) => {
      const id = this.game.build[slot];
      return { id: slot, label: STRINGS.slots[slot], enabled: true, note: id ? this.nameOf(id) : G.empty };
    });
  }

  private partItems(slot: BuildSlot): ListItem[] {
    const fitted = this.game.build[slot];
    const owned = Object.values(this.catalog)
      .filter((part) => (this.game.inventory[part.id] ?? 0) > 0 && fits(part, slot))
      .map((part): ListItem => {
        const here = part.id === fitted;
        const spare = spareCount(this.game, part.id);
        // A part whose every copy is fitted elsewhere cannot be moved here without freeing it first.
        const usable = here || spare > 0;
        // The step the bench has taken it to stands beside it, before how many are spare.
        const step = stepOf(this.game.tuning, part.id);
        const marks = [...(step > 0 ? [`+${step}`] : []), ...(spare > 0 ? [`x${spare}`] : [])].join(' ');
        return {
          id: part.id, label: here ? `${part.name} ${G.fitted}` : part.name, enabled: usable,
          note: !usable ? G.inUse : marks || undefined,
        };
      });
    return [...(OPTIONAL_SLOTS.includes(slot) ? [{ id: NONE, label: G.none, enabled: true }] : []), ...owned];
  }

  /**
   * One row per place a build can be kept in. A build kept there goes by what kind of machine it is, with
   * the frame its core is from beside it: seven rows of cores would say little. One the pilot has given a
   * name goes by that, with the kind of machine it is beside it. A place the kept list does not name (a game
   * from when there were fewer) is empty.
   */
  private loadoutItems(): ListItem[] {
    const names = savedNames(this.game);
    return Array.from({ length: LOADOUT_SLOTS }, (_, i) => {
      const build = this.game.loadouts[i];
      if (!build) return { id: String(i), label: `${i + 1}  ${G.emptyLoadout}`, enabled: true };
      const kind = STRINGS.classes.names[archetypeOf(build, this.factory)];
      const name = names[i];
      if (name !== null) return { id: String(i), label: `${i + 1}  ${name}`, enabled: true, note: kind };
      return { id: String(i), label: `${i + 1}  ${kind}`, enabled: true, note: this.nameOf(build.core).split(' ')[0] };
    });
  }

  private loadoutMenuItems(index: number): ListItem[] {
    const saved = !!this.game.loadouts[index];
    const refused = checkLoadout(this.game, index, this.catalog);
    return [
      { id: 'load', label: G.load, enabled: refused === null, note: refused?.part ? G.missing(this.catalog[refused.part]?.name ?? refused.part) : undefined },
      { id: 'save', label: G.save, enabled: true },
      // What it is called: only a build that is kept can be called anything.
      { id: 'name', label: G.name, enabled: saved },
      { id: 'clear', label: G.clear, enabled: saved },
      { id: 'back', label: G.backItem, enabled: true },
    ];
  }

  /** The slot under the cursor. */
  get slot(): BuildSlot {
    return this.slots.selected!.id as BuildSlot;
  }

  /** Whether the part under the cursor is one the bench takes: the foot of the panel says so. */
  get benchable(): boolean {
    const item = this.parts.selected;
    return this.mode === 'parts' && !!item && item.id !== NONE && Object.hasOwn(this.factory, item.id) && tunable(this.factory[item.id]);
  }

  /** What the bench says about the part on it; null when nothing is. */
  get benchInfo(): BenchInfo | null {
    const id = this.benchId;
    if ((this.mode !== 'bench' && this.mode !== 'licence') || id === null || !Object.hasOwn(this.factory, id)) return null;
    const part = this.factory[id];
    const step = stepOf(this.game.tuning, id);
    const { figure, value: now } = figureOf(tunedPart(part, step));
    const refusal = checkTune(this.game, id, this.factory);
    return {
      id, name: this.nameOf(id), step, cap: benchCap(this.game), figure, now,
      next: figureOf(tunedPart(part, step + 1)).value, cost: tuneCost(part, step + 1), refusal, licence: this.licenceAt(refusal),
    };
  }

  /** The licence a part at the bench's limit is offered: none where the limit is the last step there is. */
  private licenceAt(refusal: TuneRefusal | null): BenchInfo['licence'] {
    const price = refusal === 'limit' ? licencePrice(this.game) : null;
    return price === null ? null : { step: benchCap(this.game) + 1, price, refusal: checkLicence(this.game) };
  }

  private benchItems(): ListItem[] {
    const id = this.benchId!;
    const step = stepOf(this.game.tuning, id);
    const refusal = checkTune(this.game, id, this.factory);
    const licence = this.licenceAt(refusal);
    return [
      // At the limit the row is the licence that would take the bench a step further, with its price; or, at the last step of all, says so.
      licence ? { id: 'licence', label: G.licence(licence.step), enabled: licence.refusal === null, note: G.benchCost(licence.price) }
        : refusal === 'limit' ? { id: 'tune', label: G.benchAtEnd, enabled: false }
          : { id: 'tune', label: G.tune(step + 1), enabled: refusal === null, note: G.benchCost(tuneCost(this.factory[id], step + 1)) },
      { id: 'back', label: G.backItem, enabled: true },
    ];
  }

  /** The saved build under the cursor, while saved builds are showing. */
  private get loadoutIndex(): number {
    return Number(this.loadouts.selected!.id);
  }

  /** The part highlighted for fitting, or null when browsing slots or when it cannot be fitted. */
  get candidate(): string | null {
    const item = this.parts.selected;
    return this.mode === 'parts' && item?.enabled && item.id !== NONE ? item.id : null;
  }

  /**
   * What the saved build under the cursor has flown, on the page of saved builds with nothing open over it: null
   * for an empty place, and wherever no saved build is under the cursor.
   */
  get record(): ServiceRecord | null {
    return this.mode === 'loadouts' ? savedRecords(this.game)[this.loadoutIndex] : null;
  }

  /**
   * The saved build that is on the floor: its place, its name where it has one, and whether the build on the
   * floor has been changed since it was that place's, part for part. Null for a build that is nobody's.
   */
  get machine(): { place: number; name: string | null; changed: boolean } | null {
    const from = changedFrom(this.game);
    const place = from ?? machineAt(this.game, this.game.build);
    return place < 0 ? null : { place, name: savedNames(this.game)[place], changed: from !== null };
  }

  /**
   * Whether the machine the garage shows is the build on the floor (on the list of parts, with the part under the
   * cursor tried on). On the page of saved builds, and on what opens over it, it is the saved build under the cursor.
   */
  get onFloor(): boolean {
    return this.mode !== 'loadouts' && this.mode !== 'loadoutMenu' && this.mode !== 'naming';
  }

  /** The build as it would be with the highlighted choice confirmed: a part, or a whole saved build. */
  get previewBuild(): Build {
    if (!this.onFloor) return this.game.loadouts[this.loadoutIndex] ?? this.game.build;
    const item = this.parts.selected;
    if (this.mode !== 'parts' || !item?.enabled) return this.game.build;
    const build = { ...this.game.build };
    if (item.id === NONE) delete build[this.slot];
    else build[this.slot] = item.id;
    return build;
  }

  /** The name of the paint the mech wears; a scheme this version does not know counts as factory colours. */
  get paintName(): string {
    return paintById(this.game.paint)?.name ?? G.factoryPaint;
  }

  get stats(): BuildStats { return computeBuildStats(this.game.build, this.catalog); }
  get preview(): BuildStats { return computeBuildStats(this.previewBuild, this.catalog); }
  get errors(): BuildError[] { return validatePlayerBuild(this.game.build, this.catalog); }
  get previewErrors(): BuildError[] { return validatePlayerBuild(this.previewBuild, this.catalog); }
  /** The errors of the build whose numbers the panel shows: the fitted one while browsing slots, else the one previewed. */
  get shownErrors(): BuildError[] { return this.mode === 'slots' ? this.errors : this.previewErrors; }

  statsOf(build: Build): BuildStats {
    return computeBuildStats(build, this.catalog);
  }

  /** Numbers the build panel shows beyond the basic statistics. */
  details(build: Build): { cooling: number; evasion: number; volley: number } {
    const boost = boostProfile(build, this.catalog);
    return {
      cooling: generatorOf(build, this.catalog).cooling,
      // How hard the mech is to hit in a turn it boosts; tracks cannot boost and have only their mobility.
      evasion: this.statsOf(build).mobility + (boost.able ? boost.thrust : 0),
      // The energy it takes to fire every weapon once.
      volley: WEAPON_SLOTS.reduce((sum, slot) => sum + (weaponIn(build, slot, this.catalog)?.energy ?? 0), 0),
    };
  }

  /** Total armour of a build's frame parts. */
  armour(build: Build): number {
    return FRAME_SLOTS.reduce((sum, slot) => sum + (framePart(build, slot, this.catalog)?.ap ?? 0), 0);
  }

  /**
   * On to the next paint the pilot may wear, or back to the one before. A paint that is not among them (one
   * this version does not know, or a master's whose crown the pilot does not hold) is stepped away from as
   * factory colours are, and is not come back to.
   */
  private stepPaint(step: number): void {
    const order = paintsFor(this.game);
    const at = Math.max(0, order.indexOf(this.game.paint));
    this.game = setPaint(this.game, order[(at + step + order.length) % order.length]);
    this.paintRows.setItems(this.paintItems());
  }

  /** Runs the chosen entry of a saved build's menu. */
  private loadoutAction(id: string): 'stay' | 'changed' {
    const index = this.loadoutIndex;
    if (id === 'name') {
      // The grid of letters, with what the build is called now (nothing, for one with no name).
      this.naming = new LetterGrid(savedNames(this.game)[index] ?? '', BUILD_NAME_MAX);
      this.mode = 'naming';
      return 'stay';
    }
    if (id === 'load') {
      this.game = loadLoadout(this.game, index, this.catalog);
      this.slots.setItems(this.slotItems());
      this.mode = 'slots';
      return 'changed';
    }
    if (id === 'save') this.game = saveLoadout(this.game, index);
    else if (id === 'clear') this.game = clearLoadout(this.game, index);
    this.loadouts.setItems(this.loadoutItems());
    this.mode = 'loadouts';
    return id === 'back' ? 'stay' : 'changed';
  }

  /**
   * A press while the grid of letters is up. OK keeps what is typed as the build's name, and with nothing typed
   * takes its name off; B with nothing left to erase goes back to the build's menu and changes nothing.
   */
  private name(action: InputAction): 'stay' | 'changed' {
    const grid = this.naming!;
    const done = grid.press(action);
    if (done === null) return 'stay';
    this.naming = null;
    if (done === 'leave') { this.mode = 'loadoutMenu'; return 'stay'; }
    this.mode = 'loadouts';
    // (The name it has, given again, is no change: the rule hands the same game back, and nothing is kept anew.)
    const named = nameLoadout(this.game, this.loadoutIndex, grid.text === '' ? null : grid.text);
    if (named === this.game) return 'stay';
    this.game = named;
    this.loadouts.setItems(this.loadoutItems());
    return 'changed';
  }

  /**
   * A press. What comes back says what the garage's screen is to do: nothing, keep the game as it has been
   * changed, leave, or (the changed machine saved at the door) keep it and leave.
   */
  onInput(action: InputAction): 'stay' | 'changed' | 'exit' | 'saved' {
    // The grid has the pad to itself: up and down are its own, and not the list's under it.
    if (this.mode === 'naming') return this.name(action);
    const list = {
      slots: this.slots, parts: this.parts, loadouts: this.loadouts, loadoutMenu: this.loadoutMenu, bench: this.bench, licence: this.question, paint: this.paintRows,
      unsaved: this.question,
    }[this.mode];
    if (action === 'up') { list.move(-1); return 'stay'; }
    if (action === 'down') { list.move(1); return 'stay'; }
    switch (this.mode) {
      case 'slots':
        if (action === 'cancel') {
          // A machine with a name that is flown out changed is nobody's: no name on its panel, no flight in its
          // record. The door asks first. One with no name is a build to go back to, and is not asked about; nor is
          // the very build the pilot has already said "not now" about.
          const machine = this.machine;
          if (!machine?.changed || machine.name === null || (this.left !== null && sameBuild(this.left, this.game.build))) return 'exit';
          this.question = new MenuList([{ id: 'save', label: G.unsavedSave, enabled: true }, { id: 'leave', label: G.unsavedLeave, enabled: true }]);
          this.mode = 'unsaved';
          return 'stay';
        }
        if (action === 'prev' || action === 'next') { this.stepPaint(action === 'next' ? 1 : -1); return 'changed'; }
        // The parts are the panel's middle page: the paint shop is to their left, the saved builds to their right.
        if (action === 'left') { this.mode = 'paint'; return 'stay'; }
        if (action === 'right') { this.mode = 'loadouts'; return 'stay'; }
        if (action === 'confirm') {
          const items = this.partItems(this.slot);
          const fitted = items.findIndex((item) => item.id === (this.game.build[this.slot] ?? NONE));
          this.parts = new MenuList(items, Math.max(0, fitted));
          this.mode = 'parts';
        }
        return 'stay';
      case 'parts': {
        if (action === 'cancel') { this.mode = 'slots'; return 'stay'; }
        // R1 puts the part under the cursor on the bench, fitted or not, if it is one the bench takes.
        if (action === 'next' && this.benchable) {
          this.benchId = this.parts.selected!.id;
          this.bench = this.benchList();
          this.mode = 'bench';
          return 'stay';
        }
        if (action !== 'confirm') return 'stay';
        const item = this.parts.selected;
        if (!item?.enabled) return 'stay';
        const partId = item.id === NONE ? null : item.id;
        if (checkEquip(this.game, this.slot, partId, this.catalog) !== null) return 'stay';
        this.game = equip(this.game, this.slot, partId, this.catalog);
        this.slots.setItems(this.slotItems());
        this.mode = 'slots';
        return 'changed';
      }
      case 'bench': {
        if (action === 'cancel') { this.mode = 'parts'; return 'stay'; }
        const item = this.bench.selected;
        if (action !== 'confirm' || !item?.enabled) return 'stay';
        if (item.id === 'back') { this.mode = 'parts'; return 'stay'; }
        // A licence is dear and for good: it is asked about first, and the question rests on No.
        if (item.id === 'licence') {
          this.question = new MenuList([{ id: 'no', label: STRINGS.hub.no, enabled: true }, { id: 'yes', label: STRINGS.hub.yes, enabled: true }]);
          this.mode = 'licence';
          return 'stay';
        }
        this.game = tune(this.game, this.benchId!, this.factory);
        // Every figure and every name that showed the part now shows it as the bench left it.
        this.catalog = tunedCatalog(this.factory, this.game.tuning);
        this.slots.setItems(this.slotItems());
        this.parts.setItems(this.partItems(this.slot));
        this.bench = this.benchList();
        return 'changed';
      }
      case 'licence': {
        if (action !== 'confirm' && action !== 'cancel') return 'stay';
        const yes = action === 'confirm' && this.question.selected?.id === 'yes' && checkLicence(this.game) === null;
        if (yes) this.game = buyLicence(this.game);
        // Back on the bench either way: with the step the licence opened on offer, or the offer as it was.
        this.bench = this.benchList();
        this.mode = 'bench';
        return yes ? 'changed' : 'stay';
      }
      case 'loadouts':
        if (action === 'cancel' || action === 'left' || action === 'right') { this.mode = 'slots'; return 'stay'; }
        if (action === 'confirm') {
          const items = this.loadoutMenuItems(this.loadoutIndex);
          this.loadoutMenu = new MenuList(items, items.findIndex((item) => item.enabled));
          this.mode = 'loadoutMenu';
        }
        return 'stay';
      case 'paint': {
        if (action === 'cancel') { this.mode = 'slots'; return 'stay'; }
        // A row is changed with left and right, which go on while they are held; L1 and R1 do the same, as they
        // change the paint on the parts, and A is a step on, as it is in the options.
        const step = action === 'right' || action === 'next' || action === 'confirm' ? 1 : action === 'left' || action === 'prev' ? -1 : 0;
        if (step === 0) return 'stay';
        const row = this.paintRows.selected!.id;
        if (row === 'paint') {
          this.stepPaint(step);
          return 'changed';
        }
        // One of the five things a mix sets: a step on or back, for the mix that is worn. With none worn the row is dim.
        const mix = this.mix;
        if (!mix) return 'stay';
        // (The rows stand as they stood: it is the same mix in the same place, a step on.)
        this.game = setMix(this.game, stepMix(mix, row as MixKey, step));
        return 'changed';
      }
      case 'loadoutMenu': {
        if (action === 'cancel') { this.mode = 'loadouts'; return 'stay'; }
        const item = this.loadoutMenu.selected;
        if (action !== 'confirm' || !item?.enabled) return 'stay';
        return this.loadoutAction(item.id);
      }
      case 'unsaved': {
        // B is no answer: back in the garage, with nothing changed and the question still to come.
        if (action === 'cancel') { this.mode = 'slots'; return 'stay'; }
        if (action !== 'confirm') return 'stay';
        // (The screen leaves on either answer. The garage is put back on its first page all the same: nothing is
        // left standing on a question that has been answered.)
        this.mode = 'slots';
        // Not now is an answer too. Nothing is written: the saved build stays as it was, the plate goes on saying
        // that the machine is changed, and this build is not asked about again.
        if (this.question.selected!.id !== 'save') {
          this.left = { ...this.game.build };
          return 'exit';
        }
        // Saved, the place holds the machine as it stands now, under its name and with its record.
        this.game = saveLoadout(this.game, this.machine!.place);
        return 'saved';
      }
    }
  }
}
