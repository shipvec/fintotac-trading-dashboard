export function calculateTradePlan(balance: number, riskPercent: number, entry: number, stop: number, target: number, side: 'long' | 'short') {
  if (![balance,riskPercent,entry,stop,target].every(Number.isFinite) || balance <= 0 || riskPercent <= 0 || riskPercent > 100 || entry <= 0 || stop <= 0 || target <= 0) return { error: 'Enter positive values. Risk must be between 0 and 100%.' } as const;
  const lossPerUnit = side === 'long' ? entry - stop : stop - entry;
  const rewardPerUnit = side === 'long' ? target - entry : entry - target;
  if (lossPerUnit <= 0 || rewardPerUnit <= 0) return { error: side === 'long' ? 'For a long plan, stop must be below entry and target above entry.' : 'For a short plan, stop must be above entry and target below entry.' } as const;
  const riskBudget = balance * riskPercent / 100;
  const units = Math.floor(riskBudget / lossPerUnit * 1e8) / 1e8;
  return { riskBudget, units, positionValue: units * entry, potentialReward: units * rewardPerUnit, ratio: rewardPerUnit / lossPerUnit };
}
