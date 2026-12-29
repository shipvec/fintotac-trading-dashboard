import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { approveDirectionWin, decideDirectionRequest, declareDirectionResult, getDirectionReview } from '@/lib/direction.functions';
import { durationLabel } from '@/lib/direction';
import { formatPrice, formatQuote } from '@/lib/markets';

const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
export function DirectionReview() {
  const queryClient = useQueryClient();
  const load = useServerFn(getDirectionReview);
  const [notice, setNotice] = useState('');
  const review = useQuery({ queryKey: ['direction-review'], queryFn: () => load(), refetchInterval: 15000 });
  const done = async (result: { error: string | null }) => { setNotice(result.error ?? 'Saved.'); await Promise.all(['direction-review', 'admin-records', 'direction-trades', 'practice-account'].map(key => queryClient.invalidateQueries({ queryKey: [key] }))); };
  const fail = () => setNotice('That didn’t go through. Please try again.');
  const decide = useMutation({ mutationFn: useServerFn(decideDirectionRequest), onSuccess: done, onError: fail });
  const approve = useMutation({ mutationFn: useServerFn(approveDirectionWin), onSuccess: done, onError: fail });
  const declare = useMutation({ mutationFn: useServerFn(declareDirectionResult), onSuccess: done, onError: fail });
  const busy = decide.isPending || approve.isPending || declare.isPending;
  const data = review.data;
  if (data && !data.allowed) return null;
  return <>
    {notice && <p className="practice-feedback positive" role="status">{notice}</p>}
    <section className="panel"><h2>High/Low trades to accept <span className="count-badge">{data?.requests.length ?? 0}</span></h2><p className="approvals-lead">An accepted trade starts running for the length the member chose. Declining returns the member’s amount.</p>{!data ? <p className="account-empty">{review.isError ? 'Couldn’t load. Refresh to try again.' : 'Loading…'}</p> : data.requests.length ? <ul className="review-list">{data.requests.map(r => <li key={r.id}><div><b>{r.member} · ${formatPrice(r.stake)}</b><span>{r.symbol} · {r.direction === 'high' ? 'Higher' : 'Lower'} · {durationLabel(r.durationSeconds)}</span><time dateTime={r.requestedAt}>{when(r.requestedAt)}</time></div><div className="review-actions"><button className="primary-button" disabled={busy} onClick={() => decide.mutate({ data: { id: r.id, accept: true } })}>Accept and start</button><button className="account-secondary" disabled={busy} onClick={() => decide.mutate({ data: { id: r.id, accept: false } })}>Decline and return</button></div></li>)}</ul> : <p className="account-empty">Nothing waiting.</p>}</section>
    <section className="panel"><h2>High/Low results to declare <span className="count-badge">{data?.results.length ?? 0}</span></h2><p className="approvals-lead">When a trade’s time is up, declare it won or lost. Won adds the amount plus profit to the member’s balance straight away; lost keeps the amount. A result can’t be changed afterwards.</p>{!data ? <p className="account-empty">{review.isError ? 'Couldn’t load. Refresh to try again.' : 'Loading…'}</p> : data.results.length ? <ul className="review-list">{data.results.map(r => <li key={r.id}><div><b>{r.member} · ${formatPrice(r.stake)}</b><span>{r.symbol} · {r.direction === 'high' ? 'Higher' : 'Lower'} · started at ${formatQuote(r.entryPrice)} · a win pays ${formatPrice(r.winPays)}</span><time dateTime={r.endsAt}>{r.ended ? 'Ended' : 'Ends'} {when(r.endsAt)}</time></div><div className="review-actions">{r.ended ? <><button className="primary-button" disabled={busy} onClick={() => declare.mutate({ data: { id: r.id, won: true } })}>Declare won</button><button className="account-secondary" disabled={busy} onClick={() => declare.mutate({ data: { id: r.id, won: false } })}>Declare lost</button></> : <span>Still running</span>}</div></li>)}</ul> : <p className="account-empty">Nothing waiting.</p>}</section>
    {data && data.wins.length > 0 && <section className="panel"><h2>Earlier winnings to approve <span className="count-badge">{data.wins.length}</span></h2><p className="approvals-lead">These trades were won before results were declared by hand. Approving adds the winnings to the member’s balance.</p>{data.wins.length ? <ul className="review-list">{data.wins.map(w => <li key={w.id}><div><b>{w.member} · ${formatPrice(w.payout)} to pay</b><span>{w.symbol} · {w.direction === 'high' ? 'Higher' : 'Lower'} · amount ${formatPrice(w.stake)} {w.exitPrice !== null ? ` · $${formatQuote(w.entryPrice)} → $${formatQuote(w.exitPrice)}` : ''}</span>{w.settledAt && <time dateTime={w.settledAt}>{when(w.settledAt)}</time>}</div><div className="review-actions"><button className="primary-button" disabled={busy} onClick={() => approve.mutate({ data: { id: w.id } })}>Approve winnings</button></div></li>)}</ul> : null}</section>}
  </>;
}
