import { useEffect, useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { marketQuotesQuery } from '@/lib/market-data';
import { quoteIsFresh } from '@/lib/markets';
export function useMarketFeed() {
  const { data, isError } = useSuspenseQuery(marketQuotesQuery);
  const [now, setNow] = useState(0);
  useEffect(() => { setNow(Date.now()); const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const quotes = data.markets.map(m => { const available = !isError && quoteIsFresh(m, now || Date.parse(m.updatedAt ?? '')); return { ...m, available, price: available ? m.price : 0, high: available ? m.high : 0, low: available ? m.low : 0, volume: available ? m.volume : '—' }; });
  return { markets: quotes, error: data.error, stale: isError || quotes.every(m => !m.available) };
}
export function MarketFeedStatus() {
  const feed = useMarketFeed();
  const at = feed.markets.find(m => m.available)?.updatedAt;
  return <div className="market-status" role="status" data-testid="market-feed-status"><span><span className="status-dot"/>{feed.stale ? 'Market feed unavailable' : 'Kraken exchange quotes'}</span><span className="preview-badge">REFRESHES EVERY 15 SECONDS</span><span className="status-note">{at ? `Fetched ${at.slice(11,19)} UTC · Exchange prices, not a global average` : 'Waiting for fresh quotes'}{feed.error ? ` · ${feed.error}` : ''}</span></div>;
}
