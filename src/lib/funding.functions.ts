import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { adjustmentSchema } from './admin';
import { verificationSchema } from './verification';
import { vendorPicturePathSchema } from './vendor-pictures';
import { cardFundingStartError, CRYPTO_COINS, FUNDING_LIMIT_CEILING, validateFundingLimits } from './funding';

const money = (max: number) => z.number().min(10).max(max).refine(n => Math.abs(n * 100 - Math.round(n * 100)) < .0001, 'Use dollars and cents.');
// A deposit request: the admin's own limits are checked on the server, where they are stored.
const deposit = z.number().min(.01).max(FUNDING_LIMIT_CEILING).refine(n => Math.abs(n * 100 - Math.round(n * 100)) < .0001, 'Use dollars and cents.');
const origin = z.string().max(200).refine(value => /^https:\/\/[a-z0-9.-]+$/i.test(value) || /^http:\/\/localhost(:\d+)?$/.test(value), 'Invalid origin');

export const createFundingCheckout = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ amount: money(50000), origin }))
  .handler(async ({ data, context }) => {
    const disabled = cardFundingStartError();
    if (disabled) return { error: disabled };
    const { startCardFunding } = await import('./funding.server');
    const { data: auth } = await context.supabase.auth.getUser();
    return startCardFunding(context.userId, auth.user?.email ?? undefined, data.amount, data.origin);
  });
export const submitP2pFunding = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ vendorId: z.string().uuid(), amount: deposit, reference: z.string().trim().min(3).max(200) }))
  .handler(async ({ data, context }) => {
    const { requestP2pFunding } = await import('./funding.server');
    return requestP2pFunding(context.userId, data);
  });
export const submitCryptoFunding = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ coin: z.enum(CRYPTO_COINS), amount: deposit, transactionId: z.string().trim().max(150) }))
  .handler(async ({ data, context }) => {
    const { requestCryptoFunding } = await import('./funding.server');
    return requestCryptoFunding(context.userId, data);
  });
export const submitWithdrawal = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ amount: money(10000000), details: z.string().trim().min(5).max(500), requestId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { requestWithdrawal } = await import('./funding.server');
    return requestWithdrawal(context.userId, data);
  });

// The approver role is checked with the caller's own session before any privileged work.
async function isApprover(context: { supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: boolean | null; error: unknown }> }; userId: string }) {
  const { data, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  return !error && data === true;
}
export const getReviewQueue = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  if (!(await isApprover(context))) return { allowed: false as const };
  const { loadReviewQueue } = await import('./funding.server');
  return { allowed: true as const, ...(await loadReviewQueue()) };
});
export const decideFunding = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), approve: z.boolean() }))
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to do that.' };
    const { reviewFunding } = await import('./funding.server');
    return reviewFunding(data.id, data.approve);
  });
export const decideWithdrawal = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), paid: z.boolean() }))
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to do that.' };
    const { reviewWithdrawal } = await import('./funding.server');
    return reviewWithdrawal(data.id, data.paid);
  });
export const createVendor = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ name: z.string().trim().min(1).max(80), paymentMethods: z.string().trim().min(1).max(200), minAmount: z.number().min(.01).max(FUNDING_LIMIT_CEILING), maxAmount: z.number().min(.01).max(FUNDING_LIMIT_CEILING), contact: z.string().trim().min(1).max(200), picturePath: vendorPicturePathSchema.nullable() }))
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to do that.' };
    if (data.maxAmount < data.minAmount) return { error: 'The maximum must be at least the minimum.' };
    const { addVendor } = await import('./funding.server');
    return addVendor(context.userId, data);
  });
// The admin sets the smallest and largest amount a member may deposit at once.
export const setFundingLimits = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ min: z.number(), max: z.number() }))
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to do that.' };
    const invalid = validateFundingLimits(data.min, data.max);
    if (invalid) return { error: invalid };
    const { saveFundingLimits } = await import('./funding.server');
    return saveFundingLimits(data.min, data.max, context.userId);
  });
export const toggleVendor = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), active: z.boolean() }))
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to do that.' };
    const { setVendorActive } = await import('./funding.server');
    return setVendorActive(data.id, data.active);
  });

export const getAdminRecords = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ section: z.enum(['members', 'transactions', 'messages']), page: z.number().int().min(1).max(1000000) }))
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { allowed: false as const };
    const { loadAdminRecords } = await import('./admin.server');
    return { allowed: true as const, ...(await loadAdminRecords(data.section, data.page)) };
  });
export const adjustMemberBalance = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(adjustmentSchema)
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to adjust balances.' };
    const { adjustBalance } = await import('./admin.server');
    return adjustBalance(context.userId, data);
  });
export const setMemberVerification = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(verificationSchema)
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to change verification.' };
    const { setVerification } = await import('./admin.server');
    return setVerification(context.userId, data);
  });
