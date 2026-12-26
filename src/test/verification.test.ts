import { describe, expect, it } from 'vitest';
import { canWithdraw, toVerificationStatus, verificationLabel, verificationSchema } from '@/lib/verification';
const userId = '11111111-1111-4111-8111-111111111111';
describe('Member verification status', () => {
  it('lets an admin set each of the four statuses', () => { for (const status of ['unverified', 'pending', 'verified', 'rejected']) expect(verificationSchema.safeParse({ userId, status }).success).toBe(true); });
  it('refuses a status outside the list', () => { expect(verificationSchema.safeParse({ userId, status: 'approved' }).success).toBe(false); });
  it('requires a member', () => { expect(verificationSchema.safeParse({ userId: '', status: 'verified' }).success).toBe(false); });
  it('treats a missing or unknown status as not verified', () => { for (const value of [null, undefined, '', 'VERIFIED', 'approved']) expect(toVerificationStatus(value)).toBe('unverified'); });
  it('lets only verified members withdraw', () => { expect(canWithdraw('verified')).toBe(true); for (const status of ['unverified', 'pending', 'rejected'] as const) expect(canWithdraw(status)).toBe(false); });
  it('shows the member a plain label', () => { expect(verificationLabel('verified')).toBe('Verified'); expect(verificationLabel(toVerificationStatus(null))).toBe('Not verified'); });
});
