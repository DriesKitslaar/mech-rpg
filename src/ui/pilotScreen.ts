import { ARCHETYPES, adviceFor, archetypeOf, canFollow, keptAt, wonAs, type Archetype, type BuildAdvice } from '../core/archetype';
import { DEFAULT_CALLSIGN, sameBuild, type BuildSlot, type GameState } from '../core/game';
import { crownHeld, crownsHeld, mastersOpen } from '../core/masters';
import { seatHeld } from '../core/seat';
import { ALL_STRIPES, MAX_STRIPES, nextPointAt, nextStripeAt, stripePoints, stripesHeld, stripesOf } from '../core/stripes';
import { MEDAL_PAY, medalProgress, type Medal } from '../core/medals';
import { OVERDRIVES, type OverdriveId } from '../core/battle';
import { MAX_LEVEL, OVERDRIVE_LEVEL, checkBuyPerk, fittedOverdrive, levelFor, overdriveOpen, perkPoints, xpForLevel } from '../core/pilot';
import { validatePlayerBuild } from '../core/build';
import { PROTOTYPE_AT, provedAs, proving } from '../core/prototypes';
import { ARCHETYPE_BUILDS, STAGES, prototypeBuild } from '../content/archetypeBuilds';
import { MEDALS } from '../content/medals';
import { PROTOTYPES } from '../content/parts';
import { PERKS } from '../content/perks';
import { STRINGS } from '../content/strings';
import type { InputAction } from '../platform/input';
import type { App, Screen, ScreenView } from './app';
import { LOGICAL_H, LOGICAL_W } from './display';
import { MenuList } from './menuList';
import { accountsClosed } from '../core/grudge';
import { raisedWon } from '../core/stakes';
import { nameRank, nextNameAt, renownOf } from '../core/renown';
import { RECORD_ROWS, rankTally, recordLines } from './record';
import {
  CHAR_W, COLORS, CROWN_COLOR, LINE, MEDAL_COLORS, STRIPE_COLOR, charsFor, drawCrown, drawList, drawMedal, drawMeter, drawPanel, drawRowLight, drawStripes, drawTabs, drawText, wrap,
} from './widgets';

const P = STRINGS.pilot;
const M = STRINGS.medals;
export type PilotPage = 'perks' | 'drive' | 'medals' | 'record' | 'classes';
const PAGES: PilotPage[] = ['perks', 'medals', 'record', 'classes', 'drive'];
const O = STRINGS.overdrive;
const C = STRINGS.classes;
const T = STRINGS.stripes;
/** The suggested build is listed in two columns: what the frame is made of and what is inside it, then what it fights with. */
const ADVICE_COLUMNS: BuildSlot[][] = [['head', 'core', 'arms', 'legs', 'generator', 'booster'], ['fcs', 'module', 'rightHand', 'leftHand', 'shoulder']];
/** Medals listed at a time. */
const MEDAL_ROWS = 13;
/** Where, on the page of kinds, what makes a kind is written after its name; and how wide a column of the build to try is. */
const CLASS_RULE_X = 92;
/** Where a crown held is marked on a class's row: after the longest rule, before the widest count of wins. The crowns are counted above it, to the same edge. */
const CROWN_X = 264;
/** Where a class's stripes stand on its row: after the crown, before what was won as it. */
export const STRIPES_X = CROWN_X + 11;
/** The row of the class's panel where its next stripe is named: the last row of the build, in the corner the build leaves free. */
export const CLASS_STRIPE_Y = 238;
/** The row of the perks page that says what stripes have brought: under what the perk does, over what stands in the way of buying it. */
export const PERKS_STRIPES_Y = 226;
const ADVICE_COLUMN_W = 146;
/**
 * The panel of the question before a build to try is bought and fitted: over the rows of the list of classes,
 * all of them, so that no row shows half from under it. The build it is about stays in view below.
 */
export const ASK = { x: 8, y: 32, w: 294, h: 80 };

