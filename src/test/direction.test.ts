import { describe, expect, it } from 'vitest';
import { directionReturn, limitsLabel, profitRateFromPercent, validateDirectionLimits, validateDirectionStake } from '@/lib/direction';
const open = { min: 1, max: null };
describe('High/Low trading rules', () => {
  it('pays the stake plus 80% profit on a win', () => { expect(directionReturn(100)).toBe(180); expect(directionReturn(12.35)).toBe(22.23); });
  it('pays a declared win the amount plus the profit the admin entered', () => { expect(directionReturn(10, profitRateFromPercent(50)!)).toBe(15); expect(directionReturn(10, profitRateFromPercent(12.5)!)).toBe(11.25); expect(directionReturn(200, profitRateFromPercent(100)!)).toBe(400); });
  it('lets the admin enter a profit up to 1000%', () => { expect(directionReturn(10, profitRateFromPercent(1000)!)).toBe(110); expect(directionReturn(10, profitRateFromPercent(250)!)).toBe(35); });
  it('rejects a profit that is zero, negative, above 1000% or finer than two decimals', () => { for (const p of [0, -5, 1000.01, 12.345, NaN, Infinity]) expect(profitRateFromPercent(p)).toBeNull(); });
  it('never stakes more than the loaded balance', () => { expect(validateDirectionStake(50, 50, open)).toBeNull(); expect(validateDirectionStake(50.01, 50, open)).toBe('Not enough balance.'); });
  it('keeps a trade within the minimum and maximum the admin set', () => { const l = { min: 5, max: 250 }; expect(validateDirectionStake(5, 1000, l)).toBeNull(); expect(validateDirectionStake(250, 1000, l)).toBeNull(); expect(validateDirectionStake(4.99, 1000, l)).toBe('The minimum trade is $5.'); expect(validateDirectionStake(250.01, 1000, l)).toBe('The maximum trade is $250.'); });
  it('has no maximum when the admin leaves it empty', () => { expect(validateDirectionStake(50000, 100000, open)).toBeNull(); expect(limitsLabel(open)).toBe('From $1'); expect(limitsLabel({ min: 5, max: 2500 })).toBe('$5 – $2,500'); });
  it('rejects admin limits that are below a cent, sub-cent, or have the maximum under the minimum', () => { expect(validateDirectionLimits(1, null)).toBeNull(); expect(validateDirectionLimits(10, 10)).toBeNull(); for (const [min, max] of [[0, null], [1.001, null], [NaN, null], [10, 9.99], [1, 5.555]] as const) expect(validateDirectionLimits(min, max)).toBeTruthy(); });
  it('rejects invalid, sub-cent, and too small stakes', () => { for (const s of [0, -1, NaN, Infinity, 1.001, .99]) expect(validateDirectionStake(s, 100000, open)).toBeTruthy(); });
});
