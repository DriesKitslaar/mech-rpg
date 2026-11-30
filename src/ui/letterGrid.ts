import { STRINGS } from '../content/strings';
import type { InputAction } from '../platform/input';
import { LOGICAL_W } from './display';
import { COLORS, drawPanel, drawText } from './widgets';

const C = STRINGS.callsign;
const ROWS: readonly string[] = C.rows;
/** The row under the letters: erase, and done. */
const KEYS = ['del', 'ok'] as const;
const COLS = ROWS[0].length;
/** How wide a place of the name and a letter of the grid are, and where the panel stands. */
const CELL = 22;
const PANEL_W = 230;
const PANEL_Y = 30;
const PANEL_H = 210;
/** How much taller the panel is with a note under the hint. */
const NOTE_H = 12;

/**
 * A word being entered on a grid of letters worked with the D-pad: the pilot's callsign, or the name of a
 * machine. It opens with a word already in place and the cursor on OK, so one press is enough for whoever is in
 * a hurry. What OK may do with the word, and where B leads once there is nothing left to erase, is for whoever
 * owns the grid.
 */
export class LetterGrid {
  private typed: string;
  /** The cursor: a row of the grid and a column in it. The last row holds the two keys. */
  private row: number = ROWS.length;
  private col = 1;

  constructor(text: string, readonly max: number) {
    this.typed = text;
  }

  /** What is typed so far. */
  get text(): string {
    return this.typed;
  }

  /** What the cursor is on: a letter, or one of the keys. */
  get at(): string {
    return this.row < ROWS.length ? ROWS[this.row][this.col] : KEYS[this.col];
  }

  /** Whether the cursor is on this row and column: the letters' rows first, then the row of the two keys. */
  on(row: number, col: number): boolean {
    return this.row === row && this.col === col;
  }

  private move(dRow: number, dCol: number): void {
    const keys = ROWS.length;
    if (dCol !== 0) {
      const n = this.row === keys ? KEYS.length : COLS;
      this.col = (this.col + dCol + n) % n;
      return;
    }
    const next = (this.row + dRow + keys + 1) % (keys + 1);
    // Between the letters and the keys the cursor goes to whichever is nearest.
    if (next === keys && this.row !== keys) this.col = this.col < COLS / 2 ? 0 : 1;
    else if (this.row === keys && next !== keys) this.col = this.col === 0 ? 2 : COLS - 3;
    this.row = next;
  }

  /**
   * A press: the cursor moves, a letter is typed or one is erased. Answers `ok` when A is pressed on OK, and
   * `leave` when B is pressed with nothing left to erase; nothing otherwise.
   */
  press(action: InputAction): 'ok' | 'leave' | null {
    if (action === 'up') this.move(-1, 0);
    else if (action === 'down') this.move(1, 0);
    else if (action === 'left') this.move(0, -1);
    else if (action === 'right') this.move(0, 1);
    else if (action === 'cancel') {
      if (this.typed.length === 0) return 'leave';
      this.typed = this.typed.slice(0, -1);
    } else if (action === 'confirm') {
      const at = this.at;
      if (at === 'ok') return 'ok';
      if (at === 'del') this.typed = this.typed.slice(0, -1);
      else if (this.typed.length < this.max) this.typed += at;
    }
    return null;
  }
}

/**
 * The grid on its panel: the heading, the places of the word with what is typed, the letters, the two keys and
 * the hint. `usable` is whether OK can be taken as things stand: it is dim while it cannot. A `note` is a line
 * under the hint, and the panel is that much taller for it.
 */
export function drawLetterGrid(
  ctx: CanvasRenderingContext2D, grid: LetterGrid, opts: { heading: string; hint: string; usable: boolean; note?: string },
): void {
  const x = (LOGICAL_W - PANEL_W) / 2;
  drawPanel(ctx, x, PANEL_Y, PANEL_W, PANEL_H + (opts.note ? NOTE_H : 0));
  drawText(ctx, opts.heading, LOGICAL_W / 2, 38, { size: 16, align: 'center', color: COLORS.accent });

  // The word so far, on a row of places, with the next place marked while there is room.
  const left = (LOGICAL_W - grid.max * CELL) / 2;
  for (let i = 0; i < grid.max; i++) {
    const cx = left + i * CELL;
    ctx.fillStyle = i === grid.text.length ? COLORS.accent : COLORS.border;
    ctx.fillRect(cx + 3, 86, CELL - 6, 1);
    if (i < grid.text.length) drawText(ctx, grid.text[i], cx + CELL / 2, 62, { size: 32, align: 'center' });
  }

  const gx = (LOGICAL_W - COLS * CELL) / 2;
  ROWS.forEach((letters, r) => {
    for (let c = 0; c < COLS; c++) {
      const selected = grid.on(r, c);
      drawText(ctx, letters[c], gx + c * CELL + CELL / 2, 104 + r * 22, { size: 16, align: 'center', color: selected ? COLORS.accent : COLORS.text });
      if (selected) { ctx.fillStyle = COLORS.accent; ctx.fillRect(gx + c * CELL + 4, 121 + r * 22, CELL - 8, 1); }
    }
  });
  const keyY = 104 + ROWS.length * 22 + 4;
  KEYS.forEach((key, i) => {
    const selected = grid.on(ROWS.length, i);
    const usable = key !== 'ok' || opts.usable;
    const kx = LOGICAL_W / 2 + (i === 0 ? -50 : 50);
    drawText(ctx, C[key], kx, keyY, { size: 16, align: 'center', color: !usable ? COLORS.dim : selected ? COLORS.accent : COLORS.text });
    if (selected) { ctx.fillStyle = COLORS.accent; ctx.fillRect(kx - 14, keyY + 17, 28, 1); }
  });
  drawText(ctx, opts.hint, LOGICAL_W / 2, 224, { align: 'center', color: COLORS.dim });
  if (opts.note) drawText(ctx, opts.note, LOGICAL_W / 2, 224 + NOTE_H, { align: 'center', color: COLORS.dim, size: 10 });
}