/** The pilot: level and perks, the medals earned and still to earn, the record of what they have done, and the kinds of machine there are. */
export class PilotScreen implements Screen {
  private page: PilotPage = 'perks';
  private perks = new MenuList();
  private medals = new MenuList();
  private drives = new MenuList();
  private classes = new MenuList();
  /** The build last suggested on the page of kinds, with the kind and the game it was worked out for. */
  private advised: { kind: Archetype; game: GameState; advice: BuildAdvice } | null = null;
  /** The question before a build to try is bought and fitted, while it is asked: No first. */
  private asking: MenuList | null = null;

  constructor(private app: App) {
    this.refresh();
  }

  private refresh(): void {
    const game = this.app.game!;
    this.perks.setItems(PERKS.map((perk) => ({
      id: perk.id, label: perk.name, enabled: checkBuyPerk(game, perk.id, PERKS) === null,
      note: `${game.perks[perk.id] ?? 0}/${perk.maxRank}`,
    })));
    // The Overdrives: the one flown with is marked; one that is not open yet says at which level it is.
    const fitted = fittedOverdrive(game);
    this.drives.setItems(OVERDRIVES.map((id) => ({
      id, label: O.names[id], enabled: overdriveOpen(game, id),
      note: fitted === id ? O.fitted : overdriveOpen(game, id) ? undefined : O.level(OVERDRIVE_LEVEL[id]),
    })));
    // The kinds of machine, in the order their rules are asked: each with what was won as it, and lit once something was.
    this.classes.setItems(ARCHETYPES.map((kind) => ({ id: kind, label: C.names[kind], enabled: wonAs(game, kind) > 0, note: String(wonAs(game, kind)) })));
    this.medals.setItems(MEDALS.map((medal) => {
      const { have, need, earned } = medalProgress(medal, game);
      return {
        id: medal.id, label: this.nameOf(medal), enabled: earned,
        // Earned, or how far along; a medal that is simply done or not says nothing until it is, and
        // neither does one that keeps its name to itself: its count would give away what it is for.
        note: earned ? M.held : need > 1 && !this.isHidden(medal) ? `${have}/${need}` : undefined,
      };
    }));
  }

  private isHidden(medal: Medal): boolean {
    return !!medal.secret && !this.app.game!.medals.includes(medal.id);
  }

  private nameOf(medal: Medal): string {
    return this.isHidden(medal) ? M.secretName : medal.name;
  }

  /** The medal under the cursor: its name, what it takes, and whether it is held or what it will pay. */
  private detail(): { title: string; lines: string[]; status: string } | null {
    const medal = MEDALS.find((m) => m.id === this.medals.selected?.id);
    if (!medal) return null;
    const earned = this.app.game!.medals.includes(medal.id);
    return {
      title: this.nameOf(medal),
      lines: wrap(this.isHidden(medal) ? M.secretText : medal.text, charsFor(LOGICAL_W - 60)),
      status: earned ? M.held : M.pays(MEDAL_PAY[medal.tier]),
    };
  }

  /** The kind under the cursor on the page of kinds, and the kind the pilot's own build is. */
  private get kind(): Archetype {
    return (this.classes.selected?.id ?? ARCHETYPES[0]) as Archetype;
  }

  private get flown(): Archetype {
    return archetypeOf(this.app.game!.build, this.app.deps.catalog);
  }

  /**
   * How the kind under the cursor stands with its prototype: what it has counted on raised terms of what the
   * prototype asks, and the part's name once it is out. Every kind says it, one that has counted nothing too, from
   * the pilot's first win on raised terms: that is when the Proof House's letter says what is counted. Before it
   * nothing is said: a pilot who has never raised the terms has not been told of prototypes.
   */
  private prototype(): { have: number; need: number; part: string | null } | null {
    const have = provedAs(this.app.game!, this.kind);
    if (have <= 0 && proving(this.app.game!) <= 0) return null;
    const id = PROTOTYPES[this.kind];
    const { catalog } = this.app.deps;
    return { have, need: PROTOTYPE_AT, part: have >= PROTOTYPE_AT && Object.hasOwn(catalog, id) ? catalog[id].name : null };
  }

