import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, ArrowUpRight, Landmark, Users } from 'lucide-react';
import { getP2pVendors, startPracticeAccount } from '@/lib/practice.functions';
import { submitP2pFunding } from '@/lib/funding.functions';
import { validateFundingAmount } from '@/lib/funding';
import { formatPrice } from '@/lib/markets';
import { practiceQuery } from './practice-panel';
import { VendorPicture } from './vendor-picture';
import { VendorChatButton, VendorChatDialog, chatUnreadQuery } from './vendor-chat';

export const vendorsQuery = queryOptions({ queryKey: ['p2p-vendors'], queryFn: () => getP2pVendors(), staleTime: 60_000 });

export function P2pFundingPage() {
  const { data: account } = useSuspenseQuery(practiceQuery);
  const { data: vendors } = useSuspenseQuery(vendorsQuery);
  const { data: unreadChats } = useSuspenseQuery(chatUnreadQuery);
  const queryClient = useQueryClient();
  const [vendorId, setVendorId] = useState('');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [chatVendorId, setChatVendorId] = useState<string | null>(null);
  const p2p = useServerFn(submitP2pFunding);
  const start = useServerFn(startPracticeAccount);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['practice-account'] });
  const startMutation = useMutation({ mutationFn: start, onSuccess: refresh, onError: () => setMessage('We couldn’t open your account. Please try again.') });
  const p2pMutation = useMutation({ mutationFn: p2p, onSuccess: async result => {
    if (result.error) { setError(result.error); return; }
    setError(''); setAmount(''); setReference(''); setMessage('Funding request sent. Your balance changes once the payment is confirmed.'); await refresh();
  }, onError: () => setError('The request didn’t go through. Please try again.') });
  const vendor = vendors.find(item => item.id === vendorId) ?? vendors[0] ?? null;
  const submit = () => {
    const value = Number(amount);
    const invalid = validateFundingAmount(value, account?.fundingLimits);
    if (invalid) { setError(invalid); return; }
    if (!vendor) { setError('Choose a vendor.'); return; }
    if (value < vendor.minAmount || value > vendor.maxAmount) { setError(`This vendor handles $${formatPrice(vendor.minAmount)} to $${formatPrice(vendor.maxAmount)}.`); return; }
    if (reference.trim().length < 3) { setError('Enter the payment reference from your transfer.'); return; }
    setError(''); setMessage(''); p2pMutation.mutate({ data: { vendorId: vendor.id, amount: value, reference: reference.trim() } });
  };
  return <div className="approvals p2p-page">
    <Link to="/dashboard" className="approvals-back"><ArrowLeft size={14}/>Dashboard</Link>
    <h1>P2P funding</h1>
    <p className="approvals-lead">Choose a listed vendor, pay them directly, then send your payment reference for confirmation.</p>
    {account ? <section className="panel p2p-account-strip"><div><span>Available balance</span><strong>${formatPrice(account.cash)}</strong></div><Link to="/dashboard" className="account-secondary">Back to account<ArrowUpRight size={14}/></Link></section> : <section className="panel p2p-account-strip"><div><span>Account balance</span><strong>$0.00</strong><p>Open your account before sending a funding request.</p></div><button className="primary-button" disabled={startMutation.isPending} onClick={() => startMutation.mutate({})}>{startMutation.isPending ? 'Opening…' : 'Open account'}<ArrowUpRight size={16}/></button></section>}
    {message && <p className="practice-feedback positive" role="status">{message}</p>}
    <div className="p2p-grid">
      <section className="panel p2p-request-panel"><h2><Landmark size={17}/>Send a funding request</h2><p className="panel-subtitle">Your balance changes only after Fintotac confirms the payment.</p>
        {account ? <form className="transfer-form" onSubmit={e => { e.preventDefault(); submit(); }}>
          <label htmlFor="p2p-vendor">Vendor</label>
          <select id="p2p-vendor" value={vendor?.id ?? ''} disabled={!vendors.length || p2pMutation.isPending} onChange={e => { setVendorId(e.target.value); setError(''); }}>
            {vendors.length === 0 ? <option value="">No vendors listed</option> : vendors.map(item => <option key={item.id} value={item.id}>{item.name} · {item.paymentMethods}</option>)}
          </select>
          {vendor && <p className="transfer-hint">Pay {vendor.name} directly ({vendor.contact}), then enter the amount and reference of your payment.</p>}
          <label htmlFor="p2p-amount">Amount (USD)</label><p className="transfer-hint" data-testid="funding-limits">Deposits from ${formatPrice(account.fundingLimits.min)} to ${formatPrice(account.fundingLimits.max)}; each vendor also has its own range.</p><div className="quantity-input"><input id="p2p-amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" required value={amount} disabled={p2pMutation.isPending} onChange={e => { setAmount(e.target.value); setError(''); }}/><span>USD</span></div>
          <label htmlFor="p2p-reference">Payment reference</label><input id="p2p-reference" className="transfer-text" maxLength={200} required value={reference} disabled={p2pMutation.isPending} onChange={e => { setReference(e.target.value); setError(''); }}/>
          {error && <p className="practice-feedback negative" role="alert">{error}</p>}
          <button className="practice-submit" disabled={p2pMutation.isPending || !vendor}>{p2pMutation.isPending ? 'Working…' : 'Send funding request'}</button>
        </form> : <p className="account-empty">Open your account above, then return here to choose a vendor.</p>}
      </section>
      <section className="panel p2p-vendors-panel"><h2><Users size={17}/>P2P vendors <span className="count-badge">{vendors.length}</span></h2><p className="panel-subtitle">Vendor payment methods, limits, contact details and chat.</p>
        {vendors.length ? <ul className="vendor-list p2p-vendor-list">{vendors.map(item => <li key={item.id} className={vendor?.id === item.id ? 'selected' : ''}><div className="vendor-summary"><VendorPicture url={item.pictureUrl} name={item.name}/><div className="vendor-details"><b>{item.name}</b><span>{item.paymentMethods}</span><span>${formatPrice(item.minAmount)} – ${formatPrice(item.maxAmount)}</span></div></div><div className="vendor-side"><span className="vendor-contact">{item.contact}</span><div className="p2p-vendor-actions"><button type="button" className="account-secondary" aria-pressed={vendor?.id === item.id} onClick={() => { setVendorId(item.id); setError(''); }}>{vendor?.id === item.id ? 'Selected' : 'Use vendor'}</button><VendorChatButton vendor={item} unread={unreadChats.includes(item.id) && chatVendorId !== item.id} onOpen={() => setChatVendorId(item.id)}/></div></div></li>)}</ul> : <p className="account-empty">No P2P vendors are listed yet. Approved vendors will appear here with their payment methods, limits and contact details, and you can chat with them.</p>}
      </section>
    </div>
    <VendorChatDialog vendor={vendors.find(item => item.id === chatVendorId) ?? null} onClose={() => setChatVendorId(null)}/>
  </div>;
}
