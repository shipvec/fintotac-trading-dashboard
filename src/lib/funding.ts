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
// Crypto deposits: the member sends the coin to Fintotac's address and submits the amount; an admin confirms it before the balance changes.
export const CRYPTO_COINS = ['BTC', 'ETH', 'USDT'] as const;
export type CryptoCoin = typeof CRYPTO_COINS[number];
export const MAX_PENDING_DEPOSITS = 3;
// The admin sets the smallest and largest amount for one deposit on the Admin page; these are the starting values.
export type FundingLimits = { min: number; max: number };
export const DEFAULT_FUNDING_LIMITS: FundingLimits = { min: MIN_TRANSFER, max: MAX_DEPOSIT };
export const FUNDING_LIMIT_CEILING = 10000000;
const cents = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < .0001;
const usd = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
export const fundingLimitsLabel = (limits: FundingLimits) => `$${usd(limits.min)} – $${usd(limits.max)}`;
export function validateFundingLimits(min: number, max: number): string | null {
  if (!Number.isFinite(min) || min < .01 || !cents(min)) return 'Enter a minimum of at least $0.01, in dollars and cents.';
  if (!Number.isFinite(max) || max > FUNDING_LIMIT_CEILING || !cents(max)) return `Enter a maximum up to $${usd(FUNDING_LIMIT_CEILING)}, in dollars and cents.`;
  if (max < min) return 'The maximum can’t be lower than the minimum.';
  return null;
}
export function validateFundingAmount(amount: number, limits: FundingLimits = DEFAULT_FUNDING_LIMITS): string | null {
  if (!Number.isFinite(amount) || amount <= 0 || !cents(amount)) return 'Enter an amount in dollars and cents.';
  if (amount < limits.min) return `The minimum amount is $${usd(limits.min)}.`;
  if (amount > limits.max) return `You can add up to $${usd(limits.max)} at a time.`;
  return null;
}