  /**
   * A build of the kind under the cursor that the pilot could put together now, and what of it is still to be
   * bought. The page asks at every frame; it is worked out again only when the cursor is on another kind or the
   * game is another game than it was (anything bought, sold or earned makes it one).
   */
  private advice(): BuildAdvice {
    const game = this.app.game!;
    const kind = this.kind;
    if (this.advised?.kind !== kind || this.advised.game !== game) {
      const { catalog } = this.app.deps;
      const stock = new Set(this.app.stock().map((part) => part.id));
      // The humblest first, and after each of them the same build with the kind's prototype in the place of the part
      // it is the answer to, where the build can carry it and is still of the kind: proposed once the prototype is on
      // the shelf and paid for, as any build is whose parts are, and not before. Each stands right after the build it
      // was made from: a build with the prototype is better than that build, and no better than the next one up. (A
      // pilot who can pay for the late build and not for the prototype on top of it is proposed the late build, not
      // the war's with the prototype in it.)
      const builds = STAGES.flatMap((stage) => {
        const build = ARCHETYPE_BUILDS[kind][stage];
        const proven = prototypeBuild(kind, build, catalog);
        return validatePlayerBuild(proven, catalog).length === 0 && archetypeOf(proven, catalog) === kind ? [build, proven] : [build];
      });
      this.advised = { kind, game, advice: adviceFor(game, builds, (id) => stock.has(id), catalog) };
    }
    return this.advised.advice;
  }

  private get list(): MenuList | null {
    return { perks: this.perks, medals: this.medals, drive: this.drives, classes: this.classes, record: null }[this.page];
  }

  private turn(by: number): void {
    this.page = PAGES[(PAGES.indexOf(this.page) + by + PAGES.length) % PAGES.length];
  }

  update(): void {}

  onInput(action: InputAction): void {
    // While the page asks whether to buy and fit, it takes an answer and nothing else.
    if (this.asking) {
      if (action === 'up') this.asking.move(-1);
      else if (action === 'down') this.asking.move(1);
      else if (action === 'cancel') this.asking = null;
      else if (action === 'confirm') {
        const yes = this.asking.selected?.id === 'yes';
        this.asking = null;
        if (yes && this.app.followAdvice(this.advice())) this.refresh();
      }
      return;
    }
    if (action === 'confirm' && this.page === 'classes') {
      // A build that can be put together today is bought and fitted from here, once the pilot has said yes.
      if (canFollow(this.app.game!, this.advice())) this.asking = new MenuList([{ id: 'no', label: C.no, enabled: true }, { id: 'yes', label: C.yes, enabled: true }]);
      return;
    }
    if (action === 'up') this.list?.move(-1);
    else if (action === 'down') this.list?.move(1);
    else if (action === 'next' || action === 'right') this.turn(1);
    else if (action === 'prev' || action === 'left') this.turn(-1);
    else if (action === 'cancel') this.app.go('hub');
    else if (action === 'confirm' && this.page === 'perks' && this.perks.selected?.enabled) {
      this.app.buyPerk(this.perks.selected.id);
      this.refresh();
    } else if (action === 'confirm' && this.page === 'drive' && this.drives.selected?.enabled) {
      const at = this.drives.cursor;
      this.app.fitOverdrive(this.drives.selected.id as OverdriveId);
      this.refresh();
      this.drives.cursor = at;
    }
  }

