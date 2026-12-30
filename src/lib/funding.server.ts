import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { findPracticeAccount, loadFundingLimits } from './practice.server';
import { createStripeClient, getStripeErrorMessage } from './stripe.server';
import type { StripeEnv } from './stripe.server';
import { fundingLimitsLabel, MAX_PENDING_DEPOSITS, sessionPaysRequest, validateFundingAmount } from './funding';
import type { CryptoCoin } from './funding';
import { WITHDRAWAL_BLOCKED } from './verification';
import { signVendorPictures } from './vendor-pictures.server';
import { vendorPictureBelongsTo } from './vendor-pictures';

// The server, never the browser, decides which payment environment may credit balances:
// test payments count only until live payments are switched on.
export function fundingEnvironment(): StripeEnv { return process.env['STRIPE_LIVE_API_KEY'] ? 'live' : 'sandbox'; }

async function resolveOrCreateCustomer(stripe: ReturnType<typeof createStripeClient>, options: { email?: string; userId: string }): Promise<string> {
  if (!/^[a-zA-Z0-9_-]+$/.test(options.userId)) throw new Error('Invalid userId');
  const found = await stripe.customers.search({ query: `metadata['userId']:'${options.userId}'`, limit: 1 });
  const match = found.data[0];
  if (match) return match.id;
  if (options.email) {
    const existing = await stripe.customers.list({ email: options.email, limit: 1 });
    const customer = existing.data[0];
    if (customer) {
      if (customer.metadata?.['userId'] !== options.userId) await stripe.customers.update(customer.id, { metadata: { ...customer.metadata, userId: options.userId } });
      return customer.id;
    }
  }
  const created = await stripe.customers.create({ ...(options.email ? { email: options.email } : {}), metadata: { userId: options.userId } });
  return created.id;
}

export async function startCardFunding(userId: string, email: string | undefined, amount: number, origin: string): Promise<{ clientSecret: string; environment: StripeEnv } | { error: string }> {
  const account = await findPracticeAccount(userId);
  if (!account) return { error: 'Open your account before funding it.' };
  const environment = fundingEnvironment();
  const created = await supabaseAdmin.from('funding_requests').insert({ practice_account_id: account.id, method: 'card', amount, environment }).select('id').single();
  if (created.error) return { error: 'The payment could not be started. Please try again.' };
  try {
    const stripe = createStripeClient(environment);
    const customer = await resolveOrCreateCustomer(stripe, { userId, ...(email ? { email } : {}) });
    const session = await stripe.checkout.sessions.create({
      line_items: [{ price_data: { currency: 'usd', product_data: { name: 'Fintotac account funding' }, unit_amount: Math.round(amount * 100) }, quantity: 1 }],
      mode: 'payment',
      ui_mode: 'embedded_page',
      return_url: `${origin}/dashboard?funded={CHECKOUT_SESSION_ID}`,
      customer,
      payment_intent_data: { description: 'Fintotac account funding' },
      // Charge exactly the USD amount, so the confirmed payment always matches the request.
      adaptive_pricing: { enabled: false },
      metadata: { userId, fundingRequestId: created.data.id },
    });
    await supabaseAdmin.from('funding_requests').update({ stripe_session_id: session.id }).eq('id', created.data.id);
    if (!session.client_secret) return { error: 'The payment form could not be opened. Please try again.' };
    return { clientSecret: session.client_secret, environment };
  } catch (error) {
    console.error('Card funding failed:', getStripeErrorMessage(error));
    await supabaseAdmin.rpc('close_funding', { p_request_id: created.data.id, p_status: 'expired' });
    return { error: getStripeErrorMessage(error) };
  }
}

const requestIdOf = (session: Record<string, unknown>) => {
  const metadata = session['metadata'];
  const id = metadata && typeof metadata === 'object' ? (metadata as Record<string, unknown>)['fundingRequestId'] : undefined;
  return typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id) ? id : null;
};

// Called only after the payment provider's signature has been verified.
export async function settleCheckoutSession(session: Record<string, unknown>, env: StripeEnv) {
  const id = requestIdOf(session);
  if (!id || env !== fundingEnvironment()) return;
  const request = await supabaseAdmin.from('funding_requests').select('id,amount,method,environment,stripe_session_id').eq('id', id).maybeSingle();
  if (request.error) throw new Error('Funding request lookup failed');
  const row = request.data;
  if (!row || row.method !== 'card' || row.environment !== env || row.stripe_session_id !== session['id']) return;
  if (!sessionPaysRequest(Number(row.amount), session)) return;
  const { error } = await supabaseAdmin.rpc('complete_funding', { p_request_id: row.id });
  if (error) throw new Error('Funding could not be credited');
}
export async function expireCheckoutSession(session: Record<string, unknown>) {
  const id = requestIdOf(session);
  if (!id) return;
  const request = await supabaseAdmin.from('funding_requests').select('id,stripe_session_id,method').eq('id', id).maybeSingle();
  if (!request.data || request.data.method !== 'card' || request.data.stripe_session_id !== session['id']) return;
  await supabaseAdmin.rpc('close_funding', { p_request_id: id, p_status: 'expired' });
}

