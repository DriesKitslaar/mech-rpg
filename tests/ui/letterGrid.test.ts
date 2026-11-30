import '../../src/content/nl';
import { setLanguage } from '../../src/content/language';
import { STRINGS } from '../../src/content/strings';
import type { InputAction } from '../../src/platform/input';
import { LetterGrid, drawLetterGrid } from '../../src/ui/letterGrid';
import { COLORS } from '../../src/ui/widgets';
import { makeApp, press, snap } from '../helpers/app';
import { record } from '../helpers/canvas';

/**
 * The grid of letters a name is entered on: the callsign's, and the garage's for the name of a machine. What a
 * press does on it, and what it draws.
 */
afterEach(() => setLanguage('en'));

const ROWS = STRINGS.callsign.rows;
const presses = (grid: LetterGrid, ...actions: InputAction[]): ('ok' | 'leave' | null)[] => actions.map((action) => grid.press(action));
/** Moves the cursor to a letter by going up into the grid and along. */
const type = (grid: LetterGrid, word: string): void => {
  for (const letter of word) {
    for (let guard = 0; guard < 400 && grid.at !== letter; guard++) {
      // Along the row it is on, and up a row at its end: every letter is come to.
      const row = ROWS.findIndex((letters) => letters.includes(grid.at));
      if (row >= 0 && ROWS[row].includes(letter)) grid.press('right');
      else grid.press('up');
    }
    expect(grid.at).toBe(letter);
    grid.press('confirm');
  }
};

describe('the cursor', () => {
  test('opens on OK: one press is enough for what is already typed', () => {
    const grid = new LetterGrid('VANTA', 8);
    expect(grid.at).toBe('ok');
    expect(grid.text).toBe('VANTA');
    expect(grid.press('confirm')).toBe('ok');
  });

  test('goes round along a row, of letters and of the two keys', () => {
    const grid = new LetterGrid('', 8);
    presses(grid, 'left');
    expect(grid.at).toBe('del');
    presses(grid, 'left');
    expect(grid.at).toBe('ok');
    presses(grid, 'up');
    // Up from OK: the last row of letters, towards its right.
    expect(ROWS[ROWS.length - 1]).toContain(grid.at);
    const from = grid.at;
    for (let i = 0; i < ROWS[0].length; i++) presses(grid, 'right');
    expect(grid.at).toBe(from);
  });

  test('goes round up and down through the rows of letters and the keys, to the nearer key', () => {
    const grid = new LetterGrid('', 8);
    presses(grid, 'down');
    // Down from the keys comes round to the first row.
    expect(ROWS[0]).toContain(grid.at);
    for (let i = 0; i < ROWS.length; i++) presses(grid, 'down');
    expect(grid.at).toBe('ok');
    // From the left half of the letters the nearer key is DEL.
    presses(grid, 'left');
    presses(grid, 'up');
    expect(ROWS[ROWS.length - 1].indexOf(grid.at)).toBeLessThan(ROWS[0].length / 2);
    presses(grid, 'down');
    expect(grid.at).toBe('del');
  });
});

describe('typing', () => {
  test('A on a letter types it, as far as the name may go and no further', () => {
    const grid = new LetterGrid('', 8);
    type(grid, 'NIGHTJAR');
    expect(grid.text).toBe('NIGHTJAR');
    grid.press('confirm');
    expect(grid.text).toBe('NIGHTJAR');
    const short = new LetterGrid('', 3);
    type(short, 'OWLS');
    expect(short.text).toBe('OWL');
  });

  test('A on DEL and B both erase a letter', () => {
    const grid = new LetterGrid('OWL', 8);
    presses(grid, 'left');
    expect(grid.at).toBe('del');
    expect(presses(grid, 'confirm')).toEqual([null]);
    expect(grid.text).toBe('OW');
    expect(presses(grid, 'cancel')).toEqual([null]);
    expect(grid.text).toBe('O');
    // (DEL with nothing typed does nothing: only B leaves.)
    presses(grid, 'confirm');
    expect(presses(grid, 'confirm')).toEqual([null]);
    expect(grid.text).toBe('');
  });

  test('B with nothing typed is the way out; A on OK is said to whoever owns the grid, whatever is typed', () => {
    const grid = new LetterGrid('A', 8);
    expect(presses(grid, 'cancel', 'cancel')).toEqual([null, 'leave']);
    expect(grid.text).toBe('');
    expect(grid.at).toBe('ok');
    expect(presses(grid, 'confirm')).toEqual(['ok']);
    // Anything else is no answer.
    expect(presses(grid, 'next', 'prev', 'menu', 'up')).toEqual([null, null, null, null]);
  });
});