  view(): ScreenView {
    const game = this.app.game!;
    return {
      menu: this.asking ? { items: this.asking.items, cursor: this.asking.cursor } : { items: this.list?.items ?? [], cursor: this.list?.cursor ?? 0 },
      page: this.page,
      pilot: { level: levelFor(game.xp), points: perkPoints(game, PERKS) },
      medalCount: { earned: MEDALS.filter((m) => game.medals.includes(m.id)).length, of: MEDALS.length },
      ...(this.page === 'medals' ? { detail: this.detail() } : {}),
      ...(this.page === 'drive' ? { overdrive: fittedOverdrive(game) ?? null } : {}),
      ...(this.page === 'record' ? { record: recordLines(game, MEDALS.length), known: { rank: nameRank(game), renown: renownOf(game), next: nextNameAt(game) }, accounts: accountsClosed(game), raised: raisedWon(game) } : {}),
      ...(this.page === 'classes' ? { classes: { flown: this.flown, kind: this.kind, advice: this.advice(), asking: this.asking !== null, status: this.adviceStatus().text, prototype: this.prototype() } } : {}),
    };
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const game = this.app.game!;
    const bg = this.app.deps.sprites.get('bg-garage', { w: LOGICAL_W, h: LOGICAL_H, label: '' });
    ctx.fillStyle = '#0c0c18';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.drawImage(bg.image, 0, 0, LOGICAL_W, LOGICAL_H);
    ctx.fillStyle = 'rgba(8, 8, 20, 0.6)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    drawPanel(ctx, 0, 0, LOGICAL_W, 14);
    drawText(ctx, P.heading, 5, 1, { color: COLORS.accent });
    // The callsign stands a little after the heading, however long the heading is in the language set. A pilot
    // who never took a name is called what the heading already says: it is not written twice.
    if (game.callsign !== DEFAULT_CALLSIGN) drawText(ctx, game.callsign, 5 + Math.round(P.heading.length * CHAR_W) + 6, 1);
    drawTabs(ctx, LOGICAL_W - 5, 1, PAGES.map((page) => P.pages[page]), PAGES.indexOf(this.page));

    if (this.page === 'perks') this.drawPerks(ctx);
    else if (this.page === 'drive') this.drawDrive(ctx);
    else if (this.page === 'medals') this.drawMedals(ctx);
    else if (this.page === 'classes') this.drawClasses(ctx);
    else this.drawRecord(ctx);
    drawText(ctx, this.page === 'perks' ? P.hint : this.page === 'drive' ? O.hint : P.pageHint, LOGICAL_W / 2, 255, { align: 'center', color: COLORS.dim });
    if (this.page === 'classes') this.drawStripeCount(ctx);
    if (this.asking) this.drawAsking(ctx, this.asking);
  }

