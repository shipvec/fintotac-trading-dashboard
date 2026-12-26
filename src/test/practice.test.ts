import { describe, expect, it } from 'vitest';
import { validatePracticeOrder, transactionLabel } from '@/lib/practice';
describe('Transaction labels', () => {
 it('shows only the entered adjustment message', () => { expect(transactionLabel('Admin adjustment: progress')).toBe('progress'); });
 it('preserves other transaction messages', () => { expect(transactionLabel('Bought BTC')).toBe('Bought BTC'); });
 it('preserves the entered message verbatim', () => { expect(transactionLabel('Admin adjustment:   Payment: received')).toBe('  Payment: received'); });
});
describe('Order rules', () => {
 it('allows buying with enough balance', () => { expect(validatePracticeOrder('buy', 1, 100, 100, 0)).toBeNull(); });
 it('rejects spending more than the balance', () => { expect(validatePracticeOrder('buy', 2, 100, 100, 0)).toBe('Not enough balance.'); });
 it('allows selling units the account holds', () => { expect(validatePracticeOrder('sell', .5, 100, 0, 1)).toBeNull(); });
 it('rejects selling more units than held', () => { expect(validatePracticeOrder('sell', 2, 100, 100, 1)).toBe('Not enough units to sell.'); });
 it('rejects nonpositive or invalid quantities', () => { for (const q of [0,-1,NaN,Infinity,.000000001]) expect(validatePracticeOrder('buy', q, 100, 100, 0)).toBeTruthy(); });
 it('rejects orders below one cent', () => { expect(validatePracticeOrder('buy', .00000001, 100, 100, 0)).toBe('Order must be at least $0.01.'); });
});
it('blocks orders without a valid market price', () => { for (const price of [0, -1, NaN, Infinity]) expect(validatePracticeOrder('buy', 1, price, 100, 0)).toBe('A fresh market price is unavailable.'); });
import { validateTransfer } from '@/lib/practice';
describe('Fund and withdraw rules', () => {
 it('allows withdrawing the whole balance', () => { expect(validateTransfer('withdrawal', 1000, 1000)).toBeNull(); });
 it('rejects withdrawing more than the balance', () => { expect(validateTransfer('withdrawal', 1000.01, 1000)).toBe('You can’t withdraw more than your balance.'); });
 it('rejects zero, negative, non-numeric and sub-cent withdrawals', () => { for (const a of [0, -5, NaN, Infinity, 10.001]) expect(validateTransfer('withdrawal', a, 1000)).toBeTruthy(); });
});
