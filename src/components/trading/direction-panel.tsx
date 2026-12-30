import { useState } from 'react';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChevronDown, Hourglass, Timer, TrendingDown, TrendingUp } from 'lucide-react';
import { getDirectionTrades, placeDirectionTrade } from '@/lib/direction.functions';
import { DEFAULT_DIRECTION_DURATION, DIRECTION_DURATIONS, countdownLabel, durationLabel, limitsLabel, secondsLeft, validateDirectionStake } from '@/lib/direction';
import { useNow } from '@/hooks/use-now';
import type { Direction, DirectionTrade } from '@/lib/direction';
import { formatPrice, formatQuote } from '@/lib/markets';
import type { Market } from '@/lib/markets';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { practiceQuery } from './practice-panel';

const side = (d: Direction) => d === 'high' ? 'High' : 'Low';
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
  const [duration, setDuration] = useState<number>(DEFAULT_DIRECTION_DURATION);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const trades = useQuery({
    queryKey: ['direction-trades'],
    enabled: Boolean(account),
    queryFn: async () => {
      const result = await load();
      const unpaid = result.recent.filter(t => t.status === 'won' && !t.approved).length;
      const previous = queryClient.getQueryData<{ unpaid: number; pending: unknown[]; open: unknown[] }>(['direction-trades']);
      // A finished, declined or newly paid trade changes the balance shown elsewhere on the page.
      if (previous && (previous.unpaid !== unpaid || previous.pending.length !== result.pending.length || previous.open.length !== result.open.length)) void queryClient.invalidateQueries({ queryKey: ['practice-account'] });
      return { ...result, unpaid, receivedAt: Date.now() };
    },
    refetchInterval: query => { const d = query.state.data; if (!d) return false; return d.pending.length || d.open.length ? 10000 : d.unpaid ? 30000 : false; },
  });
  const mutation = useMutation({ mutationFn: place, onSuccess: async (result, variables) => {
    if (result.error) { setError(result.error); return; }
    setError(''); setMessage(`Your $${formatPrice(variables.data.stake)} ${variables.data.symbol} ${side(variables.data.direction)} trade was sent for ${durationLabel(variables.data.duration)}. Fintotac declares the result.`);
    await Promise.all([queryClient.invalidateQueries({ queryKey: ['direction-trades'] }), queryClient.invalidateQueries({ queryKey: ['practice-account'] })]);
  }, onError: () => setError('The trade didn’t go through. Please try again.') });
  const amount = Number(stake);
  const submit = (direction: Direction) => {
    setMessage('');
    if (!account) return;
    if (!market.available) { setError('A fresh market price is unavailable.'); return; }
    if (!trades.data) { setError('Your trade limits are still loading. Try again in a moment.'); return; }
    const invalid = validateDirectionStake(amount, account.cash, trades.data.limits);
    if (invalid) { setError(invalid); return; }
    setError('');
    mutation.mutate({ data: { tradeId: crypto.randomUUID(), symbol: market.symbol, direction, stake: amount, duration } });
  };
  const data = trades.data;
  const now = useNow(Boolean(data && data.pending.length + data.open.length > 0));
  const closing = (t: DirectionTrade) => {
    const left = data && now !== null ? secondsLeft(t.expiresAt, data.serverNow, data.receivedAt, now) : null;
    return <strong className="direction-waiting">{left !== null && left > 0 ? <><Timer size={13}/>{countdownLabel(left)} left</> : <><Hourglass size={13}/>{left === null ? 'Waiting for result' : 'Time ended · waiting for result'}</>}</strong>;
  };
  const priceOf = (symbol: string) => markets.find(m => m.symbol === symbol);
  return <section className="panel practice-panel direction-panel" id="high-low"><div className="practice-heading"><div><h2><TrendingUp size={19}/>High / Low trading</h2><p>Choose High or Low on a price. Fintotac declares each result and sets the profit on a win.</p></div><Timer size={23}/></div>
    {!account ? <p className="account-empty direction-empty">Open your account in the Account section above, fund it, then trade here.</p> : <>
      <div className="practice-grid"><form onSubmit={e => e.preventDefault()}>
        <div className="practice-form-top"><span className="direction-balance">Balance <b data-testid="direction-cash">${formatPrice(account.cash)}</b></span><DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="practice-asset">{market.symbol}/USD<ChevronDown size={14}/></button></DropdownMenuTrigger><DropdownMenuContent>{markets.map(m => <DropdownMenuItem key={m.symbol} onSelect={() => { selectMarket(m.symbol); setMessage(''); setError(''); }}>{m.name} · {m.symbol}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu></div>
        <label className="quantity-label" htmlFor="direction-stake">Amount to trade<span>{data ? limitsLabel(data.limits) : ''}</span></label>
        <div className="quantity-input"><input id="direction-stake" type="number" inputMode="decimal" min={data?.limits.min ?? .01} max={data?.limits.max ?? undefined} step="0.01" required value={stake} disabled={mutation.isPending} onChange={e => { setStake(e.target.value); setError(''); setMessage(''); }}/><span>USD</span></div>
        <div className="quantity-label" id="direction-time-label">Trade time<span>How long the trade runs</span></div>
        <div className="fund-methods direction-times" role="group" aria-labelledby="direction-time-label">{DIRECTION_DURATIONS.map(seconds => <button type="button" key={seconds} aria-pressed={duration === seconds} className={duration === seconds ? 'active' : ''} disabled={mutation.isPending} onClick={() => { setDuration(seconds); setMessage(''); }}>{durationLabel(seconds)}</button>)}</div>
        <div className="practice-total"><span>Current price <b>${formatQuote(market.price)}</b></span><span>Profit on a win <b>Set by Fintotac</b></span></div>
        <div className="direction-buttons"><button type="button" className="direction-high" disabled={mutation.isPending || !market.available} onClick={() => submit('high')}><TrendingUp size={17}/>High</button><button type="button" className="direction-low" disabled={mutation.isPending || !market.available} onClick={() => submit('low')}><TrendingDown size={17}/>Low</button></div>
        <p className="practice-disclaimer">Your amount is set aside when you send a trade. You choose how long the trade runs. <b>Fintotac declares each trade won or lost, and may do so before or after that time ends; the result is not decided automatically by the market price.</b> A trade declared won adds your amount plus a profit to your balance; Fintotac sets that profit for each trade when it declares the result, so it is not known in advance. Trades are not sent to an exchange. You can lose the whole amount.</p>
      </form>
      <div className="practice-holdings direction-live"><h3>Your trades</h3>
        {trades.isPending ? <p className="account-empty">Loading your trades…</p> : trades.isError || !data ? <p className="account-empty">Your trades couldn’t load. They’ll retry when you reopen this page.</p> : data.pending.length + data.open.length === 0 ? <div className="holdings-empty"><Timer size={25}/><p>No trades waiting.</p><span>Choose an amount, a time and a direction to send one.</span></div> : <ul className="direction-list">
          {data.pending.map(t => <li key={t.id}><div><b>{t.symbol} · {side(t.direction)}</b><span>${formatPrice(t.stake)} · {durationLabel(t.durationSeconds)}</span></div>{closing(t)}</li>)}
          {data.open.map(t => { const live = priceOf(t.symbol); return <li key={t.id}><div><b>{t.symbol} · {side(t.direction)}</b><span>${formatPrice(t.stake)} · started at ${formatQuote(t.entryPrice)}{live?.available ? ` · now $${formatQuote(live.price)}` : ''}</span></div>{closing(t)}</li>; })}
        </ul>}
      </div></div>
      {data && data.recent.length > 0 && <div className="practice-history direction-history"><h3>Recent results <span>Latest 10</span></h3>{data.recent.map(t => <div key={t.id}><span className={t.status === 'won' ? 'positive' : t.status === 'lost' ? 'negative' : ''}>{side(t.direction)}</span><b>{t.symbol}</b><span>${formatPrice(t.stake)}{t.exitPrice !== null ? ` · $${formatQuote(t.entryPrice)} → $${formatQuote(t.exitPrice)}` : ''}</span><strong className={t.status === 'won' ? 'positive' : t.status === 'lost' ? 'negative' : ''}>{resultText(t)}</strong></div>)}</div>}
    </>}
    {error && <p className="practice-feedback negative" role="alert">{error}</p>}{message && <p className="practice-feedback positive" role="status">{message}</p>}
  </section>;
}
