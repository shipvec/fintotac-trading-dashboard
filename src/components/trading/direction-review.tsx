import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { approveDirectionWin, decideDirectionRequest, declareDirectionResult, getDirectionReview, setDirectionLimits } from '@/lib/direction.functions';
import { DIRECTION_MAX_PROFIT_PERCENT, DIRECTION_PAYOUT_RATE, countdownLabel, directionReturn, durationLabel, profitRateFromPercent, secondsLeft, validateDirectionLimits } from '@/lib/direction';
import { useNow } from '@/hooks/use-now';
import { formatPrice, formatQuote } from '@/lib/markets';

const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
export function DirectionReview() {
  const queryClient = useQueryClient();
  const load = useServerFn(getDirectionReview);
  const [notice, setNotice] = useState('');
  const [profits, setProfits] = useState<Record<string, string>>({});
  const profitOf = (id: string) => profits[id] ?? String(DIRECTION_PAYOUT_RATE * 100);
  const review = useQuery({ queryKey: ['direction-review'], queryFn: async () => ({ ...(await load()), receivedAt: Date.now() }), refetchInterval: 15000 });
  const done = async (result: { error: string | null }) => { setNotice(result.error ?? 'Saved.'); await Promise.all(['direction-review', 'admin-records', 'direction-trades', 'practice-account'].map(key => queryClient.invalidateQueries({ queryKey: [key] }))); };
  const fail = () => setNotice('That didn’t go through. Please try again.');
  const decide = useMutation({ mutationFn: useServerFn(decideDirectionRequest), onSuccess: done, onError: fail });
  const approve = useMutation({ mutationFn: useServerFn(approveDirectionWin), onSuccess: done, onError: fail });
  const declare = useMutation({ mutationFn: useServerFn(declareDirectionResult), onSuccess: done, onError: fail });
  const limit = useMutation({ mutationFn: useServerFn(setDirectionLimits), onSuccess: async (result: { error: string | null }) => { if (!result.error) setLimitDraft(null); await done(result); }, onError: fail });
  const busy = decide.isPending || approve.isPending || declare.isPending || limit.isPending;
  const data = review.data;
  const now = useNow(Boolean(data?.results.length));
  const [limitDraft, setLimitDraft] = useState<{ min: string; max: string } | null>(null);
  const saved = data?.limits ? { min: String(data.limits.min), max: data.limits.max === null ? '' : String(data.limits.max) } : { min: '', max: '' };
  const shown = limitDraft ?? saved;
  const draftMin = Number(shown.min); const draftMax = shown.max.trim() === '' ? null : Number(shown.max);
  const limitError = shown.min.trim() === '' ? 'Enter a minimum of at least $0.01, in dollars and cents.' : validateDirectionLimits(draftMin, draftMax);
  if (data && !data.allowed) return null;
  return <>
    {notice && <p className="practice-feedback positive" role="status">{notice}</p>}
    <section className="panel"><h2>High/Low trade limits</h2><p className="approvals-lead">The smallest and largest amount a member can put on one trade. Leave the maximum empty for no maximum; a member can never trade more than their balance.</p>{!data ? <p className="account-empty">{review.isError ? 'Couldn’t load. Refresh to try again.' : 'Loading…'}</p> : <form className="review-actions limit-form" onSubmit={e => { e.preventDefault(); if (!limitError) limit.mutate({ data: { min: draftMin, max: draftMax } }); }}><label className="profit-field">Minimum $<input type="number" inputMode="decimal" min="0.01" step="0.01" value={shown.min} disabled={busy} onChange={e => setLimitDraft({ ...shown, min: e.target.value })}/></label><label className="profit-field">Maximum $<input type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="No maximum" value={shown.max} disabled={busy} onChange={e => setLimitDraft({ ...shown, max: e.target.value })}/></label><button className="primary-button" disabled={busy || Boolean(limitError) || limitDraft === null}>Save limits</button>{limitDraft !== null && limitError && <span>{limitError}</span>}</form>}</section>
    <section className="panel"><h2>High/Low trades to settle <span className="count-badge">{data?.results.length ?? 0}</span></h2><p className="approvals-lead">Each trade a member sends shows the time they chose. Declare it won or lost at any moment, before or after that time ends; it’s settled the moment you do. For a win, enter the profit as a percentage of the amount traded; the amount plus that profit goes to the member’s balance straight away. Lost keeps the amount. Declining returns it. A result can’t be changed afterwards.</p>{!data ? <p className="account-empty">{review.isError ? 'Couldn’t load. Refresh to try again.' : 'Loading…'}</p> : data.results.length ? <ul className="review-list">{data.results.map(r => { const rate = profitRateFromPercent(Number(profitOf(r.id))); const left = now === null ? null : secondsLeft(r.closesAt, data.serverNow, data.receivedAt, now); return <li key={r.id}><div><b>{r.member} · ${formatPrice(r.stake)}</b><span>{r.symbol} · {r.direction === 'high' ? 'High' : 'Low'} · price when sent ${formatQuote(r.entryPrice)}</span><span>{durationLabel(r.durationSeconds)} · {left === null ? 'checking time…' : left > 0 ? `time ends in ${countdownLabel(left)}` : 'time ended'}</span><time dateTime={r.requestedAt}>{when(r.requestedAt)}</time></div><div className="review-actions"><label className="profit-field">Profit %<input type="number" inputMode="decimal" min="0.01" max={DIRECTION_MAX_PROFIT_PERCENT} step="0.01" value={profitOf(r.id)} disabled={busy} onChange={e => setProfits(p => ({ ...p, [r.id]: e.target.value }))}/></label><span>{rate === null ? `Enter a profit above 0, up to ${DIRECTION_MAX_PROFIT_PERCENT}%` : `Won pays $${formatPrice(directionReturn(r.stake, rate))}`}</span><button className="primary-button" disabled={busy || rate === null} onClick={() => declare.mutate({ data: { id: r.id, won: true, profitPercent: Number(profitOf(r.id)) } })}>Declare won</button><button className="account-secondary" disabled={busy} onClick={() => declare.mutate({ data: { id: r.id, won: false } })}>Declare lost</button>{r.canDecline && <button className="account-secondary" disabled={busy} onClick={() => decide.mutate({ data: { id: r.id } })}>Decline and return</button>}</div></li>; })}</ul> : <p className="account-empty">Nothing waiting.</p>}</section>
    {data && data.wins.length > 0 && <section className="panel"><h2>Earlier winnings to approve <span className="count-badge">{data.wins.length}</span></h2><p className="approvals-lead">These trades were won before results were declared by hand. Approving adds the winnings to the member’s balance.</p>{data.wins.length ? <ul className="review-list">{data.wins.map(w => <li key={w.id}><div><b>{w.member} · ${formatPrice(w.payout)} to pay</b><span>{w.symbol} · {w.direction === 'high' ? 'High' : 'Low'} · amount ${formatPrice(w.stake)} {w.exitPrice !== null ? ` · $${formatQuote(w.entryPrice)} → $${formatQuote(w.exitPrice)}` : ''}</span>{w.settledAt && <time dateTime={w.settledAt}>{when(w.settledAt)}</time>}</div><div className="review-actions"><button className="primary-button" disabled={busy} onClick={() => approve.mutate({ data: { id: w.id } })}>Approve winnings</button></div></li>)}</ul> : null}</section>}
  </>;
}
