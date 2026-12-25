import { useState, useEffect } from 'react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { Plus, Minus, RotateCcw } from 'lucide-react';
import { formatPrice } from '@/lib/markets';
import { useSuspenseQuery } from '@tanstack/react-query';
import { marketCandlesQuery } from '@/lib/market-data';
import type { Market } from '@/lib/markets';

export function Sparkline({ positive = true, seed = 0 }: { positive?: boolean; seed?: number }) {
  void positive; void seed;
  return <span className="sparkline" aria-label="History not available">—</span>;
}
export function MarketChart({ market, period, style = 'candles' }: { market: Market; period: string; style?: string }) {
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => { setReady(true); }, []);
  const { data } = useSuspenseQuery(marketCandlesQuery(market.symbol, period));
  const candles = data.candles;
  if (!candles.length) return <div className="empty-state" role="status"><p>{data.error ?? 'Chart data unavailable.'}</p></div>;
  const maxVolume = Math.max(...candles.map(c => c.volume), 1);
  const step = 693 / Math.max(candles.length - 1, 1);
  const min = Math.min(...candles.map(c => c.low)) * .995;
  const max = Math.max(...candles.map(c => c.high)) * 1.005;
  const y = (p: number) => 285 - (p - min) / (max - min) * 260;
  const active = candles[hover ?? candles.length - 1];
  const graph = <svg viewBox="0 0 800 370" className="candle-svg" role="img" aria-label={`${market.name} ${period} ${style === 'line' ? 'line' : 'candlestick'} chart from Kraken exchange data`} onMouseLeave={() => setHover(null)}>
    <defs><linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity=".3"/><stop offset="100%" stopColor="var(--primary)" stopOpacity="0"/></linearGradient></defs>
    {Array.from({ length: 6 }, (_, i) => <g key={i}><line x1="0" x2="722" y1={i * 52 + 25} y2={i * 52 + 25} className="chart-grid"/><text x="735" y={i * 52 + 29} className="axis-label">{formatPrice(max - (max - min) * i / 5)}</text></g>)}
    {Array.from({ length: 9 }, (_, i) => <line key={i} x1={i * 86 + 10} x2={i * 86 + 10} y1="15" y2="331" className="chart-grid vertical"/>)}
    {style === 'line' ? <><path d={`M 12 285 ${candles.map((c, i) => `L ${12 + i * step} ${y(c.close)}`).join(' ')} L 705 285 Z`} fill="url(#chart-fill)"/><polyline points={candles.map((c, i) => `${12 + i * step},${y(c.close)}`).join(' ')} fill="none" stroke="var(--primary)" strokeWidth="2.5"/></> : candles.map((c, i) => <g key={i} className={c.close >= c.open ? 'candle-up' : 'candle-down'}><line x1={12 + i * step} x2={12 + i * step} y1={y(c.high)} y2={y(c.low)} stroke="currentColor" strokeWidth="1"/><rect x={8 + i * step} y={Math.min(y(c.open), y(c.close))} width="7" height={Math.max(2, Math.abs(y(c.open) - y(c.close)))} fill="currentColor" rx=".5"/></g>)}
    {candles.map((c, i) => <rect key={i} x={8 + i * step} y={337 - c.volume / maxVolume * 35} width="7" height={c.volume / maxVolume * 35} className={c.close >= c.open ? 'volume-up' : 'volume-down'}/>)}
    <line x1="0" x2="725" y1={y(candles[candles.length - 1]?.close ?? market.price)} y2={y(candles[candles.length - 1]?.close ?? market.price)} stroke="var(--positive)" strokeDasharray="4 4" strokeOpacity=".65"/>
    {Array.from({ length: 7 }, (_, i) => { const c = candles[Math.round(i * (candles.length - 1) / 6)]; const date = new Date((c?.time ?? 0) * 1000); return <text key={i} x={12 + i * 114} y="362" className="axis-label">{period === '1D' || period === '1W' ? date.toISOString().slice(5, 10) : date.toISOString().slice(11, 16)}</text>; })}
    {hover !== null && <line x1={12 + hover * step} x2={12 + hover * step} y1="15" y2="337" className="crosshair"/>}
    {candles.map((_, i) => <rect key={i} x={6 + i * step} y="0" width="11" height="337" fill="transparent" onMouseEnter={() => setHover(i)}/>)}
  </svg>;
  return <div className="chart-shell">
    <div className="ohlc"><span>{market.symbol}/USD</span><span>O <b>{formatPrice(active?.open ?? market.price)}</b></span><span>H <b>{formatPrice(active?.high ?? market.price)}</b></span><span>L <b>{formatPrice(active?.low ?? market.price)}</b></span><span>C <b>{formatPrice(active?.close ?? market.price)}</b></span></div>
    {ready ? <TransformWrapper minScale={1} maxScale={4} wheel={{ step: .06 }} doubleClick={{ disabled: true }} limitToBounds centerZoomedOut key={`${market.symbol}-${period}-${style}`}>
      {({ zoomIn, zoomOut, resetTransform }) => <><TransformComponent wrapperClass="chart-viewport" contentClass="chart-content">{graph}</TransformComponent><div className="chart-footer"><span><i className="sample-dot"/> Kraken OHLC · UTC · refreshes every 30 seconds <span className="zoom-hint">· Scroll to zoom, drag to pan</span></span><div className="zoom-controls"><button aria-label="Zoom in chart" onClick={() => zoomIn(.15)}><Plus size={14}/></button><button aria-label="Zoom out chart" onClick={() => zoomOut(.15)}><Minus size={14}/></button><button aria-label="Reset chart zoom" onClick={() => resetTransform()}><RotateCcw size={13}/></button></div></div></>}
    </TransformWrapper> : <div className="chart-viewport">{graph}</div>}
  </div>;
}
