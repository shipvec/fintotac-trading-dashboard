import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { submitCryptoFunding } from '@/lib/funding.functions';
import { validateFundingAmount } from '@/lib/funding';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, Check, Copy, Users } from 'lucide-react';
import type { CryptoCoin, FundingLimits } from '@/lib/funding';
import { formatPrice } from '@/lib/markets';

type WalletCoin = CryptoCoin;
type WalletMethod = { coin: WalletCoin; name: string; instruction: string; address: string; network: string; glyph: string; color: string };
const walletMethods: WalletMethod[] = [
  { coin: 'BTC', name: 'Bitcoin (BTC)', instruction: 'Send BTC to the address below', address: 'bc1qfkcmcwc56eknnldwr3r5hl5hhxngrel6myp4nm', network: 'Bitcoin network', glyph: '₿', color: 'bitcoin' },
  { coin: 'ETH', name: 'Ethereum (ETH)', instruction: 'Send ETH to the address below', address: '0x89F535E4c48482B557DCB9f9B3e19eFA5a71BeE8', network: 'Ethereum network', glyph: 'Ξ', color: 'ethereum' },
  { coin: 'USDT', name: 'Tether (USDT)', instruction: 'Send USDT to the address below', address: '0x89F535E4c48482B557DCB9f9B3e19eFA5a71BeE8', network: 'Ethereum (ERC20)', glyph: '₮', color: 'usdt' },
];

function WalletAddress({ coin, address }: { coin: WalletCoin; address: string }) {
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
    <div className="funding-address">
      <code data-testid={`${coin.toLowerCase()}-setup-address`}>{address}</code>
      <button type="button" className="account-secondary" aria-label={`Copy ${coin} address`} onClick={() => void copy()}>{copied ? <Check size={13}/> : <Copy size={13}/>} {copied ? 'Copied' : 'Copy'}</button>
    </div>
    <span className="sr-only" aria-live="polite">{copied ? `${coin} address copied.` : ''}</span>
    {copyError && <p className="funding-copy-error" role="alert">Couldn’t copy automatically. Select the address and copy it manually.</p>}
  </>;
}

// The member pays outside the site, then submits the amount; the balance changes only when an admin confirms the deposit.
export function WalletFunding({ limits }: { limits: FundingLimits }) {
  const [coin, setCoin] = useState<WalletCoin>('BTC');
  const [amount, setAmount] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const queryClient = useQueryClient();
  const method = walletMethods.find(item => item.coin === coin) ?? walletMethods[0];
  const send = useMutation({ mutationFn: useServerFn(submitCryptoFunding), onSuccess: async (result: { error: string | null }) => {
    if (result.error) { setError(result.error); return; }
    setError(''); setAmount(''); setTransactionId(''); setMessage('Deposit submitted. It shows in your transactions as waiting, and reaches your balance once Fintotac confirms it.');
    await queryClient.invalidateQueries({ queryKey: ['practice-account'] });
  }, onError: () => setError('The deposit didn’t go through. Please try again.') });
  const submit = () => {
    const value = Number(amount);
    const invalid = validateFundingAmount(value, limits);
    if (invalid) { setError(invalid); return; }
    setError(''); setMessage(''); send.mutate({ data: { coin, amount: value, transactionId: transactionId.trim() } });
  };
  return <form className="wallet-funding" onSubmit={e => { e.preventDefault(); submit(); }}>
    <div className="funding-method-grid" role="group" aria-label="Crypto funding method">
      {walletMethods.map(method => <article key={method.coin} className={`funding-method-card ${coin === method.coin ? 'selected' : ''}`}>
        <button type="button" className="funding-method-choice" aria-pressed={coin === method.coin} onClick={() => setCoin(method.coin)}>
          <span className={`coin small ${method.color}`} aria-hidden="true">{method.glyph}</span>
          <span><b>{method.name}</b><small>{method.instruction}</small></span>
        </button>
        <span className="funding-network">{method.network}</span>
        <WalletAddress coin={method.coin} address={method.address}/>
        <div className="funding-limits"><span>Minimum: ${formatPrice(limits.min)}</span><span>Maximum: ${formatPrice(limits.max)}</span></div>
      </article>)}
    </div>
    <div className="funding-amount-section">
      <h3>Enter Amount</h3>
      <label htmlFor="wallet-amount">Amount (USD)</label>
      <div className="funding-amount-input"><span>$</span><input id="wallet-amount" type="number" inputMode="decimal" min={limits.min} max={limits.max} step="0.01" placeholder="0.00" required disabled={send.isPending} value={amount} onChange={e => { setAmount(e.target.value); setError(''); }}/></div>
      <div className="funding-quick-amounts" role="group" aria-label="Quick amounts">{[100, 500, 1000, 5000].map(value => <button type="button" key={value} aria-pressed={amount === String(value)} className={amount === String(value) ? 'selected' : ''} onClick={() => { setAmount(String(value)); setError(''); }}>${value.toLocaleString('en-US')}</button>)}</div>
      <label htmlFor="wallet-transaction">Transaction ID <span className="field-optional">(optional, helps us find your payment)</span></label>
      <input id="wallet-transaction" className="transfer-text" maxLength={150} disabled={send.isPending} value={transactionId} onChange={e => setTransactionId(e.target.value)}/>
    </div>
    <p className="funding-inactive" role="note">Send {method?.coin} on the {method?.network} only to the address above, then submit the amount here. Sending on another network can lose your funds. Your balance changes only after Fintotac confirms the deposit.</p>
    {error && <p className="practice-feedback negative" role="alert">{error}</p>}
    {message && <p className="practice-feedback positive" role="status">{message}</p>}
    <button className="practice-submit funding-submit" disabled={send.isPending}>{send.isPending ? 'Submitting…' : 'Fund account'}</button>
    <div className="funding-p2p-link"><Users size={20}/><div><b>Prefer P2P funding?</b><p>Choose a vendor and send your payment reference on a separate page.</p></div><Link to="/p2p-funding" className="account-secondary">Open P2P funding<ArrowUpRight size={14}/></Link></div>
  </form>;
}
