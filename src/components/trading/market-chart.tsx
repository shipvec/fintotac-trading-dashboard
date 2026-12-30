import { useEffect, useRef, useState } from 'react';
import { tradingViewInterval, tradingViewSymbol } from '@/lib/markets';
import type { Market } from '@/lib/markets';

export function Sparkline({ positive = true, seed = 0 }: { positive?: boolean; seed?: number }) {
  void positive; void seed;
  return <span className="sparkline" aria-label="History not available">—</span>;
}

// TradingView owns the interactive chart; the surrounding quote and market table remain Kraken data.
export function MarketChart({ market, period, style = 'line' }: { market: Market; period: string; style?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const symbol = tradingViewSymbol(market.symbol);
  const interval = tradingViewInterval(period);
  useEffect(() => {
    const element = container.current;
    if (!element || !symbol) return;
    setError('');
    element.replaceChildren();
    const widget = document.createElement('div');
    widget.className = 'tradingview-widget-container__widget';
    element.appendChild(widget);
    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.async = true;
    script.textContent = JSON.stringify({
      autosize: true,
      symbol,
      interval,
      timezone: 'Etc/UTC',
      theme: 'dark',
      style: style === 'line' ? '2' : '1',
      locale: 'en',
      hide_side_toolbar: true,
      allow_symbol_change: false,
      withdateranges: true,
      save_image: false,
      show_popup_button: false,
      details: false,
      calendar: false,
      support_host: 'https://www.tradingview.com',
    });
    script.onerror = () => setError('The TradingView chart could not be loaded. Check your connection and try again.');
    element.appendChild(script);
    return () => { element.replaceChildren(); };
  }, [symbol, interval, style]);
  if (!symbol) return <div className="empty-state" role="status"><p>TradingView does not have a configured chart for this market.</p></div>;
  return <div className={`chart-shell tradingview-shell ${style === 'line' ? 'line-mode' : ''}`}>
    <div className="tradingview-chart" role="region" aria-label={`${market.name} TradingView chart`}>
      <div ref={container} className="tradingview-widget-container"/>
    </div>
    {error && <p className="tradingview-error" role="alert">{error}</p>}
    <div className="chart-footer"><span><i className="sample-dot"/>TradingView chart · {symbol} · UTC</span><span>Prices above: Kraken</span></div>
  </div>;
}
