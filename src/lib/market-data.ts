import { queryOptions } from '@tanstack/react-query';
import { getMarketQuotes, getMarketCandles } from './market-data.functions';
export const marketQuotesQuery = queryOptions({ queryKey: ['market-quotes'], queryFn: () => getMarketQuotes(), staleTime: 10000, refetchInterval: 15000, retry: 1 });
export function marketCandlesQuery(symbol: string, period: string) {
  const safeSymbol = ['BTC','ETH','SOL','BNB','AAPL','NVDA','EUR','GBP'].includes(symbol) ? symbol : 'BTC';
  const safePeriod = ['15m','1H','4H','1D','1W'].includes(period) ? period : '1H';
  return queryOptions({ queryKey: ['market-candles', safeSymbol, safePeriod], queryFn: () => getMarketCandles({ data: { symbol: safeSymbol as 'BTC', period: safePeriod as '1H' } }), staleTime: 15000, refetchInterval: 30000, retry: 1 });
}
