export type Market = { symbol: string; name: string; price: number; change: number; cap: string; volume: string; color: string; glyph: string; category: string; high: number; low: number; updatedAt: string | null; source: string; available: boolean };
// Asset metadata only: missing quotes must never fall back to invented prices.
export const markets: Market[] = [
  { symbol: 'BTC', name: 'Bitcoin', color: 'bitcoin', glyph: '₿', category: 'Crypto' },
  { symbol: 'ETH', name: 'Ethereum', color: 'ethereum', glyph: '◆', category: 'Crypto' },
  { symbol: 'SOL', name: 'Solana', color: 'solana', glyph: '≋', category: 'Crypto' },
  { symbol: 'BNB', name: 'BNB', color: 'bnb', glyph: '⬡', category: 'Crypto' },
  { symbol: 'EUR', name: 'Euro / US Dollar', color: 'ethereum', glyph: '€', category: 'Forex' },
  { symbol: 'GBP', name: 'Pound / US Dollar', color: 'bitcoin', glyph: '£', category: 'Forex' },
].map(m => ({ ...m, price: 0, change: 0, cap: '—', volume: '—', high: 0, low: 0, updatedAt: null, source: 'Kraken', available: false }));
export function formatPrice(value: number) { if (value === 0) return '0.00'; return Number.isFinite(value) && value > 0 ? value.toLocaleString('en-US', { minimumFractionDigits: value < 2 ? 4 : 2, maximumFractionDigits: value < 2 ? 4 : 2 }) : '—'; }
export type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };
export const exchangePairs: Record<string, string> = { BTC: 'XBTUSD', ETH: 'ETHUSD', SOL: 'SOLUSD', BNB: 'BNBUSD', EUR: 'EURUSD', GBP: 'GBPUSD' };
export const exchangeKeys: Record<string, string> = { BTC: 'XXBTZUSD', ETH: 'XETHZUSD', SOL: 'SOLUSD', BNB: 'BNBUSD', EUR: 'ZEURZUSD', GBP: 'ZGBPZUSD' };
export function quoteIsFresh(m: Market, now = Date.now()) { return m.available && m.price > 0 && Number.isFinite(m.price) && m.updatedAt !== null && now - Date.parse(m.updatedAt) <= 45000 && now >= Date.parse(m.updatedAt); }

export function formatQuote(value: number) { return value > 0 ? formatPrice(value) : '—'; }
// Quote age is counted on the device's own clock from the moment it received the quote, then applied to the server's timestamp,
// so a device clock that is set wrong never hides live prices.
export function feedTime(updatedAt: string, receivedAt: number, now: number) { return Date.parse(updatedAt) + Math.max(0, now - receivedAt); }

const tradingViewSymbols: Record<string, string> = { BTC: 'KRAKEN:BTCUSD', ETH: 'KRAKEN:ETHUSD', SOL: 'KRAKEN:SOLUSD', BNB: 'BINANCE:BNBUSDT', EUR: 'FX:EURUSD', GBP: 'FX:GBPUSD' };
const tradingViewIntervals: Record<string, string> = { '15m': '15', '1H': '60', '4H': '240', '1D': 'D', '1W': 'W' };
export function tradingViewSymbol(symbol: string) { return tradingViewSymbols[symbol] ?? null; }
export function tradingViewInterval(period: string) { return tradingViewIntervals[period] ?? '60'; }
