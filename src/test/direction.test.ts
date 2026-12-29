import { describe, expect, it } from 'vitest';
import { directionResult, directionReturn, validateDirectionStake } from '@/lib/direction';
import { pickSettlementPrice } from '@/lib/market-data.server';
describe('High/Low trading rules', () => {
  it('pays the stake plus 80% profit on a win', () => { expect(directionReturn(100)).toBe(180); expect(directionReturn(12.35)).toBe(22.23); });
  it('wins High only when the price ends higher', () => { expect(directionResult('high', 100, 100.01)).toBe('won'); expect(directionResult('high', 100, 99.99)).toBe('lost'); });
  it('wins Low only when the price ends lower', () => { expect(directionResult('low', 100, 99.99)).toBe('won'); expect(directionResult('low', 100, 100.01)).toBe('lost'); });
  it('returns the stake when the price is unchanged', () => { expect(directionResult('high', 100, 100)).toBe('refunded'); expect(directionResult('low', 100, 100)).toBe('refunded'); });
  it('never stakes more than the loaded balance', () => { expect(validateDirectionStake(50, 50)).toBeNull(); expect(validateDirectionStake(50.01, 50)).toBe('Not enough balance.'); });
  it('rejects invalid, sub-cent, too small and too large stakes', () => { for (const s of [0, -1, NaN, Infinity, 1.001, .99, 1000.01]) expect(validateDirectionStake(s, 100000)).toBeTruthy(); });
  it('closes at the first exchange trade at or after the end time', () => { expect(pickSettlementPrice([['99', '1', 999.9], ['101', '1', 1000], ['105', '1', 1001]], 1000)).toBe(101); });
  it('has no closing price until a trade exists after the end time', () => { expect(pickSettlementPrice([['99', '1', 999.9]], 1000)).toBeNull(); expect(pickSettlementPrice(undefined, 1000)).toBeNull(); });
});
