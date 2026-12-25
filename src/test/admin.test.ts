import { describe, expect, it } from 'vitest';
import { adjustmentSchema } from '@/lib/admin';
const input = { accountId: '11111111-1111-4111-8111-111111111111', requestId: '22222222-2222-4222-8222-222222222222', reason: 'Correct duplicate credit' };
describe('Recorded admin adjustments', () => {
  it('accepts adding money to a member account', () => { expect(adjustmentSchema.parse({ ...input, amount: 25 }).amount).toBe(25); });
  it('accepts removing money from a member account', () => { expect(adjustmentSchema.parse({ ...input, amount: -25 }).amount).toBe(-25); });
  it('requires a recorded reason', () => { expect(adjustmentSchema.safeParse({ ...input, reason: '  ', amount: 25 }).success).toBe(false); });
  it('rejects invalid money values', () => { for (const amount of [0, NaN, Infinity, 0.001]) expect(adjustmentSchema.safeParse({ ...input, amount }).success).toBe(false); });
  it('requires a reference to prevent duplicate adjustments', () => { expect(adjustmentSchema.safeParse({ ...input, requestId: '', amount: 25 }).success).toBe(false); });
});