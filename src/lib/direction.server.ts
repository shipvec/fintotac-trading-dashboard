import { setResponseHeader } from '@tanstack/react-start/server';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { findPracticeAccount } from './practice.server';
import { memberNames } from './funding.server';
import { DIRECTION_PAYOUT_RATE, type Direction, type DirectionLimits, type DirectionStatus, type DirectionTrade } from './direction';

const COLUMNS = 'id,symbol,direction,stake,payout_rate,duration_seconds,entry_price,opened_at,expires_at,status,exit_price,payout,payout_approved_at';
type Row = { id: string; symbol: string; direction: string; stake: number; payout_rate: number; duration_seconds: number; entry_price: number; opened_at: string; expires_at: string; status: string; exit_price: number | null; payout: number; payout_approved_at: string | null };
const toTrade = (r: Row): DirectionTrade => ({ id: r.id, symbol: r.symbol, direction: r.direction as Direction, stake: Number(r.stake), payoutRate: Number(r.payout_rate), durationSeconds: r.duration_seconds, entryPrice: Number(r.entry_price), openedAt: r.opened_at, expiresAt: r.expires_at, status: r.status as DirectionStatus, exitPrice: r.exit_price === null ? null : Number(r.exit_price), payout: Number(r.payout), approved: r.payout_approved_at !== null });

export async function loadDirectionLimits(): Promise<DirectionLimits> {
  const { data, error } = await supabaseAdmin.from('direction_settings').select('min_stake,max_stake').eq('id', true).single();
  if (error) throw new Error('The trade limits could not be loaded. Try again.');
  return { min: Number(data.min_stake), max: data.max_stake === null ? null : Number(data.max_stake) };
}
export async function saveDirectionLimits(min: number, max: number | null, adminId: string) {
  const { error } = await supabaseAdmin.from('direction_settings').update({ min_stake: min, max_stake: max, updated_by: adminId, updated_at: new Date().toISOString() }).eq('id', true);
  return { error: error ? 'The limits could not be saved. Please try again.' : null };
}
export async function openDirectionTrade(userId: string, input: { tradeId: string; symbol: string; direction: Direction; stake: number; duration: number }, price: number) {
  const account = await findPracticeAccount(userId);
  if (!account) return { error: 'Open your account before trading.' };
  const { error } = await supabaseAdmin.rpc('open_direction_trade', { p_account_id: account.id, p_trade_id: input.tradeId, p_symbol: input.symbol, p_direction: input.direction, p_stake: input.stake, p_duration: input.duration, p_entry_price: price, p_payout_rate: DIRECTION_PAYOUT_RATE });
  if (error) {
    if (error.message.includes('Not enough balance')) return { error: 'Not enough balance.' };
    if (error.message.includes('Below minimum trade')) return { error: 'This amount is below the minimum trade. Refresh the page to see the current limits.' };
    if (error.message.includes('Above maximum trade')) return { error: 'This amount is above the maximum trade. Refresh the page to see the current limits.' };
    if (error.message.includes('Too many open trades')) return { error: 'You have the maximum number of open trades. Wait for one to finish.' };
    return { error: 'The trade could not be placed. Please try again.' };
  }
  return { error: null };
}
export async function loadDirectionTrades(userId: string) {
  const [account, limits] = await Promise.all([findPracticeAccount(userId), loadDirectionLimits()]);
  const serverNow = new Date().toISOString();
  if (!account) return { pending: [], open: [], recent: [], serverNow, limits };
  const [pending, open, recent] = await Promise.all([
    supabaseAdmin.from('direction_trades').select(COLUMNS).eq('practice_account_id', account.id).eq('status', 'pending').order('opened_at').order('id').limit(10),
    supabaseAdmin.from('direction_trades').select(COLUMNS).eq('practice_account_id', account.id).eq('status', 'open').order('expires_at').order('id').limit(10),
    supabaseAdmin.from('direction_trades').select(COLUMNS).eq('practice_account_id', account.id).in('status', ['won', 'lost', 'refunded', 'rejected']).order('settled_at', { ascending: false }).order('id').limit(10),
  ]);
  if (pending.error || open.error || recent.error) throw new Error('Your trades could not be loaded. Try again.');
  return { pending: pending.data.map(toTrade), open: open.data.map(toTrade), recent: recent.data.map(toTrade), serverNow, limits };
}
// ---- Approver tools. Callers must have checked the admin role with the member's own session first. ----
export async function loadDirectionReview() {
  setResponseHeader('Cache-Control', 'private, no-store');
  const [limits, waiting, wins] = await Promise.all([
    loadDirectionLimits(),
    // 'open' rows are trades accepted before trade lengths were removed; they wait for a result like new requests.
    supabaseAdmin.from('direction_trades').select('id,practice_account_id,symbol,direction,stake,entry_price,opened_at,status,duration_seconds,expires_at').in('status', ['pending', 'open']).order('opened_at').order('id').limit(100),
    supabaseAdmin.from('direction_trades').select('id,practice_account_id,symbol,direction,stake,entry_price,exit_price,payout,settled_at').eq('status', 'won').is('payout_approved_at', null).order('settled_at').order('id').limit(100),
  ]);
  if (waiting.error || wins.error) throw new Error('High/Low trades could not be loaded. Try again.');
  const names = await memberNames([...new Set([...waiting.data, ...wins.data].map(t => t.practice_account_id))]);
  return {
    serverNow: new Date().toISOString(),
    limits,
    results: waiting.data.map(t => ({ id: t.id, member: names.get(t.practice_account_id) ?? 'Member', symbol: t.symbol, direction: t.direction as Direction, stake: Number(t.stake), entryPrice: Number(t.entry_price), requestedAt: t.opened_at, durationSeconds: t.duration_seconds, closesAt: t.expires_at, canDecline: t.status === 'pending' })),
    wins: wins.data.map(t => ({ id: t.id, member: names.get(t.practice_account_id) ?? 'Member', symbol: t.symbol, direction: t.direction as Direction, stake: Number(t.stake), entryPrice: Number(t.entry_price), exitPrice: t.exit_price === null ? null : Number(t.exit_price), payout: Number(t.payout), settledAt: t.settled_at ?? '' })),
  };
}
export async function declineTradeRequest(tradeId: string) {
  const { data, error } = await supabaseAdmin.rpc('reject_direction_trade', { p_trade_id: tradeId });
  if (error) return { error: 'The trade could not be declined. Please try again.' };
  return { error: data ? null : 'This trade was already handled.' };
}
export async function approveWin(tradeId: string, adminId: string) {
  const { data, error } = await supabaseAdmin.rpc('approve_direction_payout', { p_trade_id: tradeId, p_admin_id: adminId });
  if (error) return { error: 'The winnings could not be approved. Please try again.' };
  return { error: data ? null : 'These winnings were already paid.' };
}
// The owner's rule: a trade shows the member's chosen time, but the admin declares it won or lost at any moment. A win pays the stake plus the profit the admin entered for it, straight away.
export async function declareResult(tradeId: string, won: boolean, adminId: string, rate: number | null) {
  const { data, error } = await supabaseAdmin.rpc('declare_direction_result', { p_trade_id: tradeId, p_admin_id: adminId, p_won: won, p_payout_rate: rate as number });
  if (error) return { error: 'The result could not be saved. Please try again.' };
  return { error: data ? null : 'This trade already has a result.' };
}
