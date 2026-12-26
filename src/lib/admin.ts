import { z } from 'zod';

export const adjustmentSchema = z.object({
  accountId: z.string().uuid(),
  requestId: z.string().uuid(),
  amount: z.number().finite().refine(n => n !== 0 && Number.isSafeInteger(Math.round(n * 100)) && Math.abs(n * 100 - Math.round(n * 100)) < 0.0001, 'Use a non-zero amount in dollars and cents.'),
  reason: z.string().trim().min(1, 'Enter a reason.').max(500),
});
export const adminSection = (value: string) => value === 'transactions' || value === 'messages' ? value : 'members';
export const adminPage = (value: number) => Math.max(1, Math.min(1000000, Math.trunc(value) || 1));
export const memberSchema = z.object({ id: z.string(), email: z.string().nullable(), name: z.string(), joined: z.string(), account_id: z.string().nullable(), balance: z.number(), verification: z.string(), has_profile: z.boolean() });
export type AdminMember = z.infer<typeof memberSchema>;
export const transactionSchema = z.object({ id: z.string(), kind: z.string(), amount: z.number(), status: z.string(), created_at: z.string(), detail: z.string(), member: z.string(), email: z.string().nullable() });
export const messageSchema = z.object({ id: z.string(), name: z.string(), email: z.string(), message: z.string(), created_at: z.string() });