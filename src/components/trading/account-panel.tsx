import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQueryClient, useSuspenseQuery, queryOptions } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from '@stripe/react-stripe-js';
import { Landmark, ArrowDownToLine, ArrowUpFromLine, Bell, Users, ReceiptText, ArrowUpRight, CreditCard, Clock, Wallet, Copy, Check, BadgeCheck, ShieldAlert } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { getP2pVendors, startPracticeAccount, getVerification } from '@/lib/practice.functions';
import { verificationLabel, canWithdraw, WITHDRAWAL_BLOCKED } from '@/lib/verification';
import { createFundingCheckout, submitP2pFunding, submitWithdrawal } from '@/lib/funding.functions';
import { MIN_TRANSFER, MAX_DEPOSIT, validateTransfer, transactionLabel } from '@/lib/practice';
import { CARD_FUNDING_DISABLED_MESSAGE, CARD_FUNDING_ENABLED, validateFundingAmount } from '@/lib/funding';
import { getStripe, getStripeEnvironment, paymentsTokenState } from '@/lib/stripe';
import { formatPrice } from '@/lib/markets';
import { practiceQuery } from './practice-panel';
import { VendorPicture } from './vendor-picture';
import { VendorChatButton, VendorChatDialog, chatUnreadQuery } from './vendor-chat';

export const vendorsQuery = queryOptions({ queryKey: ['p2p-vendors'], queryFn: () => getP2pVendors(), staleTime: 60_000 });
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

function CardCheckout({ amount, onError }: { amount: number; onError: (message: string) => void }) {
  const checkout = useServerFn(createFundingCheckout);
  const fetchClientSecret = useCallback(async () => {
    try {
      const result = await checkout({ data: { amount, origin: window.location.origin } });
      if ('error' in result) throw new Error(result.error);
      if (result.environment !== getStripeEnvironment()) throw new Error('Card funding is only available on the published site.');
      return result.clientSecret;
    } catch (error) {
      onError(error instanceof Error ? error.message : 'The payment form could not be opened.');
      throw error;
    }
  }, [amount, checkout, onError]);
  return <div className="card-checkout"><EmbeddedCheckoutProvider stripe={getStripe()} options={{ fetchClientSecret }}><EmbeddedCheckout/></EmbeddedCheckoutProvider></div>;
}

function WalletAddress({ coin, address }: { coin: 'BTC' | 'ETH' | 'USDT'; address: string }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const copy = async () => {
    setCopied(false); setCopyError(false);
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
    } catch {
      setCopyError(true);
    }
  };
  return <>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <code className="block min-w-0 break-all select-all text-foreground" data-testid={`${coin.toLowerCase()}-setup-address`}>{address}</code>
      <button type="button" className="account-secondary shrink-0" aria-label={`Copy ${coin} address`} onClick={() => void copy()}>{copied ? <Check size={13}/> : <Copy size={13}/>} {copied ? 'Copied' : 'Copy'}</button>
    </div>
    <span className="sr-only" aria-live="polite">{copied ? `${coin} address copied.` : ''}</span>
    {copyError && <p role="alert">Couldn’t copy automatically. Select the address and copy it manually.</p>}
  </>;
}

