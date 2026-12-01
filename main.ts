// Breakout Rider Bot — a long-only Donchian breakout follower for cbBTC/USDC
// on 1-minute bars.
//
// What the dev window taught us: BTC grinds in slow multi-hour waves (about
// +12 bps/hour on average) with frequent 40-90 bps pullbacks, while a full
// round trip costs roughly 40 bps (4 bps fee + 2 bps slippage + ~15 bps of
// constant-product impact each way at the pool depths seen). Chasing every
// 1-minute wiggle with tight stops just pays the round trip over and over.
// So this bot trades rarely and holds for hours:
//
//   * Enter — the close makes a new 60-bar high (a genuine breakout, not noise).
//   * Exit   — the close falls 200 bps below the highest close since entry
//              (trailing stop), OR 250 bps below the entry close (hard stop).
//              Both stops are wider than the window's usual pullbacks, so the
//              bot rides a real trend instead of chopping on 1-minute noise.
//   * Size   — 100% of cash on entry (long only, one position, one symbol).
//   * Re-entry is natural: after a stop-out the price must print a fresh
//     60-bar high before the bot buys again, so it never re-buys into the
//     same falling knife it just sold.
//
// Deterministic: no clock, no environment, no randomness. All state comes from
// the bars the harness sends. Prices are compared in basis points, so the bot
// does not depend on any price scale.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

// Strategy parameters (in bars / basis points).
const LOOKBACK_BARS = 60; // a new high over this many bars is a breakout
const TRAIL_BPS = 200; // exit when close drops this far below the peak since entry
const STOP_BPS = 250; // exit when close drops this far below the entry close
const MAX_SLIPPAGE_BPS = 300; // generous guard against a gap at the next open

// --- small helpers -----------------------------------------------------------

/** (a - b) / b in basis points. */
function diffBps(a: number, b: number): number {
  return ((a - b) / b) * 10_000;
}

// --- strategy state ----------------------------------------------------------

let closes: number[] = [];
let holding = false;
let entryClose = 0; // close at the bar the buy was decided on
let peakClose = 0; // highest close seen while holding

/** Highest close of the LOOKBACK_BARS bars before the latest one. */
function prevHigh(): number {
  let high = 0;
  const start = Math.max(0, closes.length - 1 - LOOKBACK_BARS);
  for (let i = start; i < closes.length - 1; i++) {
    if (closes[i]! > high) high = closes[i]!;
  }
  return high;
}

function exitSignal(close: number): boolean {
  if (diffBps(close, peakClose) <= -TRAIL_BPS) return true; // trailing stop
  if (diffBps(close, entryClose) <= -STOP_BPS) return true; // hard stop
  return false;
}

await runBars({
  onBatch(state: BarsState, _batch: Batch): OrderInput[] {
    if (state.warmingUp) return [];
    const bar = state.latest.get(SYMBOL);
    if (bar === undefined) return [];
    const close = Number(bar.c);
    if (!Number.isFinite(close) || close <= 0) return [];

    closes.push(close);

    const pos = state.positions.get(SYMBOL);
    const qty = pos?.qty ?? 0n;

    if (qty > 0n) {
      // We are holding: track the peak and check the exit rules.
      holding = true;
      if (peakClose === 0 || close > peakClose) peakClose = close;
      if (exitSignal(close)) {
        holding = false;
        peakClose = 0;
        entryClose = 0;
        return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
      return [];
    }

    // Flat: buy a fresh 60-bar high.
    holding = false;
    if (closes.length <= LOOKBACK_BARS) return [];
    if (close <= prevHigh()) return [];
    if (state.cash <= 0n) return [];
    entryClose = close;
    peakClose = close;
    return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: state.cash, max_slippage_bps: MAX_SLIPPAGE_BPS }];
  },
});
