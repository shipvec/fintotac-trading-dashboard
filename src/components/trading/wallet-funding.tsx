import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, Check, Copy, Users } from 'lucide-react';
import { MAX_DEPOSIT, MIN_TRANSFER } from '@/lib/practice';

type WalletCoin = 'BTC' | 'ETH' | 'USDT';
type WalletMethod = { coin: WalletCoin; name: string; instruction: string; address: string; network: string; glyph: string; color: string };
const walletMethods: WalletMethod[] = [
  { coin: 'BTC', name: 'Bitcoin (BTC)', instruction: 'Send BTC to the address below', address: 'bc1qfkcmcwc56eknnldwr3r5hl5hhxngrel6myp4nm', network: 'Bitcoin network', glyph: '₿', color: 'bitcoin' },
  { coin: 'ETH', name: 'Ethereum (ETH)', instruction: 'Send ETH to the address below', address: '0x89F535E4c48482B557DCB9f9B3e19eFA5a71BeE8', network: 'Network not confirmed', glyph: 'Ξ', color: 'ethereum' },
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

// Presentation only: wallet deposits stay inactive until payment confirmation is configured.
export function WalletFunding() {
  const [coin, setCoin] = useState<WalletCoin>('BTC');
  const [amount, setAmount] = useState('');
  return <div className="wallet-funding">
    <div className="funding-method-grid" role="group" aria-label="Crypto funding method">
      {walletMethods.map(method => <article key={method.coin} className={`funding-method-card ${coin === method.coin ? 'selected' : ''}`}>
        <button type="button" className="funding-method-choice" aria-pressed={coin === method.coin} onClick={() => setCoin(method.coin)}>
          <span className={`coin small ${method.color}`} aria-hidden="true">{method.glyph}</span>
          <span><b>{method.name}</b><small>{method.instruction}</small></span>
        </button>
        <span className="funding-network">{method.network}</span>
        <WalletAddress coin={method.coin} address={method.address}/>
        <div className="funding-limits"><span>Minimum: ${MIN_TRANSFER.toLocaleString('en-US')}</span><span>Maximum: ${MAX_DEPOSIT.toLocaleString('en-US')}</span></div>
      </article>)}
    </div>
    <div className="funding-amount-section">
      <h3>Enter Amount</h3>
      <label htmlFor="wallet-amount">Amount (USD)</label>
      <div className="funding-amount-input"><span>$</span><input id="wallet-amount" type="number" inputMode="decimal" min={MIN_TRANSFER} max={MAX_DEPOSIT} step="0.01" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)}/></div>
      <div className="funding-quick-amounts" role="group" aria-label="Quick amounts">{[100, 500, 1000, 5000].map(value => <button type="button" key={value} aria-pressed={amount === String(value)} className={amount === String(value) ? 'selected' : ''} onClick={() => setAmount(String(value))}>${value.toLocaleString('en-US')}</button>)}</div>
    </div>
    <p className="funding-inactive" role="note">Crypto wallet funding is not active yet. These addresses are for reference only; do not send funds until Fintotac confirms wallet deposits are active. No wallet payment can be submitted or credited here yet.</p>
    <button type="button" className="practice-submit funding-submit" disabled title="Crypto wallet funding is not active yet">Fund account</button>
    <div className="funding-p2p-link"><Users size={20}/><div><b>Prefer P2P funding?</b><p>Choose a vendor and send your payment reference on a separate page.</p></div><Link to="/p2p-funding" className="account-secondary">Open P2P funding<ArrowUpRight size={14}/></Link></div>
  </div>;
}
