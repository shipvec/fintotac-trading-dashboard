import { queryOptions } from '@tanstack/react-query';
import { getMarketQuotes, getMarketCandles } from './market-data.functions';
export const marketQuotesQuery = queryOptions({ queryKey: ['market-quotes'], queryFn: () => getMarketQuotes(), staleTime: 10000, refetchInterval: 15000, retry: 1 });
export function marketCandlesQuery(symbol: string, period: string) {
  const safeSymbol = symbol === 'ETH' || symbol === 'SOL' || symbol === 'BNB' || symbol === 'AAPL' || symbol === 'NVDA' || symbol === 'EUR' || symbol === 'GBP' ? symbol : 'BTC';
  const safePeriod = period === '15m' || period === '4H' || period === '1D' || period === '1W' ? period : '1H';
  return queryOptions({ queryKey: ['market-candles', safeSymbol, safePeriod], queryFn: () => getMarketCandles({ data: { symbol: safeSymbol, period: safePeriod } }), staleTime: 15000, refetchInterval: 30000, retry: 1 });
}
