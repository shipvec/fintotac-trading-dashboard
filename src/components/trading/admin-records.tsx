import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { adjustMemberBalance, setMemberVerification } from '@/lib/funding.functions';
import { VERIFICATION_STATUSES, toVerificationStatus, verificationLabel } from '@/lib/verification';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { adjustmentSchema } from '@/lib/admin';
import type { AdminMember } from '@/lib/admin';
import type { getAdminRecords } from '@/lib/funding.functions';
import { formatPrice } from '@/lib/markets';
import { transactionLabel } from '@/lib/practice';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';

type Records = Extract<Awaited<ReturnType<typeof getAdminRecords>>, { allowed: true }>;
const date = (iso: string) => new Date(iso).toLocaleString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' UTC';
export function AdminRecords({ data, section }: { data: Records; section: 'members' | 'transactions' | 'messages' }) {
  const [member, setMember] = useState<AdminMember | null>(null);
  const [direction, setDirection] = useState('add');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [requestId, setRequestId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [notice, setNotice] = useState('');
  const client = useQueryClient();
  const adjust = useServerFn(adjustMemberBalance);
  const save = useMutation({ mutationFn: adjust, onSuccess: async result => {
    if (result.error) { setNotice(result.error); return; }
    setMember(null); setNotice('Balance adjustment saved and recorded.');
    await Promise.all(['admin-records', 'practice-account', 'account-transactions', 'account-notifications', 'review-queue'].map(key => client.invalidateQueries({ queryKey: [key] })));
  }, onError: () => setNotice('Couldn’t confirm the adjustment. Retry without changing the details to avoid duplicate changes.') });
  const verify = useServerFn(setMemberVerification);
  const verifyMutation = useMutation({ mutationFn: verify, onSuccess: async result => {
    setNotice(result.error ?? 'Verification status saved. The member now sees it on their dashboard.');
    await Promise.all(['admin-records', 'verification', 'practice-account'].map(key => client.invalidateQueries({ queryKey: [key] })));
  }, onError: () => setNotice('The verification status could not be saved. Try again.') });
  const open = (m: AdminMember) => { setMember(m); setAmount(''); setReason(''); setDirection('add'); setRequestId(crypto.randomUUID()); setConfirmed(false); setNotice(''); };
  const changed = () => { setRequestId(crypto.randomUUID()); setConfirmed(false); };
  const signed = Number(amount) * (direction === 'remove' ? -1 : 1);
  return <>
    {notice && <p role="status" className="practice-feedback">{notice}</p>}
    {section === 'members' && <ul className="review-list">{data.members.map(m => <li key={m.id}><div><b>{m.name}</b><span>{m.email ?? 'No email'}</span><span>Joined {date(m.joined)}</span></div><div className="review-actions">{m.has_profile ? <Select value={toVerificationStatus(m.verification)} disabled={verifyMutation.isPending} onValueChange={value => verifyMutation.mutate({ data: { userId: m.id, status: toVerificationStatus(value) } })}><SelectTrigger className="w-36" aria-label={`Verification for ${m.email ?? m.name}`}><SelectValue/></SelectTrigger><SelectContent>{VERIFICATION_STATUSES.map(status => <SelectItem key={status} value={status}>{verificationLabel(status)}</SelectItem>)}</SelectContent></Select> : <span className={`verify-badge ${toVerificationStatus(m.verification)}`}>{verificationLabel(toVerificationStatus(m.verification))}</span>}<b>${formatPrice(m.balance)}</b><button className="account-secondary" disabled={!m.account_id} aria-label={`Adjust balance for ${m.email ?? m.name}`} onClick={() => open(m)}>Adjust balance</button>{!m.account_id && <span>Account not opened</span>}</div></li>)}</ul>}
    {section === 'transactions' && <ul className="review-list">{data.transactions.map(t => <li key={`${t.kind}-${t.id}`}><div><b>{t.member} · {t.email ?? 'No email'}</b><span>{t.kind} · {t.status}</span><span className="review-details">{transactionLabel(t.detail)}</span><time dateTime={t.created_at}>{date(t.created_at)}</time></div><b>${formatPrice(t.amount)}</b></li>)}</ul>}
    {section === 'messages' && <ul className="review-list">{data.messages.map(m => <li key={m.id}><div><b>{m.name} · {m.email}</b><p className="admin-message">{m.message}</p><time dateTime={m.created_at}>{date(m.created_at)}</time><a className="approvals-back" href={`mailto:${m.email}`}>Reply by email</a></div></li>)}</ul>}
    {data.total === 0 && <p className="account-empty">No {section} yet.</p>}
    <Dialog open={!!member} onOpenChange={value => { if (!value && !save.isPending) setMember(null); }}><DialogContent className="trading-dialog"><DialogTitle>Adjust member balance</DialogTitle><DialogDescription>This changes the member’s USD balance, not an external payment. The admin, reason and before-and-after balances are recorded.</DialogDescription>
      {member && <form className="transfer-form" onSubmit={e => {
        e.preventDefault();
        const parsed = adjustmentSchema.safeParse({ accountId: member.account_id, requestId, amount: signed, reason });
        if (!parsed.success) { setNotice(parsed.error.issues[0]?.message ?? 'Check the details.'); return; }
        if (!confirmed) { setConfirmed(true); return; }
        save.mutate({ data: parsed.data });
      }}><b>{member.name} · {member.email}</b><p>Available balance: ${formatPrice(member.balance)}</p>
        <div className="fund-methods"><button type="button" className={direction === 'add' ? 'active' : ''} disabled={save.isPending} onClick={() => { setDirection('add'); changed(); }}>Add money</button><button type="button" className={direction === 'remove' ? 'active' : ''} disabled={save.isPending} onClick={() => { setDirection('remove'); changed(); }}>Remove money</button></div>
        <label htmlFor="adjust-amount">Amount (USD)</label><input id="adjust-amount" className="transfer-text" type="number" min="0.01" step="0.01" required disabled={save.isPending} value={amount} onChange={e => { setAmount(e.target.value); changed(); }}/>
        <label htmlFor="adjust-reason">Reason</label><textarea id="adjust-reason" className="transfer-text" required maxLength={500} disabled={save.isPending} value={reason} onChange={e => { setReason(e.target.value); changed(); }}/>
        {confirmed && <p className="transfer-hint">Confirm {direction === 'add' ? 'adding' : 'removing'} ${formatPrice(Number(amount))}. Estimated new balance: ${formatPrice(member.balance + signed)}. The current balance is checked again when saved.</p>}
        {notice && <p role="alert">{notice}</p>}
        <button className="practice-submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : confirmed ? 'Confirm adjustment' : 'Review adjustment'}</button>
      </form>}
    </DialogContent></Dialog>
  </>;
}