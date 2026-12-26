import { z } from 'zod';

export const VERIFICATION_STATUSES = ['unverified', 'pending', 'verified', 'rejected'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];
export const verificationSchema = z.object({ userId: z.string().uuid(), status: z.enum(VERIFICATION_STATUSES) });
const labels: Record<VerificationStatus, string> = { unverified: 'Not verified', pending: 'Under review', verified: 'Verified', rejected: 'Not approved' };
// Anything the database returns that is not a known status reads as not verified, never as verified.
export const toVerificationStatus = (value: unknown): VerificationStatus => VERIFICATION_STATUSES.find(status => status === value) ?? 'unverified';
export const verificationLabel = (status: VerificationStatus) => labels[status];
// Only verified members may ask to withdraw; the database enforces the same rule.
export const canWithdraw = (status: VerificationStatus) => status === 'verified';
export const WITHDRAWAL_BLOCKED = 'Withdrawals open once your account is verified. Contact us if you need help getting verified.';
