import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, ImagePlus, ShieldCheck, X } from 'lucide-react';
import { z } from 'zod';
import { getReviewQueue, decideFunding, decideWithdrawal, createVendor, toggleVendor, getAdminRecords } from '@/lib/funding.functions';
import { formatPrice } from '@/lib/markets';
import { adminSection, adminPage } from '@/lib/admin';
import { AdminRecords } from '@/components/trading/admin-records';
import { VendorPicture } from '@/components/trading/vendor-picture';
import { AdminChats, adminChatsQuery } from '@/components/trading/vendor-chat';
import { DirectionReview } from '@/components/trading/direction-review';
import { FundingLimitsForm } from '@/components/trading/funding-limits';
import { useAuthUser } from '@/hooks/use-auth';
import { supabase } from '@/integrations/supabase/client';
import { makeVendorPicturePath, VENDOR_PICTURE_ACCEPT, VENDOR_PICTURE_BUCKET, vendorPictureError } from '@/lib/vendor-pictures';
import { socialImageMeta } from '@/lib/brand';

const reviewQuery = queryOptions({ queryKey: ['review-queue'], queryFn: () => getReviewQueue(), staleTime: 0 });
const recordsQuery = (section: string, page: number) => queryOptions({ queryKey: ['admin-records', adminSection(section), adminPage(page)], queryFn: () => getAdminRecords({ data: { section: adminSection(section), page: adminPage(page) } }), staleTime: 0 });
export const Route = createFileRoute('/_authenticated/admin')({
  validateSearch: z.object({ section: z.string().default('members').catch('members'), page: z.number().default(1).catch(1) }),
  loaderDeps: ({ search }) => ({ section: search.section, page: search.page }),
  loader: async ({ context, deps }) => { await Promise.all([context.queryClient.ensureQueryData(reviewQuery), context.queryClient.ensureQueryData(adminChatsQuery), context.queryClient.ensureQueryData(recordsQuery(deps.section, deps.page))]); },
  head: () => ({ meta: [{ title: 'Admin — Fintotac' }, { name: 'description', content: 'Manage members, transactions, contact messages, balances, approvals, P2P vendors and vendor chats.' }, { name: 'robots', content: 'noindex' }, { property: 'og:title', content: 'Admin — Fintotac' }, { property: 'og:description', content: 'Manage members, transactions, contact messages, balances, approvals, P2P vendors and vendor chats.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }, ...socialImageMeta] }),
  errorComponent: ({ reset }) => <div className="empty-state"><h1>Admin couldn’t load</h1><p>Check your connection and try again.</p><button onClick={reset}>Try again</button></div>,
  notFoundComponent: () => <div className="empty-state"><h1>Page not found</h1><Link to="/dashboard">Back to dashboard</Link></div>,
  component: Approvals,
});
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
function Approvals() {
  const { data } = useSuspenseQuery(reviewQuery);
  const search = Route.useSearch();
  const section = adminSection(search.section);
  const page = adminPage(search.page);
  const { data: records } = useSuspenseQuery(recordsQuery(section, page));
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState('');
  const { data: user } = useAuthUser();
  const [picture, setPicture] = useState<File | null>(null);
  const [picturePreview, setPicturePreview] = useState<string | null>(null);
  const pictureInput = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (picturePreview) URL.revokeObjectURL(picturePreview); }, [picturePreview]);
  const [vendor, setVendor] = useState({ name: '', paymentMethods: '', minAmount: '10', maxAmount: '1000', contact: '' });
  const refresh = async (result: { error: string | null }) => { setNotice(result.error ?? 'Saved.'); await Promise.all([queryClient.invalidateQueries({ queryKey: ['review-queue'] }), queryClient.invalidateQueries({ queryKey: ['p2p-vendors'] }), queryClient.invalidateQueries({ queryKey: ['admin-records'] }), queryClient.invalidateQueries({ queryKey: ['practice-account'] })]); };
  const fail = () => setNotice('That didn’t go through. Please try again.');
  const funding = useMutation({ mutationFn: useServerFn(decideFunding), onSuccess: refresh, onError: fail });
  const withdrawal = useMutation({ mutationFn: useServerFn(decideWithdrawal), onSuccess: refresh, onError: fail });
  const saveVendor = useServerFn(createVendor);
  const addVendor = useMutation({ mutationFn: async (input: { name: string; paymentMethods: string; minAmount: number; maxAmount: number; contact: string }) => {
    let picturePath: string | null = null;
    try {
      if (picture) {
        const invalid = vendorPictureError(picture);
        if (invalid) return { error: invalid };
        if (!user) return { error: 'Your sign-in has expired. Log in again before adding a vendor.' };
        picturePath = makeVendorPicturePath(user.id, picture, crypto.randomUUID());
        const uploaded = await supabase.storage.from(VENDOR_PICTURE_BUCKET).upload(picturePath, picture, { contentType: picture.type, cacheControl: '3600', upsert: false });
        if (uploaded.error) return { error: 'The picture could not be uploaded. Try a different image.' };
      }
      const result = await saveVendor({ data: { ...input, picturePath } });
      if (result.error && picturePath) await supabase.storage.from(VENDOR_PICTURE_BUCKET).remove([picturePath]);
      return result;
    } catch (error) {
      if (picturePath) await supabase.storage.from(VENDOR_PICTURE_BUCKET).remove([picturePath]);
      throw error;
    }
  }, onSuccess: async result => { if (!result.error) { setVendor({ name: '', paymentMethods: '', minAmount: '10', maxAmount: '1000', contact: '' }); setPicture(null); setPicturePreview(null); if (pictureInput.current) pictureInput.current.value = ''; } await refresh(result); }, onError: () => setNotice('The vendor could not be added. Check the details and picture, then try again.') });
  const choosePicture = (file: File | null) => {
    const invalid = vendorPictureError(file);
    if (invalid) { setNotice(invalid); setPicture(null); setPicturePreview(null); if (pictureInput.current) pictureInput.current.value = ''; return; }
    setNotice(''); setPicture(file); setPicturePreview(file ? URL.createObjectURL(file) : null);
  };
  const toggle = useMutation({ mutationFn: useServerFn(toggleVendor), onSuccess: refresh, onError: fail });
  const busy = funding.isPending || withdrawal.isPending || toggle.isPending;
  if (!data.allowed || !records.allowed) return <div className="empty-state"><ShieldCheck size={26}/><h1>This page is for admins</h1><p>Your account can’t view member records or manage balances, chats and approvals.</p><Link to="/dashboard">Back to dashboard</Link></div>;
  return <div className="approvals admin-dashboard"><Link to="/dashboard" className="approvals-back"><ArrowLeft size={14}/>Dashboard</Link><h1>Admin</h1><p className="approvals-lead">Member management, account activity and payment reviews.</p>
    <nav className="admin-tabs" aria-label="Admin sections">{[['members', 'Members'], ['transactions', 'All transactions'], ['messages', 'Contact messages']].map(([key, label]) => <Link key={key} to="/admin" search={{ section: key ?? 'members', page: 1 }} className={section === key ? 'active' : ''}>{label}</Link>)}<a href="#admin-chats">P2P chats</a><a href="#admin-approvals">Approvals & vendors</a></nav>
    <section className="panel"><h2>{section === 'members' ? 'Members' : section === 'transactions' ? 'All transactions' : 'Contact messages'} <span className="count-badge">{records.total}</span></h2><AdminRecords key={section + page} data={records} section={section}/><div className="admin-pagination"><span>Page {page} · {records.total} records</span>{page > 1 && <Link to="/admin" search={{ section, page: page - 1 }}>Previous</Link>}{page * 25 < records.total && <Link to="/admin" search={{ section, page: page + 1 }}>Next</Link>}</div></section>
    <AdminChats/>
    <h2 id="admin-approvals">Approvals & vendors</h2><p className="approvals-lead">Confirm a deposit only after you have seen the money arrive. Mark a withdrawal paid only after you have sent it.</p>
    {notice && <p className="practice-feedback positive" role="status">{notice}</p>}
    <DirectionReview/>
    <FundingLimitsForm limits={data.fundingLimits}/>
    <section className="panel"><h2>Deposits to confirm <span className="count-badge">{data.funding.length}</span></h2>{data.funding.length ? <ul className="review-list">{data.funding.map(f => <li key={f.id}><div><b>{f.member} · ${formatPrice(f.amount)}</b><span>{f.vendor} · {f.reference}</span><time dateTime={f.createdAt}>{when(f.createdAt)}</time></div><div className="review-actions"><button className="primary-button" disabled={busy} onClick={() => funding.mutate({ data: { id: f.id, approve: true } })}>Confirm</button><button className="account-secondary" disabled={busy} onClick={() => funding.mutate({ data: { id: f.id, approve: false } })}>Reject</button></div></li>)}</ul> : <p className="account-empty">Nothing waiting.</p>}</section>
    <section className="panel"><h2>Withdrawals to pay <span className="count-badge">{data.withdrawals.length}</span></h2>{data.withdrawals.length ? <ul className="review-list">{data.withdrawals.map(w => <li key={w.id}><div><b>{w.member} · ${formatPrice(w.amount)}</b><span className="review-details">{w.details}</span><time dateTime={w.createdAt}>{when(w.createdAt)}</time></div><div className="review-actions"><button className="primary-button" disabled={busy} onClick={() => withdrawal.mutate({ data: { id: w.id, paid: true } })}>Mark paid</button><button className="account-secondary" disabled={busy} onClick={() => withdrawal.mutate({ data: { id: w.id, paid: false } })}>Reject and return</button></div></li>)}</ul> : <p className="account-empty">Nothing waiting.</p>}</section>
    <section className="panel"><h2>P2P vendors <span className="count-badge">{data.vendors.length}</span></h2>{data.vendors.length > 0 && <ul className="review-list">{data.vendors.map(v => <li key={v.id}><div className="vendor-summary"><VendorPicture url={v.pictureUrl} name={v.name}/><div className="vendor-details"><b>{v.name}{!v.active && ' (hidden)'}</b><span>{v.paymentMethods} · ${formatPrice(v.minAmount)} – ${formatPrice(v.maxAmount)}</span><span>{v.contact}</span></div></div><div className="review-actions"><button className="account-secondary" disabled={busy} onClick={() => toggle.mutate({ data: { id: v.id, active: !v.active } })}>{v.active ? 'Hide' : 'Show'}</button></div></li>)}</ul>}
      <form className="transfer-form vendor-form" onSubmit={e => { e.preventDefault(); addVendor.mutate({ name: vendor.name, paymentMethods: vendor.paymentMethods, minAmount: Number(vendor.minAmount), maxAmount: Number(vendor.maxAmount), contact: vendor.contact }); }}>
        <h3>Add a vendor</h3>
        <label htmlFor="vendor-name">Name</label><input id="vendor-name" className="transfer-text" required maxLength={80} value={vendor.name} onChange={e => setVendor({ ...vendor, name: e.target.value })}/>
        <label htmlFor="vendor-methods">Payment methods</label><input id="vendor-methods" className="transfer-text" required maxLength={200} placeholder="Bank transfer, mobile money…" value={vendor.paymentMethods} onChange={e => setVendor({ ...vendor, paymentMethods: e.target.value })}/>
        <label htmlFor="vendor-min">Minimum (USD)</label><input id="vendor-min" className="transfer-text" type="number" min="0.01" step="0.01" required value={vendor.minAmount} onChange={e => setVendor({ ...vendor, minAmount: e.target.value })}/>
        <label htmlFor="vendor-max">Maximum (USD)</label><input id="vendor-max" className="transfer-text" type="number" min="0.01" step="0.01" required value={vendor.maxAmount} onChange={e => setVendor({ ...vendor, maxAmount: e.target.value })}/>
        <label htmlFor="vendor-contact">Contact details</label><input id="vendor-contact" className="transfer-text" required maxLength={200} placeholder="Phone, WhatsApp or email" value={vendor.contact} onChange={e => setVendor({ ...vendor, contact: e.target.value })}/>
        <label htmlFor="vendor-picture">Vendor picture <span className="field-optional">(optional)</span></label>
        <input ref={pictureInput} id="vendor-picture" className="vendor-file-input" type="file" accept={VENDOR_PICTURE_ACCEPT} aria-describedby="vendor-picture-hint" disabled={addVendor.isPending} onChange={e => choosePicture(e.target.files?.[0] ?? null)}/>
        <small id="vendor-picture-hint" className="transfer-hint"><ImagePlus size={13}/>PNG, JPEG or WebP, up to 5 MB.</small>
        {picturePreview && <div className="vendor-picture-preview"><img src={picturePreview} alt="Selected vendor" width={64} height={64}/><span>{picture?.name}</span><button type="button" className="account-secondary" aria-label="Remove selected vendor picture" disabled={addVendor.isPending} onClick={() => { setPicture(null); setPicturePreview(null); if (pictureInput.current) pictureInput.current.value = ''; }}><X size={13}/>Remove</button></div>}
        <button className="practice-submit" disabled={addVendor.isPending}>{addVendor.isPending ? 'Saving…' : 'Add vendor'}</button>
      </form></section>
  </div>;
}
