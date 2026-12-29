import { describe, expect, it } from 'vitest';
import { directionReturn, validateDirectionStake } from '@/lib/direction';
describe('High/Low trading rules', () => {
  it('pays the stake plus 80% profit on a win', () => { expect(directionReturn(100)).toBe(180); expect(directionReturn(12.35)).toBe(22.23); });
  it('never stakes more than the loaded balance', () => { expect(validateDirectionStake(50, 50)).toBeNull(); expect(validateDirectionStake(50.01, 50)).toBe('Not enough balance.'); });
  it('rejects invalid, sub-cent, too small and too large stakes', () => { for (const s of [0, -1, NaN, Infinity, 1.001, .99, 1000.01]) expect(validateDirectionStake(s, 100000)).toBeTruthy(); });
});
