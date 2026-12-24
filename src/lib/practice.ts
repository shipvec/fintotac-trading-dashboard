export const STARTING_CASH = 100000;
export function validatePracticeOrder(side: 'buy' | 'sell', quantity: number, price: number, cash: number, held: number): string | null {
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000 || Math.abs(quantity * 1e8 - Math.round(quantity * 1e8)) > .001) return 'Enter a positive quantity with up to 8 decimal places.';
  const total = Math.round(quantity * price * 10000) / 10000;
  if (total < .01) return 'Order must be at least $0.01.';
  if (side === 'buy' && total > cash) return 'Not enough simulated cash.';
  if (side === 'sell' && quantity > held) return 'Not enough units to sell.';
  return null;
}
