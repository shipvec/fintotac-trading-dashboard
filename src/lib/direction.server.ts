import { setResponseHeader } from '@tanstack/react-start/server';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { findPracticeAccount } from './practice.server';
import { getOrderQuote } from './market-data.server';
import { memberNames } from './funding.server';
import { DIRECTION_PAYOUT_RATE, directionReturn, type Direction, type DirectionStatus, type DirectionTrade } from './direction';

const COLUMNS = 'id,symbol,direction,stake,payout_rate,duration_seconds,entry_price,opened_at,expires_at,status,exit_price,payout,payout_approved_at';
type Row = { id: string; symbol: string; direction: string; stake: number; payout_rate: number; duration_seconds: number; entry_price: number; opened_at: string; expires_at: string; status: string; exit_price: number | null; payout: number; payout_approved_at: string | null };
const toTrade = (r: Row): DirectionTrade => ({ id: r.id, symbol: r.symbol, direction: r.direction as Direction, stake: Number(r.stake), payoutRate: Number(r.payout_rate), durationSeconds: r.duration_seconds, entryPrice: Number(r.entry_price), openedAt: r.opened_at, expiresAt: r.expires_at, status: r.status as DirectionStatus, exitPrice: r.exit_price === null ? null : Number(r.exit_price), payout: Number(r.payout), approved: r.payout_approved_at !== null });

export async function openDirectionTrade(userId: string, input: { tradeId: string; symbol: string; direction: Direction; stake: number; duration: number }, price: number) {
  const account = await findPracticeAccount(userId);
  if (!account) return { error: 'Open your account before trading.' };
  const { error } = await supabaseAdmin.rpc('open_direction_trade', { p_account_id: account.id, p_trade_id: input.tradeId, p_symbol: input.symbol, p_direction: input.direction, p_stake: input.stake, p_duration: input.duration, p_entry_price: price, p_payout_rate: DIRECTION_PAYOUT_RATE });
  if (error) {
    if (error.message.includes('Not enough balance')) return { error: 'Not enough balance.' };
    if (error.message.includes('Too many open trades')) return { error: 'You have the maximum number of open trades. Wait for one to finish.' };
    return { error: 'The trade could not be placed. Please try again.' };
  }
  return { error: null };
}
export async function loadDirectionTrades(userId: string) {
  const account = await findPracticeAccount(userId);
  const serverNow = new Date().toISOString();
  if (!account) return { pending: [], open: [], recent: [], serverNow };
  const [pending, open, recent] = await Promise.all([
    supabaseAdmin.from('direction_trades').select(COLUMNS).eq('practice_account_id', account.id).eq('status', 'pending').order('opened_at').order('id').limit(10),
    supabaseAdmin.from('direction_trades').select(COLUMNS).eq('practice_account_id', account.id).eq('status', 'open').order('expires_at').order('id').limit(10),
    supabaseAdmin.from('direction_trades').select(COLUMNS).eq('practice_account_id', account.id).in('status', ['won', 'lost', 'refunded', 'rejected']).order('settled_at', { ascending: false }).order('id').limit(10),
  ]);
  if (pending.error || open.error || recent.error) throw new Error('Your trades could not be loaded. Try again.');
  return { pending: pending.data.map(toTrade), open: open.data.map(toTrade), recent: recent.data.map(toTrade), serverNow };
}
// ---- Approver tools. Callers must have checked the admin role with the member's own session first. ----
export async function loadDirectionReview() {
  setResponseHeader('Cache-Control', 'private, no-store');
  const [requests, running, wins] = await Promise.all([
    supabaseAdmin.from('direction_trades').select('id,practice_account_id,symbol,direction,stake,duration_seconds,opened_at').eq('status', 'pending').order('opened_at').order('id').limit(100),
    supabaseAdmin.from('direction_trades').select('id,practice_account_id,symbol,direction,stake,payout_rate,entry_price,expires_at').eq('status', 'open').order('expires_at').order('id').limit(100),
    supabaseAdmin.from('direction_trades').select('id,practice_account_id,symbol,direction,stake,entry_price,exit_price,payout,settled_at').eq('status', 'won').is('payout_approved_at', null).order('settled_at').order('id').limit(100),
  ]);
  if (requests.error || running.error || wins.error) throw new Error('High/Low trades could not be loaded. Try again.');
  const names = await memberNames([...new Set([...requests.data, ...running.data, ...wins.data].map(t => t.practice_account_id))]);
  return {
    requests: requests.data.map(t => ({ id: t.id, member: names.get(t.practice_account_id) ?? 'Member', symbol: t.symbol, direction: t.direction as Direction, stake: Number(t.stake), durationSeconds: t.duration_seconds, requestedAt: t.opened_at })),
    // Running trades wait here for the admin's result; it can be declared once the trade's time is up.
    results: running.data.map(t => ({ id: t.id, member: names.get(t.practice_account_id) ?? 'Member', symbol: t.symbol, direction: t.direction as Direction, stake: Number(t.stake), winPays: directionReturn(Number(t.stake), Number(t.payout_rate)), entryPrice: Number(t.entry_price), endsAt: t.expires_at, ended: Date.parse(t.expires_at) <= Date.now() })),
    wins: wins.data.map(t => ({ id: t.id, member: names.get(t.practice_account_id) ?? 'Member', symbol: t.symbol, direction: t.direction as Direction, stake: Number(t.stake), entryPrice: Number(t.entry_price), exitPrice: t.exit_price === null ? null : Number(t.exit_price), payout: Number(t.payout), settledAt: t.settled_at ?? '' })),
  };
}
// Accepting starts the trade at the exchange price of this moment, fetched here and never taken from the browser.
export async function decideTradeRequest(tradeId: string, accept: boolean, adminId: string) {
  if (!accept) {
    const { data, error } = await supabaseAdmin.rpc('reject_direction_trade', { p_trade_id: tradeId });
    if (error) return { error: 'The trade could not be declined. Please try again.' };
    return { error: data ? null : 'This trade was already handled.' };
  }
  const trade = await supabaseAdmin.from('direction_trades').select('symbol,status').eq('id', tradeId).maybeSingle();
  if (trade.error || !trade.data) return { error: 'This trade could not be found.' };
  if (trade.data.status !== 'pending') return { error: 'This trade was already handled.' };
  const quote = await getOrderQuote(trade.data.symbol);
  if (!quote) return { error: 'A fresh market price is unavailable, so the trade was not started. Try again shortly.' };
  const { data, error } = await supabaseAdmin.rpc('start_direction_trade', { p_trade_id: tradeId, p_entry_price: quote.price, p_admin_id: adminId });
  if (error) return { error: 'The trade could not be started. Please try again.' };
  return { error: data ? null : 'This trade was already handled.' };
}
export async function approveWin(tradeId: string, adminId: string) {
  const { data, error } = await supabaseAdmin.rpc('approve_direction_payout', { p_trade_id: tradeId, p_admin_id: adminId });
  if (error) return { error: 'The winnings could not be approved. Please try again.' };
  return { error: data ? null : 'These winnings were already paid.' };
}
// The owner's rule: the admin declares each finished trade won or lost. A win pays the stake plus profit straight away.
export async function declareResult(tradeId: string, won: boolean, adminId: string) {
  const { data, error } = await supabaseAdmin.rpc('declare_direction_result', { p_trade_id: tradeId, p_admin_id: adminId, p_won: won, p_payout_rate: null as unknown as number });
  if (error) return { error: error.message.includes('Trade has not ended') ? 'This trade is still running. Declare the result when its time is up.' : 'The result could not be saved. Please try again.' };
  return { error: data ? null : 'This trade already has a result.' };
}
