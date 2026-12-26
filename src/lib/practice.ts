export const STARTING_CASH = 0;
export function transactionLabel(detail: string): string {
  return detail.replace(/^Admin adjustment: /, '');
}
export function validatePracticeOrder(side: 'buy' | 'sell', quantity: number, price: number, cash: number, held: number): string | null {
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000 || Math.abs(quantity * 1e8 - Math.round(quantity * 1e8)) > .001) return 'Enter a positive quantity with up to 8 decimal places.';
  if (!Number.isFinite(price) || price <= 0) return 'A fresh market price is unavailable.';
  const total = Math.round(quantity * price * 10000) / 10000;
  if (total < .01) return 'Order must be at least $0.01.';
  if (side === 'buy' && total > cash) return 'Not enough balance.';
  if (side === 'sell' && quantity > held) return 'Not enough units to sell.';
  return null;
}
export const MIN_TRANSFER = 10;
export const MAX_DEPOSIT = 50000;
export const MAX_BALANCE = 10000000;
export function validateTransfer(kind: 'deposit' | 'withdrawal', amount: number, cash: number): string | null {
  if (!Number.isFinite(amount) || amount <= 0 || Math.abs(amount * 100 - Math.round(amount * 100)) > .0001) return 'Enter an amount in dollars and cents.';
  if (amount < MIN_TRANSFER) return `The minimum amount is $${MIN_TRANSFER}.`;
  if (kind === 'deposit' && amount > MAX_DEPOSIT) return `You can add up to $${MAX_DEPOSIT.toLocaleString('en-US')} at a time.`;
  if (kind === 'deposit' && cash + amount > MAX_BALANCE) return 'That would take your balance over the account limit.';
  if (kind === 'withdrawal' && amount > cash) return 'You can’t withdraw more than your balance.';
  return null;
}