type Sheet = 'fund' | 'withdraw' | null;
export function AccountPanel({ onOpenNotifications, justFunded = false }: { onOpenNotifications: () => void; justFunded?: boolean }) {
  const { data: account } = useSuspenseQuery(practiceQuery);
  const { data: vendors } = useSuspenseQuery(vendorsQuery);
  const { data: verification } = useSuspenseQuery(verificationQuery);
  const { data: unreadChats } = useSuspenseQuery(chatUnreadQuery);
  const [chatVendorId, setChatVendorId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [method, setMethod] = useState<'card' | 'p2p' | 'wallet'>('p2p');
  const [amount, setAmount] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [reference, setReference] = useState('');
  const [details, setDetails] = useState('');
  const [payAmount, setPayAmount] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(justFunded ? 'Payment received. Your balance updates as soon as the payment is confirmed.' : '');
  const refresh = useCallback(() => queryClient.invalidateQueries({ queryKey: ['practice-account'] }), [queryClient]);
  // A card payment is confirmed a moment after the member returns, so look again a few times.
  useEffect(() => { if (!justFunded) return; const timers = [2000, 6000, 15000].map(delay => window.setTimeout(() => void refresh(), delay)); return () => timers.forEach(window.clearTimeout); }, [justFunded, refresh]);
  const start = useServerFn(startPracticeAccount);
  const p2p = useServerFn(submitP2pFunding);
  const withdraw = useServerFn(submitWithdrawal);
  const done = async (text: string) => { setMessage(text); setSheet(null); await refresh(); };
  const startMutation = useMutation({ mutationFn: start, onSuccess: refresh, onError: () => setMessage('We couldn’t open your account. Please try again.') });
  const p2pMutation = useMutation({ mutationFn: p2p, onSuccess: async result => { if (result.error) { setError(result.error); return; } await done('Funding request sent. Your balance changes once the payment is confirmed.'); }, onError: () => setError('The request didn’t go through. Please try again.') });
  const withdrawMutation = useMutation({ mutationFn: withdraw, onSuccess: async result => { if (result.error) { setError(result.error); return; } await done('Withdrawal requested. The amount is set aside until it is reviewed and paid out.'); }, onError: () => setError('The request didn’t go through. Please try again.') });
  const open = (next: Sheet) => { if (next === 'withdraw' && !canWithdraw(verification.status)) { setSheet(null); setMessage(WITHDRAWAL_BLOCKED); return; } setSheet(next); setAmount(''); setReference(''); setDetails(''); setVendorId(vendors[0]?.id ?? ''); setPayAmount(null); setError(''); setMessage(''); };
  const unread = account?.unreadNotifications ?? 0;
  const busy = p2pMutation.isPending || withdrawMutation.isPending;
  const vendor = vendors.find(v => v.id === vendorId);
  const submit = () => {
    if (sheet === 'fund' && method === 'wallet') { setError('Crypto wallet funding is not available yet. Use a P2P vendor when one is listed.'); return; }
    const value = Number(amount);
    if (sheet === 'withdraw') {
      const invalid = validateTransfer('withdrawal', value, account?.cash ?? 0);
      if (invalid) { setError(invalid); return; }
      if (details.trim().length < 5) { setError('Tell us where to send your money.'); return; }
      setError(''); withdrawMutation.mutate({ data: { amount: value, details: details.trim(), requestId: crypto.randomUUID() } }); return;
    }
    const invalid = validateFundingAmount(value);
    if (invalid) { setError(invalid); return; }
    if (method === 'card') { setError(CARD_FUNDING_DISABLED_MESSAGE); return; }
    if (!vendor) { setError('Choose a vendor.'); return; }
    if (value < vendor.minAmount || value > vendor.maxAmount) { setError(`This vendor handles $${formatPrice(vendor.minAmount)} to $${formatPrice(vendor.maxAmount)}.`); return; }
    if (reference.trim().length < 3) { setError('Enter the payment reference from your transfer.'); return; }
    setError(''); p2pMutation.mutate({ data: { vendorId: vendor.id, amount: value, reference: reference.trim() } });
  };
  return <section className="panel account-panel" id="account" aria-label="Account">
    <div className="practice-heading"><div><h2><Landmark size={19}/>Account<span className={`verify-badge ${verification.status}`} data-testid="verification-status">{verification.status === 'verified' ? <BadgeCheck size={12}/> : <ShieldAlert size={12}/>}{verificationLabel(verification.status)}</span></h2><p>Your balance, funding, withdrawals and activity.</p></div><button className="account-bell" onClick={onOpenNotifications}><Bell size={15}/>Notifications{unread > 0 && <span data-testid="unread-count">{unread}</span>}</button></div>
    {!account ? <div className="practice-intro"><div><strong>$0.00</strong><p>Open your account to fund it, withdraw and see your transactions.</p></div><button className="primary-button" disabled={startMutation.isPending} onClick={() => startMutation.mutate({})}>{startMutation.isPending ? 'Opening…' : 'Open account'}<ArrowUpRight size={16}/></button></div> : <>
      <div className="account-top"><div className="account-balance"><span>Account balance</span><strong data-testid="account-balance">${formatPrice(account.cash)}</strong><small>Available to trade or withdraw</small></div><div className="account-actions"><button className="primary-button" onClick={() => open('fund')}><ArrowDownToLine size={15}/>Fund account</button><button className="account-secondary" onClick={() => open('withdraw')}><ArrowUpFromLine size={15}/>Withdraw</button><a className="account-secondary" href="#p2p-vendors"><Users size={15}/>Get a P2P vendor</a></div></div>
      {message && <p className="practice-feedback positive" role="status">{message}</p>}
      <div className="account-grid">
        <div className="account-block"><h3><ReceiptText size={15}/>Transactions <span>Latest 20</span></h3>
          {account.pending.length > 0 && <ul className="transaction-list pending-list" aria-label="Waiting for review">{account.pending.map(p => <li key={p.id}><div><b><Clock size={11}/>{p.kind === 'funding' ? 'P2P funding awaiting confirmation' : 'Withdrawal awaiting payout'}</b><time dateTime={p.createdAt}>{when(p.createdAt)}</time></div><strong>${formatPrice(p.amount)}</strong></li>)}</ul>}
          {account.transactions.length ? <ul className="transaction-list">{account.transactions.map(t => <li key={t.id}><div><b>{transactionLabel(t.detail)}</b><time dateTime={t.createdAt}>{when(t.createdAt)}</time></div><strong className={t.type === 'deposit' || t.type === 'sell' ? 'positive' : 'negative'}>{t.type === 'deposit' || t.type === 'sell' ? '+' : '−'}${formatPrice(t.amount)}</strong></li>)}</ul> : account.pending.length === 0 && <p className="account-empty">No transactions yet. Fund your account or place a trade to see it here.</p>}</div>
        <div className="account-block" id="p2p-vendors"><h3><Users size={15}/>P2P vendors</h3>{vendors.length ? <ul className="vendor-list">{vendors.map(v => <li key={v.id}><div className="vendor-summary"><VendorPicture url={v.pictureUrl} name={v.name}/><div className="vendor-details"><b>{v.name}</b><span>{v.paymentMethods}</span><span>${formatPrice(v.minAmount)} – ${formatPrice(v.maxAmount)}</span></div></div><div className="vendor-side"><span className="vendor-contact">{v.contact}</span><VendorChatButton vendor={v} unread={unreadChats.includes(v.id) && chatVendorId !== v.id} onOpen={() => setChatVendorId(v.id)}/></div></li>)}</ul> : <p className="account-empty">No P2P vendors are listed yet. Approved vendors will appear here with their payment methods, limits and contact details, and you can chat with them.</p>}</div>
      </div>
      <VendorChatDialog vendor={vendors.find(v => v.id === chatVendorId) ?? null} onClose={() => setChatVendorId(null)}/>
      <Dialog open={sheet !== null} onOpenChange={next => { if (!next) setSheet(null); }}><DialogContent className="resource-dialog transfer-dialog"><DialogTitle>{sheet === 'withdraw' ? 'Withdraw' : 'Fund account'}</DialogTitle><DialogDescription>{sheet === 'withdraw' ? `Request a payout from your balance. Available: $${formatPrice(account.cash)}. The amount is set aside now and paid out after review.` : '\n'}</DialogDescription>
        {sheet === 'fund' && payAmount !== null ? <>{error ? <p className="practice-feedback negative" role="alert">{error}</p> : <CardCheckout amount={payAmount} onError={setError}/>}<button type="button" className="account-secondary" onClick={() => { setPayAmount(null); setError(''); }}>Change amount</button></> :
        <form className="transfer-form" onSubmit={e => { e.preventDefault(); submit(); }}>
          {sheet === 'fund' && <div className="practice-side flex-wrap" role="group" aria-label="Funding method"><button type="button" disabled aria-pressed={false} title={CARD_FUNDING_DISABLED_MESSAGE}><CreditCard size={13}/> Card (unavailable)</button><button type="button" aria-pressed={method === 'p2p'} className={method === 'p2p' ? 'selected' : ''} onClick={() => { setMethod('p2p'); setError(''); }}><Users size={13}/> P2P vendor</button><button type="button" aria-pressed={method === 'wallet'} className={method === 'wallet' ? 'selected' : ''} onClick={() => { setMethod('wallet'); setError(''); }}><Wallet size={13}/> Crypto wallet</button></div>}
          {sheet === 'fund' && method === 'wallet' && <div className="account-empty" role="status">
            <h3>{'\n'}</h3><p>{'\n'}</p>
            <p>{'\n'}</p>
            <div className="my-3 rounded-md border border-border p-3"><p><strong>BTC · Bitcoin network</strong></p><p>{'\n'}</p><WalletAddress coin="BTC" address="bc1qfkcmcwc56eknnldwr3r5hl5hhxngrel6myp4nm"/></div>
            <div className="my-3 rounded-md border border-border p-3"><p><strong>ETH </strong></p><p>{'\n'}</p><WalletAddress coin="ETH" address="0x89F535E4c48482B557DCB9f9B3e19eFA5a71BeE8"/></div>
            <div className="my-3 rounded-md border border-border p-3"><p><strong>USDT · Ethereum (ERC20)</strong></p><p>{'\n'}</p><WalletAddress coin="USDT" address="0x89F535E4c48482B557DCB9f9B3e19eFA5a71BeE8"/></div>
            <p>{'\n'}</p>
          </div>}
          {sheet === 'fund' && method === 'p2p' && (vendors.length === 0 ? <p className="account-empty">No P2P vendors are listed yet, so this option is not available.</p> : <><label htmlFor="transfer-vendor">Vendor</label><select id="transfer-vendor" value={vendorId} onChange={e => { setVendorId(e.target.value); setError(''); }}>{vendors.map(v => <option key={v.id} value={v.id}>{v.name} · {v.paymentMethods}</option>)}</select>{vendor && <p className="transfer-hint">Pay {vendor.name} directly ({vendor.contact}), then enter the amount and the reference of your payment. Your balance changes once the payment is confirmed.</p>}</>)}
          {!(sheet === 'fund' && (method === 'wallet' || (method === 'p2p' && vendors.length === 0))) && <><label htmlFor="transfer-amount">Amount (USD)</label><div className="quantity-input"><input id="transfer-amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" required value={amount} disabled={busy} onChange={e => { setAmount(e.target.value); setError(''); }}/><span>USD</span></div></>}
          {sheet === 'fund' && method === 'p2p' && vendors.length > 0 && <><label htmlFor="transfer-reference">Payment reference</label><input id="transfer-reference" className="transfer-text" maxLength={200} required value={reference} onChange={e => { setReference(e.target.value); setError(''); }}/></>}
          {sheet === 'withdraw' && <><label htmlFor="transfer-details">Where should we send it?</label><textarea id="transfer-details" className="transfer-text" rows={3} maxLength={500} required placeholder="Bank name, account name and number, or wallet address" value={details} onChange={e => { setDetails(e.target.value); setError(''); }}/></>}
          {error && <p className="practice-feedback negative" role="alert">{error}</p>}
          {!(sheet === 'fund' && (method === 'wallet' || (method === 'p2p' && vendors.length === 0))) && <button className="practice-submit" disabled={busy}>{busy ? 'Working…' : sheet === 'withdraw' ? 'Request withdrawal' : method === 'card' ? 'Continue to payment' : 'Send funding request'}</button>}
        </form>}</DialogContent></Dialog>
    </>}
  </section>;
}
