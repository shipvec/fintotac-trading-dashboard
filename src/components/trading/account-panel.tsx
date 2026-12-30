import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQueryClient, useSuspenseQuery, queryOptions } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { Landmark, ArrowDownToLine, ArrowUpFromLine, Bell, ReceiptText, ArrowUpRight, Users, BadgeCheck, ShieldAlert, Clock } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { startPracticeAccount, getVerification } from '@/lib/practice.functions';
import { verificationLabel, canWithdraw, WITHDRAWAL_BLOCKED } from '@/lib/verification';
import { submitWithdrawal } from '@/lib/funding.functions';
import { validateTransfer, transactionLabel } from '@/lib/practice';
import { CARD_FUNDING_DISABLED_MESSAGE, CARD_FUNDING_ENABLED } from '@/lib/funding';
import { paymentsTokenState } from '@/lib/stripe';
import { formatPrice } from '@/lib/markets';
import { practiceQuery } from './practice-panel';
import { WalletFunding } from './wallet-funding';

export const verificationQuery = queryOptions({ queryKey: ['verification'], queryFn: () => getVerification(), staleTime: 0 });
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function PaymentTestModeBanner() {
  if (!CARD_FUNDING_ENABLED) return <div className="payment-banner missing" role="note">{CARD_FUNDING_DISABLED_MESSAGE} P2P funding remains available.</div>;
  const state = paymentsTokenState();
  if (state === 'live') return null;
  return <div className={`payment-banner ${state}`} role="note">{state === 'missing' ? 'Card funding is not switched on for this version of the site yet.' : <>Card payments here are in test mode: no real money is taken. <a href="https://docs.lovable.dev/features/payments#test-and-live-environments" target="_blank" rel="noopener noreferrer">Read more</a></>}</div>;
}

export function NotificationList() {
  const { data: account } = useSuspenseQuery(practiceQuery);
  const items = account?.notifications ?? [];
  if (items.length === 0) return <div className="notifications-empty"><Bell size={32}/><p>No notifications yet. Account activity will appear here.</p></div>;
  return <ul className="notification-list">{items.map(n => <li key={n.id} className={n.unread ? 'unread' : ''}><b>{n.title}</b><p>{n.body}</p><time dateTime={n.createdAt}>{when(n.createdAt)}</time></li>)}</ul>;
}