  /**
   * The kinds of machine: what makes each, in the order the rules are asked, and what was won as it; under
   * that, what the one under the cursor is good at, and a build of it to put together now.
   */
  private drawClasses(ctx: CanvasRenderingContext2D): void {
    const game = this.app.game!;
    const { catalog } = this.app.deps;
    const flown = this.flown;
    drawPanel(ctx, 4, 18, LOGICAL_W - 8, 95);
    drawText(ctx, C.heading, 12, 22, { color: COLORS.dim, size: 10 });
    drawText(ctx, C.won, LOGICAL_W - 12, 22, { align: 'right', color: COLORS.dim, size: 10 });
    // The crowns of the arena's masters, counted once they are there to be taken, or once one is held. For the pilot who
    // has taken the eighth seat the count has nothing left to say (every row has its crown): the seat stands there instead.
    if (seatHeld(game)) {
      // A few letters short of the column of crowns, so that it does not read on into the word over the column beside it.
      drawText(ctx, STRINGS.arena.seat.row.toUpperCase(), CROWN_X - 3, 22, { align: 'right', color: CROWN_COLOR, size: 10 });
    } else if (mastersOpen(game) || crownsHeld(game) > 0) {
      drawText(ctx, STRINGS.arena.masters.crowns(crownsHeld(game), ARCHETYPES.length), CROWN_X + 9, 22, { align: 'right', color: COLORS.dim, size: 10 });
    }
    this.classes.items.forEach((item, i) => {
      const kind = item.id as Archetype;
      const y = 34 + i * LINE;
      const selected = i === this.classes.cursor;
      if (selected) {
        drawRowLight(ctx, 7, y + 1, LOGICAL_W - 17);
        drawText(ctx, '>', 10, y, { color: COLORS.accent });
      }
      // The kind the pilot flies now stands out; one never won as is dim.
      drawText(ctx, item.label, 18, y, { color: selected ? COLORS.accent : kind === flown ? COLORS.armor : item.enabled ? COLORS.text : COLORS.dim });
      drawText(ctx, C.rules[kind], CLASS_RULE_X, y, { color: COLORS.dim });
      if (crownHeld(game, kind)) drawCrown(ctx, CROWN_X, y + 2);
      // The stripes the class has given, of the three it has to give.
      drawStripes(ctx, STRIPES_X, y + 2, stripesOf(game, kind), MAX_STRIPES);
      drawText(ctx, item.note ?? '', LOGICAL_W - 12, y, { align: 'right', color: wonAs(game, kind) > 0 ? COLORS.text : COLORS.dim });
    });

    const kind = this.kind;
    drawPanel(ctx, 4, 117, LOGICAL_W - 8, 135);
    // A class whose crown the pilot holds is called by what its holder is called.
    if (crownHeld(game, kind)) drawText(ctx, STRINGS.arena.masters.titles[kind].toUpperCase(), 12, 121, { color: CROWN_COLOR });
    else drawText(ctx, C.names[kind].toUpperCase(), 12, 121, { color: COLORS.accent });
    if (kind === flown) drawText(ctx, C.yours, LOGICAL_W - 12, 121, { align: 'right', color: COLORS.armor });
    // How the class stands with its prototype, at the end of the same line: before what says the class is the one
    // flown, where that is said.
    const prototype = this.prototype();
    if (prototype) {
      const words = prototype.part ? STRINGS.prototypes.pageOut(prototype.part) : STRINGS.prototypes.page(prototype.have, prototype.need);
      const right = LOGICAL_W - 12 - (kind === flown ? Math.ceil((C.yours.length + 2) * CHAR_W) : 0);
      drawText(ctx, words, right, 121, { align: 'right', color: prototype.part ? STRIPE_COLOR : COLORS.dim });
    }
    wrap(C.notes[kind], charsFor(LOGICAL_W - 28)).slice(0, 3).forEach((text, i) => drawText(ctx, text, 12, 133 + i * LINE));

    // One to put together now: what the pilot owns of it is plain, what is still to be bought stands out, and what no shop sells yet is dim.
    const advice = this.advice();
    ctx.fillStyle = COLORS.border;
    ctx.fillRect(12, 168, LOGICAL_W - 24, 1);
    drawText(ctx, C.advice, 12, 171, { color: COLORS.dim, size: 10 });
    const status = this.adviceStatus();
    drawText(ctx, status.text, LOGICAL_W - 12, 171, { align: 'right', color: status.lit ? COLORS.armor : COLORS.dim, size: 10 });
    ADVICE_COLUMNS.forEach((slots, column) => slots.forEach((slot, row) => {
      const id = advice.build[slot];
      const x = 12 + column * ADVICE_COLUMN_W;
      const y = 182 + row * LINE;
      drawText(ctx, STRINGS.garage.slotTags[slot], x, y + 1, { color: COLORS.dim, size: 10 });
      const name = id !== undefined && Object.hasOwn(catalog, id) ? catalog[id].name : '-';
      // What is still to be bought is red, as a part that is missing is everywhere else: pink is the cursor's.
      const color = id === undefined || advice.unsold.includes(slot) ? COLORS.dim : advice.toBuy.includes(slot) ? COLORS.danger : COLORS.text;
      drawText(ctx, name, x + 34, y, { color });
    }));
    // In the corner the build leaves free: the contracts won as this class at which it gives its next stripe.
    const next = nextStripeAt(game, kind);
    drawText(ctx, next === null ? T.allThree : T.nextStripe(next), LOGICAL_W - 12, CLASS_STRIPE_Y, { align: 'right', color: next === null ? STRIPE_COLOR : COLORS.dim, size: 10 });
  }

