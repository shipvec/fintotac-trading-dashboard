import { describe, expect, it } from 'vitest';
import { validatePracticeOrder } from '@/lib/practice';
describe('Practice trading rules', () => {
 it('allows buying with enough simulated cash', () => { expect(validatePracticeOrder('buy', 1, 100, 100, 0)).toBeNull(); });
 it('rejects spending more simulated cash than available', () => { expect(validatePracticeOrder('buy', 2, 100, 100, 0)).toBe('Not enough simulated cash.'); });
 it('allows selling units the account holds', () => { expect(validatePracticeOrder('sell', .5, 100, 0, 1)).toBeNull(); });
 it('rejects selling more units than held', () => { expect(validatePracticeOrder('sell', 2, 100, 100, 1)).toBe('Not enough units to sell.'); });
 it('rejects nonpositive or invalid quantities', () => { for (const q of [0,-1,NaN,Infinity,.000000001]) expect(validatePracticeOrder('buy', q, 100, 100, 0)).toBeTruthy(); });
 it('rejects orders below one cent', () => { expect(validatePracticeOrder('buy', .00000001, 100, 100, 0)).toBe('Order must be at least $0.01.'); });
});
it('blocks practice orders without a valid market price', () => { for (const price of [0, -1, NaN, Infinity]) expect(validatePracticeOrder('buy', 1, price, 100, 0)).toBe('A fresh market price is unavailable.'); });