describe('what it draws', () => {
  const shown = (grid: LetterGrid, usable = true, note?: string) => record((ctx) => drawLetterGrid(ctx, grid, { heading: 'NAME THIS MACHINE', hint: 'A: pick   B: erase', usable, ...(note ? { note } : {}) }));

  test('the heading once, what is typed in large letters, every letter of the grid, the two keys and the hint', () => {
    const drawn = shown(new LetterGrid('VANTA', 8));
    const said = drawn.texts.map((t) => t.text);
    expect(said.filter((text) => text === 'NAME THIS MACHINE')).toHaveLength(1);
    expect(drawn.texts.filter((t) => t.size === 32).map((t) => t.text).join('')).toBe('VANTA');
    for (const letter of ROWS.join('')) expect(drawn.texts.filter((t) => t.text === letter && t.size === 16).length, letter).toBeGreaterThanOrEqual(1);
    expect(said).toEqual(expect.arrayContaining([STRINGS.callsign.del, STRINGS.callsign.ok, 'A: pick   B: erase']));
    for (const t of drawn.texts) { expect(t.left, t.text).toBeGreaterThanOrEqual(0); expect(t.right, t.text).toBeLessThanOrEqual(310); }
  });

  test('the key under the cursor is lit, and OK is dim while it cannot be taken', () => {
    const ok = (usable: boolean) => shown(new LetterGrid('', 8), usable).texts.find((t) => t.text === STRINGS.callsign.ok)!;
    expect(ok(true).color).toBe(COLORS.accent);
    expect(ok(false).color).toBe(COLORS.dim);
    const grid = new LetterGrid('', 8);
    grid.press('left');
    const drawn = shown(grid);
    expect(drawn.texts.find((t) => t.text === STRINGS.callsign.del)!.color).toBe(COLORS.accent);
    expect(drawn.texts.find((t) => t.text === STRINGS.callsign.ok)!.color).toBe(COLORS.text);
  });

  test('each place of the word has a line under it, and the next one to be typed is marked', () => {
    // The lines under the places: one pixel high, in a row, as many as the word may be long.
    const lines = (grid: LetterGrid) => shown(grid).rects.filter((r) => r.h === 1 && r.y === 86).sort((a, b) => a.x - b.x);
    const marked = (grid: LetterGrid) => lines(grid).map((line) => line.color === COLORS.accent);
    expect(lines(new LetterGrid('', 8))).toHaveLength(8);
    expect(marked(new LetterGrid('', 8))).toEqual([true, false, false, false, false, false, false, false]);
    expect(marked(new LetterGrid('OWL', 8))).toEqual([false, false, false, true, false, false, false, false]);
    // A word as long as it may be has no next place.
    expect(marked(new LetterGrid('NIGHTJAR', 8))).toEqual([false, false, false, false, false, false, false, false]);
    expect(lines(new LetterGrid('OWL', 8)).filter((line) => line.color !== COLORS.accent).every((line) => line.color === COLORS.border)).toBe(true);
    // And a grid for a shorter word has as many places as that.
    expect(marked(new LetterGrid('A', 3))).toEqual([false, true, false]);
  });

  test('a note, where one is given, stands under the hint and inside the panel', () => {
    const plain = shown(new LetterGrid('', 8));
    const noted = shown(new LetterGrid('', 8), true, 'OK with no letters: no name');
    expect(plain.texts.some((t) => t.text === 'OK with no letters: no name')).toBe(false);
    const note = noted.texts.find((t) => t.text === 'OK with no letters: no name')!;
    const hint = noted.texts.find((t) => t.text === 'A: pick   B: erase')!;
    expect(note.y).toBeGreaterThanOrEqual(hint.y + 10);
    // The panel's plate is the largest thing filled: the note is inside it, and the plate is taller for the note.
    const plate = (drawn: ReturnType<typeof shown>) => [...drawn.rects, ...drawn.washes].reduce((big, r) => (r.w * r.h > big.w * big.h ? r : big));
    expect(plate(plain).h).toBe(210);
    expect(plate(noted).h).toBeGreaterThan(plate(plain).h);
    expect(note.y + 9).toBeLessThanOrEqual(plate(noted).y + plate(noted).h);
  });
});

describe('the callsign\'s screen, which the grid was the whole of', () => {
  test('OK is lit with a callsign in place and dim with none, and A on it then leads nowhere', () => {
    const { app } = makeApp(undefined, 5);
    press(app, 'confirm');
    expect(snap(app)).toMatchObject({ screen: 'callsign', entry: { name: 'PILOT', at: 'ok' } });
    const page = () => record((ctx) => app.draw(ctx));
    const ok = () => page().texts.find((t) => t.text === STRINGS.callsign.ok)!;
    expect(ok().color).toBe(COLORS.accent);
    // Its own heading, and no line under the hint: that is the garage's.
    expect(page().texts.filter((t) => t.text === STRINGS.callsign.heading)).toHaveLength(1);
    expect(page().texts.some((t) => t.text === STRINGS.garage.nameNone)).toBe(false);
    press(app, 'cancel', 'cancel', 'cancel', 'cancel', 'cancel');
    expect(snap(app).entry).toMatchObject({ name: '', at: 'ok' });
    expect(ok().color).toBe(COLORS.dim);
    expect(snap(app).menu.items[0]).toMatchObject({ id: 'ok', enabled: false });
    press(app, 'confirm');
    expect(snap(app)).toMatchObject({ screen: 'callsign', entry: { name: '' } });
    // B with nothing left to erase is the way back to the title.
    press(app, 'cancel');
    expect(snap(app).screen).toBe('title');
  });
});
