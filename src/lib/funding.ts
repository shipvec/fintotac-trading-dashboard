import { MIN_TRANSFER, MAX_DEPOSIT } from './practice';

// Temporary owner-controlled switch: existing payment confirmations still settle, but no new card checkout starts.
export const CARD_FUNDING_ENABLED = false;
export const CARD_FUNDING_DISABLED_MESSAGE = 'Card payments are temporarily unavailable.';
export function cardFundingStartError(enabled = CARD_FUNDING_ENABLED): string | null {
  return enabled ? null : CARD_FUNDING_DISABLED_MESSAGE;
}
// A card payment may credit a funding request only when it is fully paid, in USD, for exactly the requested amount.
export function sessionPaysRequest(requestAmount: number, session: { amount_total?: unknown; currency?: unknown; payment_status?: unknown }): boolean {
  return session.payment_status === 'paid' && session.currency === 'usd' && typeof session.amount_total === 'number' && session.amount_total === Math.round(requestAmount * 100);
}
export function validateFundingAmount(amount: number): string | null {
  if (!Number.isFinite(amount) || amount <= 0 || Math.abs(amount * 100 - Math.round(amount * 100)) > .0001) return 'Enter an amount in dollars and cents.';
  if (amount < MIN_TRANSFER) return `The minimum amount is $${MIN_TRANSFER}.`;
  if (amount > MAX_DEPOSIT) return `You can add up to $${MAX_DEPOSIT.toLocaleString('en-US')} at a time.`;
  return null;
}
