import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { markets } from './markets';
export const getPracticeAccount = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { loadPracticeAccount } = await import('./practice.server');
  return loadPracticeAccount(context.userId);
});
export const startPracticeAccount = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { createPracticeAccount } = await import('./practice.server');
  await createPracticeAccount(context.userId);
  return { success: true };
});
export const placePracticeOrder = createServerFn({ method: 'POST' })
 .middleware([requireSupabaseAuth])
 .inputValidator(z.object({ symbol: z.string().max(10), side: z.enum(['buy','sell']), quantity: z.number().positive().max(1000000).refine(n => Math.abs(n * 1e8 - Math.round(n * 1e8)) < .001, 'Use up to eight decimal places.'), orderId: z.string().uuid() }))
 .handler(async ({ data, context }) => {
   const market = markets.find(m => m.symbol === data.symbol);
   if (!market) return { error: 'Choose a supported asset.' };
   const { executeOrder } = await import('./practice.server');
   const { getOrderQuote } = await import('./market-data.server');
   const quote = await getOrderQuote(data.symbol);
   if (!quote) return { error: 'A fresh market price is unavailable. No order was placed.' };
   return executeOrder(context.userId, data, quote.price);
 });
export const transferPracticeFunds = createServerFn({ method: 'POST' })
 .middleware([requireSupabaseAuth])
 .inputValidator(z.object({ kind: z.enum(['deposit','withdrawal']), amount: z.number().positive().max(10000000).refine(n => Math.abs(n * 100 - Math.round(n * 100)) < .0001, 'Use dollars and cents.'), transferId: z.string().uuid() }))
 .handler(async ({ data, context }) => {
   const { transferFunds } = await import('./practice.server');
   return transferFunds(context.userId, data);
 });
export const markNotificationsRead = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { markNotificationsRead: markRead } = await import('./practice.server');
  await markRead(context.userId);
  return { success: true };
});
export const getP2pVendors = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async () => {
  const { listVendors } = await import('./practice.server');
  return listVendors();
});
