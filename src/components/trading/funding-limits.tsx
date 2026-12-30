import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { setFundingLimits } from '@/lib/funding.functions';
import { validateFundingLimits } from '@/lib/funding';
import type { FundingLimits } from '@/lib/funding';

// Admin box for the smallest and largest amount a member may deposit at once.
export function FundingLimitsForm({ limits }: { limits: FundingLimits }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<{ min: string; max: string } | null>(null);
  const [notice, setNotice] = useState('');
  const shown = draft ?? { min: String(limits.min), max: String(limits.max) };
  const min = Number(shown.min); const max = Number(shown.max);
  const invalid = shown.min.trim() === '' || shown.max.trim() === '' ? 'Enter both a minimum and a maximum.' : validateFundingLimits(min, max);
  const save = useMutation({ mutationFn: useServerFn(setFundingLimits), onSuccess: async (result: { error: string | null }) => {
    setNotice(result.error ?? 'Funding limits saved.');
    if (!result.error) setDraft(null);
    await Promise.all(['review-queue', 'practice-account'].map(key => queryClient.invalidateQueries({ queryKey: [key] })));
  }, onError: () => setNotice('The limits could not be saved. Please try again.') });
  return <section className="panel"><h2>Funding limits</h2><p className="approvals-lead">The smallest and largest amount a member can deposit at once. A P2P vendor’s own range still applies inside these limits.</p>
    <form className="review-actions limit-form" onSubmit={e => { e.preventDefault(); if (!invalid) save.mutate({ data: { min, max } }); }}>
      <label className="profit-field">Minimum $<input type="number" inputMode="decimal" min="0.01" step="0.01" value={shown.min} disabled={save.isPending} onChange={e => { setDraft({ ...shown, min: e.target.value }); setNotice(''); }}/></label>
      <label className="profit-field">Maximum $<input type="number" inputMode="decimal" min="0.01" step="0.01" value={shown.max} disabled={save.isPending} onChange={e => { setDraft({ ...shown, max: e.target.value }); setNotice(''); }}/></label>
      <button className="primary-button" disabled={save.isPending || Boolean(invalid) || draft === null}>{save.isPending ? 'Saving…' : 'Save funding limits'}</button>
      {draft !== null && invalid && <span>{invalid}</span>}
    </form>
    {notice && <p className="practice-feedback positive" role="status">{notice}</p>}
  </section>;
}
