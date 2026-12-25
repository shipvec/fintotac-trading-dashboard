import { useState } from 'react';
import { useMutation, useQueryClient, useSuspenseQuery, queryOptions } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Landmark, ArrowDownToLine, ArrowUpFromLine, Bell, Users, ReceiptText, ArrowUpRight } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { getP2pVendors, startPracticeAccount, transferPracticeFunds } from '@/lib/practice.functions';
import { MIN_TRANSFER, MAX_DEPOSIT, validateTransfer } from '@/lib/practice';
import { formatPrice } from '@/lib/markets';
import { practiceQuery } from './practice-panel';

export const vendorsQuery = queryOptions({ queryKey: ['p2p-vendors'], queryFn: () => getP2pVendors(), staleTime: 60_000 });
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function NotificationList() {
  const { data: account } = useSuspenseQuery(practiceQuery);
  const items = account?.notifications ?? [];
  if (items.length === 0) return <div className="notifications-empty"><Bell size={32}/><p>No notifications yet. Account activity will appear here.</p></div>;
  return <ul className="notification-list">{items.map(n => <li key={n.id} className={n.unread ? 'unread' : ''}><b>{n.title}</b><p>{n.body}</p><time dateTime={n.createdAt}>{when(n.createdAt)}</time></li>)}</ul>;
}

export function AccountPanel({ onOpenNotifications }: { onOpenNotifications: () => void }) {
  const { data: account } = useSuspenseQuery(practiceQuery);
  const { data: vendors } = useSuspenseQuery(vendorsQuery);
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<'deposit' | 'withdrawal' | null>(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const start = useServerFn(startPracticeAccount);
  const transfer = useServerFn(transferPracticeFunds);
  const startMutation = useMutation({ mutationFn: start, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['practice-account'] }), onError: () => setMessage('We couldn’t open your account. Please try again.') });
  const transferMutation = useMutation({ mutationFn: transfer, onSuccess: async (result, variables) => { if (result.error) { setError(result.error); return; } setMessage(`$${formatPrice(variables.data.amount)} ${variables.data.kind === 'deposit' ? 'added to' : 'withdrawn from'} your account.`); setKind(null); setAmount(''); await queryClient.invalidateQueries({ queryKey: ['practice-account'] }); }, onError: () => setError('The transfer didn’t go through. Please try again.') });
  const open = (next: 'deposit' | 'withdrawal') => { setKind(next); setAmount(''); setError(''); setMessage(''); };
  const unread = account?.unreadNotifications ?? 0;
  return <section className="panel account-panel" id="account" aria-label="Account">
    <div className="practice-heading"><div><h2><Landmark size={19}/>Account</h2><p>Your balance, funding, withdrawals and activity.</p></div><button className="account-bell" onClick={onOpenNotifications}><Bell size={15}/>Notifications{unread > 0 && <span data-testid="unread-count">{unread}</span>}</button></div>
    {!account ? <div className="practice-intro"><div><strong>$0.00</strong><p>Open your account to fund it, withdraw and see your transactions.</p></div><button className="primary-button" disabled={startMutation.isPending} onClick={() => startMutation.mutate({})}>{startMutation.isPending ? 'Opening…' : 'Open account'}<ArrowUpRight size={16}/></button></div> : <>
      <div className="account-top"><div className="account-balance"><span>Account balance</span><strong data-testid="account-balance">${formatPrice(account.cash)}</strong><small>Simulated funds available to trade or withdraw</small></div><div className="account-actions"><button className="primary-button" onClick={() => open('deposit')}><ArrowDownToLine size={15}/>Fund account</button><button className="account-secondary" onClick={() => open('withdrawal')}><ArrowUpFromLine size={15}/>Withdraw</button><a className="account-secondary" href="#p2p-vendors"><Users size={15}/>Get a P2P vendor</a></div></div>
      {message && <p className="practice-feedback positive" role="status">{message}</p>}
      <div className="account-grid">
        <div className="account-block"><h3><ReceiptText size={15}/>Transactions <span>Latest 20</span></h3>{account.transactions.length ? <ul className="transaction-list">{account.transactions.map(t => <li key={t.id}><div><b>{t.detail}</b><time dateTime={t.createdAt}>{when(t.createdAt)}</time></div><strong className={t.type === 'deposit' || t.type === 'sell' ? 'positive' : 'negative'}>{t.type === 'deposit' || t.type === 'sell' ? '+' : '−'}${formatPrice(t.amount)}</strong></li>)}</ul> : <p className="account-empty">No transactions yet. Fund your account or place a trade to see it here.</p>}</div>
        <div className="account-block" id="p2p-vendors"><h3><Users size={15}/>P2P vendors</h3>{vendors.length ? <ul className="vendor-list">{vendors.map(v => <li key={v.id}><div><b>{v.name}</b><span>{v.paymentMethods}</span><span>${formatPrice(v.minAmount)} – ${formatPrice(v.maxAmount)}</span></div><span className="vendor-contact">{v.contact}</span></li>)}</ul> : <p className="account-empty">No P2P vendors are listed yet. Approved vendors will appear here with their payment methods, limits and contact details.</p>}</div>
      </div>
      <Dialog open={kind !== null} onOpenChange={next => { if (!next) setKind(null); }}><DialogContent className="resource-dialog"><DialogTitle>{kind === 'withdrawal' ? 'Withdraw' : 'Fund account'}</DialogTitle><DialogDescription>{kind === 'withdrawal' ? `Take simulated funds out of your balance. Available: $${formatPrice(account.cash)}. No real money is paid out.` : `Add simulated funds to your balance, from $${MIN_TRANSFER} to $${MAX_DEPOSIT.toLocaleString('en-US')} at a time. No real payment is taken.`}</DialogDescription>
        <form className="transfer-form" onSubmit={e => { e.preventDefault(); if (!kind) return; const value = Number(amount); const invalid = validateTransfer(kind, value, account.cash); if (invalid) { setError(invalid); return; } setError(''); transferMutation.mutate({ data: { kind, amount: value, transferId: crypto.randomUUID() } }); }}>
          <label htmlFor="transfer-amount">Amount (USD)</label><div className="quantity-input"><input id="transfer-amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" required value={amount} disabled={transferMutation.isPending} onChange={e => { setAmount(e.target.value); setError(''); }}/><span>USD</span></div>
          {error && <p className="practice-feedback negative" role="alert">{error}</p>}
          <button className="practice-submit" disabled={transferMutation.isPending}>{transferMutation.isPending ? 'Working…' : kind === 'withdrawal' ? 'Confirm withdrawal' : 'Add funds'}</button>
        </form></DialogContent></Dialog>
    </>}
  </section>;
}
