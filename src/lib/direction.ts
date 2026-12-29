// High/Low trading rules shared by the dashboard form and the server. The owner chose that trades have no length:
// an admin, not the market price, declares each trade won or lost whenever they handle it.
export const DIRECTION_PAYOUT_RATE = 0.8;
// The admin sets the smallest and (optionally) largest amount per trade on the Admin page; max null means no maximum.
export type DirectionLimits = { min: number; max: number | null };
export const DIRECTION_LIMIT_CEILING = 10000000;
const cents = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < .0001;
const usd = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
export function limitsLabel(limits: DirectionLimits): string {
  return limits.max === null ? `From $${usd(limits.min)}` : `$${usd(limits.min)} – $${usd(limits.max)}`;
}
export function validateDirectionLimits(min: number, max: number | null): string | null {
  if (!Number.isFinite(min) || min < .01 || min > DIRECTION_LIMIT_CEILING || !cents(min)) return 'Enter a minimum of at least $0.01, in dollars and cents.';
  if (max !== null && (!Number.isFinite(max) || max > DIRECTION_LIMIT_CEILING || !cents(max))) return 'Enter the maximum in dollars and cents, or leave it empty for no maximum.';
  if (max !== null && max < min) return 'The maximum can’t be lower than the minimum.';
  return null;
}
export const DIRECTION_MAX_OPEN = 10;
export type Direction = 'high' | 'low';
export type DirectionStatus = 'pending' | 'open' | 'won' | 'lost' | 'refunded' | 'rejected';
export type DirectionTrade = { id: string; symbol: string; direction: Direction; stake: number; payoutRate: number; durationSeconds: number; entryPrice: number; openedAt: string; expiresAt: string; status: DirectionStatus; exitPrice: number | null; payout: number; approved: boolean };
// What a winning trade pays back: the stake plus the profit, to the cent.
export function directionReturn(stake: number, rate = DIRECTION_PAYOUT_RATE): number {
  return Math.round((stake + stake * rate) * 100) / 100;
}
export function validateDirectionStake(stake: number, cash: number, limits: DirectionLimits): string | null {
  if (!Number.isFinite(stake) || stake <= 0 || Math.abs(stake * 100 - Math.round(stake * 100)) > .0001) return 'Enter an amount in dollars and cents.';
  if (stake < limits.min) return `The minimum trade is $${usd(limits.min)}.`;
  if (limits.max !== null && stake > limits.max) return `The maximum trade is $${usd(limits.max)}.`;
  if (stake > cash) return 'Not enough balance.';
  return null;
}
// The admin enters the profit for a winning trade as a percentage of the amount traded: above 0, at most 1000 (owner's choice), to two decimals.
export const DIRECTION_MAX_PROFIT_PERCENT = 1000;
export function profitRateFromPercent(percent: number): number | null {
  if (!Number.isFinite(percent) || percent <= 0 || percent > DIRECTION_MAX_PROFIT_PERCENT || Math.abs(percent * 100 - Math.round(percent * 100)) > .0001) return null;
  return Math.round(percent * 100) / 10000;
}
