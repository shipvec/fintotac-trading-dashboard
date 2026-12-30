import { describe, it, expect, vi, afterEach } from 'vitest';
import { markets, quoteIsFresh, feedTime, tradingViewInterval, tradingViewSymbol } from '@/lib/markets';
import { parseTicker, parseCandles, getOrderQuote, loadMarketQuotes } from '@/lib/market-data.server';
const raw = { a:['100'], c:['110','1'], v:['1','2'], p:['100','105'], l:['90','80'], h:['120','130'], o:'100' };
const at = '2026-12-25T13:00:00.000Z';
afterEach(() => vi.unstubAllGlobals());
describe('Real market pricing', () => {
 it('uses the exchange last trade and actual daily change and range', () => { const quote = parseTicker(markets[0]!, raw, at); expect(quote.price).toBe(110); expect(quote.change).toBeCloseTo(10); expect(quote.high).toBe(130); expect(quote.low).toBe(80); expect(quote.available).toBe(true); });
 it('rejects invalid provider prices', () => { expect(() => parseTicker(markets[0]!, {...raw,c:['NaN']},at)).toThrow(); });
 it('expires quotes after 45 seconds', () => { const q = parseTicker(markets[0]!, raw, at); expect(quoteIsFresh(q, Date.parse(at)+45000)).toBe(true); expect(quoteIsFresh(q, Date.parse(at)+45001)).toBe(false); });
 it('keeps live prices when the device clock is wrong', () => { const q = parseTicker(markets[0]!, raw, at); const wrongClock = Date.parse(at) - 3600000; expect(quoteIsFresh(q, feedTime(at, wrongClock, wrongClock + 5000))).toBe(true); expect(quoteIsFresh(q, feedTime(at, wrongClock, wrongClock + 45001))).toBe(false); expect(quoteIsFresh(q, feedTime(at, wrongClock, wrongClock - 9000))).toBe(true); });
 it('uses real OHLC timestamps, not generated candles', () => { expect(parseCandles([[1000,'100','120','90','110','105','12',2]])).toEqual([{time:1000,open:100,high:120,low:90,close:110,volume:12}]); });
 it('does not invent quotes or allow an order when the feed fails', async () => { vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline'))); expect(await getOrderQuote('BTC')).toBeNull(); const data = await loadMarketQuotes(); expect(data.markets.every(m => !m.available && m.price === 0)).toBe(true); expect(data.error).toBeTruthy(); });
 it('offers only supported crypto and forex markets', async () => { expect(markets.map(m => m.symbol)).toEqual(['BTC','ETH','SOL','BNB','EUR','GBP']); expect(await getOrderQuote('AAPL')).toBeNull(); });
 it('maps every supported market to a TradingView chart and timeframe', () => { for (const market of markets) expect(tradingViewSymbol(market.symbol)).toBeTruthy(); expect(tradingViewInterval('15m')).toBe('15'); expect(tradingViewInterval('1H')).toBe('60'); expect(tradingViewInterval('4H')).toBe('240'); expect(tradingViewInterval('1D')).toBe('D'); expect(tradingViewInterval('1W')).toBe('W'); });
 it('fetches the final practice price independently from the display', async () => { vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok:true,json:async()=>({error:[],result:{XXBTZUSD:raw}})})); expect((await getOrderQuote('BTC'))?.price).toBe(110); });
});
