# Trend Rider Bot

[![btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/Humaedi95/btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/Humaedi95/btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)

A long-only BTC trading bot for the make.fun **"Race a BTC trading bot live for 24 hours"** bounty. It trades cbBTC against USDC on 1-minute bars, starting from 1,000 USDC of paper money.

## Strategy

Trend following with a few robust rules and no curve-fitting:

- **Enter** when the fast EMA (10 bars) sits at least 10 bps above the slow EMA (40 bars) and the 30-bar return is positive — and only on the bar where that condition first turns true, so a stop-out mid-trend does not instantly re-buy.
- **Exit** when the fast EMA crosses back below the slow EMA, or the close falls 70 bps below the highest close since entry (trailing stop), or 100 bps below the entry close (hard stop).
- **Size:** 100% of cash per entry; at most one open position, long only.

A full round trip costs roughly 40 bps in fees, slippage and pool impact, so the bot waits for a real trend instead of chasing every 1-minute wiggle. Fully deterministic: no clock, no environment, no randomness.

## Files

- `main.ts` — the bot (Node 22, `agent-fun/bars-replay/v1` via the vendored SDK shim)
- `vendor/makefun-bars.ts` — the kit's SDK shim, copied byte for byte

## License

MIT © 2026 A HUMAEDI
