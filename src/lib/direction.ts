// High/Low trading rules shared by the dashboard form and the server. The owner chose the payout and trade lengths,
// and that an admin, not the market price, declares each finished trade won or lost.
export const DIRECTION_PAYOUT_RATE = 0.8;
export const DIRECTION_DURATIONS = [60, 300, 900] as const;
export const DIRECTION_MIN_STAKE = 1;
export const DIRECTION_MAX_STAKE = 1000;
export const DIRECTION_MAX_OPEN = 10;
export type Direction = 'high' | 'low';
export type DirectionStatus = 'pending' | 'open' | 'won' | 'lost' | 'refunded' | 'rejected';
export type DirectionTrade = { id: string; symbol: string; direction: Direction; stake: number; payoutRate: number; durationSeconds: number; entryPrice: number; openedAt: string; expiresAt: string; status: DirectionStatus; exitPrice: number | null; payout: number; approved: boolean };
// What a winning trade pays back: the stake plus the profit, to the cent.
export function directionReturn(stake: number, rate = DIRECTION_PAYOUT_RATE): number {
  return Math.round((stake + stake * rate) * 100) / 100;
}
export function validateDirectionStake(stake: number, cash: number): string | null {
  if (!Number.isFinite(stake) || stake <= 0 || Math.abs(stake * 100 - Math.round(stake * 100)) > .0001) return 'Enter an amount in dollars and cents.';
  if (stake < DIRECTION_MIN_STAKE) return `The minimum trade is $${DIRECTION_MIN_STAKE}.`;
  if (stake > DIRECTION_MAX_STAKE) return `The maximum trade is $${DIRECTION_MAX_STAKE.toLocaleString('en-US')}.`;
  if (stake > cash) return 'Not enough balance.';
  return null;
}
export function durationLabel(seconds: number): string {
  return seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds}s`;
}
// The admin enters the profit for a winning trade as a percentage of the amount traded: above 0, at most 100, to two decimals.
export const DIRECTION_MAX_PROFIT_PERCENT = 100;
export function profitRateFromPercent(percent: number): number | null {
  if (!Number.isFinite(percent) || percent <= 0 || percent > DIRECTION_MAX_PROFIT_PERCENT || Math.abs(percent * 100 - Math.round(percent * 100)) > .0001) return null;
  return Math.round(percent * 100) / 10000;
}