  /**
   * What stands beside the build to try: that it is the build flown (and which saved build holds it), what A
   * does about it where A does something, or what stands in the way: parts not sold yet, or what is still to pay.
   */
  private adviceStatus(): { text: string; lit: boolean } {
    const game = this.app.game!;
    const advice = this.advice();
    if (sameBuild(game.build, advice.build)) {
      const kept = keptAt(game, advice.build);
      return { text: kept >= 0 ? C.flyingKept(kept + 1) : C.flying, lit: true };
    }
    if (advice.unsold.length > 0) return { text: C.unsold, lit: false };
    return canFollow(game, advice) ? { text: C.follow(advice.cost), lit: true } : { text: C.toBuy(advice.cost), lit: false };
  }

  /** The question, in a panel over the list of classes: the build it is about stays in view under it. */
  private drawAsking(ctx: CanvasRenderingContext2D, asking: MenuList): void {
    const { x, y, w, h } = ASK;
    ctx.fillStyle = '#0c0c18';
    ctx.fillRect(x, y, w, h);
    drawPanel(ctx, x, y, w, h);
    drawText(ctx, C.ask(this.advice().cost), x + 8, y + 10, { color: COLORS.accent });
    drawText(ctx, C.askNote, x + 8, y + 10 + LINE);
    drawList(ctx, asking, x + 8, y + 18 + 2 * LINE, w - 20, 2);
  }

  /**
   * Beside the page's hint, on the classes page: every stripe held of those there are, and how many
   * the next perk point asks for.
   */
  private drawStripeCount(ctx: CanvasRenderingContext2D): void {
    const game = this.app.game!;
    const held = stripesHeld(game);
    const next = nextPointAt(game);
    drawText(ctx, T.held(held, ALL_STRIPES), 12, 256, { color: held > 0 ? STRIPE_COLOR : COLORS.dim, size: 10 });
    drawText(ctx, next === null ? T.allPoints : T.nextPoint(next), LOGICAL_W - 12, 256, { align: 'right', color: COLORS.dim, size: 10 });
  }

  /** The Overdrives: which there are, which is flown with, what the one under the cursor does, and how the meter fills. */
  private drawDrive(ctx: CanvasRenderingContext2D): void {
    drawPanel(ctx, 4, 18, LOGICAL_W - 8, 52);
    drawText(ctx, O.heading, 12, 22, { color: COLORS.dim, size: 10 });
    drawList(ctx, this.drives, 12, 33, LOGICAL_W - 36, OVERDRIVES.length);
    drawPanel(ctx, 4, 74, LOGICAL_W - 8, 78);
    const id = this.drives.selected?.id;
    if (id) {
      drawText(ctx, O.names[id].toUpperCase(), 12, 80, { size: 16, color: COLORS.accent });
      wrap(O.notes[id], charsFor(LOGICAL_W - 28)).slice(0, 4).forEach((text, i) => drawText(ctx, text, 12, 100 + i * LINE));
    }
    drawPanel(ctx, 4, 156, LOGICAL_W - 8, 96);
    wrap(O.how, charsFor(LOGICAL_W - 28)).slice(0, 6).forEach((text, i) => drawText(ctx, text, 12, 162 + i * LINE, { color: COLORS.dim }));
  }