export async function requestP2pFunding(userId: string, input: { vendorId: string; amount: number; reference: string }) {
  const account = await findPracticeAccount(userId);
  if (!account) return { error: 'Open your account before funding it.' };
  const limits = await loadFundingLimits();
  if (validateFundingAmount(input.amount, limits)) return { error: `Deposits must be between ${fundingLimitsLabel(limits)}.` };
  const vendor = await supabaseAdmin.from('p2p_vendors').select('id,min_amount,max_amount').eq('id', input.vendorId).eq('is_active', true).maybeSingle();
  if (vendor.error || !vendor.data) return { error: 'That vendor is no longer available. Choose another.' };
  if (input.amount < Number(vendor.data.min_amount) || input.amount > Number(vendor.data.max_amount)) return { error: 'The amount is outside this vendor’s limits.' };
  const pending = await supabaseAdmin.from('funding_requests').select('id', { count: 'exact', head: true }).eq('practice_account_id', account.id).in('method', ['p2p', 'crypto']).eq('status', 'pending');
  if ((pending.count ?? 0) >= MAX_PENDING_DEPOSITS) return { error: 'You already have three deposits waiting for confirmation.' };
  const { error } = await supabaseAdmin.from('funding_requests').insert({ practice_account_id: account.id, method: 'p2p', amount: input.amount, vendor_id: input.vendorId, reference: input.reference });
  if (error) return { error: 'The funding request could not be sent. Please try again.' };
  await supabaseAdmin.from('account_notifications').insert({ practice_account_id: account.id, title: 'Funding request sent', body: `Your $${input.amount.toFixed(2)} payment is waiting for confirmation. Your balance changes once it is confirmed.` });
  return { error: null };
}

// A crypto deposit is only a request: the balance changes when an admin confirms the payment arrived.
export async function requestCryptoFunding(userId: string, input: { coin: CryptoCoin; amount: number; transactionId: string }) {
  const account = await findPracticeAccount(userId);
  if (!account) return { error: 'Open your account before funding it.' };
  const limits = await loadFundingLimits();
  if (validateFundingAmount(input.amount, limits)) return { error: `Deposits must be between ${fundingLimitsLabel(limits)}.` };
  const pending = await supabaseAdmin.from('funding_requests').select('id', { count: 'exact', head: true }).eq('practice_account_id', account.id).in('method', ['p2p', 'crypto']).eq('status', 'pending');
  if ((pending.count ?? 0) >= MAX_PENDING_DEPOSITS) return { error: 'You already have three deposits waiting for confirmation.' };
  const { error } = await supabaseAdmin.from('funding_requests').insert({ practice_account_id: account.id, method: 'crypto', amount: input.amount, reference: input.transactionId ? `${input.coin} · ${input.transactionId}` : input.coin });
  if (error) return { error: 'The deposit could not be submitted. Please try again.' };
  await supabaseAdmin.from('account_notifications').insert({ practice_account_id: account.id, title: 'Deposit submitted', body: `Your $${input.amount.toFixed(2)} ${input.coin} deposit is waiting for confirmation. Your balance changes once it is confirmed.` });
  return { error: null };
}

export async function requestWithdrawal(userId: string, input: { amount: number; details: string; requestId: string }) {
  const account = await findPracticeAccount(userId);
  if (!account) return { error: 'Open your account before withdrawing.' };
  const { error } = await supabaseAdmin.rpc('request_withdrawal', { p_account_id: account.id, p_request_id: input.requestId, p_amount: input.amount, p_details: input.details });
  if (error) return { error: error.message.includes('Member not verified') ? WITHDRAWAL_BLOCKED : error.message.includes('Not enough balance') ? 'You can’t withdraw more than your balance.' : 'The withdrawal request could not be sent. Please try again.' };
  return { error: null };
}

