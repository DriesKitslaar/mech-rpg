import { CALLSIGN_MAX, DEFAULT_CALLSIGN, isCallsign } from '../core/game';
import { STRINGS } from '../content/strings';
import type { InputAction } from '../platform/input';
import type { App, Screen, ScreenView } from './app';
import { LOGICAL_H, LOGICAL_W } from './display';
import { LetterGrid, drawLetterGrid } from './letterGrid';

const C = STRINGS.callsign;

/**
 * Asks what the new pilot is called, on a grid of letters worked with the D-pad (see `LetterGrid`). It opens
 * with a callsign already in place and the cursor on OK, so one press is enough for a pilot in a hurry.
 */
export class CallsignScreen implements Screen {
  private grid: LetterGrid;

  /** `name` is what stands in place as it opens: the callsign on offer, or what the pilot typed before going on and coming back. */
  constructor(private app: App, private slot: number, name: string = DEFAULT_CALLSIGN) {
    this.grid = new LetterGrid(name, CALLSIGN_MAX);
  }

  update(): void {}

  onInput(action: InputAction): void {
    const done = this.grid.press(action);
    // With nothing left to erase, B is a way back to the title.
    if (done === 'leave') this.app.go('title');
    // With a name, on to the frames there are to start in.
    else if (done === 'ok' && isCallsign(this.grid.text)) this.app.chooseStarter(this.slot, this.grid.text);
  }

  view(): ScreenView {
    const at = this.grid.at;
    return {
      menu: { items: [{ id: at, label: at, enabled: at !== 'ok' || isCallsign(this.grid.text) }], cursor: 0 },
      entry: { name: this.grid.text, at, slot: this.slot },
    };
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const bg = this.app.deps.sprites.get('bg-garage', { w: LOGICAL_W, h: LOGICAL_H, label: '' });
    ctx.fillStyle = '#0c0c18';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.drawImage(bg.image, 0, 0, LOGICAL_W, LOGICAL_H);
    ctx.fillStyle = 'rgba(8, 8, 20, 0.6)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    drawLetterGrid(ctx, this.grid, { heading: C.heading, hint: C.hint, usable: isCallsign(this.grid.text) });
  }
}
