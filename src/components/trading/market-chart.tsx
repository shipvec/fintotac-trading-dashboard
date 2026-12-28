import { useEffect, useId, useState } from 'react';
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

function formatChartTime(time: number, period: string) {
  const date = new Date(time * 1000);
  const value = period === '1D' || period === '1W' ? date.toISOString().slice(0, 10) : date.toISOString().slice(0, 16).replace('T', ' ');
  return `${value} UTC`;
}

export function MarketChart({ market, period, style = 'line' }: { market: Market; period: string; style?: string }) {
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const gradientId = useId().replace(/:/g, '');
  useEffect(() => { setReady(true); }, []);
  const { data } = useSuspenseQuery(marketCandlesQuery(market.symbol, period));
  const candles = data.candles;
  if (!candles.length) return <div className="empty-state" role="status"><p>{data.error ?? 'Chart data unavailable.'}</p></div>;

  const isLine = style === 'line';
  const first = candles[0]!;
  const last = candles[candles.length - 1]!;
  const active = candles[hover ?? candles.length - 1] ?? last;
  const trendPositive = last.close >= first.open;
  const lineColor = trendPositive ? 'var(--positive)' : 'var(--negative)';
  const maxVolume = Math.max(...candles.map(c => c.volume), 1);
  const step = 693 / Math.max(candles.length - 1, 1);
  const min = Math.min(...candles.map(c => c.low)) * .995;
  const max = Math.max(...candles.map(c => c.high)) * 1.005;
  const x = (index: number) => 12 + index * step;
  const y = (price: number) => 285 - (price - min) / (max - min) * 260;
  const linePoints = candles.map((c, i) => `${x(i)},${y(c.close)}`).join(' ');
  const areaPath = `M ${x(0)} 315 ${candles.map((c, i) => `L ${x(i)} ${y(c.close)}`).join(' ')} L ${x(candles.length - 1)} 315 Z`;

  const graph = <svg viewBox="0 0 800 370" className={`candle-svg ${isLine ? 'line-chart' : ''}`} role="img" aria-label={`${market.name} ${period} ${isLine ? 'line' : 'candlestick'} chart from Kraken exchange data`} onMouseLeave={() => setHover(null)}>
    <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={lineColor} stopOpacity=".24"/><stop offset="100%" stopColor={lineColor} stopOpacity="0"/></linearGradient></defs>
    {!isLine && <>
      {Array.from({ length: 6 }, (_, i) => <g key={i}><line x1="0" x2="722" y1={i * 52 + 25} y2={i * 52 + 25} className="chart-grid"/><text x="735" y={i * 52 + 29} className="axis-label">{formatPrice(max - (max - min) * i / 5)}</text></g>)}
      {Array.from({ length: 9 }, (_, i) => <line key={i} x1={i * 86 + 10} x2={i * 86 + 10} y1="15" y2="331" className="chart-grid vertical"/>)}
    </>}
    {isLine ? <>
      <path d={areaPath} fill={`url(#${gradientId})`}/>
      <polyline points={linePoints} fill="none" stroke={lineColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    </> : candles.map((c, i) => <g key={i} className={c.close >= c.open ? 'candle-up' : 'candle-down'}><line x1={x(i)} x2={x(i)} y1={y(c.high)} y2={y(c.low)} stroke="currentColor" strokeWidth="1"/><rect x={x(i) - 4} y={Math.min(y(c.open), y(c.close))} width="7" height={Math.max(2, Math.abs(y(c.open) - y(c.close)))} fill="currentColor" rx=".5"/></g>)}
    {!isLine && candles.map((c, i) => <rect key={i} x={x(i) - 4} y={337 - c.volume / maxVolume * 35} width="7" height={c.volume / maxVolume * 35} className={c.close >= c.open ? 'volume-up' : 'volume-down'}/>)}
    {!isLine && <line x1="0" x2="725" y1={y(last.close)} y2={y(last.close)} stroke="var(--positive)" strokeDasharray="4 4" strokeOpacity=".65"/>}
    {Array.from({ length: 7 }, (_, i) => { const c = candles[Math.round(i * (candles.length - 1) / 6)]; const date = new Date((c?.time ?? 0) * 1000); return <text key={i} x={12 + i * 114} y="362" className="axis-label">{period === '1D' || period === '1W' ? date.toISOString().slice(5, 10) : date.toISOString().slice(11, 16)}</text>; })}
    {hover !== null && <>
      <line x1={x(hover)} x2={x(hover)} y1="15" y2="337" className="crosshair"/>
      {isLine && <circle cx={x(hover)} cy={y(active.close)} r="5" fill={lineColor} className="chart-hover-dot"/>}
    </>}
    {candles.map((_, i) => <rect key={i} x={x(i) - 6} y="0" width="11" height="337" fill="transparent" onMouseEnter={() => setHover(i)}/>)}
  </svg>;

  return <div className={`chart-shell ${isLine ? 'line-mode' : ''}`}>
    <div className={`ohlc ${isLine ? 'line-readout' : ''}`}>
      <span>{market.symbol}/USD</span>
      {isLine ? <><span>{formatChartTime(active.time, period)}</span><strong className={trendPositive ? 'positive' : 'negative'}>${formatPrice(active.close)}</strong></> : <><span>O <b>{formatPrice(active.open)}</b></span><span>H <b>{formatPrice(active.high)}</b></span><span>L <b>{formatPrice(active.low)}</b></span><span>C <b>{formatPrice(active.close)}</b></span></>}
    </div>
    {ready ? <TransformWrapper minScale={1} maxScale={4} wheel={{ step: .06 }} doubleClick={{ disabled: true }} limitToBounds centerZoomedOut key={`${market.symbol}-${period}-${style}`}>
      {({ zoomIn, zoomOut, resetTransform }) => <><TransformComponent wrapperClass="chart-viewport" contentClass="chart-content">{graph}</TransformComponent><div className="chart-footer"><span><i className="sample-dot"/> Kraken OHLC · UTC · refreshes every 30 seconds <span className="zoom-hint">· Scroll to zoom, drag to pan</span></span><div className="zoom-controls"><button aria-label="Zoom in chart" onClick={() => zoomIn(.15)}><Plus size={14}/></button><button aria-label="Zoom out chart" onClick={() => zoomOut(.15)}><Minus size={14}/></button><button aria-label="Reset chart zoom" onClick={() => resetTransform()}><RotateCcw size={13}/></button></div></div></>}
    </TransformWrapper> : <div className="chart-viewport">{graph}</div>}
  </div>;
}