  private drawPerks(ctx: CanvasRenderingContext2D): void {
    const game = this.app.game!;
    // Level and progress towards the next one.
    const level = levelFor(game.xp);
    const points = perkPoints(game, PERKS);
    drawPanel(ctx, 4, 18, LOGICAL_W - 8, 50);
    drawText(ctx, P.level, 12, 24, { color: COLORS.dim });
    drawText(ctx, String(level), 12, 34, { size: 24, color: COLORS.accent });
    drawText(ctx, P.points, LOGICAL_W - 12, 24, { align: 'right', color: COLORS.dim });
    drawText(ctx, String(points), LOGICAL_W - 12, 34, { size: 24, align: 'right', color: points > 0 ? COLORS.armor : COLORS.dim });
    if (level < MAX_LEVEL) {
      const floor = xpForLevel(level);
      const ceiling = xpForLevel(level + 1);
      drawText(ctx, `${P.xp} ${game.xp} / ${ceiling}`, LOGICAL_W / 2, 26, { align: 'center' });
      drawMeter(ctx, 70, 42, LOGICAL_W - 140, 6, game.xp - floor, ceiling - floor, COLORS.energy);
      drawText(ctx, P.next, LOGICAL_W / 2, 51, { align: 'center', color: COLORS.dim, size: 10 });
    } else {
      drawText(ctx, P.maxLevel, LOGICAL_W / 2, 36, { align: 'center', color: COLORS.armor });
    }

    // Perks, and what the selected one does.
    drawPanel(ctx, 4, 72, LOGICAL_W - 8, 108);
    drawList(ctx, this.perks, 12, 80, LOGICAL_W - 36, PERKS.length);
    drawPanel(ctx, 4, 184, LOGICAL_W - 8, 68);
    const perk = PERKS.find((p) => p.id === this.perks.selected?.id);
    if (perk) {
      drawText(ctx, perk.name.toUpperCase(), 12, 190, { color: COLORS.accent });
      wrap(perk.description, charsFor(LOGICAL_W - 28)).slice(0, 3).forEach((text, i) => drawText(ctx, text, 12, 204 + i * LINE));
      const refusal = checkBuyPerk(game, perk.id, PERKS);
      if (refusal === 'maxed') drawText(ctx, P.maxed, 12, 238, { color: COLORS.dim });
      else if (refusal === 'noPoints') drawText(ctx, P.noPoints, 12, 238, { color: COLORS.dim });
    }
    // Points come from stripes too: how many are held, how many points they have brought, and when the next comes.
    drawText(ctx, T.points(stripesHeld(game), ALL_STRIPES, stripePoints(game), nextPointAt(game)), 12, PERKS_STRIPES_Y, { color: stripePoints(game) > 0 ? STRIPE_COLOR : COLORS.dim });
  }

  private drawMedals(ctx: CanvasRenderingContext2D): void {
    const game = this.app.game!;
    const earned = MEDALS.filter((m) => game.medals.includes(m.id));
    // How many are held, and how many of each metal.
    drawPanel(ctx, 4, 18, LOGICAL_W - 8, 18);
    drawText(ctx, `${M.heading} ${earned.length}/${MEDALS.length}`, 12, 21, { color: COLORS.accent });
    ([3, 2, 1] as const).forEach((tier, i) => {
      const x = LOGICAL_W - 46 - i * 40;
      drawMedal(ctx, x, 22, tier, true);
      drawText(ctx, `${earned.filter((m) => m.tier === tier).length}/${MEDALS.filter((m) => m.tier === tier).length}`, x + 12, 21, { color: MEDAL_COLORS[tier] });
    });

    drawPanel(ctx, 4, 40, LOGICAL_W - 8, MEDAL_ROWS * LINE + 10);
    const { items, offset } = this.medals.visible(MEDAL_ROWS);
    items.forEach((item, i) => {
      const y = 45 + i * LINE;
      const selected = offset + i === this.medals.cursor;
      const medal = MEDALS[offset + i];
      if (selected) {
        drawRowLight(ctx, 7, y + 1, LOGICAL_W - 29);
        drawText(ctx, '>', 10, y, { color: COLORS.accent });
      }
      drawMedal(ctx, 18, y + 1, medal.tier, item.enabled);
      drawText(ctx, item.label, 32, y, { color: selected ? COLORS.accent : item.enabled ? COLORS.text : COLORS.dim });
      if (item.note) drawText(ctx, item.note, LOGICAL_W - 22, y, { align: 'right', color: item.enabled ? COLORS.armor : COLORS.dim });
    });
    if (offset > 0) drawText(ctx, '^', LOGICAL_W - 16, 45, { color: COLORS.dim });
    if (offset + MEDAL_ROWS < this.medals.items.length) drawText(ctx, 'v', LOGICAL_W - 16, 45 + (MEDAL_ROWS - 1) * LINE, { color: COLORS.dim });

    // The one under the cursor: what it takes, and what it pays or that it is held.
    drawPanel(ctx, 4, 197, LOGICAL_W - 8, 55);
    const detail = this.detail();
    const medal = MEDALS.find((m) => m.id === this.medals.selected?.id);
    if (detail && medal) {
      const held = game.medals.includes(medal.id);
      drawMedal(ctx, 12, 203, medal.tier, held);
      drawText(ctx, detail.title.toUpperCase(), 26, 202, { color: COLORS.accent });
      detail.lines.slice(0, 2).forEach((text, i) => drawText(ctx, text, 26, 215 + i * LINE));
      drawText(ctx, detail.status, LOGICAL_W - 12, 238, { align: 'right', color: held ? COLORS.armor : COLORS.dim });
    }
  }

