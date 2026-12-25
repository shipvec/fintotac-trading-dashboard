import { expect, it } from 'vitest';
import { calculateTradePlan } from '@/lib/trading-tools';
it('sizes a long trade from its risk budget and stop distance',()=>{expect(calculateTradePlan(100000,1,100,95,110,'long')).toEqual({riskBudget:1000,units:200,positionValue:20000,potentialReward:2000,ratio:2});});
it('sizes an educational short plan with reversed stop and target',()=>{expect(calculateTradePlan(100000,1,100,105,90,'short')).toEqual({riskBudget:1000,units:200,positionValue:20000,potentialReward:2000,ratio:2});});
it('rejects invalid direction, zero distance and nonpositive inputs',()=>{ for(const args of [[0,1,100,95,110],[100,101,100,95,110],[100,1,100,100,110],[100,1,100,95,90],[100,NaN,100,95,110]]) expect(calculateTradePlan(args[0]!,args[1]!,args[2]!,args[3]!,args[4]!,'long')).toHaveProperty('error'); });
