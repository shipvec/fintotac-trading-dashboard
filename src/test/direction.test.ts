import { describe, expect, it } from 'vitest';
import { directionReturn, profitRateFromPercent, validateDirectionStake } from '@/lib/direction';
describe('High/Low trading rules', () => {
  it('pays the stake plus 80% profit on a win', () => { expect(directionReturn(100)).toBe(180); expect(directionReturn(12.35)).toBe(22.23); });
  it('pays a declared win the amount plus the profit the admin entered', () => { expect(directionReturn(10, profitRateFromPercent(50)!)).toBe(15); expect(directionReturn(10, profitRateFromPercent(12.5)!)).toBe(11.25); expect(directionReturn(200, profitRateFromPercent(100)!)).toBe(400); });
  it('rejects a profit that is zero, negative, above 100% or finer than two decimals', () => { for (const p of [0, -5, 100.01, 12.345, NaN, Infinity]) expect(profitRateFromPercent(p)).toBeNull(); });
  it('never stakes more than the loaded balance', () => { expect(validateDirectionStake(50, 50)).toBeNull(); expect(validateDirectionStake(50.01, 50)).toBe('Not enough balance.'); });
  it('rejects invalid, sub-cent, too small and too large stakes', () => { for (const s of [0, -1, NaN, Infinity, 1.001, .99, 1000.01]) expect(validateDirectionStake(s, 100000)).toBeTruthy(); });
});
