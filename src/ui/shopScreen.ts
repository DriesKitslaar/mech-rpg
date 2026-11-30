import { stepOf, tunedCatalog } from '../core/tuning';
import { SHOP_PARTS } from '../content/parts';
import { STRINGS } from '../content/strings';
import type { InputAction } from '../platform/input';
import type { App, Screen, ScreenView } from './app';
import { LOGICAL_H, LOGICAL_W } from './display';
import { drawPartIcon, hasIcon } from './partIcon';
import { compareParts, fittedFor, partLines } from './partInfo';
import { SHOP_TABS, ShopFlow } from './shopFlow';
import { COLORS, LINE, drawList, drawPanel, drawText } from './widgets';

const S = STRINGS.shop;
const LIST_W = 168;
/** Where the panel of the part in hand begins, and where its lines of text do: it runs to the right edge of the screen. */
const DETAIL_X = LIST_W + 2;
export const DETAIL_TEXT_X = DETAIL_X + 6;
const ROWS = 12;

/** Draws the shop and passes its results to the app: every trade is saved at once. */
export class ShopScreen implements Screen {
  private flow: ShopFlow;

  constructor(private app: App) {
    this.flow = new ShopFlow(app.game!, app.deps.catalog, app.stock(), SHOP_PARTS);
  }

  update(): void {}

  onInput(action: InputAction): void {
    const result = this.flow.onInput(action);
    if (result === 'changed') {
      this.app.commit(this.flow.game);
      // The next change starts from the game as it was saved, not from the copy made before it.
      this.flow.adopt(this.app.game!);
    } else if (result === 'exit') this.app.go('hub');
  }

  view(): ScreenView {
    const { flow } = this;
    return {
      menu: { items: flow.list.items, cursor: flow.list.cursor },
      message: flow.message,
      shop: { tab: flow.tab, mode: flow.mode, selected: flow.selected?.id ?? null, fitHint: flow.justBought, neededBy: flow.neededBy, shortened: flow.shortened },
    };
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const { flow } = this;
    const { sprites } = this.app.deps;
    const game = this.app.game!;
    const bg = sprites.get('bg-garage', { w: LOGICAL_W, h: LOGICAL_H, label: '' });
    ctx.fillStyle = '#0c0c18';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.drawImage(bg.image, 0, 0, LOGICAL_W, LOGICAL_H);
    ctx.fillStyle = 'rgba(8, 8, 20, 0.5)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    drawPanel(ctx, 0, 0, LOGICAL_W, 14);
    drawText(ctx, S.heading, 5, 1, { color: COLORS.accent });
    drawText(ctx, `${game.credits} ${S.credits}`, LOGICAL_W - 5, 1, { align: 'right', color: game.credits < 0 ? COLORS.danger : COLORS.text });
    // Buy and sell side by side, the active one lit.
    drawText(ctx, S.buy, 120, 1, { color: flow.mode === 'buy' ? COLORS.accent : COLORS.dim });
    drawText(ctx, S.sell, 150, 1, { color: flow.mode === 'sell' ? COLORS.accent : COLORS.dim });

    // Category tabs.
    drawPanel(ctx, 0, 16, LOGICAL_W, 15);
    const tabW = LOGICAL_W / SHOP_TABS.length;
    SHOP_TABS.forEach((tab, i) => {
      const active = tab === flow.tab;
      if (active) { ctx.fillStyle = COLORS.accent; ctx.fillRect(Math.round(i * tabW) + 3, 29, Math.round(tabW) - 6, 1); }
      drawText(ctx, S.tabs[tab], Math.round(i * tabW + tabW / 2), 18, { align: 'center', color: active ? COLORS.accent : COLORS.dim });
    });

    drawPanel(ctx, 0, 33, LIST_W, 200);
    drawList(ctx, flow.list, 6, 39, LIST_W - 20, ROWS);

    this.drawDetail(ctx, DETAIL_X, 33, LOGICAL_W - DETAIL_X, 200);

    drawPanel(ctx, 0, 235, LOGICAL_W, LOGICAL_H - 235);
    const refused = flow.message === S.cannotAfford || flow.message === S.inUse || flow.message === S.needWeapon;
    if (flow.message) drawText(ctx, flow.message, LOGICAL_W / 2, 240, { align: 'center', size: 16, color: refused ? COLORS.danger : COLORS.armor });
    else drawText(ctx, S.hint, LOGICAL_W / 2, 243, { align: 'center', color: COLORS.dim });
    // Buying a part does not fit it: a new pilot is told where that is done. Otherwise the line says where the
    // short words of a part's figures are explained.
    // A part that a saved build needs: said while it is under the cursor to be sold, and again once it is sold.
    const [short] = flow.shortened;
    const [needs] = flow.neededBy;
    const foot = flow.justBought ? { text: S.fitHint, color: COLORS.dim }
      : short !== undefined ? { text: S.missedBy(short + 1), color: COLORS.danger }
        : needs !== undefined ? { text: S.neededBy(needs + 1), color: COLORS.heat }
          : { text: S.wordsHint, color: COLORS.dim };
    drawText(ctx, foot.text, LOGICAL_W / 2, 257, { align: 'center', color: foot.color, size: 10 });
  }

