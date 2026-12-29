import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { exchangePairs } from './markets';
import { DIRECTION_DURATIONS, DIRECTION_MAX_STAKE, DIRECTION_MIN_STAKE, profitRateFromPercent } from './direction';

export const getDirectionTrades = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { loadDirectionTrades } = await import('./direction.server');
  return loadDirectionTrades(context.userId);
});
export const placeDirectionTrade = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    tradeId: z.string().uuid(), symbol: z.string().max(10), direction: z.enum(['high', 'low']),
    stake: z.number().min(DIRECTION_MIN_STAKE).max(DIRECTION_MAX_STAKE).refine(n => Math.abs(n * 100 - Math.round(n * 100)) < .0001, 'Use dollars and cents.'),
    duration: z.number().refine(n => (DIRECTION_DURATIONS as readonly number[]).includes(n), 'Choose a listed trade length.'),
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
  if (!(await isApprover(context))) return { allowed: false as const, requests: [], results: [], wins: [] };
  const { loadDirectionReview } = await import('./direction.server');
  return { allowed: true as const, ...(await loadDirectionReview()) };
});
export const decideDirectionRequest = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), accept: z.boolean() }))
  .handler(async ({ data, context }) => {
    if (!(await isApprover(context))) return { error: 'You are not allowed to do that.' };
    const { decideTradeRequest } = await import('./direction.server');
    return decideTradeRequest(data.id, data.accept, context.userId);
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
    if (data.won && rate === null) return { error: 'Enter the profit as a percentage above 0 and up to 100.' };
    const { declareResult } = await import('./direction.server');
    return declareResult(data.id, data.won, context.userId, rate);
  });
