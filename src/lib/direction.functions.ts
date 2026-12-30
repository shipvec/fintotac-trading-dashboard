import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { exchangePairs } from './markets';
import { DIRECTION_LIMIT_CEILING, DIRECTION_MAX_PROFIT_PERCENT, isDirectionDuration, profitRateFromPercent, validateDirectionLimits } from './direction';

export const getDirectionTrades = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { loadDirectionTrades } = await import('./direction.server');
  return loadDirectionTrades(context.userId);
});
export const placeDirectionTrade = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    tradeId: z.string().uuid(), symbol: z.string().max(10), direction: z.enum(['high', 'low']), duration: z.number().refine(isDirectionDuration, 'Choose a trade time.'),
    stake: z.number().min(.01).max(DIRECTION_LIMIT_CEILING).refine(n => Math.abs(n * 100 - Math.round(n * 100)) < .0001, 'Use dollars and cents.'),
  }))
  .handler(async ({ data, context }) => {
    if (!exchangePairs[data.symbol]) return { error: 'This asset has no live price yet, so it can’t be traded.' };
    const { getOrderQuote } = await import('./market-data.server');
    const { openDirectionTrade } = await import('./direction.server');
    const quote = await getOrderQuote(data.symbol);
    if (!quote) return { error: 'A fresh market price is unavailable. No trade was placed.' };
    return openDirectionTrade(context.userId, data, quote.price);
  });

// The approver role is checked with the caller's own session before any privileged work.
async function isApprover(context: { supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: boolean | null; error: unknown }> }; userId: string }) {
  const { data, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  return !error && data === true;
}
export const getDirectionReview = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  if (!(await isApprover(context))) return { allowed: false as const, results: [], wins: [], limits: null, serverNow: '' };
  const { loadDirectionReview } = await import('./direction.server');
  return { allowed: true as const, ...(await loadDirectionReview()) };
});
export const decideDirectionRequest = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to do that.' };
    const { declineTradeRequest } = await import('./direction.server');
    return declineTradeRequest(data.id);
  });
export const approveDirectionWin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to do that.' };
    const { approveWin } = await import('./direction.server');
    return approveWin(data.id, context.userId);
  });
export const declareDirectionResult = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), won: z.boolean(), profitPercent: z.number().optional() }))
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to do that.' };
    const rate = data.won ? profitRateFromPercent(data.profitPercent ?? NaN) : null;
    if (data.won && rate === null) return { error: `Enter the profit as a percentage above 0 and up to ${DIRECTION_MAX_PROFIT_PERCENT}.` };
    const { declareResult } = await import('./direction.server');
    return declareResult(data.id, data.won, context.userId, rate);
  });
// The admin sets the smallest and largest amount a member may put on one trade; max null means no maximum.
export const setDirectionLimits = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ min: z.number(), max: z.number().nullable() }))
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to do that.' };
    const invalid = validateDirectionLimits(data.min, data.max);
    if (invalid) return { error: invalid };
    const { saveDirectionLimits } = await import('./direction.server');
    return saveDirectionLimits(data.min, data.max, context.userId);
  });
