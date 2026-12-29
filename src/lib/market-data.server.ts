import { z } from 'zod';
import { markets, exchangePairs, exchangeKeys, type Candle, type Market } from './markets';
const tickerSchema = z.object({ a: z.array(z.string()), c: z.array(z.string()), v: z.array(z.string()), p: z.array(z.string()), l: z.array(z.string()), h: z.array(z.string()), o: z.string() });
const responseSchema = z.object({ error: z.array(z.string()), result: z.record(z.string(), z.unknown()) });
async function kraken(path: string) {
  const response = await fetch(`https://api.kraken.com/0/public/${path}`, { signal: AbortSignal.timeout(8000), cache: 'no-store' });
  if (!response.ok) throw new Error('Market provider unavailable');
  const data = responseSchema.parse(await response.json());
  if (data.error.length) throw new Error('Market provider unavailable');
  return data.result;
}
export function parseTicker(m: Market, raw: unknown, at: string): Market {
  const t = tickerSchema.parse(raw);
  const price = Number(t.c[0]);
  const open = Number(t.o);
  const high = Number(t.h[1]);
  const low = Number(t.l[1]);
  const volume = Number(t.v[1]) * Number(t.p[1]);
  if (![price, open, high, low, volume].every(Number.isFinite) || price <= 0 || open <= 0 || low <= 0 || high < low || volume < 0) throw new Error('Invalid market quote');
  return { ...m, price, change: (price / open - 1) * 100, high, low, volume: `$${Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(volume)}`, updatedAt: at, available: true };
}
export async function loadMarketQuotes() {
  try {
    const result = await kraken(`Ticker?pair=${Object.values(exchangePairs).join(',')}`);
    const at = new Date().toISOString();
    const quotes = markets.map(m => {
      const key = exchangeKeys[m.symbol];
      if (!key) return m;
      try { return parseTicker(m, result[key], at); } catch { return m; }
    });
    return { markets: quotes, error: quotes.some(m => exchangePairs[m.symbol] && !m.available) ? 'Some exchange quotes are unavailable.' : null };
  } catch { return { markets, error: 'Market feed unavailable. Prices and practice orders are paused; retrying automatically.' }; }
}
const candleRow = z.tuple([z.number(), z.string(), z.string(), z.string(), z.string(), z.string(), z.string(), z.number()]);
export function parseCandles(raw: unknown): Candle[] {
  return z.array(candleRow).parse(raw).map(r => ({ time: r[0], open: Number(r[1]), high: Number(r[2]), low: Number(r[3]), close: Number(r[4]), volume: Number(r[6]) })).filter(c => [c.time, c.open, c.high, c.low, c.close, c.volume].every(Number.isFinite) && c.low > 0 && c.high >= Math.max(c.open, c.close) && c.low <= Math.min(c.open, c.close) && c.volume >= 0).sort((a,b) => a.time - b.time).slice(-64);
}
export async function loadMarketCandles(symbol: string, period: string) {
  const pair = exchangePairs[symbol];
  if (!pair) return { candles: [], error: 'Stock charts need a connected stock-data provider.' };
  const intervals: Record<string, number> = { '15m': 15, '1H': 60, '4H': 240, '1D': 1440, '1W': 10080 };
  try {
    const result = await kraken(`OHLC?pair=${pair}&interval=${intervals[period] ?? 60}`);
    const candles = parseCandles(result[exchangeKeys[symbol] ?? pair]);
    return { candles, error: candles.length ? null : 'Chart data unavailable.' };
  } catch { return { candles: [], error: 'Chart feed unavailable. Retrying automatically.' }; }
}
export async function getOrderQuote(symbol: string): Promise<Market | null> {
  const market = markets.find(m => m.symbol === symbol);
  const pair = exchangePairs[symbol];
  if (!market || !pair) return null;
  try { const data = await kraken(`Ticker?pair=${pair}`); return parseTicker(market, data[exchangeKeys[symbol] ?? pair], new Date().toISOString()); } catch { return null; }
}
// The first exchange trade at or after a High/Low trade's end time. The result never depends on when it is looked up.
// Returns null while no such trade exists yet or the exchange cannot be reached.
export function pickSettlementPrice(raw: unknown, endSeconds: number): number | null {
  const rows = z.array(z.array(z.unknown())).safeParse(raw);
  if (!rows.success) return null;
  for (const row of rows.data) {
    const price = Number(row[0]);
    const time = Number(row[2]);
    if (Number.isFinite(time) && time >= endSeconds && Number.isFinite(price) && price > 0) return price;
  }
  return null;
}
export async function getSettlementPrice(symbol: string, endMs: number): Promise<number | null> {
  const pair = exchangePairs[symbol];
  if (!pair) return null;
  try {
    const result = await kraken(`Trades?pair=${pair}&since=${Math.floor(endMs / 1000)}&count=200`);
    return pickSettlementPrice(result[exchangeKeys[symbol] ?? pair], endMs / 1000);
  } catch { return null; }
}
