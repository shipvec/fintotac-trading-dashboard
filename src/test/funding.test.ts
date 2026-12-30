import { describe, expect, it } from 'vitest';
import { CARD_FUNDING_DISABLED_MESSAGE, cardFundingStartError, sessionPaysRequest, validateFundingAmount, validateFundingLimits } from '@/lib/funding';
import { STARTING_CASH } from '@/lib/practice';
describe('Real-money funding rules', () => {
  it('refuses new card checkouts while card funding is disabled', () => {
    expect(cardFundingStartError()).toBe(CARD_FUNDING_DISABLED_MESSAGE);
    expect(cardFundingStartError(true)).toBeNull();
  });
  it('starts every new account at $0', () => { expect(STARTING_CASH).toBe(0); });
  it('credits a card payment only when it is paid in full, in USD, for the exact amount', () => {
    expect(sessionPaysRequest(250, { payment_status: 'paid', currency: 'usd', amount_total: 25000 })).toBe(true);
    expect(sessionPaysRequest(250, { payment_status: 'unpaid', currency: 'usd', amount_total: 25000 })).toBe(false);
    expect(sessionPaysRequest(250, { payment_status: 'no_payment_required', currency: 'usd', amount_total: 25000 })).toBe(false);
    expect(sessionPaysRequest(250, { payment_status: 'paid', currency: 'usd', amount_total: 2500 })).toBe(false);
    expect(sessionPaysRequest(250, { payment_status: 'paid', currency: 'eur', amount_total: 25000 })).toBe(false);
    expect(sessionPaysRequest(250, { payment_status: 'paid', currency: 'usd' })).toBe(false);
  });
  it('keeps a deposit within the minimum and maximum the admin set', () => {
    const limits = { min: 200, max: 10000 };
    expect(validateFundingAmount(200, limits)).toBeNull(); expect(validateFundingAmount(10000, limits)).toBeNull();
    expect(validateFundingAmount(199.99, limits)).toBe('The minimum amount is $200.');
    expect(validateFundingAmount(10000.01, limits)).toBe('You can add up to $10,000 at a time.');
  });
  it('rejects admin funding limits that are below a cent, sub-cent, too large, or have the maximum under the minimum', () => {
    expect(validateFundingLimits(200, 10000)).toBeNull(); expect(validateFundingLimits(50, 50)).toBeNull();
    for (const [min, max] of [[0, 100], [1.001, 100], [NaN, 100], [100, 99.99], [1, 5.555], [1, 10000000.01]] as const) expect(validateFundingLimits(min, max)).toBeTruthy();
  });
  it('starts with funding from $10 to $50,000 at a time', () => {
    expect(validateFundingAmount(10)).toBeNull(); expect(validateFundingAmount(50000)).toBeNull();
    for (const a of [9.99, 50000.01, 0, -1, NaN, 10.001]) expect(validateFundingAmount(a)).toBeTruthy();
  });
});