type Sheet = 'fund' | 'withdraw' | null;
export function AccountPanel({ onOpenNotifications, justFunded = false }: { onOpenNotifications: () => void; justFunded?: boolean }) {
  const { data: account } = useSuspenseQuery(practiceQuery);
  const { data: verification } = useSuspenseQuery(verificationQuery);
  const queryClient = useQueryClient();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [amount, setAmount] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState(justFunded ? 'Payment received. Your balance updates as soon as the payment is confirmed.' : '');
  const refresh = useCallback(() => queryClient.invalidateQueries({ queryKey: ['practice-account'] }), [queryClient]);
  // A card payment is confirmed a moment after the member returns, so look again a few times.
  useEffect(() => { if (!justFunded) return; const timers = [2000, 6000, 15000].map(delay => window.setTimeout(() => void refresh(), delay)); return () => timers.forEach(window.clearTimeout); }, [justFunded, refresh]);
  const start = useServerFn(startPracticeAccount);
  const withdraw = useServerFn(submitWithdrawal);
  const done = async (text: string) => { setMessage(text); setSheet(null); await refresh(); };
  const startMutation = useMutation({ mutationFn: start, onSuccess: refresh, onError: () => setMessage('We couldn’t open your account. Please try again.') });
  const withdrawMutation = useMutation({ mutationFn: withdraw, onSuccess: async result => { if (result.error) { setError(result.error); return; } await done('Withdrawal requested. The amount is set aside until it is reviewed and paid out.'); }, onError: () => setError('The request didn’t go through. Please try again.') });
  const open = (next: Sheet) => { if (next === 'withdraw' && !canWithdraw(verification.status)) { setSheet(null); setMessage(WITHDRAWAL_BLOCKED); return; } setSheet(next); setAmount(''); setDetails(''); setError(''); setMessage(''); };
  const unread = account?.unreadNotifications ?? 0;
  const submit = () => {
    if (sheet !== 'withdraw') return;
    const value = Number(amount);
    const invalid = validateTransfer('withdrawal', value, account?.cash ?? 0);
    if (invalid) { setError(invalid); return; }
    if (details.trim().length < 5) { setError('Tell us where to send your money.'); return; }
    setError(''); withdrawMutation.mutate({ data: { amount: value, details: details.trim(), requestId: crypto.randomUUID() } });
  };
  return <section className="panel account-panel" id="account" aria-label="Account">
    <div className="practice-heading"><div><h2><Landmark size={19}/>Account<span className={`verify-badge ${verification.status}`} data-testid="verification-status">{verification.status === 'verified' ? <BadgeCheck size={12}/> : <ShieldAlert size={12}/>}{verificationLabel(verification.status)}</span></h2><p>Your balance, funding, withdrawals and activity.</p></div><button className="account-bell" onClick={onOpenNotifications}><Bell size={15}/>Notifications{unread > 0 && <span data-testid="unread-count">{unread}</span>}</button></div>
    {!account ? <div className="practice-intro"><div><strong>$0.00</strong><p>Open your account to fund it, withdraw and see your transactions.</p></div><button className="primary-button" disabled={startMutation.isPending} onClick={() => startMutation.mutate({})}>{startMutation.isPending ? 'Opening…' : 'Open account'}<ArrowUpRight size={16}/></button></div> : <>
      <div className="account-top"><div className="account-balance"><span>Account balance</span><strong data-testid="account-balance">${formatPrice(account.cash)}</strong><small>Available to trade or withdraw</small></div><div className="account-actions"><button className="primary-button" onClick={() => open('fund')}><ArrowDownToLine size={15}/>Fund account</button><button className="account-secondary" onClick={() => open('withdraw')}><ArrowUpFromLine size={15}/>Withdraw</button><Link className="account-secondary" to="/p2p-funding"><Users size={15}/>P2P funding</Link></div></div>
      {message && <p className="practice-feedback positive" role="status">{message}</p>}
      <div className="account-grid">
        <div className="account-block"><h3><ReceiptText size={15}/>Transactions <span>Latest 20</span></h3>
          {account.pending.length > 0 && <ul className="transaction-list pending-list" aria-label="Waiting for review">{account.pending.map(p => <li key={p.id}><div><b><Clock size={11}/>{p.kind === 'withdrawal' ? 'Withdrawal awaiting payout' : p.method === 'crypto' ? 'Crypto deposit awaiting confirmation' : 'P2P deposit awaiting confirmation'}</b><time dateTime={p.createdAt}>{when(p.createdAt)}</time></div><strong>${formatPrice(p.amount)}</strong></li>)}</ul>}
          {account.transactions.length ? <ul className="transaction-list">{account.transactions.map(t => <li key={t.id}><div><b>{transactionLabel(t.detail)}</b><time dateTime={t.createdAt}>{when(t.createdAt)}</time></div><strong className={t.type === 'deposit' || t.type === 'sell' ? 'positive' : 'negative'}>{t.type === 'deposit' || t.type === 'sell' ? '+' : '−'}${formatPrice(t.amount)}</strong></li>)}</ul> : account.pending.length === 0 && <p className="account-empty">No transactions yet. Fund your account or place a trade to see it here.</p>}</div>
        <div className="account-block account-p2p-link"><h3><Users size={15}/>P2P funding</h3><p className="account-empty">Choose a listed vendor, pay them directly and send your payment reference on the separate P2P funding page.</p><Link to="/p2p-funding" className="account-secondary">Open P2P funding<ArrowUpRight size={14}/></Link></div>
      </div>
      <Dialog open={sheet !== null} onOpenChange={next => { if (!next) setSheet(null); }}><DialogContent className={`resource-dialog transfer-dialog ${sheet === 'fund' ? 'funding-dialog' : ''}`}><DialogTitle>{sheet === 'withdraw' ? 'Withdraw' : 'Select Funding Method'}</DialogTitle><DialogDescription>{sheet === 'withdraw' ? `Request a payout from your balance. Available: $${formatPrice(account.cash)}. The amount is set aside now and paid out after review.` : 'Choose a coin, send the payment to its address, then submit the amount. It shows in your transactions as waiting until Fintotac confirms it.'}</DialogDescription>
        {sheet === 'fund' ? <WalletFunding limits={account.fundingLimits}/> : <form className="transfer-form" onSubmit={e => { e.preventDefault(); submit(); }}>
          <label htmlFor="transfer-amount">Amount (USD)</label><div className="quantity-input"><input id="transfer-amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" required value={amount} disabled={withdrawMutation.isPending} onChange={e => { setAmount(e.target.value); setError(''); }}/><span>USD</span></div>
          <label htmlFor="transfer-details">Where should we send it?</label><textarea id="transfer-details" className="transfer-text" rows={3} maxLength={500} required placeholder="Bank name, account name and number, or wallet address" value={details} onChange={e => setDetails(e.target.value)}/>
          {error && <p className="practice-feedback negative" role="alert">{error}</p>}
          <button className="practice-submit" disabled={withdrawMutation.isPending}>{withdrawMutation.isPending ? 'Working…' : 'Request withdrawal'}</button>
        </form>}</DialogContent></Dialog>
    </>}
  </section>;
}
