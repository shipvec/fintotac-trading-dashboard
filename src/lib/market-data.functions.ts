import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
export const getMarketQuotes = createServerFn({ method: 'GET' }).handler(async () => {
  const { loadMarketQuotes } = await import('./market-data.server');
  return loadMarketQuotes();
});
export const getMarketCandles = createServerFn({ method: 'GET' }).inputValidator(z.object({ symbol: z.enum(['BTC','ETH','SOL','BNB','AAPL','NVDA','EUR','GBP']), period: z.enum(['15m','1H','4H','1D','1W']) })).handler(async ({ data }) => {
  const { loadMarketCandles } = await import('./market-data.server');
  return loadMarketCandles(data.symbol, data.period);
});
