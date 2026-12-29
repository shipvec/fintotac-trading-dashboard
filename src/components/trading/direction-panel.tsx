import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChevronDown, Hourglass, Timer, TrendingDown, TrendingUp } from 'lucide-react';
import { getDirectionTrades, placeDirectionTrade } from '@/lib/direction.functions';
import { DIRECTION_DURATIONS, DIRECTION_MAX_STAKE, DIRECTION_MIN_STAKE, DIRECTION_PAYOUT_RATE, directionReturn, durationLabel, validateDirectionStake } from '@/lib/direction';
import type { Direction, DirectionTrade } from '@/lib/direction';
import { formatPrice, formatQuote } from '@/lib/markets';
import type { Market } from '@/lib/markets';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { practiceQuery } from './practice-panel';

const side = (d: Direction) => d === 'high' ? 'Higher' : 'Lower';
const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function resultText(t: DirectionTrade) {
  if (t.status === 'won') return t.approved ? `Won · +$${formatPrice(t.payout)} paid` : `Won · $${formatPrice(t.payout)} awaiting approval`;
  if (t.status === 'lost') return `Lost · −$${formatPrice(t.stake)}`;
  if (t.status === 'rejected') return 'Not accepted · stake returned';
  return 'Stake returned';
}
export function DirectionPanel({ markets, market, selectMarket }: { markets: Market[]; market: Market; selectMarket: (symbol: string) => void }) {
  const { data: account } = useSuspenseQuery(practiceQuery);
  const queryClient = useQueryClient();
  const load = useServerFn(getDirectionTrades);
  const place = useServerFn(placeDirectionTrade);
  const [stake, setStake] = useState('10');
  const [duration, setDuration] = useState<number>(DIRECTION_DURATIONS[0]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [now, setNow] = useState(0);
  useEffect(() => { setNow(Date.now()); const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const trades = useQuery({
    queryKey: ['direction-trades'],
    enabled: Boolean(account),
    queryFn: async () => {
      const result = await load();
      const unpaid = result.recent.filter(t => t.status === 'won' && !t.approved).length;
      const previous = queryClient.getQueryData<{ unpaid: number; pending: unknown[]; open: unknown[] }>(['direction-trades']);
      // A finished, declined or newly paid trade changes the balance shown elsewhere on the page.
      if (previous && (previous.unpaid !== unpaid || previous.pending.length !== result.pending.length || previous.open.length !== result.open.length)) void queryClient.invalidateQueries({ queryKey: ['practice-account'] });
      return { ...result, unpaid, offset: Date.parse(result.serverNow) - Date.now() };
    },
    refetchInterval: query => { const d = query.state.data; if (!d) return false; const running = d.open.some(t => Date.parse(t.expiresAt) > Date.now() + d.offset); return d.pending.length || running ? 5000 : d.open.length || d.unpaid ? 30000 : false; },
  });
  const mutation = useMutation({ mutationFn: place, onSuccess: async (result, variables) => {
    if (result.error) { setError(result.error); return; }
    setError(''); setMessage(`Your $${formatPrice(variables.data.stake)} ${variables.data.symbol} ${side(variables.data.direction)} trade was sent. It starts once an admin accepts it.`);
    await Promise.all([queryClient.invalidateQueries({ queryKey: ['direction-trades'] }), queryClient.invalidateQueries({ queryKey: ['practice-account'] })]);
  }, onError: () => setError('The trade didn’t go through. Please try again.') });
  const tradable = markets.filter(m => m.category !== 'Stocks');
  const isStock = market.category === 'Stocks';
  const amount = Number(stake);
  const submit = (direction: Direction) => {
    setMessage('');
    if (!account) return;
    if (isStock) { setError('Stock prices aren’t connected yet. Choose a currency or crypto asset.'); return; }
    if (!market.available) { setError('A fresh market price is unavailable.'); return; }
    const invalid = validateDirectionStake(amount, account.cash);
    if (invalid) { setError(invalid); return; }
    setError('');
    mutation.mutate({ data: { tradeId: crypto.randomUUID(), symbol: market.symbol, direction, stake: amount, duration } });
  };
  const data = trades.data;
  const priceOf = (symbol: string) => markets.find(m => m.symbol === symbol);
  return <section className="panel practice-panel direction-panel" id="high-low"><div className="practice-heading"><div><h2><TrendingUp size={19}/>High / Low trading</h2><p>Choose Higher or Lower on a price. A trade declared won pays {Math.round(DIRECTION_PAYOUT_RATE * 100)}% profit.</p></div><Timer size={23}/></div>
    {!account ? <p className="account-empty direction-empty">Open your account in the Account section above, fund it, then trade here.</p> : <>
      <div className="practice-grid"><form onSubmit={e => e.preventDefault()}>
        <div className="practice-form-top"><span className="direction-balance">Balance <b data-testid="direction-cash">${formatPrice(account.cash)}</b></span><DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="practice-asset">{market.symbol}/USD<ChevronDown size={14}/></button></DropdownMenuTrigger><DropdownMenuContent>{tradable.map(m => <DropdownMenuItem key={m.symbol} onSelect={() => { selectMarket(m.symbol); setMessage(''); setError(''); }}>{m.name} · {m.symbol}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu></div>
        <label className="quantity-label" htmlFor="direction-stake">Amount to trade<span>${DIRECTION_MIN_STAKE} – ${DIRECTION_MAX_STAKE.toLocaleString('en-US')}</span></label>
        <div className="quantity-input"><input id="direction-stake" type="number" inputMode="decimal" min={DIRECTION_MIN_STAKE} max={DIRECTION_MAX_STAKE} step="0.01" required value={stake} disabled={mutation.isPending} onChange={e => { setStake(e.target.value); setError(''); setMessage(''); }}/><span>USD</span></div>
        <div className="direction-durations" role="group" aria-label="Trade length">{DIRECTION_DURATIONS.map(d => <button key={d} type="button" aria-pressed={duration === d} className={duration === d ? 'selected' : ''} onClick={() => setDuration(d)}>{durationLabel(d)}</button>)}</div>
        <div className="practice-total"><span>Current price <b>${formatQuote(market.price)}</b></span><span>A win pays back <b>${formatPrice(Number.isFinite(amount) && amount > 0 ? directionReturn(amount) : 0)}</b></span></div>
        <div className="direction-buttons"><button type="button" className="direction-high" disabled={mutation.isPending || isStock || !market.available} onClick={() => submit('high')}><TrendingUp size={17}/>Higher</button><button type="button" className="direction-low" disabled={mutation.isPending || isStock || !market.available} onClick={() => submit('low')}><TrendingDown size={17}/>Lower</button></div>
        {isStock && <p className="practice-disclaimer">Stock prices aren’t connected yet, so stocks can’t be traded. Choose a currency or crypto asset.</p>}
        <p className="practice-disclaimer">Your amount is set aside when you send a trade. It starts when an admin accepts it and ends after the length you chose. <b>Fintotac then declares each trade won or lost; the result is not decided automatically by the market price.</b> A trade declared won adds your amount plus profit to your balance. Trades are not sent to an exchange. You can lose the whole amount.</p>
      </form>
      <div className="practice-holdings direction-live"><h3>Your trades</h3>
        {trades.isPending ? <p className="account-empty">Loading your trades…</p> : trades.isError || !data ? <p className="account-empty">Your trades couldn’t load. They’ll retry when you reopen this page.</p> : data.pending.length + data.open.length === 0 ? <div className="holdings-empty"><Timer size={25}/><p>No trades running.</p><span>Choose an amount and a direction to send one.</span></div> : <ul className="direction-list">
          {data.pending.map(t => <li key={t.id}><div><b>{t.symbol} · {side(t.direction)}</b><span>${formatPrice(t.stake)} · {durationLabel(t.durationSeconds)}</span></div><strong className="direction-waiting"><Hourglass size={13}/>Waiting for approval</strong></li>)}
          {data.open.map(t => { const left = Date.parse(t.expiresAt) - (now + data.offset); const live = priceOf(t.symbol); return <li key={t.id}><div><b>{t.symbol} · {side(t.direction)}</b><span>${formatPrice(t.stake)} · started at ${formatQuote(t.entryPrice)}{live?.available ? ` · now $${formatQuote(live.price)}` : ''}</span></div>{now !== 0 && left <= 0 ? <strong className="direction-waiting"><Hourglass size={13}/>Waiting for result</strong> : <strong>{now === 0 ? '—' : clock(left)}</strong>}</li>; })}
        </ul>}
      </div></div>
      {data && data.recent.length > 0 && <div className="practice-history direction-history"><h3>Recent results <span>Latest 10</span></h3>{data.recent.map(t => <div key={t.id}><span className={t.status === 'won' ? 'positive' : t.status === 'lost' ? 'negative' : ''}>{side(t.direction)}</span><b>{t.symbol}</b><span>${formatPrice(t.stake)}{t.exitPrice !== null ? ` · $${formatQuote(t.entryPrice)} → $${formatQuote(t.exitPrice)}` : ''}</span><strong className={t.status === 'won' ? 'positive' : t.status === 'lost' ? 'negative' : ''}>{resultText(t)}</strong></div>)}</div>}
    </>}
    {error && <p className="practice-feedback negative" role="alert">{error}</p>}{message && <p className="practice-feedback positive" role="status">{message}</p>}
  </section>;
}
