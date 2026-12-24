export type Market = { symbol: string; name: string; price: number; change: number; cap: string; volume: string; color: string; glyph: string; category: string };
export const markets: Market[] = [
  { symbol: 'BTC', name: 'Bitcoin', price: 67432.80, change: 2.34, cap: '$1.33T', volume: '$28.42B', color: 'bitcoin', glyph: '₿', category: 'Crypto' },
  { symbol: 'ETH', name: 'Ethereum', price: 3521.65, change: 1.87, cap: '$423.12B', volume: '$14.68B', color: 'ethereum', glyph: '◆', category: 'Crypto' },
  { symbol: 'SOL', name: 'Solana', price: 172.48, change: 5.62, cap: '$76.84B', volume: '$3.24B', color: 'solana', glyph: '≋', category: 'Crypto' },
  { symbol: 'BNB', name: 'BNB', price: 598.32, change: -0.82, cap: '$88.26B', volume: '$1.57B', color: 'bnb', glyph: '⬡', category: 'Crypto' },
  { symbol: 'AAPL', name: 'Apple', price: 213.07, change: 1.24, cap: '$3.26T', volume: '$8.42B', color: 'ethereum', glyph: 'A', category: 'Stocks' },
  { symbol: 'NVDA', name: 'NVIDIA', price: 126.57, change: 3.18, cap: '$3.11T', volume: '$21.64B', color: 'solana', glyph: 'N', category: 'Stocks' },
  { symbol: 'EUR', name: 'Euro / US Dollar', price: 1.0842, change: 0.16, cap: '—', volume: '$1.21T', color: 'ethereum', glyph: '€', category: 'Forex' },
  { symbol: 'GBP', name: 'Pound / US Dollar', price: 1.2716, change: -0.24, cap: '—', volume: '$421.8B', color: 'bitcoin', glyph: '£', category: 'Forex' },
];
export function formatPrice(value: number) { return value.toLocaleString('en-US', { minimumFractionDigits: value < 2 ? 4 : 2, maximumFractionDigits: value < 2 ? 4 : 2 }); }
export function makeCandles(price: number, period: string) {
  const factor = period === '1W' ? 2 : period === '1D' ? 1.5 : period === '15m' ? 0.5 : 1;
  return Array.from({ length: 64 }, (_, i) => {
    const trend = i * 0.3 + Math.sin(i * 0.16) * 6 + Math.sin(i * 0.71) * 1.8;
    const open = price * (0.962 + trend * 0.0014 * factor);
    const close = open + Math.sin(i * 2.3 + 1) * price * 0.0032 * factor;
    return { open, close, high: Math.max(open, close) + price * (0.0012 + Math.abs(Math.sin(i)) * 0.0018), low: Math.min(open, close) - price * (0.0012 + Math.abs(Math.cos(i)) * 0.0018), volume: 8 + Math.abs(Math.sin(i * 1.8)) * 40 };
  });
}