// ---- Approver tools. Callers must have checked the admin role with the member's own session first. ----
export async function memberNames(accountIds: string[]) {
  const names = new Map<string, string>();
  if (accountIds.length === 0) return names;
  const accounts = await supabaseAdmin.from('practice_accounts').select('id,user_id').in('id', accountIds);
  const userIds = (accounts.data ?? []).map(a => a.user_id).filter((id): id is string => !!id);
  const profiles = userIds.length ? await supabaseAdmin.from('profiles').select('id,display_name').in('id', userIds) : { data: [] };
  for (const a of accounts.data ?? []) names.set(a.id, (profiles.data ?? []).find(p => p.id === a.user_id)?.display_name || 'Member');
  return names;
}
export async function loadReviewQueue() {
  const [fundingLimits, funding, withdrawals, vendors] = await Promise.all([
    loadFundingLimits(),
    supabaseAdmin.from('funding_requests').select('id,practice_account_id,amount,reference,vendor_id,method,created_at').in('method', ['p2p', 'crypto']).eq('status', 'pending').order('created_at').order('id').limit(100),
    supabaseAdmin.from('withdrawal_requests').select('id,practice_account_id,amount,payout_details,created_at').eq('status', 'pending').order('created_at').order('id').limit(100),
    supabaseAdmin.from('p2p_vendors').select('id,name,payment_methods,min_amount,max_amount,contact,is_active,picture_path').order('name').order('id').limit(200),
  ]);
  if (funding.error || withdrawals.error || vendors.error) throw new Error('The review queue could not be loaded. Try again.');
  const picturedVendors = await signVendorPictures(vendors.data);
  const names = await memberNames([...new Set([...funding.data, ...withdrawals.data].map(r => r.practice_account_id))]);
  return {
    fundingLimits,
    funding: funding.data.map(f => ({ id: f.id, member: names.get(f.practice_account_id) ?? 'Member', amount: Number(f.amount), reference: f.reference ?? '', vendor: f.method === 'crypto' ? 'Crypto deposit' : vendors.data.find(v => v.id === f.vendor_id)?.name ?? 'Unknown vendor', createdAt: f.created_at })),
    withdrawals: withdrawals.data.map(w => ({ id: w.id, member: names.get(w.practice_account_id) ?? 'Member', amount: Number(w.amount), details: w.payout_details, createdAt: w.created_at })),
    vendors: picturedVendors.map(v => ({ id: v.id, name: v.name, paymentMethods: v.payment_methods, minAmount: Number(v.min_amount), maxAmount: Number(v.max_amount), contact: v.contact, active: v.is_active, pictureUrl: v.pictureUrl })),
  };
}
export async function reviewFunding(id: string, approve: boolean) {
  const row = await supabaseAdmin.from('funding_requests').select('method').eq('id', id).maybeSingle();
  if (!row.data || (row.data.method !== 'p2p' && row.data.method !== 'crypto')) return { error: 'That request no longer exists.' };
  const { data, error } = approve ? await supabaseAdmin.rpc('complete_funding', { p_request_id: id }) : await supabaseAdmin.rpc('close_funding', { p_request_id: id, p_status: 'rejected' });
  if (error) return { error: 'The request could not be updated. Please try again.' };
  return { error: data ? null : 'That request was already handled.' };
}
export async function reviewWithdrawal(id: string, paid: boolean) {
  const { data, error } = await supabaseAdmin.rpc('resolve_withdrawal', { p_request_id: id, p_paid: paid });
  if (error) return { error: 'The request could not be updated. Please try again.' };
  return { error: data ? null : 'That request was already handled.' };
}
export async function addVendor(userId: string, v: { name: string; paymentMethods: string; minAmount: number; maxAmount: number; contact: string; picturePath: string | null }) {
  if (v.picturePath && !vendorPictureBelongsTo(v.picturePath, userId)) return { error: 'The picture does not belong to your admin uploads. Choose it again.' };
  const { error } = await supabaseAdmin.from('p2p_vendors').insert({ name: v.name, payment_methods: v.paymentMethods, min_amount: v.minAmount, max_amount: v.maxAmount, contact: v.contact, picture_path: v.picturePath });
  return { error: error ? 'The vendor could not be saved. Check the details and try again.' : null };
}
export async function saveFundingLimits(min: number, max: number, adminId: string) {
  const { error } = await supabaseAdmin.from('funding_settings').update({ min_amount: min, max_amount: max, updated_by: adminId, updated_at: new Date().toISOString() }).eq('id', true);
  return { error: error ? 'The limits could not be saved. Please try again.' : null };
}
export async function setVendorActive(id: string, active: boolean) {
  const { error } = await supabaseAdmin.from('p2p_vendors').update({ is_active: active }).eq('id', id);
  return { error: error ? 'The vendor could not be updated. Please try again.' : null };
}