  private drawDetail(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    drawPanel(ctx, x, y, w, h);
    const made = this.flow.selected;
    if (!made) return;
    const { sprites } = this.app.deps;
    // The bench's work is in the model: a part worked on comes off the shelf as the bench left it, and what
    // it would replace is on the mech as the bench left that. Both are shown so, with the step after the name.
    const { tuning } = this.app.game!;
    const mine = tunedCatalog(this.app.deps.catalog, tuning);
    const part = Object.hasOwn(mine, made.id) ? mine[made.id] : made;
    const named = (p: { id: string; name: string }): string => (stepOf(tuning, p.id) > 0 ? `${p.name} +${stepOf(tuning, p.id)}` : p.name);

    // Picture: arms show the outstretched arm; parts that sit inside the mech get an icon.
    const boxH = 72;
    const cx = x + w / 2;
    const cy = y + 6 + boxH / 2;
    if (hasIcon(part.kind)) {
      drawPartIcon(ctx, part.kind, cx, cy);
    } else {
      const id = part.kind === 'arms' ? `${part.id}.near` : part.id;
      const sprite = sprites.get(id, { w: 48, h: 48, label: part.name });
      // Large layers are shown at half size so they fit the panel.
      const scale = sprite.w > w - 12 || sprite.h > boxH ? 0.5 : 1;
      const dw = Math.round(sprite.w * scale);
      const dh = Math.round(sprite.h * scale);
      ctx.drawImage(sprite.image, Math.round(cx - dw / 2), Math.round(cy - dh / 2), dw, dh);
    }

    let ty = y + boxH + 10;
    drawText(ctx, named(part), x + 6, ty, { color: COLORS.accent });
    ty += LINE;
    if (part.vendor) { drawText(ctx, STRINGS.partInfo.vendors[part.vendor], x + 6, ty, { color: COLORS.dim }); ty += LINE; }
    for (const line of partLines(part)) { drawText(ctx, line, x + 6, ty); ty += LINE; }

    // How it differs from what is fitted now: green for better, red for worse.
    const fitted = fittedFor(part, this.app.game!.build, mine);
    // As many rows of it as the panel has room for under what the part says of itself: what matters most is first.
    const room = Math.max(0, Math.floor((y + h - 2 - ty) / LINE) - 1);
    const rows = fitted && fitted.id !== part.id ? compareParts(part, fitted).slice(0, room) : [];
    if (fitted && rows.length > 0) {
      ty += 2;
      drawText(ctx, STRINGS.partInfo.versus(named(fitted)), x + 6, ty, { color: COLORS.dim, size: 10 });
      ty += LINE - 1;
      for (const row of rows) {
        // Placed by characters from the left edge, so rounding never adds up along a row.
        let chars = 0;
        for (const chip of row) {
          drawText(ctx, chip.text, x + 6 + Math.round(chars * 4.8), ty, { color: chip.good ? COLORS.armor : COLORS.danger });
          chars += chip.text.length + 2;
        }
        ty += LINE;
      }
    }
  }
}