  private drawRecord(ctx: CanvasRenderingContext2D): void {
    const game = this.app.game!;
    const lines = recordLines(game, MEDALS.length);
    drawPanel(ctx, 4, 18, LOGICAL_W - 8, RECORD_ROWS * LINE + 12);
    const columnW = (LOGICAL_W - 8 - 24) / 2;
    lines.forEach((line, i) => {
      const x = 12 + Math.floor(i / RECORD_ROWS) * (columnW + 8);
      const y = 24 + (i % RECORD_ROWS) * LINE;
      drawText(ctx, line.label, x, y, { color: COLORS.dim });
      drawText(ctx, line.value, x + columnW, y, { align: 'right' });
    });

    // The ranks held, best first, as one row of counts.
    const top = 18 + RECORD_ROWS * LINE + 16;
    drawPanel(ctx, 4, top, LOGICAL_W - 8, 40);
    drawText(ctx, STRINGS.record.ranksHeld, 12, top + 5, { color: COLORS.dim });
    // Beside it: the contracts won on raised terms, once there is one. A rank says how well; this says against how much.
    const raised = raisedWon(game);
    if (raised > 0) drawText(ctx, STRINGS.record.raised(raised), LOGICAL_W - 12, top + 5, { align: 'right' });
    rankTally(game).forEach(([rank, count], i) => {
      const x = 12 + i * 58;
      drawText(ctx, rank, x, top + 17, { size: 16, color: count > 0 ? COLORS.accent : COLORS.dim });
      drawText(ctx, String(count), x + 14, top + 20, { color: count > 0 ? COLORS.text : COLORS.dim });
    });

    // The name the record has earned, what it means to the other side, and how far off the next one is.
    const N = STRINGS.renown;
    const known = top + 44;
    const rank = nameRank(game);
    const next = nextNameAt(game);
    drawPanel(ctx, 4, known, LOGICAL_W - 8, 40);
    drawText(ctx, N.label, 12, known + 4, { color: COLORS.dim });
    drawText(ctx, next === null ? N.renown(renownOf(game)) : N.towards(renownOf(game), next), LOGICAL_W - 12, known + 4, { align: 'right', color: COLORS.dim });
    drawText(ctx, rank > 0 ? N.names[rank - 1].toUpperCase() : N.none, 12, known + 15, { color: rank > 0 ? COLORS.accent : COLORS.dim });
    if (rank > 0) drawText(ctx, N.notes[rank - 1], 12, known + 26);
    // Beside the name: the accounts closed, once there is one. Those were the ones who came back for this pilot by name.
    const closed = accountsClosed(game);
    if (closed > 0) drawText(ctx, STRINGS.record.accounts(closed), LOGICAL_W - 12, known + 15, { align: 'right' });
  }
}
