import { expect, it, vi, afterEach } from 'vitest';
import { parseMarketNews, loadMarketNews } from '@/lib/market-news.server';
afterEach(()=>vi.unstubAllGlobals());
it('preserves attributed headlines and dates without rendering markup',()=>{expect(parseMarketNews('<item><title><![CDATA[Bitcoin &amp; markets]]></title><link>https://www.coindesk.com/markets/example</link><pubDate>Fri, 25 Dec 2026 17:00:00 +0000</pubDate></item>')).toEqual([{title:'Bitcoin & markets',url:'https://www.coindesk.com/markets/example',publishedAt:'2026-12-25T17:00:00.000Z',source:'CoinDesk'}]);});
it('rejects unsafe and nonpublisher links',()=>{expect(parseMarketNews('<item><title>Fake link</title><link>javascript:alert(1)</link><pubDate>Fri, 25 Dec 2026 17:00:00 +0000</pubDate></item>')).toEqual([]);});
it('shows no invented headlines on feed failure',async()=>{vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')));expect((await loadMarketNews()).items).toEqual([]);});

it('accepts and attributes the backup news publisher',()=>{expect(parseMarketNews('<item><title>Crypto news</title><link>https://cointelegraph.com/news/example</link><pubDate>Fri, 25 Dec 2026 17:00:00 +0000</pubDate></item>')[0]?.source).toBe('Cointelegraph');});
